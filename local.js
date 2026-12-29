/* Qyran — приложение без сервера и без API (GitHub Pages).
   Перехватывает запросы приложения к /api/… и отвечает прямо на устройстве: чаты лежат в этом браузере,
   ответы пишет открытая модель, которая считает здесь же (worker.js, WebGPU). */
(function () {
  const PLANS = { free: { messages_per_day: 300, beyond_per_day: 30 }, pro: { messages_per_day: 1000, beyond_per_day: 100 }, ultra: { messages_per_day: 10000, beyond_per_day: 1000 } };
  const IMG = [];
  const DOCS = ['pdf', 'txt', 'md', 'csv', 'tsv', 'json', 'docx', 'xlsx', 'pptx', 'html', 'htm', 'xml', 'log', 'js', 'py', 'php', 'css', 'sql', 'yaml', 'yml'];
  const MODES = ['chat', 'beyond', 'images', 'video', 'music', 'games', 'voice', 'calls', 'docs', 'research', 'agents'];
  const AGENTS = ['accountant', 'lawyer', 'buyer', 'smm', 'translator', 'coder'];
  const KEY = 'qy_local_v2';
  try { localStorage.removeItem('qy_demo_v1'); } catch (e) { /* старые пробные чаты */ }
  const blobs = {};
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  let D = Object.assign({ user: null, chats: {}, uploads: {}, usage: {}, mid: 1 }, load());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* место кончилось */ } };
  const now = () => Math.floor(Date.now() / 1000);
  const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
  const day = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function limits() {
    const p = PLANS[(D.user && D.user.plan) || 'free'];
    const u = D.usage[day()] || {};
    const m = u.msg || 0, b = u.beyond || 0, off = 5 * 3600;
    const resets = (Math.floor((now() + off) / 86400) + 1) * 86400 - off;
    return { plan: (D.user && D.user.plan) || 'free', resets,
      messages: { used: m, limit: p.messages_per_day, left: Math.max(0, p.messages_per_day - m) },
      beyond: { used: b, limit: p.beyond_per_day, left: Math.max(0, p.beyond_per_day - b) } };
  }
  function use(kind) { const d = day(); D.usage = { [d]: D.usage[d] || {} }; D.usage[d][kind] = (D.usage[d][kind] || 0) + 1; save(); }
  const chatPub = (c) => ({ id: c.id, title: c.title, mode: c.mode, agent: c.agent, model: c.model, created: c.created, updated: c.updated });
  const filePub = (f) => ({ id: f.id, name: f.name, kind: f.kind, mime: f.mime, bytes: f.bytes, chars: (f.text || '').length, pages: f.pages || null, note: '' });
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

  /* ================= тексты ================= */
  const TX = {
    ru: { dl: 'Скачиваю Qyran на это устройство', once: 'только в первый раз', left: 'ещё ≈ {n} мин', warm: 'Запускаю Qyran…', ready: 'Qyran готов', start: 'Включить', startt: 'Включить Qyran на этом телефоне', startd: 'Скачается {mb} один раз. Лучше по Wi-Fi.', nogpu: 'Этот браузер не может запустить Qyran. Откройте сайт в свежем Chrome или Edge на компьютере, в Chrome на Android или в Safari на iPhone с iOS 26 и новее.', fail: 'Не получилось запустить Qyran: устройству не хватило памяти. Закройте лишние вкладки и попробуйте ещё раз.', net: 'Не получилось скачать Qyran. Проверьте интернет и попробуйте ещё раз: скачивание продолжится с того же места.', retry: 'Ещё раз', draft: 'Пишу вариант {i} из {n}…', judge: 'Сравниваю варианты и ищу ошибки…', think: 'Думаю…', game: 'Делаю игру…', gb: 'ГБ', mb: 'МБ', of: 'из', chat: 'Чат', cut: 'Файл длинный, ниже самые подходящие части', guest: 'Гость' },
    kk: { dl: 'Qyran осы құрылғыға жүктелуде', once: 'тек бірінші рет', left: 'тағы ≈ {n} мин', warm: 'Qyran іске қосылуда…', ready: 'Qyran дайын', start: 'Қосу', startt: 'Qyran-ды осы телефонда қосу', startd: '{mb} бір рет жүктеледі. Wi-Fi арқылы жақсырақ.', nogpu: 'Бұл браузер Qyran-ды іске қоса алмайды. Сайтты компьютердегі жаңа Chrome не Edge, Android-тағы Chrome немесе iOS 26 және одан жаңа iPhone-дағы Safari арқылы ашыңыз.', fail: 'Qyran іске қосылмады: құрылғының жады жетпеді. Артық беттерді жауып, қайталап көріңіз.', net: 'Qyran жүктелмеді. Интернетті тексеріп, қайталап көріңіз.', retry: 'Қайталау', draft: '{n} нұсқаның {i}-ін жазып жатырмын…', judge: 'Нұсқаларды салыстырып, қателерін іздеп жатырмын…', think: 'Ойланып жатырмын…', game: 'Ойын жасап жатырмын…', gb: 'ГБ', mb: 'МБ', of: '/', chat: 'Чат', cut: 'Файл ұзын, төменде ең сәйкес бөліктері', guest: 'Қонақ' },
    en: { dl: 'Downloading Qyran to this device', once: 'only the first time', left: '≈ {n} min left', warm: 'Starting Qyran…', ready: 'Qyran is ready', start: 'Turn on', startt: 'Turn Qyran on for this phone', startd: '{mb}, downloaded once. Wi-Fi is better.', nogpu: 'This browser cannot run Qyran. Open the site in a recent Chrome or Edge on a computer, Chrome on Android, or Safari on an iPhone with iOS 26 or later.', fail: 'Qyran could not start: the device ran out of memory. Close other tabs and try again.', net: 'Qyran could not be downloaded. Check the internet and try again; it continues from the same place.', retry: 'Try again', draft: 'Writing draft {i} of {n}…', judge: 'Comparing drafts and looking for mistakes…', think: 'Thinking…', game: 'Making the game…', gb: 'GB', mb: 'MB', of: 'of', chat: 'Chat', cut: 'The file is long, the most relevant parts are below', guest: 'Guest' },
  };
  const ui = () => { let l = 'ru'; try { l = JSON.parse(localStorage.getItem('qy_ui')) || (navigator.language || 'ru').slice(0, 2); } catch (e) { /* */ } return TX[l] ? l : 'ru'; };
  const tx = (k, v) => { let s = TX[ui()][k]; for (const x in v || {}) s = s.replace('{' + x + '}', v[x]); return s; };
  const size = (mb) => (mb >= 1000 ? (mb / 1000).toFixed(1).replace('.', ui() === 'en' ? '.' : ',') + ' ' + tx('gb') : Math.round(mb) + ' ' + tx('mb'));

  /* ================= «мозг» на устройстве ================= */
  const MODELS = {"small": {"id": "gemma3-1b-it-q4f16_1-MLC", "ctx": 4096, "mb": 602, "max": 800}, "mid": {"id": "Qwen3.5-2B-q4f16_1-MLC", "ctx": 6144, "mb": 1083, "max": 1200, "think": true}, "big": {"id": "gemma-4-E2B-it-q4f16_1-MLC", "ctx": 8192, "mb": 2831, "max": 1600}};
  const brain = { w: null, st: 'off', p: 0, dl: false, err: '', model: null, waiters: [], jobs: {}, n: 0 };
  const phone = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 2 && /Mac/.test(navigator.platform || ''));
  async function choose() {
    if (!navigator.gpu) return null;
    let a = null;
    try { a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }) || await navigator.gpu.requestAdapter(); } catch (e) { /* */ }
    if (!a || a.isFallbackAdapter) return null;
    const mem = navigator.deviceMemory || 0, buf = a.limits.maxBufferSize;
    let k = phone() ? (mem >= 8 ? 'mid' : 'small') : (mem && mem < 8) || buf < 1.5e9 ? 'mid' : 'big';
    let want = ''; try { want = localStorage.getItem('qy_brain') || ''; } catch (e) { /* */ }
    if (MODELS[want]) k = want;
    const m = MODELS[k];
    const f16 = a.features.has('shader-f16');
    return { key: k, id: f16 ? m.id : m.id.replace('q4f16_1', 'q4f32_1'), ctx: m.ctx, mb: m.mb, max: m.max, think: !!m.think };
  }
  function worker() {
    if (brain.w) return brain.w;
    const w = new Worker('worker.js?v=1229130010', { type: 'module' });
    w.onmessage = (e) => {
      const m = e.data;
      if (m.t === 'progress') { if (m.dl && !brain.dl) { brain.t0 = Date.now(); brain.p0 = m.p; }
        brain.p = m.p; brain.dl = m.dl;
        const dt = (Date.now() - brain.t0) / 1000, dp = m.p - brain.p0;
        brain.left = m.dl && dt > 8 && dp > 0.01 ? Math.ceil((1 - m.p) / dp * dt / 60) : 0;
        paint(); }
      else if (m.t === 'loaded') { brain.st = 'ready'; brain.waiters.splice(0).forEach((x) => x.res()); paint(); }
      else if (m.t === 'probe') { brain.probe && brain.probe(m.r); }
      else if (m.id && brain.jobs[m.id]) { const j = brain.jobs[m.id]; if (m.t === 'delta') j.on(m.d); else { delete brain.jobs[m.id]; m.t === 'end' ? j.res(m) : j.rej(new Error(m.error)); } }
      else if (m.t === 'fail') broke(m.error);
    };
    w.onerror = (e) => broke(e.message || 'worker');
    return (brain.w = w);
  }
  function broke(msg) {
    console.warn('Qyran:', msg);
    brain.st = 'error'; brain.err = /fetch|network|Failed to load|cache/i.test(msg) ? tx('net') : tx('fail');
    brain.waiters.splice(0).forEach((x) => x.rej(new Error(brain.err)));
    if (brain.w) { brain.w.terminate(); brain.w = null; }
    for (const k in brain.jobs) { brain.jobs[k].rej(new Error(brain.err)); delete brain.jobs[k]; }
    paint();
  }
  async function wake() {
    if (brain.st === 'ready') return;
    if (brain.st !== 'loading') {
      if (!brain.model) brain.model = await choose();
      if (!brain.model) { brain.st = 'nogpu'; brain.err = tx('nogpu'); paint(); throw new Error(brain.err); }
      brain.st = 'loading'; brain.p = 0; brain.dl = false; brain.err = '';
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      worker().postMessage({ t: 'load', id: 'load', model: brain.model.id, ctx: brain.model.ctx });
      paint();
    }
    return new Promise((res, rej) => brain.waiters.push({ res, rej }));
  }
  function gen(messages, opt, on) {
    const id = 'g' + (++brain.n);
    return new Promise((res, rej) => { brain.jobs[id] = { on, res, rej }; worker().postMessage({ t: 'gen', id, messages, opt }); });
  }
  const halt = () => { if (brain.w) brain.w.postMessage({ t: 'stop' }); };

  /* полоска над полем ввода: скачивание, запуск, ошибка */
  function paint() {
    const wrap = document.getElementById('dockWrap');
    let el = document.getElementById('qyLoad');
    if (!wrap || !D.user || brain.st === 'ready' || brain.st === 'off') { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'qyLoad'; el.className = 'qyload'; wrap.prepend(el); }
    const m = brain.model || { mb: 0 };
    if (brain.st === 'ask') el.innerHTML = '<div class="r"><span class="x"><b>' + tx('startt') + '</b><span>' + tx('startd', { mb: size(m.mb) }) + '</span></span><button class="btn btn-gold" data-go>' + tx('start') + '</button></div>';
    else if (brain.st === 'loading') {
      const pc = Math.min(100, Math.round(brain.p * 100));
      el.innerHTML = brain.dl ? '<div class="r"><span class="x"><b>' + tx('dl') + '</b><span>' + size(brain.p * m.mb) + ' ' + tx('of') + ' ' + size(m.mb) + (brain.left ? ' · ' + tx('left', { n: brain.left }) : '') + ' · ' + tx('once') + '</span></span><b class="pc">' + pc + '%</b></div><div class="b"><i style="width:' + pc + '%"></i></div>'
        : '<div class="r"><span class="spin"></span><span class="x"><b>' + tx('warm') + '</b></span></div>';
    } else el.innerHTML = '<div class="r"><span class="x"><span>' + brain.err + '</span></span>' + (brain.st === 'error' ? '<button class="btn" data-go>' + tx('retry') + '</button>' : '') + '</div>';
    const b = el.querySelector('[data-go]'); if (b) b.onclick = () => wake().catch(() => {});
  }
  /* после входа: если модель уже скачана или это компьютер — запускаем сразу, на телефоне сначала спрашиваем */
  async function prepare() {
    if (brain.st !== 'off') { paint(); return; }
    brain.model = await choose();
    if (!brain.model) { brain.st = 'nogpu'; brain.err = tx('nogpu'); paint(); return; }
    let have = false;
    try { have = await new Promise((res) => { brain.probe = (r) => res(r[brain.model.id]); worker().postMessage({ t: 'probe', models: [brain.model.id] }); setTimeout(() => res(false), 6000); }); } catch (e) { /* */ }
    if (brain.st !== 'off') return;
    if (have || !phone()) wake().catch(() => {}); else { brain.st = 'ask'; paint(); }
  }

  /* ================= ответ ================= */
  const tok = (s) => { let n = 0; for (const c of s) n += c.charCodeAt(0) > 127 ? 0.42 : 0.29; return Math.ceil(n) + 6; };
  function history(ch, sys, room) {
    const out = [];
    let left = room - tok(sys);
    for (let i = ch.messages.length - 1; i >= 0; i--) {
      const m = ch.messages[i];
      let c = m.content || '';
      if (m.role === 'assistant' && i < ch.messages.length - 2) c = c.replace(/```html[\s\S]*?```/g, '[код игры]');
      const fs = (m.files || []).map((x) => D.uploads[x]).filter((f) => f && f.text);
      if (m.role === 'user' && fs.length && left > 600) {
        const each = Math.floor(Math.min(left * 0.75, room) / 0.42 / fs.length);
        c += fs.map((f) => { const r = window.QY_PICK(f.text, c, each); return '\n\nФайл «' + f.name + '»' + (r.cut ? ' (' + tx('cut') + ')' : '') + ':\n"""\n' + r.text + '\n"""'; }).join('');
      }
      const n = tok(c);
      if (n > left) { if (out.length) break; c = c.slice(0, Math.floor(left / 0.42)); }
      out.unshift({ role: m.role, content: c || '…' });
      left -= n;
    }
    while (out.length && out[0].role === 'assistant') out.shift();
    return [{ role: 'system', content: sys }, ...out];
  }
  /* мысли модели (<think>…</think>) в ответ не показываем */
  function filter(onText, onThink) {
    let buf = '', mode = 'start';
    return (d, end) => {
      buf += d;
      for (;;) {
        if (mode === 'start') {
          const s = buf.trimStart();
          if (s.startsWith('<think>')) { mode = 'think'; buf = s.slice(7); if (onThink) onThink(); continue; }
          if (!end && '<think>'.startsWith(s.slice(0, 7))) return;
          mode = 'text'; buf = s; continue;
        }
        if (mode === 'think') { const i = buf.indexOf('</think>'); if (i < 0) { buf = buf.slice(-8); return; } buf = buf.slice(i + 8).trimStart(); mode = 'gap'; continue; }
        if (mode === 'gap') { buf = buf.trimStart(); if (!buf) return; mode = 'text'; continue; }
        if (buf) onText(buf); buf = ''; return;
      }
    };
  }

  /* ================= игры: модель выбирает игру и настройки, движок games.js собирает её целиком ================= */
  const base = () => new URL('.', document.baseURI).href;
  const code = (cfg) => { try { return '\n\n```html\n' + window.QY_GAMES.build(cfg, base()).trim() + '\n```\n'; } catch (e) { console.warn(e); return ''; } };
  const full = (m) => (m.meta && m.meta.game && window.QY_GAMES ? m.content + code(m.meta.game) : m.content);
  function parse(s) {
    const i = s.indexOf('{'); if (i < 0) return null;
    let t = s.slice(i).replace(/```[\s\S]*$/, '').replace(/[“”]/g, '"');
    const j = t.lastIndexOf('}');
    for (const v of [t.slice(0, j + 1), t.slice(0, j + 1) + ']}', t.slice(0, j + 1) + '}']) { try { return JSON.parse(v.replace(/,\s*([}\]])/g, '$1')); } catch (e) { /* дальше */ } }
    return null;
  }
  async function makeGame(ch, inp, M, emit, dead, regen) {
    const users = ch.messages.filter((m) => m.role === 'user'), ask = users[users.length - 1].content.slice(0, 1500);
    const old = [...ch.messages].reverse().find((m) => m.meta && m.meta.game);
    const sys = 'Ты придумываешь игры. Готовый 3D-движок сам построит игру по твоим настройкам. Ответь ТОЛЬКО одним JSON, без пояснений.\n' + window.QY_GAMES.schema
      + '\nДобавь поле "about": одно-два предложения о том, что за игра и как играть, на языке просьбы. Название придумай короткое и своё, на языке просьбы. Выбирай мир, время, погоду, героя и врагов строго по просьбе.';
    const msgs = [{ role: 'system', content: sys }, { role: 'user', content: (old && !regen ? 'Сейчас игра такая: ' + JSON.stringify(old.meta.game).slice(0, 2500) + '\nПоменяй в ней только то, о чём просят, и верни весь JSON.\n' : '') + 'Просьба: ' + ask }];
    let cfg = null, about = '';
    for (let k = 0; k < 2 && !cfg && !dead(); k++) {
      let out = ''; const f = filter((d) => { out += d; });
      await gen(msgs, { max: 1400, temperature: k ? 0.2 : regen ? 0.9 : 0.5, think: M.think ? false : null }, f); f('', true);
      cfg = parse(out);
    }
    if (dead()) return null;
    if (cfg && typeof cfg.about === 'string') about = cfg.about.slice(0, 400);
    if (cfg && !/без (бонус|усилен)|бонуссыз|no (bonus|power)/i.test(ask)) cfg.powerups = true;
    cfg = cfg || { title: ask.slice(0, 40) };
    /* вид игры по ясным словам просьбы надёжнее, чем выбор маленькой модели */
    const K = [['quiz', /викторин|вопрос|угадай|quiz|trivia|сұрақ/i], ['race', /гонк|гонял|машин|автомоб|\brace|racing|\bcar|жарыс|көлік/i], ['space', /космос|космич|корабл|ракет|самол[её]т|лет(ит|ать|ает|ел)|\bspace|\bfly|ғарыш|ұш/i], ['runner', /беж|бег|раннер|убега|\brun|жүгір/i], ['arena', /арен|зомби|сража|битв|выжи|монстр|\bfight|zombie|surviv|шайқас/i]].find((x) => x[1].test(ask));
    if (K && (!old || regen || /игр|game|ойын/i.test(ask))) cfg.kind = K[0];
    if (!/\d/.test(ask) && cfg.goal >= 100 && cfg.goal < 1500 && cfg.kind !== 'quiz') cfg.goal = 1500;
    cfg = window.QY_GAMES.normalize(cfg);
    const text = '**' + String(cfg.title).replace(/[*`<>]/g, '') + '**\n\n' + (about || '');
    emit(text.trim()); emit(code(cfg));
    return { cfg, text: text.trim() };
  }

  function chatStream(body, signal) {
    const enc = new TextEncoder();
    return new ReadableStream({
      async start(ctl) {
        let open = true;
        const cut = () => { if (!open) return; open = false; halt(); try { ctl.error(new DOMException('stop', 'AbortError')); } catch (e) { /* */ } };
        if (signal) signal.addEventListener('abort', cut);
        const sse = (ev, d) => { if (!open) return false; ctl.enqueue(enc.encode('event: ' + ev + '\ndata: ' + JSON.stringify(d) + '\n\n')); return true; };
        try { await run(body, sse, () => !open); } catch (e) { sse('error', { message: brain.err || tx('fail') }); console.warn(e); }
        if (open) { open = false; ctl.close(); }
      },
    });
  }

  let busy = Promise.resolve();
  async function run(inp, sse, dead) {
    const text = (inp.message || '').trim();
    const regen = !!inp.regenerate;
    let tier = ['fast', 'smart', 'beyond'].includes(inp.model) ? inp.model : 'smart';
    let mode = MODES.includes(inp.mode) ? inp.mode : 'chat';
    let agent = AGENTS.includes(inp.agent) ? inp.agent : '';
    const fids = (inp.files || []).filter((x) => typeof x === 'string').slice(0, 6);
    let ch = inp.chat_id ? D.chats[inp.chat_id] : null;
    if (ch) { mode = ch.mode; agent = ch.agent; }
    if (mode === 'beyond') tier = 'beyond';
    const files = fids.map((i) => D.uploads[i]).filter(Boolean);
    const t = now();
    let umid = 0;
    if (regen && ch) {
      const last = ch.messages[ch.messages.length - 1];
      if (last && last.role === 'assistant') ch.messages.pop();
    } else {
      if (!ch) {
        const id = rnd(6);
        ch = D.chats[id] = { id, title: (text || (files[0] ? files[0].name : tx('chat'))).split('\n')[0].slice(0, 60), mode, agent, model: tier, created: t, updated: t, messages: [] };
      }
      umid = D.mid++;
      ch.messages.push({ id: umid, role: 'user', content: text, files: files.map((f) => f.id), meta: { tier }, created: t });
    }
    save();
    if (!sse('meta', { chat_id: ch.id, title: ch.title, mode, agent, tier, user_message_id: umid })) return;
    /* один ответ за раз: модель на устройстве одна */
    const prev = busy; let free; busy = new Promise((r) => { free = r; });
    let tm = 0;
    try {
      if (brain.st !== 'ready') {
        const show = () => sse('stage', { step: 'text', text: brain.st === 'loading' && brain.dl ? tx('dl') + ' · ' + Math.round(brain.p * 100) + '%' : tx('warm') });
        show(); tm = setInterval(show, 700);
        await wake();
        clearInterval(tm);
      }
      await prev;
      if (dead()) return;
      await answer(inp, ch, tier, mode, agent, regen, sse, dead);
    } finally { clearInterval(tm); free(); }
  }

  async function answer(inp, ch, tier, mode, agent, regen, sse, dead) {
    const M = brain.model, t0 = Date.now();
    const deep = !!inp.deep && mode !== 'voice', think = M.think ? deep : null;
    const asked = ([...ch.messages].reverse().find((m) => m.role === 'user') || {}).content || '';
    const sys = window.QY_PROMPT({ mode, agent, tier, deep, text: asked, lang: inp.lang, langName: inp.lang_name, auto: inp.auto_lang });
    const max = mode === 'games' ? Math.min(M.ctx - 1300, 5200) : mode === 'voice' ? 220 : deep ? M.max + 700 : M.max;
    const temp = regen ? 0.85 : mode === 'music' || agent === 'smm' ? 0.8 : agent === 'translator' || agent === 'accountant' || mode === 'docs' ? 0.25 : 0.5;
    const meta = { tier, mode };
    let out = '', thinkS = 0, tFirst = 0;
    const emit = (d) => { if (!tFirst) { tFirst = Date.now(); if (deep || tier === 'beyond') thinkS = Math.round((tFirst - t0) / 100) / 10; } out += d; sse('delta', { t: d }); };
    const remind = window.QY_TONGUE({ text: asked, lang: inp.lang, langName: inp.lang_name, auto: inp.auto_lang });
    let msgs = history(ch, sys, M.ctx - max - 60), game = null;
    msgs[msgs.length - 1].content += remind;
    sse('stage', { step: 'text', text: mode === 'games' ? tx('game') : '' });
    if (mode === 'games' && window.QY_GAMES) {
      game = await makeGame(ch, inp, M, emit, dead, regen);
      if (!game) return;
      meta.game = game.cfg;
    }
    if (tier === 'beyond' && mode !== 'games') {
      const n = 3, drafts = [], dm = Math.min(420, Math.floor((M.ctx - 1600) / 4));
      const base = history(ch, sys + '\nРассуждай по шагам, но очень коротко, до 120 слов.', M.ctx - dm - 60);
      for (let i = 1; i <= n && !dead(); i++) {
        sse('stage', { step: 'text', text: tx('draft', { i, n }) });
        let s = ''; const f = filter((d) => { s += d; });
        await gen(base, { max: dm, temperature: [0.2, 0.6, 0.9][i - 1], think: M.think ? false : null }, f); f('', true);
        if (s.trim()) drafts.push(s.trim());
      }
      if (dead()) return;
      sse('stage', { step: 'text', text: tx('judge') });
      const q = msgs[msgs.length - 1].content.slice(0, 3000);
      msgs = [{ role: 'system', content: sys + '\n' + window.QY_JUDGE }, { role: 'user', content: 'Вопрос:\n' + q + '\n\n' + drafts.map((d, i) => 'Черновик ' + (i + 1) + ':\n' + d).join('\n\n') + '\n\nНапиши лучший итоговый ответ на вопрос.' + remind }];
      meta.drafts = drafts.length;
    }
    let r = {};
    if (!game) {
      const f = filter(emit, () => sse('stage', { step: 'text', text: tx('think') }));
      r = await gen(msgs, { max, temperature: temp, think }, f);
      f('', true);
    }
    /* ответ упёрся в длину — дописываем с того же места */
    for (let k = 0; k < 2 && r.finish === 'length' && !dead() && out && mode !== 'voice'; k++) {
      const tail = out.slice(-1400);
      const g = filter(emit);
      r = await gen([{ role: 'system', content: sys }, { role: 'user', content: ch.messages.filter((m) => m.role === 'user').pop().content.slice(0, 1200) }, { role: 'assistant', content: '…' + tail }, { role: 'user', content: 'Продолжи ровно с места, где остановился. Ничего не повторяй и не поясняй.' }], { max, temperature: 0.3, think: M.think ? false : null }, g);
      g('', true);
    }
    meta.secs = Math.round((Date.now() - t0) / 100) / 10; meta.think_s = thinkS;
    if (dead()) meta.stopped = true;
    if (!out.trim()) { if (!dead()) sse('error', { message: tx('fail') }); return; }
    const mid = D.mid++;
    ch.messages.push({ id: mid, role: 'assistant', content: game ? game.text : out, files: [], meta, created: now() });
    ch.updated = now(); ch.model = tier;
    use('msg'); if (tier === 'beyond') use('beyond');
    save();
    sse('done', { chat_id: ch.id, title: ch.title, message_id: mid, meta, limits: limits() });
  }

  async function handle(method, path, body, signal) {
    const u = new URL(path, location.href);
    const seg = u.pathname.replace(/^.*?\/api\//, '').split('/').filter(Boolean);
    const r0 = seg[0] || '';
    const auth = { google: '', apple: '', dev: true };
    if (r0 === 'me' && method === 'GET') {
      if (!D.user) return json({ ok: true, user: null, auth });
      setTimeout(prepare, 60);
      return json({ ok: true, user: D.user, auth, limits: limits(), features: { provider: 'local', search: false, vision: false, generators: {} },
        plans: PLANS, upload: { max_mb: 20, max_files: 6, ext: IMG.concat(DOCS) }, agents: AGENTS, version: 'local-1' });
    }
    if (r0 === 'auth' && method === 'POST') {
      if (seg[1] !== 'dev') return json({ ok: false, error: 'not_configured' }, 401);
      D.user = { id: 1, name: '', email: tx('guest'), avatar: '', plan: 'free', lang: (body && body.lang) || 'ru' };
      save();
      return json({ ok: true });
    }
    if (r0 === 'logout' && method === 'POST') { D.user = null; save(); return json({ ok: true }); }
    if (!D.user) return json({ ok: false, error: 'auth' }, 401);
    if (r0 === 'chats') {
      const cid = seg[1] || '';
      if (!cid && method === 'GET') {
        const q = (u.searchParams.get('q') || '').trim().toLowerCase();
        let list = Object.values(D.chats);
        if (q) list = list.filter((c) => c.title.toLowerCase().includes(q) || c.messages.some((m) => (m.content || '').toLowerCase().includes(q)));
        list.sort((a, b) => b.updated - a.updated);
        return json({ ok: true, chats: list.slice(0, 300).map(chatPub) });
      }
      const ch = D.chats[cid];
      if (!ch) return json({ ok: false, error: 'not_found' }, 404);
      if (method === 'GET') {
        return json({ ok: true, chat: chatPub(ch), messages: ch.messages.map((m) => ({ id: m.id, role: m.role, content: full(m),
          files: (m.files || []).map((i) => D.uploads[i]).filter(Boolean).map(filePub), meta: m.meta || {}, created: m.created })) });
      }
      if (method === 'PATCH') { const tt = ((body && body.title) || '').trim().slice(0, 120); if (!tt) return json({ ok: false, error: 'empty' }, 400); ch.title = tt; save(); return json({ ok: true }); }
      if (method === 'DELETE') { delete D.chats[cid]; save(); return json({ ok: true }); }
    }
    if (r0 === 'files' && method === 'GET' && seg[1]) {
      const b = blobs[seg[1]];
      return b ? new Response(b, { headers: { 'Content-Type': b.type } }) : json({ ok: false, error: 'not_found' }, 404);
    }
    if (r0 === 'messages' || r0 === 'settings') return json({ ok: true });
    if (r0 === 'chat' && method === 'POST') {
      const lim = limits();
      if (lim.messages.left <= 0) return json({ ok: false, error: 'limit', limits: lim }, 429);
      if ((body.model === 'beyond' || body.mode === 'beyond') && lim.beyond.left <= 0) return json({ ok: false, error: 'limit_beyond', limits: lim }, 429);
      if (!body.regenerate && !(body.message || '').trim() && !(body.files || []).length) return json({ ok: false, error: 'empty' }, 400);
      return new Response(chatStream(body, signal), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } });
    }
    return json({ ok: false, error: 'not_found' }, 404);
  }

  const origFetch = window.fetch.bind(window);
  const isApi = (url) => { try { return new URL(url, location.href).pathname.includes('/api/') && new URL(url, location.href).origin === location.origin; } catch (e) { return false; } };
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input.url;
    if (!isApi(url)) return origFetch(input, init);
    init = init || {};
    let body = null;
    if (typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch (e) { body = {}; } }
    return handle((init.method || 'GET').toUpperCase(), url, body || {}, init.signal);
  };

  /* загрузка файлов идёт через XMLHttpRequest — тоже отвечаем здесь */
  const XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, url) { this._qyApi = isApi(url) && /\/api\/upload/.test(url); return XO.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function (fd) {
    if (!this._qyApi) return XS.apply(this, arguments);
    const x = this;
    (async () => {
      const file = fd && fd.get && fd.get('file');
      let res;
      if (!file) res = { ok: false, error: 'no_file' };
      else {
        const name = String(file.name || 'file').slice(0, 120), ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
        if (!IMG.includes(ext) && !DOCS.includes(ext)) res = { ok: false, error: 'format' };
        else if (file.size > 20 * 1048576) res = { ok: false, error: 'too_big' };
        else {
          const id = rnd(8);
          blobs[id] = file;
          let text = '';
          let pages = null, bad = false;
          try { const r = await window.QY_READ(file, ext); text = (r.text || '').slice(0, 200000); pages = r.pages; } catch (e) { bad = true; console.warn('file', e); }
          if (bad || !text.trim()) res = { ok: false, error: 'read' };
          else {
            D.uploads[id] = { id, name, ext, mime: file.type || 'application/octet-stream', kind: 'doc', bytes: file.size, text, pages };
            save();
            res = { ok: true, file: filePub(D.uploads[id]) };
          }
        }
      }
      for (const p of [0.35, 0.7, 1]) { await sleep(120); if (x.upload && x.upload.onprogress) x.upload.onprogress({ lengthComputable: true, loaded: p * 100, total: 100 }); }
      Object.defineProperty(x, 'responseText', { value: JSON.stringify(res), configurable: true });
      Object.defineProperty(x, 'status', { value: res.ok ? 200 : 400, configurable: true });
      if (x.onload) x.onload();
    })();
  };
})();
