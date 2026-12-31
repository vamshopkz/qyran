/* Qyran — быстрые ответы без модели. Пока она скачивается, программа сама отвечает на то, что умеет точно:
   факты (Википедия), расчёты, дата и время, 3D-игры. Не уверена — возвращает null, и вопрос ждёт модель.
   QY_QUICK(вопрос, {mode, agent, old, kind}) → {text, sources?, game?} | null */
(function () {
  const has = (s, words) => new RegExp('(^|[^\\p{L}])(' + words + ')(?![\\p{L}])', 'iu').test(s);
  const stem = (w) => w.toLowerCase().slice(0, w.length < 5 ? 3 : Math.max(4, w.length - 3));
  const MAKE = /напиш|сдела|созда|придум|состав|перевед|объясн|сочин|нарис|исправ|сравн|посовет|помоги|подготов|write|make|create|translate|explain|compare|жаз(?!ық)|жаса|аудар|түсіндір/i;

  /* ---------- короткий разговор ---------- */
  const SAY = {
    ru: {
      hi: 'Здравствуйте! Я Qyran. Спросите о чём угодно: факты, расчёты и игры — сразу, остальное — как только докачается модель.',
      how: 'Всё хорошо, спасибо! Чем помочь?',
      who: 'Я Qyran (Қыран — «беркут»), помощник, который работает прямо на вашем устройстве: без сервера и без платы за ответы.',
      can: '**Сразу, без загрузки:**\n- отвечаю на вопросы о людях, местах и событиях по Википедии;\n- считаю: примеры, проценты, наценку, скидку;\n- собираю 3D-игры в разделе «Игры».\n\n**Когда модель докачается:** пишу тексты, перевожу, читаю документы, объясняю, пишу код и решаю задачи по шагам.',
      thx: 'Пожалуйста!', bye: 'До встречи!', time: 'Сейчас {t}.', date: 'Сегодня {d}.', wiki: 'По Википедии:',
    },
    kk: {
      hi: 'Сәлеметсіз бе! Мен Qyran. Кез келген сұрақ қойыңыз: деректер, есептер мен ойындар — бірден, қалғаны — модель жүктелген соң.',
      how: 'Бәрі жақсы, рақмет! Қалай көмектесейін?',
      who: 'Мен Qyran — құрылғыңыздың өзінде жұмыс істейтін көмекшімін: серверсіз және ақысыз.',
      can: '**Бірден, жүктеусіз:**\n- Уикипедия бойынша адамдар, жерлер мен оқиғалар туралы жауап беремін;\n- есептеймін;\n- «Ойындар» бөлімінде 3D ойын жинаймын.\n\n**Модель жүктелген соң:** мәтін жазамын, аударамын, құжат оқимын, түсіндіремін, код жазамын.',
      thx: 'Оқасы жоқ!', bye: 'Көріскенше!', time: 'Қазір {t}.', date: 'Бүгін {d}.', wiki: 'Уикипедия бойынша:',
    },
    en: {
      hi: 'Hello! I am Qyran. Ask me anything: facts, calculations and games right away, the rest as soon as the model is downloaded.',
      how: 'All good, thank you! How can I help?',
      who: 'I am Qyran, an assistant that runs right on your device: no server and no payment for answers.',
      can: '**Right away, with no download:**\n- answers about people, places and events from Wikipedia;\n- calculations and percentages;\n- 3D games in the Games section.\n\n**Once the model is downloaded:** writing, translation, documents, explanations, code and step-by-step tasks.',
      thx: 'You are welcome!', bye: 'See you!', time: 'It is {t}.', date: 'Today is {d}.', wiki: 'From Wikipedia:',
    },
  };
  const TALK = [
    ['hi', /^(привет(ик|ствую)?|здравствуй(те)?|добр(ый|ое|ой) (день|вечер|утро|ночи)|салам|ассалаумағалейкүм|с[әа]лем(етсіз бе)?|hi|hello|hey|good (morning|evening|afternoon))( qyran| кыран| қыран)?$/],
    ['how', /^((привет )?как (твои )?дела|как ты|қалайсың|қалың қалай|how are you)$/],
    ['who', /^(кто ты( такой)?|ты кто|как тебя зовут|что ты такое|сен кімсің|атың кім|who are you|what is your name)$/],
    ['can', /^(что ты (умеешь|можешь)( делать)?|что умеешь|чем (ты )?(можешь помочь|поможешь)|не істей аласың|what can you do)$/],
    ['thx', /^((большое )?спасибо( большое)?|благодарю|рахмет|рақмет|thanks|thank you)$/],
    ['bye', /^(пока|до свидания|сау бол(ыңыз)?|bye|goodbye)$/],
    ['time', /^(который (сейчас )?час|сколько (сейчас )?времени|какое (сейчас )?время|сағат қанша( болды)?|what time is it|what is the time)$/],
    ['date', /^(как(ое|ая|ой) сегодня (число|дата|день)( недели)?|какой (сегодня )?день( недели)?( сегодня)?|какое число|бүгін (қай күн|нешесі|қандай күн)|what (day|date) is (it|today)( today)?|what is the date( today)?)$/],
  ];
  function talk(q, L) {
    const s = q.toLowerCase().replace(/ё/g, 'е').replace(/what's/g, 'what is').replace(/[^\p{L}\d ]+/gu, ' ').replace(/\s+/g, ' ').trim();
    const k = (TALK.find((x) => x[1].test(s)) || [])[0];
    if (!k) return null;
    const loc = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' }[L], d = new Date();
    return { text: SAY[L][k].replace('{t}', d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })).replace('{d}', d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/\.$/, '')) };
  }

  /* ---------- расчёт: отвечаем, только если в результат вошли все числа вопроса ---------- */
  const nums = (t) => (String(t).replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(\d)/g, '$1.$2').match(/\d+(?:\.\d+)?/g) || []).map(Number);
  function calc(q, L) {
    if (MAKE.test(q)) return null;
    const lines = window.QY_CALC(q);
    if (!lines.length) return null;
    const known = nums(lines.join(' ')), words = (q.match(/\p{L}{2,}/gu) || []).length;
    if (!nums(q).every((n) => known.some((k) => Math.abs(k - n) < 1e-9))) return null;
    const named = lines.some((l) => /[а-я]{3}/i.test(l));
    if (words > (named ? 16 : 6) || (named && L !== 'ru')) return null;
    return { text: lines.map((l) => { l = l.replace(/\*/g, '×'); return '**' + l[0].toUpperCase() + l.slice(1) + '**'; }).join('\n\n') };
  }

  /* ---------- факты: статья Википедии и нужное предложение из неё ---------- */
  const SHORT = /(^|[^\p{L}])(г|гг|в|вв|тыс|млн|млрд|руб|ул|им|св|др|пр|род|ок|лат|англ|каз|рус|нем|фр|греч|кит|н|э|т|д|е|к|см|км|м|р|с|ст|mr|mrs|dr|st|no|vs|etc|\p{Lu})\.$/iu;
  function sentences(t) {
    const out = [];
    let cur = '';
    for (const p of t.replace(/\s*\n+\s*/g, '\n').split(/([.!?]+\s+|\n)/)) {
      if (p === '\n') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
      if (/^[.!?]+\s+$/.test(p)) { cur += p.trimEnd(); if (SHORT.test(cur) || cur.split('(').length > cur.split(')').length) cur += ' '; else { out.push(cur.trim()); cur = ''; } continue; }
      /* следующее слово с маленькой буквы — предложение не кончилось */
      if (!cur && out.length && /^[a-zа-яё]/.test(p) && /[.!?]$/.test(out[out.length - 1])) cur = out.pop() + ' ';
      cur += p;
    }
    if (cur.trim()) out.push(cur.trim());
    return out.filter((s) => s.length > 20 && !/^=/.test(s));
  }
  /* точные данные берём из Викиданных: [что спрашивают, свойства, вид значения, подпись ru/kk/en] */
  const ATTR = [
    [/столиц|астанасы|capital/i, ['P36'], 'item', ['Столица', 'Астанасы', 'Capital']],
    [/жител|людей жив|населени|халқы|тұрғын|population|inhabitants|people live/i, ['P1082'], 'num', ['Население', 'Халқы', 'Population']],
    [/(^|\s)(высот|высок)|биіктіг|how (tall|high)|height|elevation/i, ['P2048', 'P2044'], 'm', ['Высота', 'Биіктігі', 'Height']],
    [/площад|аумағы|how (big|large)|area of/i, ['P2046'], 'km2', ['Площадь', 'Аумағы', 'Area']],
    [/длин|ұзындығ|how long is|length/i, ['P2043'], 'km', ['Длина', 'Ұзындығы', 'Length']],
    [/родил|рожд|туған|туыл|born|birth/i, ['P569'], 'date', ['Дата рождения', 'Туған күні', 'Born']],
    [/умер|смерт|погиб|қайтыс|die[ds]?(\s|\?|$)|death/i, ['P570'], 'date', ['Дата смерти', 'Қайтыс болған күні', 'Died']],
    [/кто (основал|создал|придумал)|основател|негізін қала|who (founded|created)|founder/i, ['P112'], 'items', ['Кто основал', 'Негізін қалаған', 'Founded by']],
    [/основан|основал|создан|появил|құрыл|founded|established/i, ['P571'], 'date', ['Дата основания', 'Құрылған күні', 'Founded']],
    [/начал|басталды|start|begin|began/i, ['P580'], 'date', ['Начало', 'Басталуы', 'Start']],
    [/закончил|кончил|аяқталды|ended?(\s|\?|$)/i, ['P582'], 'date', ['Конец', 'Аяқталуы', 'End']],
    [/президент|глава государства|president/i, ['P35'], 'item', ['Глава государства', 'Мемлекет басшысы', 'Head of state']],
    [/кто (написал|автор)|автор|who wrote|author/i, ['P50'], 'items', ['Автор', 'Авторы', 'Author']],
  ];
  const UNIT = { Q11573: ['m', 1], Q828224: ['m', 1000], Q174728: ['m', 0.01], Q712226: ['km2', 1], Q25343: ['km2', 1e-6], Q35852: ['km2', 0.01] };
  const LOC = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' };
  async function exact(id, a, L, get) {
    const base = 'https://www.wikidata.org/w/api.php?origin=*&format=json&';
    const n = (x) => x.toLocaleString(LOC[L], { maximumFractionDigits: 1 });
    for (const p of a[1]) {
      const claims = (await get(base + 'action=wbgetclaims&entity=' + id + '&property=' + p)).claims || {};
      let c = (claims[p] || []).filter((x) => x.rank !== 'deprecated' && x.mainsnak.datavalue && !(x.qualifiers && x.qualifiers.P582 && a[2] !== 'date'));
      if (!c.length) continue;
      const at = (x) => ((((x.qualifiers || {}).P585 || [])[0] || {}).datavalue || { value: { time: '' } }).value.time || '';
      const best = c.filter((x) => x.rank === 'preferred'); if (best.length) c = best;
      c.sort((x, y) => (at(x) < at(y) ? 1 : -1));
      const v = c[0].mainsnak.datavalue.value;
      if (a[2] === 'item' || a[2] === 'items') {
        const ids = c.slice(0, a[2] === 'items' ? 4 : 1).map((x) => x.mainsnak.datavalue.value.id);
        const e = (await get(base + 'action=wbgetentities&props=labels&languages=' + L + '%7Cru%7Cen&ids=' + ids.join('%7C'))).entities;
        const names = ids.map((i) => { const l = e[i].labels; return (l[L] || (L === 'kk' && l.ru) || l.en || {}).value; }).filter(Boolean);
        return names.length ? names.join(', ') : '';
      }
      if (a[2] === 'date') {
        /* юлианские и неточные даты не пересказываем — они есть в тексте статьи */
        const m = /^\+(\d{4})-(\d\d)-(\d\d)/.exec(v.time || '');
        if (!m || !/Q1985727$/.test(v.calendarmodel) || v.precision < 9) return '';
        const d = new Date(Date.UTC(+m[1], Math.max(0, +m[2] - 1), +m[3] || 1));
        return v.precision === 9 ? String(+m[1]) : d.toLocaleDateString(LOC[L], Object.assign({ timeZone: 'UTC', month: 'long', year: 'numeric' }, v.precision > 10 ? { day: 'numeric' } : {})).replace(/\s*г\.$/, '');
      }
      const x = +v.amount;
      if (a[2] === 'num') { const y = at(c[0]).slice(1, 5); return n(x) + (y ? ' (' + y + ')' : ''); }
      const u = UNIT[String(v.unit).split('/').pop()];
      if (!u) continue;
      const k = x * u[1];
      if (a[2] === 'km2') return u[0] === 'km2' ? n(k) + (L === 'en' ? ' km²' : ' км²') : '';
      if (u[0] === 'm') return a[2] === 'km' && k >= 1000 ? n(k / 1000) + (L === 'en' ? ' km' : ' км') : n(k) + (L === 'en' ? ' m' : ' м');
    }
    return '';
  }
  async function fact(q, L) {
    const A = window.QY_AGENT, attr = ATTR.find((x) => x[0].test(q));
    if (q.length > 140 || !(attr || A.FACT.test(q)) || MAKE.test(q)) return null;
    if (has(q, 'я|меня|мне|мой|моя|моё|мои|моего|моей|наш|наша|наши|нас|ты|тебя|твой|он|она|оно|они|его|её|их|это|этот|эта|эти|там|туда|завтра|лучше|выгодно|my|our|we|he|she|they|it|this|менің|біз|ол|осы|бұл')) return null;
    /* предмет вопроса — слова без вопросительных и без самого свойства */
    const w = (q.match(/[\p{L}\d-]+/gu) || []).filter((x) => !A.STOP.has(x.toLowerCase()) && !/^(расскаж|скольк|находит|означа|зовут|человек|людей|жив[её]т|сейчас|now|live|many|much|long|tall|high|big|large)/i.test(x) && !(attr && attr[0].test(x)) && !(attr && /^(кто|государств|дат|год|основ|созда|придум|напис|автор|глав|город|қай$|қала|негіз|found|creat|wrote|writ|city$)/i.test(x)));
    if (!w.length || w.length > 5) return null;
    const find = w.join(' ');
    const c = new AbortController(), tm = setTimeout(() => c.abort(), 6000);
    const get = async (u) => (await fetch(u, { signal: c.signal })).json();
    try {
      const api = 'https://' + L + '.wikipedia.org/w/api.php?origin=*&format=json&action=query&prop=extracts%7Cinfo%7Cpageprops&ppprop=wikibase_item%7Cdisambiguation&exintro=1&explaintext=1&inprop=url&';
      const base = L === 'kk' ? w.map((x) => (x.length > 6 ? x.replace(/(ның|нің|дың|дің|тың|тің|дағы|дегі|да|де|та|те)$/i, '') : x)).join(' ') : find;
      const name = base[0].toUpperCase() + base.slice(1);
      /* сразу и точное название (с перенаправлениями: Эверест → Джомолунгма), и поиск */
      const [t, s] = await Promise.all([get(api + 'redirects=1&titles=' + encodeURIComponent(name)), get(api + 'exlimit=4&generator=search&gsrlimit=4&gsrsearch=' + encodeURIComponent(find))]);
      const ok = (p) => p.extract && p.extract.length > 60 && !(p.pageprops && 'disambiguation' in p.pageprops) && !/может означать|многозначн|фамилия\.|may refer to|мағыналары/i.test(p.extract.slice(0, 200));
      const same = Object.values((t.query && t.query.pages) || {}).filter((p) => p.pageid && ok(p));
      let list = [];
      {
        list = Object.values((s.query && s.query.pages) || {}).sort((x, y) => x.index - y.index).filter((p) => {
          const title = p.title.toLowerCase(), lead = title + ' ' + (p.extract || '').slice(0, 700).toLowerCase();
          return ok(p) && (w.some((x) => title.includes(stem(x))) || w.every((x) => p.extract.slice(0, 260).toLowerCase().includes(stem(x)))) && w.every((x) => x.length < 3 || lead.includes(stem(x)));
        });
        /* «Название (фильм)» — только если другого нет */
        list.sort((x, y) => /\(/.test(x.title) - /\(/.test(y.title));
      }
      /* точное название главнее, но «в Астане» — это Астана, а не посёлок Астане: у неё статья в разы длиннее */
      const near = same[0] && list.find((x) => x.pageid !== same[0].pageid && x.length > same[0].length * 6 && !/[(\s]/.test(x.title) && stem(x.title) === stem(same[0].title));
      const p = near || same[0] || list[0];
      if (!p) return null;
      const intro = p.extract.replace(/\u0301/g, ''), title = p.title.toLowerCase(), top = sentences(intro), src = [{ title: p.title, url: p.fullurl }];
      let hit = '';
      if (attr) {
        const id = p.pageprops && p.pageprops.wikibase_item;
        let v = '';
        if (id) try { v = await exact(id, attr, L, get); } catch (e) { console.warn('викиданные', String(e)); }
        if (v) { hit = attr[3][{ ru: 0, kk: 1, en: 2 }[L]] + ': ' + v; src.push({ title: 'Wikidata', url: 'https://www.wikidata.org/wiki/' + id }); }
        /* даты рождения, начала и основания обычно стоят в первом же предложении */
        else if (!(attr[2] === 'date' && /\d{3,4}/.test(top[0] || ''))) return null;
      } else {
        /* свойства нет в списке: нужно предложение, где есть все слова вопроса, которых нет в названии */
        const keys = w.filter((x) => !title.includes(stem(x)) && p !== same[0]).map(stem);
        if (keys.length && !(hit = top.find((x) => x.length < 420 && keys.every((k) => x.toLowerCase().includes(k))) || '')) return null;
        if (!keys.length && /сколько|how many|қанша|почему|зачем|why|неге/i.test(q)) return null;
      }
      let text = '';
      for (const x of top) { if (x === hit) continue; if (text && text.length + x.length > (hit ? 260 : 520)) break; text += (text ? ' ' : '') + x; }
      const clean = (x) => x.replace(/\s*\((?:от )?(?:[а-яё-]{2,6}\.|[A-Z][a-z]+:)(?![^()]*\d{3})[^()]*\)/g, '').replace(/[,;]?\s*(МФА|IPA|ХФӘ):?\s*(\[[^\]]*\])?/g, '').replace(/\s*\/\s*[A-Za-zÀ-ž][^/()]*?(?=[,;)])/g, '').replace(/\(\s*[,;]\s*/g, '(').replace(/\s*\(\s*\)/g, '').replace(/[*_`<>]/g, '').replace(/ {2,}/g, ' ');
      return { text: (hit ? '**' + clean(hit) + '**\n\n' : '') + clean(text), sources: src };
    } catch (e) { console.warn('быстрый поиск', String(e)); } finally { clearTimeout(tm); }
    return null;
  }

  /* ---------- игры: настройки из слов просьбы, саму игру собирает движок games.js ---------- */
  const G = {
    ru: { race: 'Гонка', runner: 'Забег', space: 'Полёт', arena: 'Битва', w: { city: 'город', desert: 'пустыня', snow: 'снежные горы', forest: 'лес', space: 'космос', sea: 'море', volcano: 'вулкан', candy: 'конфетная страна' },
      a: { race: 'Объезжайте встречных и собирайте предметы. Управление — стрелками или касанием.', runner: 'Бегите по трём дорожкам: прыгайте, подкатывайтесь и собирайте предметы. Управление — стрелками или свайпом.', space: 'Летите, стреляйте по врагам и собирайте предметы. Управление — стрелками или пальцем.', arena: 'Враги идут волнами: двигайтесь, герой стреляет сам. Есть рывок.', quiz: 'Выбирайте верный ответ из четырёх.' } },
    kk: { race: 'Жарыс', runner: 'Жүгіру', space: 'Ұшу', arena: 'Шайқас', w: { city: 'қала', desert: 'шөл', snow: 'қарлы таулар', forest: 'орман', space: 'ғарыш', sea: 'теңіз', volcano: 'жанартау', candy: 'кәмпит елі' },
      a: { race: 'Қарсы көліктерден жалтарып, заттарды жинаңыз.', runner: 'Үш жолмен жүгіріп, секіріп, заттарды жинаңыз.', space: 'Ұшып, жауларды атып, заттарды жинаңыз.', arena: 'Жаулар толқынмен келеді: қозғалыңыз, кейіпкер өзі атады.', quiz: 'Төрт жауаптың дұрысын таңдаңыз.' } },
    en: { race: 'Race', runner: 'Run', space: 'Flight', arena: 'Battle', w: { city: 'the city', desert: 'the desert', snow: 'snowy mountains', forest: 'the forest', space: 'space', sea: 'the sea', volcano: 'the volcano', candy: 'candy land' },
      a: { race: 'Dodge the traffic and collect items. Use the arrows or touch.', runner: 'Run along three lanes: jump, slide and collect items. Use the arrows or swipes.', space: 'Fly, shoot the enemies and collect items. Use the arrows or your finger.', arena: 'Enemies come in waves: keep moving, the hero shoots by itself.', quiz: 'Pick the right answer out of four.' } },
  };
  const CITY = [[/^(алмат|almat)/, 'Алматы', 'Алматы', 'Almaty'], [/^(астан|astan)/, 'Астана', 'Астана', 'Astana'], [/^(касп|casp)/, 'Каспий', 'Каспий', 'the Caspian'], [/^(маңғыст|мангист)/, 'Мангистау', 'Маңғыстау', 'Mangystau']];
  function game(q, L, o) {
    const E = window.QY_GAMES;
    if (!E || !E.word) return null;
    const old = o.old && !/нов(ую|ая)|друг(ую|ая)|ещё одну|new|another|жаңа|басқа/i.test(q) ? o.old : null;
    const c = {};
    let role = 'hero', place = '';
    for (const raw of q.match(/[\p{L}\d-]+/gu) || []) {
      const w = raw.toLowerCase();
      if (/^(собира|собер|собрать|лов|жина|collect|catch|gather)/.test(w)) { role = 'collect'; continue; }
      if (/^(от|против|убега|увора|избега|объезж|сраж|побежд|победи|стреля|avoid|against|from|dodg|fight|shoot|қарсы|қаш)/.test(w) || /^(враг|enem|жау)/.test(w)) { role = 'enemy'; continue; }
      if (/^(в|во|по|in|through|среди)$/.test(w)) { role = 'place'; continue; }
      if (/^(на|про|за|где|и|with|about|as|and|мен|туралы)$/.test(w)) { if (role === 'place' || /^(про|за|где|about|as)$/.test(w)) role = 'hero'; continue; }
      if (/^котор/.test(w)) { role = 'hero'; continue; }
      if (w.length < 3 || /^(игр|game|сдела|созда|make|3d)/.test(w)) continue;
      if (role !== 'place' && !c[role]) { const v = E.word(role, w); if (v) { c[role] = v; continue; } }
      for (const k of ['world', 'time', 'weather']) if (!c[k]) { const v = E.word(k, w); if (v) { c[k] = v; if (k === 'world') place = (CITY.find((x) => x[0].test(w)) || [])[1 + { ru: 0, kk: 1, en: 2 }[L]] || ''; break; } }
      if (!c.color) { const v = E.color(w, ''); if (v) c.color = v; }
    }
    const kind = o.kind || '';
    if (kind === 'quiz') {
      const rest = q.toLowerCase().replace(/викторин\p{L}*|вопрос\p{L}*|игр\p{L}*|сдела\p{L}*|созда\p{L}*|мне|пожалуйста|quiz|game|make|create|trivia|ойын\p{L}*|жаса\p{L}*|3d|[^\p{L}]+/giu, '');
      if (rest.length > 3) return null;
    }
    const n = Object.keys(c).length;
    if (old) {
      const up = (k, a, b) => { if (a.test(q)) c[k] = Math.min(5, (old[k] || 3) + 1); else if (b.test(q)) c[k] = Math.max(1, (old[k] || 3) - 1); };
      up('speed', /быстрее|ускор|faster|жылдамырақ/i, /медленнее|помедлен|slower|баяу/i);
      up('difficulty', /сложнее|труднее|harder|қиын/i, /легче|проще|easier|оңай/i);
      const lv = /(\d)\s*(жизн|lives|өмір)/i.exec(q); if (lv) c.lives = +lv[1];
      if (!Object.keys(c).length && !kind) return null;
    } else if (!kind && (n < 2 || !c.hero)) return null;
    const cfg = Object.assign({ lang: L, powerups: true, goal: kind === 'quiz' ? 0 : 1500 }, old || {}, c);
    if (kind) cfg.kind = kind;
    const N = G[L], full = E.normalize(cfg);
    if (!old && full.kind !== 'quiz' && (place || c.world)) full.title = N[full.kind] + ': ' + (place || N.w[full.world]);
    return { text: '**' + full.title + '**\n\n' + N.a[full.kind], game: full };
  }

  window.QY_QUICK = async function (q, o) {
    q = String(q || '').trim();
    if (!q) return null;
    const L = window.QY_AGENT.wikiLang(q);
    if (o.mode === 'games') return game(q, L, o);
    if (!['chat', 'beyond', 'research', 'voice', 'agents', 'docs'].includes(o.mode)) return null;
    const a = talk(q, L) || calc(q, L);
    if (a) return a;
    if (o.agent === 'translator' || o.agent === 'coder' || o.mode === 'docs') return null;
    const f = await fact(q, L);
    return f && Object.assign(f, { text: SAY[L].wiki + '\n\n' + f.text });
  };
})();
