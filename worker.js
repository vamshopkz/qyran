/* Qyran — «мозг»: открытая модель считает прямо на этом устройстве (WebGPU), без API и без сервера.
   Сообщения: load {model, ctx} · gen {id, messages, opt} · stop · probe {models} */
import * as W from './vendor/web-llm.js';

let engine = null, loaded = '', loading = null, stopFlag = false;
const post = (o) => self.postMessage(o);

/* ================= скачивание модели =================
   Движок просит все файлы сразу, и на медленном интернете они докачиваются только под конец: закрыл страницу — всё сначала.
   Поэтому качаем сами: части по 8 МБ, не больше четырёх сразу, каждая сразу сохраняется. */
const PIECE = 8 * 1048576, LANES = 4, PARTS = 'qyran/parts';
const dl = { model: '', total: 0, got: 0, at: 0 };
const tick = (force) => { if (dl.total && (force || Date.now() - dl.at > 300)) { dl.at = Date.now(); post({ t: 'progress', model: dl.model, p: Math.min(0.999, dl.got / dl.total), dl: true }); } };
let lanes = 0;
const line = [];
async function lane(f) {
  while (lanes >= LANES) await new Promise((res) => line.push(res));
  lanes++;
  try { return await f(); } finally { lanes--; const n = line.shift(); if (n) n(); }
}
const pause = (ms) => new Promise((res) => setTimeout(res, ms));
/* тело ответа с подсчётом байтов; если оборвалось — вычитаем то, что насчитали */
async function body(r) {
  let n = 0;
  const out = [], rd = r.body.getReader();
  try { for (;;) { const { value, done } = await rd.read(); if (done) break; out.push(value); n += value.byteLength; dl.got += value.byteLength; tick(); } } catch (e) { dl.got -= n; throw e; }
  return new Blob(out);
}
async function piece(store, url, i) {
  const key = url + '?part=' + i, have = await store.match(key);
  if (have) return +have.headers.get('x-size');
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(url, { headers: { Range: 'bytes=' + i * PIECE + '-' + ((i + 1) * PIECE - 1) } });
      const size = +(/\/(\d+)$/.exec(r.headers.get('content-range') || '') || [])[1];
      if (r.status !== 206 || !size) { if (r.body) r.body.cancel(); throw new Error('Failed to load: ' + r.status); }
      const b = await body(r);
      if (b.size !== Math.min(PIECE, size - i * PIECE)) { dl.got -= b.size; throw new Error('Failed to load: обрыв'); }
      await store.put(key, new Response(b, { headers: { 'x-size': size, 'x-len': b.size } }));
      return size;
    } catch (e) { if (k >= 4) throw e; await pause([1000, 3000, 8000, 15000][k]); }
  }
}
const add0 = Cache.prototype.add;
Cache.prototype.add = async function (req) {
  const url = typeof req === 'string' ? req : req.url;
  if (/tokenizer\.(json|model)$/.test(url)) {
    /* словарь модели — до 20 МБ, тоже показываем в полоске */
    const r = await fetch(req);
    if (!r.ok) throw new Error('Failed to load: ' + r.status);
    if (dl.total) dl.total += +r.headers.get('content-length') || 0;
    return this.put(req, new Response(await body(r), { headers: { 'Content-Type': r.headers.get('content-type') || 'application/json' } }));
  }
  if (!/params_shard/.test(url)) return add0.call(this, req);
  const store = await caches.open(PARTS);
  const size = await lane(() => piece(store, url, 0));
  const n = Math.ceil(size / PIECE);
  await Promise.all(Array.from({ length: n - 1 }, (_, i) => lane(() => piece(store, url, i + 1))));
  const keys = Array.from({ length: n }, (_, i) => url + '?part=' + i);
  const all = await Promise.all(keys.map(async (k) => (await store.match(k)).blob()));
  await this.put(req, new Response(new Blob(all), { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': size } }));
  await Promise.all(keys.map((k) => store.delete(k)));
};
/* сколько уже скачано в прошлый раз и сколько всего */
async function begin(model) {
  Object.assign(dl, { model, total: 0, got: 0 });
  try {
    if (await W.hasModelInCache(model)) return;
    const m = W.prebuiltAppConfig.model_list.find((x) => x.model_id === model);
    const list = (await (await fetch(m.model.replace(/\/$/, '') + '/resolve/main/tensor-cache.json')).json()).records;
    const len = {}; list.forEach((x) => { len[x.dataPath] = x.nbytes; });
    let got = 0;
    for (const q of await (await caches.open('webllm/model')).keys()) if (q.url.includes('/' + model + '/')) got += len[q.url.split('/').pop()] || 0;
    const store = await caches.open(PARTS);
    for (const q of await store.keys()) {
      if (q.url.includes('/' + model + '/')) got += +(await store.match(q)).headers.get('x-len') || 0;
      else await store.delete(q);               // части другой модели больше не нужны
    }
    dl.got += got; dl.total = list.reduce((a, x) => a + x.nbytes, 0);
    if (dl.got < dl.total) tick(true);
  } catch (e) { /* без подсчёта: покажем прогресс движка */ }
}

async function load(model, ctx) {
  const key = model + ':' + ctx;
  if (loaded === key) return;
  if (loading && loading.key === key) return loading.p;
  if (loading) { try { await loading.p; } catch (e) { /* */ } }
  const p = (async () => {
    if (engine) { try { await engine.unload(); } catch (e) { /* */ } engine = null; loaded = ''; }
    const en = new W.MLCEngine({
      initProgressCallback: (r) => {
        const s = String(r.text || ''), get = /fetch/i.test(s) && !/loading model from cache/i.test(s);
        if (!get || !dl.total) post({ t: 'progress', model, p: r.progress || 0, dl: get });
      },
    });
    await begin(model);
    await en.reload(model, { context_window_size: ctx });
    dl.total = 0;
    engine = en; loaded = key;
    post({ t: 'ready', model });
  })();
  loading = { key, p };
  try { await p; } finally { loading = null; }
}

async function gen(id, messages, opt) {
  stopFlag = false;
  const req = {
    messages, stream: true, stream_options: { include_usage: true },
    temperature: opt.temperature ?? 0.6, top_p: opt.top_p ?? 0.9, max_tokens: opt.max || 1200,
  };
  if (typeof opt.think === 'boolean') req.extra_body = { enable_thinking: opt.think };
  if (opt.rep) req.repetition_penalty = opt.rep;
  let usage = null, finish = '';
  const it = await engine.chat.completions.create(req);
  for await (const c of it) {
    if (stopFlag) { engine.interruptGenerate(); }
    const ch = c.choices[0];
    const d = ch && ch.delta && ch.delta.content;
    if (d) post({ t: 'delta', id, d });
    if (ch && ch.finish_reason) finish = ch.finish_reason;
    if (c.usage) usage = c.usage;
  }
  post({ t: 'end', id, finish, n: usage ? usage.completion_tokens : 0, tps: usage && usage.extra ? usage.extra.decode_tokens_per_s : 0 });
}

let queue = Promise.resolve();
self.onmessage = (e) => {
  const m = e.data;
  if (m.t === 'stop') { stopFlag = true; if (engine) { try { engine.interruptGenerate(); } catch (x) { /* */ } } return; }
  if (m.t === 'probe') {
    (async () => { const r = {}; for (const x of m.models) { try { r[x] = await W.hasModelInCache(x); } catch (err) { r[x] = false; } } post({ t: 'probe', r }); })();
    return;
  }
  queue = queue.then(async () => {
    try {
      if (m.t === 'load') { await load(m.model, m.ctx); post({ t: 'loaded', id: m.id }); }
      else if (m.t === 'gen') await gen(m.id, m.messages, m.opt || {});
    } catch (err) {
      const msg = String((err && err.message) || err);
      if (/lost|out of memory|OOM|disposed/i.test(msg)) { engine = null; loaded = ''; }
      post({ t: 'fail', id: m.id, error: msg });
    }
  });
};
