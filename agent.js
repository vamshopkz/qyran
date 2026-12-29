/* Qyran — работа по шагам («Думать глубже»): план → поиск фактов → код в песочнице → черновик → проверка → исправление.
   Порядок держит программа, а не модель: маленькая модель на каждом шаге решает одну простую задачу. */
(function () {
  const TX = {
    ru: { plan: 'Составляю план', find: 'Ищу в Википедии: {q}', none: 'ничего не нашлось', run: 'Пишу и запускаю расчёт', fix: 'Исправляю ошибку в коде', res: 'получилось: {r}', draft: 'Пишу ответ', check: 'Проверяю себя', ok: 'ошибок не нашёл', bad: 'нашёл неточности, исправляю', page: 'Запускаю и проверяю страницу', pok: 'работает без ошибок', eta: 'займёт около {n} мин', q: 'Подбираю запрос' },
    kk: { plan: 'Жоспар құрып жатырмын', find: 'Уикипедиядан іздеймін: {q}', none: 'ештеңе табылмады', run: 'Есептеу кодын жазып, іске қосамын', fix: 'Кодтағы қатені түзетемін', res: 'нәтиже: {r}', draft: 'Жауап жазып жатырмын', check: 'Өзімді тексеремін', ok: 'қате таппадым', bad: 'дәлсіздік таптым, түзетемін', page: 'Бетті іске қосып, тексеремін', pok: 'қатесіз жұмыс істейді', eta: 'шамамен {n} мин', q: 'Сұраныс таңдаймын' },
    en: { plan: 'Making a plan', find: 'Searching Wikipedia: {q}', none: 'nothing found', run: 'Writing and running a calculation', fix: 'Fixing an error in the code', res: 'result: {r}', draft: 'Writing the answer', check: 'Checking myself', ok: 'no mistakes found', bad: 'found inaccuracies, fixing them', page: 'Running and testing the page', pok: 'runs without errors', eta: 'about {n} min', q: 'Choosing a query' },
  };
  const wikiLang = (s) => (/[әғқңөұүһі]/i.test(s) && !/[їєґ]/i.test(s) ? 'kk' : /[а-яё]/i.test(s) ? 'ru' : 'en');

  /* ---------- поиск: открытая Википедия, без ключей ---------- */
  async function wiki(q, lang, question, limit) {
    const go = async (l) => {
      const u = 'https://' + l + '.wikipedia.org/w/api.php?origin=*&format=json&action=query&generator=search&gsrlimit=2&prop=extracts|info&inprop=url&explaintext=1&exlimit=1&gsrsearch=' + encodeURIComponent(q);
      const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
      try {
        const j = await (await fetch(u, { signal: c.signal })).json();
        const pages = Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index);
        /* полный текст Википедия отдаёт по одной статье — у остальных добираем отдельно */
        for (const p of pages) if (!p.extract) { const k = await (await fetch('https://' + l + '.wikipedia.org/w/api.php?origin=*&format=json&action=query&prop=extracts&explaintext=1&exintro=1&pageids=' + p.pageid, { signal: c.signal })).json(); p.extract = k.query.pages[p.pageid].extract || ''; }
        return pages.filter((p) => p.extract).map((p) => ({ title: p.title, url: p.fullurl, text: window.QY_PICK(p.extract, question + ' ' + q, limit).text }));
      } finally { clearTimeout(t); }
    };
    let r = [];
    try { r = await go(lang); } catch (e) { console.warn('wiki', e); }
    if (!r.length && lang === 'kk') { try { r = await go('ru'); } catch (e) { /* */ } }
    return r;
  }

  /* ---------- песочница: отдельный iframe без сети и без доступа к сайту ---------- */
  const CSP = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' blob:; worker-src blob:; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:">';
  function box(html, ms, done) {
    return new Promise((res) => {
      const f = document.createElement('iframe');
      f.setAttribute('sandbox', 'allow-scripts');
      f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1000px;height:700px;border:0;visibility:hidden';
      let end = 0;
      const fin = (r) => { if (end) return; end = 1; removeEventListener('message', on); f.remove(); res(r); };
      const on = (e) => { if (e.source === f.contentWindow && e.data && e.data.qy) { const r = done(e.data); if (r) fin(r); } };
      addEventListener('message', on);
      setTimeout(() => fin(done({ qy: 1, timeout: true }) || { ok: false, error: 'timeout' }), ms);
      f.srcdoc = html;
      document.body.appendChild(f);
    });
  }
  /* расчёт считается в Worker внутри песочницы: зависший код просто останавливаем */
  function runJs(code) {
    const src = 'var __c,__e="";(()=>{const o=[];__c={log:(...a)=>o.push(a.map(x=>typeof x==="object"?JSON.stringify(x):String(x)).join(" "))};__c.info=__c.warn=__c.error=__c.log;let r;try{r=(0,eval)(' + JSON.stringify(code.replace(/\bconsole\./g, '__c.')) + ')}catch(e){__e=String(e)}'
      + 'postMessage({out:(o.length?o.join("\\n"):r===undefined?"":String(r)).slice(0,1500),err:__e})})()';
    const html = '<!doctype html>' + CSP + '<script>try{const w=new Worker(URL.createObjectURL(new Blob([' + JSON.stringify(src).replace(/</g, '\\u003c') + '],{type:"text/javascript"})));w.onmessage=e=>parent.postMessage({qy:1,out:e.data.out,err:e.data.err},"*");w.onerror=e=>parent.postMessage({qy:1,err:e.message||"error"},"*")}catch(e){parent.postMessage({qy:1,err:String(e)},"*")}<\/script>';
    return box(html, 5000, (m) => (m.timeout ? { ok: false, error: 'Код работал дольше 5 секунд' } : m.err ? { ok: false, error: m.err } : { ok: true, out: m.out || '' }));
  }
  /* страница: открываем в песочнице и ловим ошибки, 1,5 с после загрузки */
  function runHtml(html) {
    const errs = [];
    const spy = '<script>addEventListener("error",e=>parent.postMessage({qy:1,err:(e.message||"не загрузился файл")+(e.lineno?" (строка "+e.lineno+")":"")},"*"),true);addEventListener("unhandledrejection",e=>parent.postMessage({qy:1,err:String(e.reason)},"*"));addEventListener("load",()=>setTimeout(()=>parent.postMessage({qy:1,fin:1,len:document.body?document.body.innerText.length+document.querySelectorAll("canvas,svg,button,input").length:0},"*"),1500));<\/script>';
    return box(CSP + spy + html, 6000, (m) => { if (m.err) { if (errs.length < 3) errs.push(m.err); return null; } if (m.fin || m.timeout) return errs.length ? { ok: false, error: errs.join('; ') } : m.fin && !m.len ? { ok: false, error: 'страница пустая' } : { ok: true }; return null; });
  }

  const json = (s) => { const i = s.indexOf('{'), j = s.lastIndexOf('}'); if (i < 0 || j < i) return null; try { return JSON.parse(s.slice(i, j + 1).replace(/,\s*([}\]])/g, '$1')); } catch (e) { return null; } };
  const block = (s, l) => { const m = new RegExp('```(?:' + l + ')\\s*\\n([\\s\\S]*?)(?:```|$)', 'i').exec(s); return m ? m[1].trim() : ''; };
  const WEB = /сайт|страниц|лендинг|калькулятор|html|приложени|программ|таймер|часы|скрипт|\bsite\b|web ?page|landing|calculator|\bapp\b|сайты|бет жаса/i;
  const CALC = /посчит|рассчит|вычисл|сколько|процент|прибыл|кредит|вклад|расход|сумм|средн|вероятн|calculate|how (much|many)|есепте|қанша/i;

  const FACT = /(^|[\s,.!?])(кто|что так|когда|где|в каком году|столиц|населен|высот|истори|родил|основа|изобр|расскажи (про|о)|who|when|where|what is|what are|capital|history|tell me about|кім|қашан|қайда|деген не|туралы)/i;
  const STOP = new Set('кто что такой такая такое такие когда где как какой какая какие какое каком сколько почему зачем он она оно они его её их это и в во на о об про с со у из за для по а или ли же был была было были есть году год расскажи объясни напиши назови мне пожалуйста коротко подробно кратко родился родилась умер основан основана находится who what when where how why which is are was were the a an of in on and to about tell me please did does do he she it they кім не қашан қайда қандай қанша туралы деген айтшы жаз және мен бұл'.split(' '));
  /* запрос для Википедии без модели: слова вопроса без вопросительных и служебных */
  const bare = (q) => (q.split(/[.!?\n]/)[0].match(/[\p{L}\d-]+/gu) || []).filter((w) => !STOP.has(w.toLowerCase())).slice(0, 5).join(' ');
  window.QY_AGENT = { bare, wiki, wikiLang, runJs, runHtml };
  /* o: {ask, sys, msgs, ask1(prompt, max, temp) → текст, write(msgs, {max,temp}, onText) → {finish}, max, room, steps(list), dead(), ui, tps, search, mode} */
  window.QY_AGENT.run = async function (o) {
    const T = TX[o.ui] || TX.ru, tx = (k, v) => { let s = T[k]; for (const x in v || {}) s = s.replace('{' + x + '}', v[x]); return s; };
    const list = [], sources = [];
    const step = (t) => { const s = { t, s: 'run', d: '' }; list.push(s); o.steps(list); return s; };
    const done = (s, d) => { s.s = 'ok'; if (d) s.d = String(d).slice(0, 320); o.steps(list); };
    let notes = '';
    const web = WEB.test(o.ask) && /сдел|созда|напиш|нарис|build|make|create|write|жаса|жаз/i.test(o.ask);

    /* 1. план */
    const p = step(tx('plan'));
    const raw = await o.ask1('Задача пользователя:\n"""\n' + o.ask.slice(0, 1500) + '\n"""\nСоставь план решения. Ответь ТОЛЬКО одним JSON:\n{"steps":["2–4 коротких шага, что нужно узнать или посчитать, на языке задачи"],"wiki":["0–2 запроса для Википедии по 1–4 слова, если нужны факты, люди, места, даты; иначе пусто"],"calc":true или false (нужны ли вычисления)}', 260, 0.2);
    if (o.dead()) return null;
    const plan = json(raw) || {};
    const steps = (Array.isArray(plan.steps) ? plan.steps : []).filter((x) => typeof x === 'string' && x.trim() && !/json|википеди|wiki|провер/i.test(x)).slice(0, 4);
    let qs = (Array.isArray(plan.wiki) ? plan.wiki : []).filter((x) => typeof x === 'string' && x.trim() && x.length < 80).slice(0, 2);
    if (!qs.length && (o.search || FACT.test(o.ask)) && bare(o.ask)) qs = [bare(o.ask)];
    if (web || o.mode === 'docs' || o.hasFiles) qs = o.search ? qs : [];
    const mins = Math.max(1, Math.round((o.max * 1.3 + 500) / Math.max(4, o.tps || 12) / 60));
    done(p, (steps.length ? steps.join(' → ') + ' · ' : '') + tx('eta', { n: mins }));

    /* 2. факты */
    for (const q of qs) {
      if (o.dead()) return null;
      const s = step(tx('find', { q }));
      const r = await wiki(q, wikiLang(o.ask), o.ask, Math.floor(o.room * (qs.length > 1 ? 0.25 : 0.45)));
      for (const x of r) if (!sources.some((y) => y.url === x.url)) { sources.push({ title: x.title, url: x.url }); notes += '\n\nИз Википедии, статья «' + x.title + '»:\n' + x.text; }
      done(s, r.length ? r.map((x) => x.title).join(', ') : tx('none'));
    }

    /* 3. расчёт кодом */
    if (!web && /\d/.test(o.ask) && (plan.calc === true || CALC.test(o.ask))) {
      const s = step(tx('run'));
      let code = block(await o.ask1('Задача:\n"""\n' + o.ask.slice(0, 1500) + '\n"""' + (notes ? notes.slice(0, 1500) : '') + '\nНапиши очень короткий JavaScript (до 12 строк, без комментариев и функций), который вычисляет ответ и печатает 2–5 важных результатов через console.log("название: " + значение). Проценты, время и единицы переведи в числа.\n\nПример. Задача: «Купил 10 чашек по 500, доставка 1000. Продал 6 по 900, остальные со скидкой 50 %. Прибыль?»\n```js\nconst cost = 10 * 500 + 1000;\nconst sold = 6 * 900;\nconst rest = (10 - 6) * 900 * (1 - 50 / 100);\nconsole.log("расходы: " + cost);\nconsole.log("выручка: " + (sold + rest));\nconsole.log("прибыль: " + (sold + rest - cost));\n```\n\nТеперь реши задачу пользователя её числами. Ответь одним блоком ```js.', 650, 0.1), 'js|javascript');
      let r = code ? await runJs(code) : { ok: false, error: 'нет кода' };
      for (let k = 0; k < 2 && !r.ok && !o.dead(); k++) {
        s.d = tx('fix') + ': ' + r.error.slice(0, 80); o.steps(list);
        code = block(await o.ask1('Этот JavaScript дал ошибку: ' + r.error + '\n```js\n' + code + '\n```\nИсправь и верни весь код одним блоком ```js. Результаты печатай через console.log, без комментариев.', 650, 0.2), 'js|javascript');
        r = code ? await runJs(code) : { ok: false, error: 'нет кода' };
      }
      if (r.ok && r.out.trim()) { notes += '\n\nРезультат запуска кода (числа точные, бери их):\n' + r.out.trim(); done(s, tx('res', { r: r.out.trim().replace(/\n/g, '; ') })); } else done(s, r.error || '—');
    }
    if (o.dead()) return null;

    /* 4. черновик */
    const d = step(tx('draft'));
    const msgs = o.msgs.slice(), last = msgs[msgs.length - 1];
    const lead = (steps.length ? '\n\nПлан: ' + steps.join('; ') + '.' : '') + (notes ? '\n\nСобранные данные:' + notes.slice(0, o.room) + '\n\nОтвечай по этим данным, лишнего не добавляй. Ответ обычным текстом для человека.' : '');
    msgs[msgs.length - 1] = { role: 'user', content: last.content + lead + (web ? '\n\nДай один блок ```html: полная страница в одном файле (HTML, CSS и JavaScript внутри), красивая, удобная на телефоне, без внешних файлов и ссылок. Цены в тенге (₸), если не сказано иначе. Весь код должен работать. До блока одно предложение, после блока ничего.' : '') + o.remind };
    let text = '', r = await o.write(msgs, { max: o.max, temp: web ? 0.3 : 0.4 }, (x) => { text += x; o.live(x); });
    if (web) for (let k = 0; k < 2 && r.finish === 'length' && !/<\/html>/i.test(text) && !o.dead(); k++) r = await o.write([...msgs, { role: 'assistant', content: text.slice(-1500) }, { role: 'user', content: 'Продолжи код ровно с места, где остановился, без повторов и пояснений, до самого конца.' }], { max: o.max, temp: 0.2 }, (x) => { x = x.replace(/^```html\s*/i, ''); text += x; o.live(x); });
    if (o.dead()) return text ? { text, list, sources } : null;
    done(d);

    /* 5. проверка */
    if (web) {
      const s = step(tx('page'));
      let html = block(text, 'html');
      if (html) {
        /* всё после </html> лишнее; обрезанную страницу закрываем */
        const e = html.search(/<\/html>/i); html = e > 0 ? html.slice(0, e + 7) : html;
        const tidy = text.slice(0, text.search(/```html/i)).trim() + '\n\n```html\n' + html + '\n```\n';
        if (tidy.trim() !== text.trim()) { text = tidy; o.reset(text); }
      }
      let t = html ? await runHtml(html) : { ok: true };
      for (let k = 0; k < 2 && !t.ok && !o.dead(); k++) {
        s.d = tx('fix') + ': ' + t.error.slice(0, 90); o.steps(list);
        let fixed = '';
        await o.write([{ role: 'system', content: 'Ты исправляешь ошибки в коде. Верни всю страницу целиком одним блоком ```html, больше ничего.' }, { role: 'user', content: 'Ошибка: ' + t.error + '\n```html\n' + html.slice(0, 9000) + '\n```' }], { max: o.max, temp: 0.2 }, (x) => { fixed += x; });
        const h = block(fixed, 'html');
        if (h) { const t2 = await runHtml(h); text = text.replace(html, () => h); html = h; t = t2; o.reset(text); }
      }
      done(s, t.ok ? tx('pok') : t.error);
      return { text, list, sources };
    }
    const s = step(tx('check'));
    const v = await o.ask1('Задача:\n"""\n' + o.ask.slice(0, 1200) + '\n"""' + (notes ? '\nДанные:' + notes.slice(0, 2500) : '') + '\n\nОтвет:\n"""\n' + text.slice(0, Math.floor(o.room * 0.8)) + '\n"""\n\nПроверь ответ: верны ли числа и факты, отвечает ли он на вопрос полностью. Если всё верно, напиши только слово ВЕРНО. Если есть ошибки, перечисли их коротко.', 200, 0.1);
    if (o.dead()) return { text, list, sources };
    if (/^\W*(верно|дұрыс|correct)/i.test(v.trim()) || v.trim().length < 12) { done(s, tx('ok')); return { text, list, sources }; }
    done(s, tx('bad'));
    const f = step(tx('draft'));
    let better = '';
    o.reset('');
    await o.write([...msgs, { role: 'assistant', content: text.slice(0, Math.floor(o.room * 0.8)) }, { role: 'user', content: 'Проверка нашла замечания:\n' + v.slice(0, 900) + '\n\nЕсли замечания верные, учти их. Напиши исправленный полный ответ. Про проверку не упоминай.' + o.remind }], { max: o.max, temp: 0.3 }, (x) => { better += x; o.live(x); });
    done(f);
    if (better.trim().length > 40) return { text: better, list, sources };
    o.reset(text);
    return { text, list, sources };
  };
})();
