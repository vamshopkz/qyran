/* Qyran — «мозг»: открытая модель считает прямо на этом устройстве (WebGPU), без API и без сервера.
   Сообщения: load {model, ctx} · gen {id, messages, opt} · stop · probe {models} */
import * as W from './vendor/web-llm.js';

let engine = null, loaded = '', loading = null, stopFlag = false;
const post = (o) => self.postMessage(o);

async function load(model, ctx) {
  const key = model + ':' + ctx;
  if (loaded === key) return;
  if (loading && loading.key === key) return loading.p;
  if (loading) { try { await loading.p; } catch (e) { /* */ } }
  const p = (async () => {
    if (engine) { try { await engine.unload(); } catch (e) { /* */ } engine = null; loaded = ''; }
    const en = new W.MLCEngine({
      initProgressCallback: (r) => {
        const s = String(r.text || '');
        const mb = /(\d+)\s?MB/.exec(s);
        post({ t: 'progress', model, p: r.progress || 0, mb: mb ? +mb[1] : 0, dl: /fetch/i.test(s) && !/loading model from cache/i.test(s) });
      },
    });
    await en.reload(model, { context_window_size: ctx });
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
