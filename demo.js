/* Qyran — пробная версия без сервера (GitHub Pages).
   Перехватывает запросы приложения к /api/… и отвечает прямо в браузере: вход «пробный», чаты в localStorage,
   поток ответа, «За гранью ума», игры, файлы. Ответы — пробные (модель ещё не подключена). */
(function () {
  const T = {"ru": {"test": "**Пробный режим.** Модель ещё не подключена — это заготовка, чтобы проверить чат: поток, разметку, файлы и разделы.", "asked": "Ваш вопрос", "files": "Вижу файлы", "how": "Как Qyran будет отвечать", "steps": ["Разберу вопрос и уточню, если чего-то не хватает.", "Посчитаю и проверю расчёты дважды.", "Дам короткий вывод и следующий шаг."], "th": ["Режим", "Скорость", "Когда нужен"], "rows": [["Быстрый", "1–3 с", "Простые вопросы"], ["Умный", "5–20 с", "На каждый день"], ["За гранью ума", "30–120 с", "Самые сложные задачи"]], "end": "Это пробная версия Qyran: «мозг» подключим следующим шагом — тогда здесь будет настоящий ответ.", "game": "Готово! Игра **«Беркут и звёзды»** уже работает справа: веди беркута пальцем или мышью, лови звёзды и облетай грозовые тучи. Три уровня — Алатау, Чарын и Ночь.", "voice": "Пробный режим: я вас слышу. Когда владелец подключит модель, я буду отвечать голосом по-настоящему — коротко и по делу.", "plan": "План", "answer": "Ответ", "src": "Источники", "rplan": ["Уточняю, что именно нужно узнать.", "Собираю данные из надёжных источников.", "Сравниваю и проверяю цифры.", "Делаю вывод и следующие шаги."], "rsrc": "В пробном режиме поиска нет — вот где обычно проверяют такие данные:", "code": "прибыль при наценке 40 %"}, "kk": {"test": "**Сынақ режимі.** Модель әлі қосылмаған — бұл чатты тексеруге арналған дайындама: ағын, белгілеу, файлдар және бөлімдер.", "asked": "Сіздің сұрағыңыз", "files": "Файлдар", "how": "Qyran қалай жауап береді", "steps": ["Сұрақты талдаймын, жетпесе нақтылаймын.", "Есептеймін және екі рет тексеремін.", "Қысқа қорытынды мен келесі қадамды беремін."], "th": ["Режим", "Жылдамдық", "Қашан керек"], "rows": [["Жылдам", "1–3 с", "Қарапайым сұрақтар"], ["Ақылды", "5–20 с", "Күнделікті"], ["Ақыл шегінен тыс", "30–120 с", "Ең күрделі міндеттер"]], "end": "Бұл Qyran-ның сынақ нұсқасы: «ми» келесі қадамда қосылады — сонда мұнда нағыз жауап болады.", "game": "Дайын! **«Бүркіт пен жұлдыздар»** ойыны оң жақта жұмыс істеп тұр: бүркітті саусақпен немесе тінтуірмен басқарып, жұлдыздарды ұста.", "voice": "Сынақ режимі: мен сізді естимін. Модель қосылғанда, дауыспен шынайы жауап беремін.", "plan": "Жоспар", "answer": "Жауап", "src": "Дереккөздер", "rplan": ["Не білу керегін нақтылаймын.", "Сенімді дереккөздерден дерек жинаймын.", "Сандарды салыстырып, тексеремін.", "Қорытынды мен келесі қадамдар."], "rsrc": "Сынақ режимінде іздеу жоқ — мұндай деректерді әдетте мына жерлерден тексереді:", "code": "40 % үстеме бағамен пайда"}, "en": {"test": "**Test mode.** No model is connected yet — this is a placeholder to check the chat: streaming, formatting, files and sections.", "asked": "Your question", "files": "Files received", "how": "How Qyran will answer", "steps": ["Understand the question and ask if something is missing.", "Calculate and double-check the numbers.", "Give a short conclusion and the next step."], "th": ["Mode", "Speed", "When to use"], "rows": [["Fast", "1–3 s", "Simple questions"], ["Smart", "5–20 s", "Every day"], ["Beyond the mind", "30–120 s", "The hardest tasks"]], "end": "This is a preview of Qyran: the \"brain\" will be connected next — then you will get a real answer here.", "game": "Done! **Eagle and Stars** is already running on the right: guide the eagle with your finger or mouse, catch stars and avoid storm clouds.", "voice": "Test mode: I can hear you. Once the model is connected I will answer by voice for real.", "plan": "Plan", "answer": "Answer", "src": "Sources", "rplan": ["Clarify what exactly we need to find out.", "Collect data from reliable sources.", "Compare and verify the numbers.", "Draw conclusions and next steps."], "rsrc": "There is no web search in test mode — this is where such data is usually checked:", "code": "profit with a 40% markup"}};
  const GAME_URL = 'fake-game.html';
  const PLANS = { free: { messages_per_day: 30, beyond_per_day: 3 }, pro: { messages_per_day: 300, beyond_per_day: 30 }, ultra: { messages_per_day: 2000, beyond_per_day: 200 } };
  const IMG = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  const DOCS = ['pdf', 'txt', 'md', 'csv', 'tsv', 'json', 'docx', 'xlsx', 'pptx', 'html', 'htm', 'xml', 'log', 'js', 'py', 'php', 'css', 'sql', 'yaml', 'yml'];
  const MODES = ['chat', 'beyond', 'images', 'video', 'music', 'games', 'voice', 'calls', 'docs', 'research', 'agents'];
  const AGENTS = ['accountant', 'lawyer', 'buyer', 'smm', 'translator', 'coder'];
  const KEY = 'qy_demo_v1';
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
  const filePub = (f) => ({ id: f.id, name: f.name, kind: f.kind, mime: f.mime, bytes: f.bytes, chars: (f.text || '').length, pages: null, note: '' });
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

  let gameHtml = null;
  async function fakeAnswer(q, fnames, mode, lang) {
    const L = T[lang] || T.en;
    if (mode === 'games') {
      if (gameHtml === null) { try { gameHtml = await (await origFetch(GAME_URL)).text(); } catch (e) { gameHtml = '<p>game</p>'; } }
      return L.game + '\n\n```html\n' + gameHtml.trim() + '\n```\n';
    }
    if (mode === 'voice') return L.voice;
    let s = L.test + '\n\n';
    q = (q || '').trim();
    if (q) s += '### ' + L.asked + '\n> ' + q.slice(0, 300).replace(/\n/g, '\n> ') + '\n\n';
    if (fnames.length) s += '**' + L.files + ':** ' + fnames.map((f) => '«' + f + '»').join(', ') + '\n\n';
    if (mode === 'research') {
      s += '## ' + L.plan + '\n' + L.rplan.map((x, i) => (i + 1) + '. ' + x + '\n').join('');
      return s + '\n## ' + L.answer + '\n' + L.end + '\n\n## ' + L.src + '\n' + L.rsrc + '\n- [stat.gov.kz](https://stat.gov.kz/)\n- [adilet.zan.kz](https://adilet.zan.kz/)\n';
    }
    s += '### ' + L.how + '\n' + L.steps.map((x, i) => (i + 1) + '. ' + x + '\n').join('');
    s += '\n| ' + L.th.join(' | ') + ' |\n|---|---|---|\n' + L.rows.map((r) => '| ' + r.join(' | ') + ' |\n').join('');
    s += '\n```python\n# ' + L.code + '\ndef profit(revenue: float, markup: float = 0.4) -> float:\n    cost = revenue / (1 + markup)\n    return round(revenue - cost)\n\nprint(profit(12_000_000))  # 3428571\n```\n\n';
    return s + L.end;
  }

  function chatStream(body, signal) {
    const enc = new TextEncoder();
    return new ReadableStream({
      async start(ctl) {
        const sse = (ev, d) => { if (signal && signal.aborted) return false; ctl.enqueue(enc.encode('event: ' + ev + '\ndata: ' + JSON.stringify(d) + '\n\n')); return true; };
        try { await run(body, sse); } catch (e) { sse('error', { error: 'server' }); }
        ctl.close();
      },
    });
  }

  async function run(inp, sse) {
    const text = (inp.message || '').trim();
    const regen = !!inp.regenerate;
    let tier = ['fast', 'smart', 'beyond'].includes(inp.model) ? inp.model : 'smart';
    let mode = MODES.includes(inp.mode) ? inp.mode : 'chat';
    let agent = AGENTS.includes(inp.agent) ? inp.agent : '';
    let lang = String(inp.lang || 'ru').slice(0, 2).toLowerCase(); if (!T[lang]) lang = 'en';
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
        ch = D.chats[id] = { id, title: (text || (files[0] ? files[0].name : 'Чат')).split('\n')[0].slice(0, 60), mode, agent, model: tier, created: t, updated: t, messages: [] };
      }
      umid = D.mid++;
      ch.messages.push({ id: umid, role: 'user', content: text, files: files.map((f) => f.id), meta: { tier }, created: t });
    }
    save();
    const lastUser = [...ch.messages].reverse().find((m) => m.role === 'user') || { content: '', files: [] };
    const fnames = (lastUser.files || []).map((i) => D.uploads[i]).filter(Boolean).map((f) => f.name);
    const answer = await fakeAnswer(lastUser.content, fnames, mode, lang);
    use('msg'); if (tier === 'beyond') use('beyond');
    const t0 = Date.now();
    if (!sse('meta', { chat_id: ch.id, title: ch.title, mode, agent, tier, user_message_id: umid })) return;
    let drafts = 0;
    if (tier === 'beyond') { sse('stage', { step: 'drafts', n: 3 }); await sleep(1350); drafts = 3; sse('stage', { step: 'judge', n: 3 }); }
    await sleep(inp.deep ? 1200 : 350);
    const think = Math.round((Date.now() - t0) / 100) / 10;
    let out = '', stopped = false;
    const big = mode === 'games';
    for (const line of answer.split(/(?<=\n)/)) {
      const parts = big ? [line] : line.split(/(?<= )/);
      let acc = '';
      for (let k = 0; k < parts.length; k++) {
        acc += parts[k];
        if (big || acc.length >= 12 || k === parts.length - 1) {
          out += acc;
          if (acc && !sse('delta', { t: acc })) { stopped = true; break; }
          acc = '';
          await sleep(big ? 3 : 22);
        }
      }
      if (stopped) break;
    }
    const meta = { tier, mode, secs: Math.round((Date.now() - t0) / 100) / 10, think_s: think };
    if (drafts) meta.drafts = drafts;
    if (mode === 'research') meta.sources = [{ title: 'stat.gov.kz', url: 'https://stat.gov.kz/' }, { title: 'adilet.zan.kz', url: 'https://adilet.zan.kz/' }];
    if (stopped) meta.stopped = true;
    const mid = D.mid++;
    ch.messages.push({ id: mid, role: 'assistant', content: out, files: [], meta, created: now() });
    ch.updated = now(); ch.model = tier;
    save();
    if (!stopped) sse('done', { chat_id: ch.id, title: ch.title, message_id: mid, meta, limits: limits() });
  }

  async function handle(method, path, body, signal) {
    const u = new URL(path, location.href);
    const seg = u.pathname.replace(/^.*?\/api\//, '').split('/').filter(Boolean);
    const r0 = seg[0] || '';
    const auth = { google: '', apple: '', dev: true };
    if (r0 === 'me' && method === 'GET') {
      if (!D.user) return json({ ok: true, user: null, auth });
      return json({ ok: true, user: D.user, auth, limits: limits(), features: { provider: 'fake', search: false, vision: true, generators: {} },
        plans: PLANS, upload: { max_mb: 20, max_files: 6, ext: IMG.concat(DOCS) }, agents: AGENTS, version: 'demo' });
    }
    if (r0 === 'auth' && method === 'POST') {
      if (seg[1] !== 'dev') return json({ ok: false, error: 'not_configured' }, 401);
      D.user = { id: 1, name: (body && body.name) || 'Александр', email: '', avatar: '', plan: 'free', lang: (body && body.lang) || 'ru' };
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
        return json({ ok: true, chat: chatPub(ch), messages: ch.messages.map((m) => ({ id: m.id, role: m.role, content: m.content,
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
          if (['txt', 'md', 'csv', 'json'].includes(ext)) { try { text = (await file.text()).slice(0, 120000); } catch (e) { /* */ } }
          D.uploads[id] = { id, name, ext, mime: file.type || 'application/octet-stream', kind: IMG.includes(ext) ? 'image' : 'doc', bytes: file.size, text };
          save();
          res = { ok: true, file: filePub(D.uploads[id]) };
        }
      }
      for (const p of [0.35, 0.7, 1]) { await sleep(120); if (x.upload && x.upload.onprogress) x.upload.onprogress({ lengthComputable: true, loaded: p * 100, total: 100 }); }
      Object.defineProperty(x, 'responseText', { value: JSON.stringify(res), configurable: true });
      Object.defineProperty(x, 'status', { value: res.ok ? 200 : 400, configurable: true });
      if (x.onload) x.onload();
    })();
  };
})();
