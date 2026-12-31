/* Qyran — работа по шагам («Думать глубже»): план → поиск фактов → код в песочнице → черновик → проверка → исправление.
   Порядок держит программа, а не модель: маленькая модель на каждом шаге решает одну простую задачу. */
(function () {
  const TX = {
    ru: { pbad: 'Страница пока работает не полностью: {e}. Нажмите «Ответить заново» или попросите: «исправь страницу».', given: 'Из условия взял:', again: 'пересчитываю ещё раз для проверки', twice: 'два расчёта совпали', shaky: 'расчёты не совпали', warn: 'Повторные расчёты дали разный результат, поэтому проверьте числа сами или уточните условие.', calc: 'Посчитал программой:', plan: 'Составляю план', find: 'Ищу в Википедии: {q}', none: 'ничего не нашлось', run: 'Пишу и запускаю расчёт', fix: 'Исправляю ошибку в коде', res: 'получилось: {r}', draft: 'Пишу ответ', check: 'Проверяю себя', ok: 'ошибок не нашёл', bad: 'нашёл неточности, исправляю', page: 'Запускаю и проверяю страницу', pok: 'открыл, ввёл числа, нажал кнопки: ошибок нет', eta: 'займёт около {n} мин', q: 'Подбираю запрос' },
    kk: { pbad: 'Бет әзірге толық жұмыс істемейді: {e}. «Қайта жауап беру» батырмасын басыңыз немесе «бетті түзет» деңіз.', given: 'Шарттан алғаным:', again: 'тексеру үшін қайта есептеймін', twice: 'екі есеп бірдей шықты', shaky: 'есептер сәйкес келмеді', warn: 'Қайталап есептегенде нәтиже әртүрлі шықты, сондықтан сандарды өзіңіз тексеріңіз немесе шартты нақтылаңыз.', calc: 'Бағдарламамен есептедім:', plan: 'Жоспар құрып жатырмын', find: 'Уикипедиядан іздеймін: {q}', none: 'ештеңе табылмады', run: 'Есептеу кодын жазып, іске қосамын', fix: 'Кодтағы қатені түзетемін', res: 'нәтиже: {r}', draft: 'Жауап жазып жатырмын', check: 'Өзімді тексеремін', ok: 'қате таппадым', bad: 'дәлсіздік таптым, түзетемін', page: 'Бетті іске қосып, тексеремін', pok: 'қатесіз жұмыс істейді', eta: 'шамамен {n} мин', q: 'Сұраныс таңдаймын' },
    en: { pbad: 'The page does not fully work yet: {e}. Press “Answer again” or ask: “fix the page”.', given: 'Taken from the task:', again: 'calculating again to check', twice: 'two calculations agree', shaky: 'calculations differ', warn: 'Repeated calculations gave different results, so please check the numbers or clarify the task.', calc: 'Calculated with a program:', plan: 'Making a plan', find: 'Searching Wikipedia: {q}', none: 'nothing found', run: 'Writing and running a calculation', fix: 'Fixing an error in the code', res: 'result: {r}', draft: 'Writing the answer', check: 'Checking myself', ok: 'no mistakes found', bad: 'found inaccuracies, fixing them', page: 'Running and testing the page', pok: 'runs without errors', eta: 'about {n} min', q: 'Choosing a query' },
  };
  const wikiLang = (s) => (/[әғқңөұүһі]/i.test(s) && !/[їєґ]/i.test(s) ? 'kk' : /[а-яё]/i.test(s) ? 'ru' : 'en');

  /* ---------- поиск: открытая Википедия, без ключей ---------- */
  async function wiki(q, lang, question, limit) {
    const go = async (l) => {
      const api = 'https://' + l + '.wikipedia.org/w/api.php?origin=*&format=json&action=query&';
      const c = new AbortController(), t = setTimeout(() => c.abort(), 14000);
      const get = async (x) => (await fetch(api + x, { signal: c.signal })).json();
      try {
        const j = await get('generator=search&gsrlimit=2&prop=info&inprop=url&gsrsearch=' + encodeURIComponent(q));
        const pages = Object.values((j.query && j.query.pages) || {}).sort((x, y) => x.index - y.index);
        /* самая подходящая статья — целиком, вторая — только вступление */
        await Promise.all(pages.map(async (p, i) => {
          const k = await get('prop=extracts&explaintext=1' + (i ? '&exintro=1' : '') + '&pageids=' + p.pageid);
          p.extract = (k.query.pages[p.pageid].extract || '').replace(/\u0301/g, '');
        }));
        return pages.filter((p) => p.extract).map((p, i) => ({ title: p.title, url: p.fullurl, text: window.QY_PICK(p.extract.replace(/\n=+ (Примечания|Литература|Ссылки|См\. также|References|External links|Сілтемелер|Дереккөздер)[\s\S]*$/, ''), question, Math.floor(limit * (i ? 0.25 : 0.75))).text }));
      } finally { clearTimeout(t); }
    };
    let r = [];
    for (let k = 0; k < 2 && !r.length; k++) { try { r = await go(lang); break; } catch (e) { console.warn('wiki', String(e)); } }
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
  /* страница: открываем в песочнице, вводим числа, жмём кнопки и ловим ошибки */
  const tags = (h, t) => (h.match(new RegExp('<' + t + '[\\s>]', 'gi')) || []).length - (h.match(new RegExp('</' + t + '>', 'gi')) || []).length;
  const whole = (h) => /<\/html>/i.test(h) && tags(h, 'script') <= 0 && tags(h, 'style') <= 0;
  /* склейка продолжения: модель часто начинает его с ``` или повторяет последнюю строку */
  function join(text, more) {
    more = more.replace(/^\s*(?:[^\n`]{0,120}\n)?\s*```\w*[ \t]*\n?/, '');
    if (/^\s*<!doctype/i.test(more)) return /<\/html>/i.test(more) ? text.slice(0, text.search(/<!doctype/i)) + more.trimStart() : text;
    for (let n = Math.min(400, more.length, text.length); n > 5; n--) if (text.endsWith(more.slice(0, n))) return text + more.slice(n);
    /* начал с начала недописанной строки */
    const tail = text.slice(text.lastIndexOf('\n') + 1), t = tail.trim();
    if (t.length > 3 && more.trimStart().startsWith(t)) return text.slice(0, text.length - tail.length) + tail.slice(0, tail.length - t.length) + more.trimStart();
    return text + more;
  }
  function runHtml(html) {
    if (!whole(html)) return Promise.resolve({ ok: false, cut: true, error: 'страница не дописана до конца' });
    const errs = [];
    const spy = '<script>addEventListener("error",e=>parent.postMessage({qy:1,err:(e.message||"не загрузился файл")+(e.lineno?" (строка "+e.lineno+")":"")},"*"),true);addEventListener("unhandledrejection",e=>parent.postMessage({qy:1,err:String(e.reason)},"*"));addEventListener("load",()=>{const T=()=>document.body?document.body.innerText+[...document.querySelectorAll("output,input[readonly]")].map(x=>x.value).join("|"):"";const say=(e)=>parent.postMessage({qy:1,err:e},"*");setTimeout(()=>{const a=T(),I=[...document.querySelectorAll("input:not([readonly]),textarea")],N=I.filter(x=>x.type==="number"||x.type==="range");let n=0;I.forEach(x=>{try{if(N.includes(x))x.value=n++?20:1000;else if(x.type==="text"||x.type==="search"||x.tagName==="TEXTAREA")x.value=/num|dec/.test(x.inputMode)?"1000":"тест";else return;x.dispatchEvent(new Event("input",{bubbles:true}));x.dispatchEvent(new Event("change",{bubbles:true}))}catch(e){say(String(e))}});setTimeout(()=>{[...document.querySelectorAll("button,input[type=button],input[type=submit]")].slice(0,6).forEach((x,i)=>{if(i===0||T()===a)try{x.click()}catch(e){say(String(e))}});setTimeout(()=>{const z=T();if(N.length&&z===a)say("ввожу числа в поля, а на странице ничего не меняется");else if(/\\bNaN\\b|\\bundefined\\b/.test(z))say("вместо результата видно NaN или undefined");parent.postMessage({qy:1,fin:1,len:document.body?document.body.innerText.length+document.querySelectorAll("canvas,svg,button,input").length:0},"*")},500)},200)},500)});<\/script>';
    return box(CSP + spy + html, 6000, (m) => { if (m.err) { if (errs.length < 3) errs.push(m.err); return null; } if (m.fin || m.timeout) return errs.length ? { ok: false, error: errs.join('; ') } : m.fin && !m.len ? { ok: false, error: 'страница пустая' } : { ok: true }; return null; });
  }

  const json = (s) => { const i = s.indexOf('{'), j = s.lastIndexOf('}'); if (i < 0 || j < i) return null; try { return JSON.parse(s.slice(i, j + 1).replace(/,\s*([}\]])/g, '$1')); } catch (e) { return null; } };
  const block = (s, l) => { const m = new RegExp('```(?:' + l + ')\\s*\\n([\\s\\S]*?)(?:```|$)', 'i').exec(s); return m ? m[1].trim() : ''; };
  const WEB = /сайт|страниц|лендинг|калькулятор|html|приложени|программ|таймер|часы|скрипт|\bsite\b|web ?page|landing|calculator|\bapp\b|сайты|бет жаса/i;
  const CALC = /посчит|рассчит|вычисл|сколько|процент|прибыл|кредит|вклад|расход|сумм|средн|вероятн|calculate|how (much|many)|есепте|қанша/i;

  const FACT = /(^|[\s,.!?])(кто|что так|когда|где|в каком году|столиц|населен|высот|истори|родил|основа|изобр|расскажи (про|о)|who|when|where|what is|what are|capital|history|tell me about|кім|қашан|қайда|деген не|туралы)/i;
  const STOP = new Set('кто что такой такая такое такие когда где как какой какая какие какое каком сколько почему зачем он она оно они его её их это и в во на о об про с со у из за для по а или ли же был была было были есть году год расскажи объясни напиши назови мне пожалуйста коротко подробно кратко родился родилась умер основан основана находится who what when where how why which is are was were the a an of in on and to about tell me please did does do he she it they кім не қашан қайда қандай қанша туралы деген айтшы жаз және мен бұл'.split(' '));
  /* запрос для Википедии без модели: слова вопроса без вопросительных и служебных */
  const bare = (q) => {
    const w = (q.split(/[.!?\n]/)[0].match(/[\p{L}\d-]+/gu) || []), ok = w.filter((x) => !STOP.has(x.toLowerCase()));
    const caps = w.filter((x, i) => i && /^\p{Lu}/u.test(x) && !STOP.has(x.toLowerCase()));   // имена и названия — самое важное
    return (caps.length ? caps : ok).slice(0, 4).join(' ');
  };
  /* числа из текста: «1 612 512», «4,8», «97» → 1612512, 4.8, 97; номера пунктов списка не считаем */
  const nums = (t) => (String(t).replace(/^\s*(\d{1,2}[.)]|#+.*?\d+[.)])\s/gm, ' ').replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(\d)/g, '$1.$2').match(/\d+(?:\.\d+)?/g) || []).map(Number);
  /* проверка чисел программой: модель легко пропускает собственные выдумки */
  function audit(text, known, calc) {
    if (calc) {
      const need = nums(calc.trim().split('\n').pop()).pop(), has = nums(text);
      return need === undefined || has.some((n) => Math.abs(n - need) <= Math.max(0.51, Math.abs(need) * 0.001)) ? '' : 'В ответе нет точного результата расчёта: ' + calc.trim().split('\n').pop() + '. Используй его.';
    }
    const k = new Set(nums(known)), odd = [...new Set(nums(text))].filter((n) => n > 12 && !k.has(n) && ![...k].some((x) => Math.round(x) === n || Math.round(x / 1000) === n || Math.abs(x / 1e6 - n) < 0.06));
    return odd.length ? 'Этих чисел нет в данных: ' + odd.slice(0, 6).join(', ') + '. Убери их или замени числами из данных.' : '';
  }
  /* правила, на которых маленькая модель спотыкается */
  const rule = (q) => (/скид|жеңілд|discount/i.test(q) ? ' Цена со скидкой = sellPrice * (1 - скидка / 100), не от закупки.' : '') + (/нацен|үстеме|markup/i.test(q) ? ' Цена с наценкой = buyPrice * (1 + наценка / 100).' : '') + (/\d\s*(мин|minute|min\b)/i.test(q) && /час|км\/ч|hour|сағат/i.test(q) ? ' Всё время считай в часах: минуты дели на 60.' : '');
  /* расчёт кодом: два независимых решения должны совпасть, иначе третье */
  /* образец подбираем по теме: маленькая модель хорошо повторяет похожее решение */
  const SAMPLES = [
    [/км|скорост|остановк|выезд|доед|приед|speed|km|жылдамдық/i, 'Проехать 300 км со скоростью 60 км/ч, одна остановка 30 минут. Выезд в 8:00. Сколько часов в пути и во сколько приеду?', `const distance = 300; // путь, км
const speed = 60; // скорость, км/ч
const stops = 1; // остановок
const stopMinutes = 30; // одна остановка, мин
const startHour = 8; // выезд, час
const startMin = 0; // выезд, минуты
const driveHours = distance / speed;
const stopHours = stops * stopMinutes / 60;
const totalHours = driveHours + stopHours;
const arriveMin = Math.round(startHour * 60 + startMin + totalHours * 60) % 1440;
console.log("езда без остановок, ч: " + driveHours);
console.log("остановки, ч: " + stopHours);
console.log("приезд: " + Math.floor(arriveMin / 60) + ":" + String(arriveMin % 60).padStart(2, "0"));
console.log("всего в пути, ч: " + totalHours);`],
    [/кредит|вклад|депозит|годовых|ипотек|рассрочк|loan|deposit|несие|салым/i, 'Кредит 1 000 000 ₸ на 12 месяцев под 24 % годовых. Какой платёж и переплата?', `const amount = 1000000; // сумма кредита
const months = 12; // срок, месяцев
const yearRate = 24; // ставка, % годовых
const monthRate = yearRate / 100 / 12;
const payment = amount * monthRate / (1 - Math.pow(1 + monthRate, -months));
const total = payment * months;
console.log("всего отдам, ₸: " + total);
console.log("переплата, ₸: " + (total - amount));
console.log("платёж в месяц, ₸: " + payment);
// для вклада с ежемесячными процентами: итог = amount * Math.pow(1 + monthRate, months)`],
    [/зарплат|оклад|смен[аыу]?|получает|в день|salary|жалақы/i, 'Продавец получает 4 000 ₸ в день и 2 % от продаж. Отработал 20 дней, продал на 3 000 000 ₸. Сколько получит?', `const dayPay = 4000; // оплата за день
const days = 20; // отработано дней
const percent = 2; // процент от продаж
const sales = 3000000; // продажи
const fixed = dayPay * days;
const bonus = sales * percent / 100;
console.log("за дни, ₸: " + fixed);
console.log("процент с продаж, ₸: " + bonus);
console.log("всего, ₸: " + (fixed + bonus));`],
    [/./, 'Купил 10 чашек по 500, доставка 1000. Две разбились. Продал 6 по 900, остальные со скидкой 50 %. Прибыль?', `const count = 10; // куплено штук
const buyPrice = 500; // цена закупки
const delivery = 1000; // доставка
const broken = 2; // разбилось
const soldCount = 6; // продано по полной цене
const sellPrice = 900; // цена продажи
const discount = 50; // скидка, %
const cost = count * buyPrice + delivery;
const restCount = count - broken - soldCount;
const discountPrice = sellPrice * (1 - discount / 100);
const revenue = soldCount * sellPrice + restCount * discountPrice;
console.log("расходы, ₸: " + cost);
console.log("выручка, ₸: " + revenue);
console.log("прибыль, ₸: " + (revenue - cost));`]];
  const TRADE2 = [0, 'Закупил 50 книг по 800, доставка 5000. 4 книги испортились. Остальные продаю по 1500. Какая прибыль?', `const count = 50; // куплено штук
const buyPrice = 800; // цена закупки
const delivery = 5000; // доставка
const lost = 4; // испортились, их не продать
const sellPrice = 1500; // цена продажи
const cost = count * buyPrice + delivery;
const goodCount = count - lost;
const revenue = goodCount * sellPrice;
console.log("расходы, ₸: " + cost);
console.log("выручка, ₸: " + revenue);
console.log("прибыль, ₸: " + (revenue - cost));`];
  /* каждой попытке — свой образец: иначе второй расчёт просто повторит ошибку первого */
  const sample = (q, k) => {
    const trade = /закуп|купил|прибыл|наценк|скидк/i.test(q), disc = /скид|жеңілд|discount/i.test(q);
    const x = trade ? ((k % 2 === 0) === disc ? SAMPLES[3] : TRADE2) : SAMPLES.find((y) => y[0].test(q));
    return 'Пример. Задача: «' + x[1] + '»\n```js\n' + x[2] + '\n```';
  };
  const main = (out) => nums(out.trim().split('\n').pop()).pop();
  const same = (a, b) => a !== undefined && b !== undefined && Math.abs(a - b) <= Math.max(0.02, Math.abs(a) * 0.001);
  async function solve(ask, notes, ask1, h) {
    const ques = (k) => 'Напиши короткий JavaScript, который решает задачу. Сначала каждое число из задачи запиши в свою const с пояснением, потом считай только через эти const. Минуты переводи в часы, проценты дели на 100. Результаты печатай через console.log, как в примере, со своими названиями; главный ответ печатай последним, с единицей измерения в названии. Названия и пояснения пиши на языке задачи.\n\n' + sample(ask, k) + '\n\nТеперь такая задача:\n"""\n' + ask.slice(0, 1500) + '\n"""' + (notes ? notes.slice(0, 1200) : '') + '\n' + rule(ask) + ' Ответь одним блоком ```js.';
    const tries = []; let tryNo = 0;
    const once = async (temp) => {
      let code = block(await ask1(ques(tryNo++), 700, temp), 'js|javascript');
      let r = code ? await runJs(code) : { ok: false, error: 'нет кода' };
      for (let k = 0; k < 2 && !h.dead(); k++) {
        /* число из условия не попало в код — модель что-то пропустила */
        const c = new Set(nums(code || '')), miss = [...new Set(nums(ask))].filter((n) => n > 1 && ![n, n / 100, 1 - n / 100, 1 + n / 100, n / 60].some((v) => [...c].some((x) => Math.abs(x - v) < 1e-6)));
        const why = !r.ok ? 'Этот код дал ошибку: ' + r.error : miss.length && k === 0 ? 'В этом коде не учтены числа из задачи: ' + miss.join(', ') + '. Подумай, что они значат, и учти их.' : '';
        if (!why) break;
        h.note(h.fix + ': ' + (r.ok ? miss.join(', ') : r.error.slice(0, 80)));
        const c2 = block(await ask1('Задача:\n"""\n' + ask.slice(0, 1500) + '\n"""\n' + why + '\n```js\n' + (code || '') + '\n```\nВерни весь исправленный код одним блоком ```js. Результаты печатай через console.log, главный ответ последним.', 700, 0.2), 'js|javascript');
        const r2 = c2 ? await runJs(c2) : { ok: false, error: 'нет кода' };
        if (r2.ok || !r.ok) { code = c2; r = r2; }
      }
      if (r.ok && r.out.trim() && main(r.out) !== undefined) tries.push({ code, r });
      return r;
    };
    let lastR = null;
    for (const t of [0.1, 0.5, 0.7]) {
      if (h.dead()) break;
      if (t > 0.1) h.note(h.again);
      lastR = await once(t);
      for (let i = 0; i < tries.length; i++) for (let j = i + 1; j < tries.length; j++) if (same(main(tries[i].r.out), main(tries[j].r.out))) return { ...tries[i], twice: true, shaky: false };
    }
    if (tries.length) return { ...tries[0], shaky: true };
    return { r: lastR || { ok: false, error: '—' }, code: '', shaky: false };
  }
  /* ответ на чистый расчёт собирает программа: результат, промежуточные числа, что взято из условия */
  const nice = (v) => String(v).trim().replace(/-?\d+(\.\d+)?/g, (n) => (+(+n).toFixed(2)).toLocaleString('ru-RU')).replace(/\.$/, '');
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const uses = (code, given) => {
    const used = [];
    (code || '').split('\n').forEach((l) => { const m = /^\s*(?:const|let)\s+\w+\s*=\s*(-?[\d_.]+)\s*;?\s*\/\/\s*(.{2,60})$/.exec(l); if (m) used.push(m[2].trim().replace(/[.;]$/, '') + ' — ' + nice(m[1].replace(/_/g, ''))); });
    return used.length ? '\n\n' + given + ' ' + used.join('; ') + '.' : '';
  };
  const table = (out) => { const l = out.trim().split('\n').slice(0, 8).map(nice); return l.length === 1 ? '**' + l[0] + '**' : l.map((x) => '- ' + x).join('\n'); };
  function report(out, code, given) {
    const rows = out.trim().split('\n').map((l) => /^(.*?):\s*(.*\d.*)$/.exec(l.trim())).filter(Boolean).slice(-8);
    if (!rows.length) return table(out) + uses(code, given);
    const top = rows.pop();
    return '**' + cap(top[1].trim()) + ': ' + nice(top[2]) + '**' + (rows.length ? '\n\n' + rows.map((m) => '- ' + cap(m[1].trim()) + ': ' + nice(m[2])).join('\n') : '') + uses(code, given);
  }
  window.QY_AGENT = { FACT, STOP, bare, report, wiki, wikiLang, runJs, runHtml, audit, solve, join };
  /* o: {ask, sys, msgs, ask1(prompt, max, temp) → текст, write(msgs, {max,temp}, onText) → {finish}, max, room, steps(list), dead(), ui, tps, search, mode} */
  window.QY_AGENT.run = async function (o) {
    const T = TX[o.ui] || TX.ru, tx = (k, v) => { let s = T[k]; for (const x in v || {}) s = s.replace('{' + x + '}', v[x]); return s; };
    const list = [], sources = [];
    const step = (t) => { const s = { t, s: 'run', d: '' }; list.push(s); o.steps(list); return s; };
    const done = (s, d) => { s.s = 'ok'; if (d) s.d = String(d).slice(0, 320); o.steps(list); };
    const tail = () => { if (!shaky || !calc) return ''; const t = '\n\n' + tx('warn'); o.live(t); return t; };
    let notes = '', calc = '', code = '', shaky = false;
    const web = WEB.test(o.ask) && /сдел|созда|напиш|нарис|build|make|create|write|жаса|жаз/i.test(o.ask);

    /* 1. план */
    const p = step(tx('plan'));
    /* для страниц и чистых расчётов план модели только сбивает её с условия */
    const direct = web || (nums(o.ask).length > 1 && CALC.test(o.ask) && !o.hasFiles);
    const raw = direct ? '' : await o.ask1('Задача пользователя:\n"""\n' + o.ask.slice(0, 1500) + '\n"""\nСоставь план решения. Ответь ТОЛЬКО одним JSON:\n{"steps":["2–4 коротких шага, что нужно узнать или посчитать, на языке задачи"],"wiki":["0–2 запроса для Википедии по 1–4 слова, если нужны факты, люди, места, даты; иначе пусто"],"calc":true или false (нужны ли вычисления)}', 260, 0.2);
    if (o.dead()) return null;
    const plan = json(raw) || {};
    const steps = (Array.isArray(plan.steps) ? plan.steps : []).filter((x) => typeof x === 'string' && x.trim() && !/json|википеди|wiki|провер/i.test(x)).slice(0, 4);
    let qs = (Array.isArray(plan.wiki) ? plan.wiki : []).filter((x) => typeof x === 'string' && x.trim() && x.length < 80).slice(0, 2);
    if (!qs.length && (o.search || FACT.test(o.ask)) && bare(o.ask)) qs = [bare(o.ask)];
    qs = qs.map((x) => x.split(/ [—–-] |[(\n]/)[0].trim()).filter(Boolean);
    const count = !web && nums(o.ask).length > 1 && (plan.calc === true || CALC.test(o.ask));
    if (web || count || o.mode === 'docs' || o.hasFiles) qs = o.search ? qs : [];
    const mins = Math.max(1, Math.ceil(((web ? 1500 : count ? 1000 : 450) + 60 * qs.length) / Math.max(3, o.tps || 12) / 60));
    done(p, (steps.length ? steps.join(' → ') + ' · ' : '') + tx('eta', { n: mins }));

    /* 2. факты */
    for (const q of qs) {
      if (o.dead()) return null;
      const s = step(tx('find', { q }));
      const r = await wiki(q, wikiLang(o.ask), o.ask, Math.floor(o.room * (qs.length > 1 ? 0.48 : 0.95)));
      for (const x of r) if (!sources.some((y) => y.url === x.url)) { sources.push({ title: x.title, url: x.url }); notes += '\n\nИз Википедии, статья «' + x.title + '»:\n' + x.text; }
      done(s, r.length ? r.map((x) => x.title).join(', ') : tx('none'));
    }

    /* 3. расчёт кодом */
    if (!web && /\d/.test(o.ask) && (plan.calc === true || CALC.test(o.ask))) {
      const s = step(tx('run'));
      const w = await solve(o.ask, notes, o.ask1, { dead: o.dead, note: (t) => { s.d = t; o.steps(list); }, fix: tx('fix'), again: tx('again') });
      const r = w.r; code = w.code; shaky = w.shaky;
      if (r.ok && r.out.trim()) { calc = r.out; notes += '\n\nРезультат запуска кода (числа точные, бери их):\n' + r.out.trim(); done(s, tx('res', { r: r.out.trim().replace(/\n/g, '; ') }) + (shaky ? ' · ' + tx('shaky') : w.twice ? ' · ' + tx('twice') : '')); } else done(s, r.error || '—');
    }
    if (o.dead()) return null;

    /* чистый расчёт: слова модели только портят точные числа */
    if (calc && !/напиши|составь|придумай|объясни|почему|расскажи|сравни|план|стоит ли|совет|посовет|write|explain|why|plan|жаз|түсіндір|неге/i.test(o.ask)) {
      const text = report(calc, code, tx('given'));
      o.live(text);
      return { text: text + tail(), list, sources };
    }

    /* 4. черновик */
    const d = step(tx('draft'));
    const msgs = o.msgs.slice(), last = msgs[msgs.length - 1];
    const lead = calc ? '\n\nПрограмма уже всё посчитала, числа точные:\n' + calc.trim() + '\n\nБери числа только отсюда, сам ничего не пересчитывай. Ответь обычными словами, без формул.' : (steps.length ? '\n\nПлан: ' + steps.join('; ') + '.' : '') + (notes ? '\n\nСобранные данные:' + notes.slice(0, o.room) + '\n\nОтвечай по этим данным, лишнего не добавляй и сам ничего не досчитывай. Если в данных несколько дат или чисел, объясни, что каждое значит. Ответ обычным текстом для человека.' : '');
    msgs[msgs.length - 1] = { role: 'user', content: last.content + lead + (web ? '\n\nСделай ровно то, что просит пользователь: поля для ввода и результаты точно как в его словах, ничего не заменяй. Дай один блок ```html: полная страница в одном файле (HTML, CSS и JavaScript внутри), красивая, удобная на телефоне, без внешних файлов и ссылок. Цены в тенге (₸), если не сказано иначе. Весь код должен работать. До блока одно предложение, после блока ничего.' : '') + o.remind };
    let text = '', r = await o.write(msgs, { max: o.max, temp: web ? 0.3 : 0.4 }, (x) => { text += x; o.live(x); });
    const finish = async (m, t, show) => {
      for (let k = 0; k < 4 && /```html/i.test(t) && !/<\/html>/i.test(t) && !o.dead(); k++) {
        t = t.replace(/\n?```\s*$/, '');
        let more = '';
        await o.write([...m, { role: 'assistant', content: t.slice(-1500) }, { role: 'user', content: 'Продолжи этот код ровно с того символа, где он оборвался. Без повторов, без пояснений, без ```html в начале, до самого </html>.' }], { max: o.max, temp: 0.2 }, (x) => { more += x; if (show) o.live(x); });
        const n = join(t, more); if (n === t) break;
        t = n;
      }
      return t;
    };
    if (web) { const t = await finish(msgs, text, true); if (t !== text) { text = t; o.reset(text); } }
    if (o.dead()) return text ? { text: text + tail(), list, sources } : null;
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
      let t = html ? await runHtml(html) : { ok: false, error: 'кода страницы нет' };
      for (let k = 0; k < 2 && !t.ok && !o.dead(); k++) {
        s.d = tx('fix') + ': ' + t.error.slice(0, 90); o.steps(list);
        let fixed = '';
        await o.write([{ role: 'system', content: 'Ты исправляешь ошибки в коде. Верни всю страницу целиком одним блоком ```html, больше ничего.' }, { role: 'user', content: 'Ошибка: ' + t.error + '\n```html\n' + html.slice(0, 9000) + '\n```' }], { max: o.max, temp: 0.2 }, (x) => { fixed += x; });
        fixed = await finish([{ role: 'system', content: 'Ты пишешь код страницы.' }, { role: 'user', content: o.ask }], fixed, false);
        const h = block(fixed, 'html');
        if (h) { const t2 = await runHtml(h); if (!t2.ok && t.ok !== false) continue; if (t2.cut) continue; text = text.replace(html, () => h); html = h; t = t2; o.reset(text); }
      }
      done(s, t.ok ? tx('pok') : t.error);
      if (!t.ok && !o.dead()) { const w = '\n\n' + tx('pbad', { e: t.error }); text += w; o.live(w); }
      return { text: text + tail(), list, sources };
    }
    const s = step(tx('check'));
    const slip = notes ? audit(text, o.msgs.map((m) => m.content).join(' ') + ' ' + o.ask + notes, calc) : '';
    const v = slip || await o.ask1('Задача:\n"""\n' + o.ask.slice(0, 1200) + '\n"""' + (notes ? '\nДанные:' + notes.slice(0, o.room) : '') + '\n\nОтвет:\n"""\n' + text.slice(0, Math.floor(o.room * 0.8)) + '\n"""\n\nПроверь ответ: сверь каждое число, дату и имя с данными, отвечает ли он на вопрос полностью. Если всё верно, напиши только слово ВЕРНО. Если есть ошибки, перечисли их коротко.', 200, 0.1);
    if (o.dead()) return { text: text + tail(), list, sources };
    if (/^\W*(верно|дұрыс|correct)/i.test(v.trim()) || v.trim().length < 12) { done(s, tx('ok')); return { text: text + tail(), list, sources }; }
    done(s, tx('bad'));
    const f = step(tx('draft'));
    let better = '';
    o.reset('');
    await o.write([...msgs, { role: 'assistant', content: text.slice(0, Math.floor(o.room * 0.8)) }, { role: 'user', content: 'Проверка нашла замечания:\n' + v.slice(0, 900) + '\n\nЕсли замечания верные, учти их. Напиши исправленный полный ответ. Про проверку не упоминай.' + o.remind }], { max: o.max, temp: 0.3 }, (x) => { better += x; o.live(x); });
    done(f);
    /* модель опять потеряла результат — показываем его сами */
    if (calc && audit(better, '', calc)) { better = tx('calc') + '\n\n' + table(calc); o.reset(better); }
    if (better.trim().length > 40) return { text: better + tail(), list, sources };
    o.reset(text);
    return { text: text + tail(), list, sources };
  };
})();
