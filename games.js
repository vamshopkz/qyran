/* Qyran — готовые 3D-игры для чата.
   Маленькая модель в браузере выбирает вид игры и заполняет короткий JSON, а этот файл
   превращает его в полную страницу с игрой (three.js r170, без других файлов и без сети).
   window.QY_GAMES = { kinds, schema, normalize(cfg), build(cfg, baseUrl) } */
(function () {
  'use strict';
  const HEROES = ['car', 'robot', 'girl', 'boy', 'cat', 'dragon', 'eagle', 'rocket', 'ball'];
  const COLLECT = ['coin', 'star', 'gem', 'heart', 'apple', 'fish', 'flower', 'candy'];
  const ENEMIES = ['car', 'rock', 'zombie', 'robot', 'ghost', 'ufo', 'slime', 'snowman'];
  const WORLDS = ['city', 'desert', 'snow', 'forest', 'space', 'sea', 'volcano', 'candy'];
  const TIMES = ['day', 'sunset', 'night'];
  const WEATHERS = ['clear', 'rain', 'snow', 'fog'];
  const COMMON = 'title, lang (ru|kk|en), hero, collect, enemy, world, time, weather, color, speed 1–5, difficulty 1–5, lives 1–5, goal, powerups';
  const kinds = {
    race: { name: 'Гонка', about: 'Гонка по дороге: объезжать встречных, собирать предметы, включать нитро.', fields: COMMON },
    runner: { name: 'Бегун', about: 'Бег по трём дорожкам: перепрыгивать, подкатываться, собирать предметы.', fields: COMMON },
    space: { name: 'Полёт', about: 'Полёт со стрельбой: космос или небо над любым миром.', fields: COMMON },
    arena: { name: 'Арена', about: 'Бой на арене: враги идут волнами, герой стреляет сам, есть рывок.', fields: COMMON },
    quiz: { name: 'Викторина', about: 'Вопросы с четырьмя ответами на фоне живой 3D-сцены.', fields: COMMON + ', questions: [{q, options[4], answer 0–3}]' },
  };
  const schema = 'Верни только JSON готовой 3D-игры.\n'
    + 'kind: race (гонка) | runner (бег, прыжки) | space (полёт, стрельба) | arena (бой с врагами) | quiz (викторина)\n'
    + 'title, lang: ru|kk|en\n'
    + 'hero: ' + HEROES.join('|') + '\ncollect: ' + COLLECT.join('|') + '\nenemy: ' + ENEMIES.join('|')
    + '\nworld: ' + WORLDS.join('|') + '\ntime: ' + TIMES.join('|') + '; weather: ' + WEATHERS.join('|')
    + '\ncolor: цвет героя #RRGGBB\nspeed, difficulty, lives: 1–5\ngoal: очки для победы, 0 — без конца; powerups: true|false\n'
    + 'Для quiz ещё questions: [{"q":"вопрос","options":["а","б","в","г"],"answer":0}] (answer — номер верного с 0)\n'
    + 'Пример: {"kind":"race","title":"Ночной Алматы","lang":"ru","hero":"car","collect":"coin","enemy":"car","world":"city","time":"night","weather":"rain","color":"#ff3b30","speed":3,"difficulty":2,"lives":3,"goal":2000,"powerups":true}';

  /* ---------- слова → значения (модель часто пишет по-русски или во множественном числе) ---------- */
  const W = {
    kind: { race: 'гонк|гоноч|race|raci|driv|жарыс|трасс', quiz: 'викторин|квиз|quiz|тест|trivia|вопрос|сұрақ|test', space: 'косм|space|полет|полёт|fly|flyi|flight|shoot|стрел|ғарыш|ұш|самолет|galax', arena: 'арен|arena|бой|битв|surviv|выжив|fight|шайқас|battle|zombie|зомби', runner: 'run|runn|бег|раннер|прыж|jump|жүгір|platform|платформ' },
    hero: { car: 'car|машин|авто|тачк|көлік|болид|truck|bus|мото', robot: 'robot|робот|android|дрон', girl: 'girl|дево|девуш|қыз|princess|принцесс|woman|fairy|фея', boy: 'boy|мальчик|парень|ұл|бала|man|hero|герой|ninja|ниндзя|рыцар|knight|human|person|pirate|пират|batyr|батыр', cat: 'cat|кот|кош|мысық|kitten|dog|собак|пёс|пес|fox|лис|tiger|тигр|wolf|волк|horse|лошад|конь|жылқы|bunny|зая|кролик', dragon: 'dragon|дракон|айдаһар|dino|динозавр', eagle: 'eagle|орел|орёл|беркут|бүркіт|қыран|qyran|bird|птиц|құс|bee|пчел', rocket: 'rocket|ракет|зымыран|ship|корабл|plane|самол|ұшақ|ufo|нло|jet', ball: 'ball|мяч|шар|доп|cube|куб' },
    collect: { coin: 'coin|монет|gold|золот|тенге|теңге|тиын|money|деньг|ақша', star: 'star|звезд|звёзд|жұлдыз', gem: 'gem|кристал|алмаз|diamond|crystal|самоцвет|рубин|ruby|асыл|jewel|energy|энерг|battery', heart: 'heart|серд|жүрек', apple: 'apple|яблок|алма|fruit|фрукт|food|еда|berry|ягод', fish: 'fish|рыб|балық', flower: 'flower|цвет|гүл|тюльпан|tulip|қызғалдақ', candy: 'candy|конфет|кәмпит|sweet|торт|cake|donut|пончик' },
    enemy: { car: 'car|машин|авто|көлік|truck|bus|police|полиц', rock: 'rock|кам|тас|meteor|метеор|astero|астеро|barrier|барьер|box|ящик', zombie: 'zombie|зомби|monster|монстр|skelet|скелет|pirate|пират|bandit|бандит|soldier|ninja', robot: 'robot|робот|drone|дрон|cyborg', ghost: 'ghost|призрак|привид|елес|spirit|bat', ufo: 'ufo|нло|alien|пришел|иноплан|enemy ship|корабл|ship|rocket', slime: 'slime|слизь|слизн|желе|spider|паук|snake|змея|bug|жук|crab|краб', snowman: 'snowman|снеговик|yeti|йети|аққала|ice' },
    world: { city: 'city|город|қала|town|алматы|астана|almaty|astana|street|улиц|road', desert: 'desert|пустын|шөл|sand|песок|степь|дала|egypt|canyon|каньон|мангыста', snow: 'snow|снег|снеж|зим|қар|қыс|winter|ice|лед|лёд|arctic|mountain|горы|тау', forest: 'forest|лес|орман|jungle|джунгл|nature|природ|park|парк|garden|сад|grass|farm|ферм', space: 'space|косм|ғарыш|galax|галакт|moon|луна|mars|марс|star|cyber|кибер|neon|неон', sea: 'sea|море|теңіз|ocean|океан|water|вода|beach|пляж|island|остров|каспий|bridge|мост', volcano: 'volcan|вулкан|жанартау|lava|лава|hell|ад|fire|огонь|огнен|cave|пещер', candy: 'candy|конфет|сладк|кәмпит|sweet|cake|торт|сахар|pink|fairy|сказ' },
    time: { night: 'night|ноч|түн|dark|темн', sunset: 'sunset|закат|рассвет|вечер|кеш|dawn|sunrise|evening|dusk|утро|morning', day: 'day|dayt|день|днем|днём|күндіз|noon|sun' },
    weather: { rain: 'rain|дожд|жаңбыр|storm|гроз|ливень|wet', snow: 'snow|снег|қар|blizzard|метель|вьюга', fog: 'fog|туман|тұман|mist|haze|дым', clear: 'clear|ясн|sun|солн|ашық|none|нет|dry' },
  };
  const LISTS = { kind: Object.keys(kinds), hero: HEROES, collect: COLLECT, enemy: ENEMIES, world: WORLDS, time: TIMES, weather: WEATHERS };
  function word(type, v) {
    if (Array.isArray(v)) v = v[0];
    if (v && typeof v === 'object') v = v.type || v.name || v.kind || '';
    v = String(v == null ? '' : v).toLowerCase().trim().slice(0, 60);
    if (!v) return '';
    if (LISTS[type].includes(v)) return v;
    const parts = v.split(/[^a-zа-яёәғқңөұүһі]+/i).filter(Boolean);
    for (const k in W[type]) {
      for (const w of W[type][k].split('|')) {
        for (const p of parts) if (w.length < 3 || (w.length < 4 && /[a-z]/.test(w)) ? (p === w || p === w + 's') : p.startsWith(w) || (p.length > 3 && w.startsWith(p))) return k;
        if (w.includes(' ') && v.includes(w)) return k;
      }
    }
    return '';
  }
  const COLORS = [['#ff3b30', 'red|красн|алый|қызыл|scarlet|crimson'], ['#ff7a1a', 'orange|оранж|рыж|сарғыш'], ['#ffc81f', 'yellow|желт|жёлт|сары|gold|золот|алтын'], ['#25c46a', 'green|зелен|зелён|жасыл|lime|салат'], ['#17c3c9', 'cyan|бирюз|turquoise|teal|aqua|көгілдір'], ['#38a3ff', 'голуб|sky|lightblue'], ['#2d6bff', 'blue|син|көк|navy'], ['#8b4dff', 'purple|фиол|violet|күлгін|indigo|сирен'], ['#ff5fae', 'pink|розов|қызғылт|magenta|малин'], ['#f2f4f8', 'white|бел|ақ'], ['#2b2f38', 'black|черн|чёрн|қара'], ['#9aa4b2', 'gray|grey|сер|сұр|silver|серебр|күміс'], ['#8a5a34', 'brown|коричн|қоңыр']];
  function color(v, def) {
    if (Array.isArray(v) && v.length >= 3 && v.every((n) => isFinite(n))) v = 'rgb(' + v.join(',') + ')';
    if (typeof v === 'number' && isFinite(v) && v >= 0) v = '#' + ('000000' + (Math.floor(v) & 0xffffff).toString(16)).slice(-6);
    v = String(v == null ? '' : v).toLowerCase().trim().slice(0, 60);
    let m = v.match(/^(?:#|0x)?([0-9a-f]{6})(?:[0-9a-f]{2})?$/);
    if (m) return '#' + m[1];
    m = v.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])[0-9a-f]?$/);
    if (m) return '#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3];
    m = v.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
    if (m) return '#' + [m[1], m[2], m[3]].map((n) => ('0' + Math.min(255, +n).toString(16)).slice(-2)).join('');
    for (const [hex, words] of COLORS) for (const w of words.split('|')) if (w.length < 3 ? v === w : v.includes(w)) return hex;
    return def;
  }
  function num(v, a, b, def) {
    if (typeof v === 'string') { const m = v.replace(/\s+/g, '').match(/-?\d+(?:[.,]\d+)?/); v = m ? parseFloat(m[0].replace(',', '.')) : NaN; }
    v = typeof v === 'number' ? Math.round(v) : NaN;
    return isFinite(v) ? Math.min(b, Math.max(a, v)) : def;
  }
  function text(v, max) {
    if (typeof v === 'number') v = String(v);
    if (typeof v !== 'string') return '';
    v = v.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ');
    try { v = v.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu, ''); } catch (e) { /* старый браузер */ }
    v = v.replace(/\s+/g, ' ').trim();
    return v.length > max ? v.slice(0, max - 1).trim() + '…' : v;
  }
  /* JSON от слабой модели бывает с лишними запятыми, кавычками или оборван */
  function parse(s) {
    s = String(s).slice(0, 60000);
    const a = s.indexOf('{'); const b = s.lastIndexOf('}');
    const body = a >= 0 ? s.slice(a, b > a ? b + 1 : undefined) : s;
    const tries = [body, body.replace(/,\s*([}\]])/g, '$1').replace(/[“”«»]/g, '"'), body.replace(/'/g, '"').replace(/([{,]\s*)(\w+)\s*:/g, '$1"$2":').replace(/,\s*([}\]])/g, '$1')];
    for (const t of tries) { try { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } catch (e) { /* дальше */ } }
    const o = {}; let m; const re = /["']?(\w+)["']?\s*[:=]\s*(?:"([^"]*)(?:"|$)|'([^']*)(?:'|$)|([^\s,"'{}\[\]]+))/g;
    while ((m = re.exec(body))) if (!(m[1] in o)) o[m[1]] = m[2] != null ? m[2] : m[3] != null ? m[3] : m[4];
    return o;
  }
  function question(it) {
    if (!it || typeof it !== 'object') return null;
    const q = text(it.q || it.question || it.text || it.title || it['вопрос'], 220);
    let ops = it.options || it.answers || it.variants || it.choices || it['варианты'];
    if (ops && !Array.isArray(ops) && typeof ops === 'object') ops = Object.keys(ops).sort().map((k) => ops[k]);
    if (!q || !Array.isArray(ops)) return null;
    let good = -1;
    const list = ops.map((o, i) => { if (o && typeof o === 'object') { if (o.correct === true || o.isCorrect === true) good = i; return text(o.text || o.label || o.value || o.answer, 90); } return text(typeof o === 'boolean' ? String(o) : o, 90); });
    let a = [it.answer, it.correct, it.correctIndex, it.correctAnswer, it.right, it.a].find((x) => x !== undefined && x !== null);
    if (good < 0 && a !== undefined) {
      const s = text(typeof a === 'number' ? String(a) : a, 90);
      const same = list.findIndex((o) => o && o.toLowerCase() === s.toLowerCase());
      if (typeof a !== 'number' && same >= 0) good = same;
      else if (/^\d+$/.test(s)) { good = +s; if (good === list.length) good--; }
      else if (/^[a-hа-г][).]?$/i.test(s)) { const c = s[0].toLowerCase(); good = 'abcdefgh'.indexOf(c); if (good < 0) good = 'абвг'.indexOf(c); }
      else if (/^[a-hа-г][).]\s/i.test(s)) good = list.findIndex((o) => o && s.toLowerCase().endsWith(o.toLowerCase()));
    }
    if (!(good >= 0 && good < list.length) || !list[good]) return null;
    const right = list[good]; const uniq = [];
    for (const o of list) if (o && !uniq.some((u) => u.toLowerCase() === o.toLowerCase())) uniq.push(o);
    if (uniq.length < 2) return null;
    let i = uniq.findIndex((u) => u.toLowerCase() === right.toLowerCase());
    if (i > 3) { uniq[3] = uniq[i]; i = 3; }
    return { q, options: uniq.slice(0, 4), answer: i };
  }
  const QDEF = {
    ru: [['Какой город — столица Казахстана?', 'Астана', 'Алматы', 'Шымкент', 'Караганда'], ['Какая планета самая большая в Солнечной системе?', 'Юпитер', 'Земля', 'Марс', 'Венера'], ['Сколько будет 7 × 8?', '56', '54', '64', '48'], ['Какой газ растения поглощают на свету?', 'Углекислый газ', 'Кислород', 'Азот', 'Гелий'], ['Какой океан самый большой?', 'Тихий', 'Атлантический', 'Индийский', 'Северный Ледовитый'], ['Сколько минут в трёх часах?', '180', '160', '200', '120'], ['Какая птица изображена на флаге Казахстана?', 'Степной орёл', 'Лебедь', 'Сокол', 'Журавль'], ['Сколько сторон у шестиугольника?', '6', '5', '8', '7']],
    kk: [['Қазақстанның астанасы қай қала?', 'Астана', 'Алматы', 'Шымкент', 'Қарағанды'], ['Күн жүйесіндегі ең үлкен планета қайсы?', 'Юпитер', 'Жер', 'Марс', 'Шолпан'], ['7 × 8 қанша болады?', '56', '54', '64', '48'], ['Өсімдіктер жарықта қай газды сіңіреді?', 'Көмірқышқыл газы', 'Оттегі', 'Азот', 'Гелий'], ['Ең үлкен мұхит қайсы?', 'Тынық мұхит', 'Атлант мұхиты', 'Үнді мұхиты', 'Солтүстік Мұзды мұхит'], ['Үш сағатта неше минут бар?', '180', '160', '200', '120'], ['Қазақстан туында қандай құс бейнеленген?', 'Қыран', 'Аққу', 'Тырна', 'Қарлығаш'], ['Алтыбұрыштың неше қабырғасы бар?', '6', '5', '8', '7']],
    en: [['What is the capital of Kazakhstan?', 'Astana', 'Almaty', 'Shymkent', 'Karaganda'], ['Which planet is the largest in the Solar System?', 'Jupiter', 'Earth', 'Mars', 'Venus'], ['What is 7 × 8?', '56', '54', '64', '48'], ['Which gas do plants take in when it is light?', 'Carbon dioxide', 'Oxygen', 'Nitrogen', 'Helium'], ['Which ocean is the largest?', 'Pacific', 'Atlantic', 'Indian', 'Arctic'], ['How many minutes are in three hours?', '180', '160', '200', '120'], ['Which bird is on the flag of Kazakhstan?', 'Steppe eagle', 'Swan', 'Falcon', 'Crane'], ['How many sides does a hexagon have?', '6', '5', '8', '7']],
  };
  const DEF = {
    race: { hero: 'car', enemy: 'car', world: 'city', color: '#ff3b30', title: { ru: 'Гонка по городу', kk: 'Қала жарысы', en: 'City Race' } },
    runner: { hero: 'girl', enemy: 'zombie', world: 'forest', color: '#ff7a1a', title: { ru: 'Беги вперёд', kk: 'Алға жүгір', en: 'Run Ahead' } },
    space: { hero: 'rocket', enemy: 'ufo', world: 'space', color: '#38a3ff', title: { ru: 'Звёздный полёт', kk: 'Жұлдызды сапар', en: 'Star Flight' } },
    arena: { hero: 'robot', enemy: 'zombie', world: 'desert', color: '#17c3c9', title: { ru: 'Арена героев', kk: 'Батырлар алаңы', en: 'Hero Arena' } },
    quiz: { hero: 'eagle', enemy: 'rock', world: 'snow', color: '#ffc81f', title: { ru: 'Викторина', kk: 'Викторина', en: 'Quiz Time' } },
  };
  function normalize(cfg) {
    let c = {};
    try {
      if (typeof cfg === 'string') cfg = parse(cfg);
      if (Array.isArray(cfg)) cfg = cfg[0];
      if (cfg && typeof cfg === 'object') { if (cfg.config && typeof cfg.config === 'object') cfg = Object.assign({}, cfg, cfg.config); if (cfg.game && typeof cfg.game === 'object') cfg = Object.assign({}, cfg, cfg.game); c = cfg; }
    } catch (e) { c = {}; }
    const get = (...ks) => { for (const k of ks) { try { if (c[k] !== undefined && c[k] !== null) return c[k]; } catch (e) { /* */ } } return undefined; };
    const safe = (fn, d) => { try { const v = fn(); return v === undefined || v === '' ? d : v; } catch (e) { return d; } };
    const rawT = safe(() => text(get('title', 'name', 'название'), 48), '');
    let qs = safe(() => { const l = get('questions', 'quiz', 'вопросы'); return (Array.isArray(l) ? l : []).slice(0, 30).map((q) => safe(() => question(q), null)).filter(Boolean); }, []);
    let kind = safe(() => word('kind', get('kind', 'type', 'genre')), '');
    if (!kind) kind = qs.length ? 'quiz' : safe(() => word('kind', rawT), '') || (safe(() => word('world', get('world')), '') === 'space' ? 'space' : safe(() => word('hero', get('hero')), '') === 'car' ? 'race' : 'runner');
    const D = DEF[kind];
    let lang = safe(() => String(get('lang', 'language') || '').toLowerCase(), '');
    lang = /^(kk|kz|каз|қаз|kaz)/.test(lang) ? 'kk' : /^(en|англ|ағыл)/.test(lang) ? 'en' : /^(ru|рус|орыс)/.test(lang) ? 'ru' : /[әғқңөұүһі]/i.test(rawT) ? 'kk' : 'ru';
    const pick = (t, d, ...ks) => safe(() => word(t, get(t, ...ks)), '') || d;
    const n = (a, b, d, ...ks) => safe(() => num(get(...ks), a, b, d), d);
    const world = pick('world', D.world, 'location', 'place', 'map');
    const pu = get('powerups', 'power_ups', 'powerUps', 'power-ups', 'bonuses');
    const out = {
      kind, title: rawT || D.title[lang], lang,
      hero: pick('hero', D.hero, 'player', 'character'), collect: pick('collect', 'coin', 'item', 'items', 'collectible'),
      enemy: pick('enemy', D.enemy, 'enemies', 'obstacle', 'obstacles'), world,
      time: pick('time', world === 'space' ? 'night' : 'day'), weather: pick('weather', 'clear'),
      color: safe(() => color(get('color', 'colour', 'accent'), D.color), D.color),
      speed: n(1, 5, 3, 'speed'), difficulty: n(1, 5, 2, 'difficulty', 'level'), lives: n(1, 5, 3, 'lives', 'hp'),
      goal: n(0, 1000000, 0, 'goal', 'target', 'win'),
      powerups: !(pu === false || pu === 0 || /^(false|off|no|0|нет|выкл|жоқ)$/i.test(String(pu))),
    };
    if (world === 'space' && out.weather !== 'clear') out.weather = 'clear';
    if (kind === 'quiz') {
      if (!qs.length) qs = QDEF[lang].map((r, i) => ({ q: r[0], options: [r[1 + (4 - i % 4) % 4], r[1 + (5 - i % 4) % 4], r[1 + (6 - i % 4) % 4], r[1 + (7 - i % 4) % 4]], answer: i % 4 }));
      out.questions = qs;
      if (out.goal > qs.length) out.goal = 0;
    }
    return out;
  }
  /* ---------- оформление страницы игры ---------- */
  const CSS = 'html,body{margin:0;height:100%;overflow:hidden;background:#070a12;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;overscroll-behavior:none}'
    + '*{box-sizing:border-box;touch-action:none}canvas{position:fixed;inset:0;width:100%;height:100%;display:block;outline:0}button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;padding:0}svg{display:block}'
    + '#boot{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;background:radial-gradient(circle at 50% 35%,#18264a,#070a12 70%);transition:opacity .5s}#boot b{font-size:24px;letter-spacing:-.02em}#boot i{width:44px;height:44px;border-radius:50%;border:4px solid #ffffff22;border-top-color:#fff;animation:sp .9s linear infinite}#boot.bad i{display:none}#boot span{color:#b9c3d8;max-width:320px;line-height:1.45}@keyframes sp{to{transform:rotate(360deg)}}'
    + '#ui{position:fixed;inset:0;z-index:5;pointer-events:none;padding:max(14px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left))}#ui button{pointer-events:auto}'
    + '.hud{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;transition:opacity .3s}.off{opacity:0!important;pointer-events:none!important;visibility:hidden}.off button{pointer-events:none!important}'
    + '.box{background:linear-gradient(180deg,#0c1326b8,#0a1020a0);border:1px solid #ffffff1f;border-radius:16px;padding:9px 14px;box-shadow:0 8px 26px #0005}'
    + '.sc{min-width:118px}.sc small{display:block;font-size:11px;font-weight:600;color:#c3cde2;letter-spacing:.02em}.sc b{display:block;font-size:28px;line-height:1.05;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.sc em{display:block;font-style:normal;font-size:11px;color:#9fabc5;margin-top:2px;font-variant-numeric:tabular-nums}'
    + '.lv{display:flex;gap:4px;margin-top:8px}.lv svg{width:21px;height:21px;color:#ff4d63;filter:drop-shadow(0 2px 3px #0008);transition:.3s}.lv svg.x{color:#ffffff38;transform:scale(.86)}'
    + '.mid{flex:1;max-width:320px;padding-top:4px;text-align:center}.gl{display:flex;align-items:center;justify-content:center;gap:8px;font-size:13px;font-weight:700;text-shadow:0 1px 4px #000a}.bar{height:8px;border-radius:9px;background:#0008;border:1px solid #ffffff2e;margin-top:6px;overflow:hidden}.bar i{display:block;height:100%;width:0;border-radius:9px;background:var(--a);transition:width .25s}'
    + '.rt{display:flex;gap:8px}.ic{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:#0b1222b8!important;border:1px solid #ffffff24!important}.ic svg{width:21px;height:21px}.ic:active{transform:scale(.94)}'
    + '.cb{position:absolute;left:14px;top:142px;font-weight:800;font-size:22px;text-shadow:0 2px 8px #000b;transform-origin:0 50%;transition:opacity .25s,transform .12s}.cb span{color:var(--al)}.pw{position:absolute;right:14px;top:76px;display:flex;flex-direction:column;gap:8px}.pw div{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--c) calc(var(--p)*1%),#0b1222c0 0);position:relative}.pw div:before{content:"";position:absolute;inset:4px;border-radius:50%;background:#0b1222}.pw svg{width:21px;height:21px;position:relative;color:var(--c)}'
    + '.act{position:absolute;right:max(18px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));width:82px;height:82px;border-radius:50%;background:conic-gradient(var(--a) calc(var(--p)*1%),#0b1222b0 0)!important;display:grid;place-items:center;box-shadow:0 8px 24px #0007}.act:before{content:"";position:absolute;inset:6px;border-radius:50%;background:#0d1528e8}.act svg{width:34px;height:34px;position:relative}.act.no svg{opacity:.4}.act:active{transform:scale(.94)}'
    + '.toast{position:absolute;left:0;right:0;top:23%;text-align:center;font-weight:800;font-size:clamp(24px,6vmin,42px);letter-spacing:-.02em;text-shadow:0 3px 14px #000a;opacity:0}.toast.on{animation:to 1.5s ease-out}@keyframes to{0%{opacity:0;transform:scale(.7)}14%{opacity:1;transform:scale(1.06)}25%{transform:scale(1)}75%{opacity:1}to{opacity:0;transform:translateY(-22px)}}'
    + '.fl{position:absolute;left:0;top:0;font-weight:800;font-size:20px;text-shadow:0 2px 6px #000c;opacity:0;white-space:nowrap}.hurt{position:fixed;inset:0;background:radial-gradient(circle,transparent 52%,#ff1f3d99);opacity:0;transition:opacity .5s}.joy{position:fixed;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:2px solid #ffffff55;background:#ffffff14;opacity:0;transition:opacity .2s}.joy i{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:#ffffffb8}'
    + '.scr{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;padding:max(26px,5vh) 20px max(26px,5vh);text-align:center;transition:opacity .3s;overflow:auto;pointer-events:auto}#start{justify-content:space-between;background:linear-gradient(180deg,#060a168a 0,#060a1612 30%,#060a1600 60%,#060a1699 100%)}#start h1{margin:0;font-size:clamp(32px,8.6vmin,74px);line-height:1.02;font-weight:850;letter-spacing:-.035em;text-shadow:0 4px 24px #0009;max-width:14em;overflow-wrap:anywhere;text-wrap:balance}#start p{margin:10px 0 0;color:#e3e9f7;font-size:clamp(14px,2.4vmin,18px);text-shadow:0 1px 6px #000b}'
    + '.go{pointer-events:auto;background:var(--a)!important;color:var(--at)!important;font-weight:800!important;font-size:20px!important;border-radius:18px;padding:16px 38px!important;display:inline-flex;align-items:center;justify-content:center;gap:12px;box-shadow:0 10px 30px #0008,inset 0 1px 0 #ffffff59;transition:transform .12s}.go:hover{transform:translateY(-2px)}.go:active{transform:scale(.97)}.go svg{width:20px;height:20px}.go:focus-visible,.ic:focus-visible,.op:focus-visible,.g2:focus-visible{outline:3px solid #fff;outline-offset:3px}'
    + '.hint{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:center;margin-top:18px;font-size:14px;color:#e6ebf8;text-shadow:0 1px 4px #000c}.hint span{display:inline-flex;align-items:center;gap:7px}.hint kbd{font:700 12px system-ui,sans-serif;min-width:27px;height:27px;padding:0 7px;border-radius:8px;display:inline-grid;place-items:center;background:#ffffff24;border:1px solid #ffffff3d;border-bottom-width:3px}.hint kbd svg,.hint svg{width:14px;height:14px}'
    + '#end,#pause{justify-content:center;background:#050914a6}.card{width:min(390px,100%);padding:28px 24px;border-radius:26px;background:linear-gradient(180deg,#17213df2,#0c1326f2);border:1px solid #ffffff26;box-shadow:0 30px 80px #000a}.card h2{margin:0;font-size:32px;letter-spacing:-.03em;font-weight:850}.card .big{font-size:58px;font-weight:850;letter-spacing:-.04em;line-height:1;margin:16px 0 4px;font-variant-numeric:tabular-nums}.card .sub{color:#b9c4dc;font-size:15px}.nb{display:inline-block;margin-top:12px;padding:6px 14px;border-radius:99px;background:var(--a);color:var(--at);font-weight:800;font-size:14px}.st{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 26px;margin:20px 0 22px}.st div{font-size:13px;color:#b9c4dc}.st b{display:block;font-size:21px;color:#fff;font-variant-numeric:tabular-nums}.card .go{width:100%;margin-top:4px}.g2{pointer-events:auto;margin-top:12px!important;padding:12px 20px!important;font-weight:700!important;color:#dbe3f5!important}'
    + '#quiz{position:absolute;left:0;right:0;bottom:0;padding:0 max(14px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));display:flex;flex-direction:column;align-items:center;pointer-events:none;transition:opacity .25s,transform .35s;max-height:72%}#quiz.go2{opacity:0;transform:translateY(24px)}.qc{pointer-events:auto;width:min(760px,100%);background:linear-gradient(180deg,#131c36ec,#0b1224f2);border:1px solid #ffffff26;border-radius:24px;padding:18px;box-shadow:0 24px 70px #0009;overflow:auto;touch-action:pan-y}.qh{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;font-weight:700;color:#b9c4dc}.qh .bar{flex:1;margin:0}.qt{font-size:clamp(18px,2.9vmin,25px);line-height:1.25;font-weight:750;letter-spacing:-.015em;margin:14px 2px 16px;text-align:left;overflow-wrap:anywhere}.ops{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:560px){.ops{grid-template-columns:1fr;gap:8px}.qt{margin:12px 2px}.sc{min-width:96px;padding:8px 12px}.sc b{font-size:24px}.ic{width:42px;height:42px}.card .big{font-size:50px}}'
    + '.op{min-height:54px;border-radius:15px;background:#ffffff14!important;border:1px solid #ffffff24!important;display:flex;align-items:center;gap:12px;padding:9px 13px!important;text-align:left;font-weight:650!important;font-size:16px!important;line-height:1.25;overflow-wrap:anywhere;transition:background .15s,opacity .2s}.op:hover{background:#ffffff24!important}.op i{font-style:normal;flex:none;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;background:#ffffff1f;font-size:14px;font-weight:800}.op i svg{width:17px;height:17px}.op.ok{background:#1fa95ce0!important;border-color:#6bf0a4!important}.op.no{background:#d5354ae0!important;border-color:#ff9aa8!important}.op.dim{opacity:.32}'
    + '.hl{display:flex;gap:8px;margin-top:12px}.hl button{display:flex;align-items:center;gap:7px;padding:8px 13px;border-radius:12px;background:#ffffff14;border:1px solid #ffffff22;font-size:13px;font-weight:700}.hl svg{width:16px;height:16px}.hl button:disabled{opacity:.3}'
    + '@media(max-height:460px){#start h1{font-size:30px}.hint{margin-top:10px}.go{padding:11px 30px!important}.card{padding:16px 20px}.card .big{font-size:40px;margin:8px 0 2px}.st{margin:10px 0}.act{width:66px;height:66px}.cb{top:118px}#quiz{max-height:80%}.op{min-height:42px}}@media(prefers-reduced-motion:reduce){.toast.on{animation-duration:1.5s}}';
  /* ==================================================================
     Игра. Эта функция целиком уходит в готовую страницу (через toString),
     поэтому пользуется только своими параметрами: THREE и готовый CFG.
     ================================================================== */
  function runtime(THREE, CFG) {
    'use strict';
    const PI = Math.PI, TAU = PI * 2, { Group, Mesh, Color, Vector3: V3, Matrix4, Object3D } = THREE;
    const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
    const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    let seed = 9173; const srnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
    const el = (id) => document.getElementById(id);
    const KIND = CFG.kind, WORLD = CFG.world, NIGHT = CFG.time === 'night', RAIN = CFG.weather === 'rain', SPACEW = WORLD === 'space', DIFF = CFG.difficulty;
    const TXT = {
      ru: { play: 'Играть', again: 'Сыграть ещё раз', score: 'Счёт', best: 'Рекорд', level: 'Уровень', win: 'Победа!', lose: 'Игра окончена', pause: 'Пауза', cont: 'Продолжить', restart: 'Начать заново', combo: 'Комбо', shield: 'Щит', magnet: 'Магнит', slow: 'Замедление', near: 'Впритирку!', nb: 'Новый рекорд', got: 'Собрано', max: 'Лучшее комбо', right: 'Верно!', wrong: 'Неверно', timeup: 'Время вышло', q: 'Вопрос', of: 'из', correct: 'Верных', goal: 'Цель', half: '50 на 50', plus: '+10 секунд', ready: 'Поехали!', boss: 'Осторожно, великан!', sound: 'Звук', steer: 'движение', nitro: 'нитро', brake: 'тормоз', jump: 'прыжок', slide: 'подкат', roll: 'кувырок', dash: 'рывок', auto: 'Огонь ведётся сам', tRace: 'Ведите пальцем влево и вправо', tRun: 'Смахивайте влево, вправо, вверх и вниз', tFly: 'Ведите пальцем, чтобы лететь', tArena: 'Ведите пальцем, чтобы идти', tQuiz: 'Выберите правильный ответ', kQuiz: 'выбрать ответ', about: { race: 'Обгоняй и не врезайся', runner: 'Беги, прыгай, собирай', space: 'Лети, стреляй, собирай', arena: 'Продержись против врагов', quiz: 'Проверь, что ты знаешь' } },
      kk: { play: 'Ойнау', again: 'Қайта ойнау', score: 'Ұпай', best: 'Рекорд', level: 'Деңгей', win: 'Жеңіс!', lose: 'Ойын бітті', pause: 'Үзіліс', cont: 'Жалғастыру', restart: 'Басынан бастау', combo: 'Комбо', shield: 'Қалқан', magnet: 'Магнит', slow: 'Баяулату', near: 'Сәл қалды!', nb: 'Жаңа рекорд', got: 'Жиналды', max: 'Үздік комбо', right: 'Дұрыс!', wrong: 'Қате', timeup: 'Уақыт бітті', q: 'Сұрақ', of: '/', correct: 'Дұрыс жауап', goal: 'Мақсат', half: '50 де 50', plus: '+10 секунд', ready: 'Кеттік!', boss: 'Абайла, алып келді!', sound: 'Дыбыс', steer: 'қозғалу', nitro: 'нитро', brake: 'тежеу', jump: 'секіру', slide: 'сырғу', roll: 'аударылу', dash: 'серпіліс', auto: 'Оқ өздігінен атылады', tRace: 'Саусақпен солға және оңға жүргізіңіз', tRun: 'Солға, оңға, жоғары, төмен сырғытыңыз', tFly: 'Ұшу үшін саусақпен жүргізіңіз', tArena: 'Жүру үшін саусақпен жүргізіңіз', tQuiz: 'Дұрыс жауапты таңдаңыз', kQuiz: 'жауап таңдау', about: { race: 'Басып оз, соқтығыспа', runner: 'Жүгір, секір, жина', space: 'Ұш, ат, жина', arena: 'Жауларға төтеп бер', quiz: 'Біліміңді тексер' } },
      en: { play: 'Play', again: 'Play again', score: 'Score', best: 'Best', level: 'Level', win: 'You win!', lose: 'Game over', pause: 'Paused', cont: 'Continue', restart: 'Start over', combo: 'Combo', shield: 'Shield', magnet: 'Magnet', slow: 'Slow motion', near: 'Close call!', nb: 'New best', got: 'Collected', max: 'Best combo', right: 'Correct!', wrong: 'Wrong', timeup: 'Time is up', q: 'Question', of: 'of', correct: 'Correct', goal: 'Goal', half: '50 / 50', plus: '+10 seconds', ready: 'Go!', boss: 'Watch out, a giant!', sound: 'Sound', steer: 'move', nitro: 'nitro', brake: 'brake', jump: 'jump', slide: 'slide', roll: 'roll', dash: 'dash', auto: 'Shooting is automatic', tRace: 'Drag left and right to steer', tRun: 'Swipe left, right, up and down', tFly: 'Drag to fly', tArena: 'Drag to move', tQuiz: 'Pick the right answer', kQuiz: 'pick an answer', about: { race: 'Overtake and do not crash', runner: 'Run, jump, collect', space: 'Fly, shoot, collect', arena: 'Hold out against the enemies', quiz: 'Test what you know' } },
    }[CFG.lang];
    const svg = (d, f) => '<svg viewBox="0 0 24 24" fill="' + (f ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="' + (f ? 0 : 2.2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
    const IC = {
      heart: svg('<path d="M12 21C5 15.6 2 12.2 2 8.4A5.4 5.4 0 0 1 7.4 3c1.900 0 3.600.9 4.600 2.400C13 3.900 14.700 3 16.600 3A5.400 5.400 0 0 1 22 8.400c0 3.800-3 7.200-10 12.600z"/>', 1),
      play: svg('<path d="M7 4.200v15.600c0 .9 1 1.400 1.700.9l11.600-7.800c.7-.4.7-1.400 0-1.800L8.700 3.300C8 2.800 7 3.300 7 4.200z"/>', 1),
      pause: svg('<rect x="6" y="4" width="4.200" height="16" rx="1.400"/><rect x="13.800" y="4" width="4.200" height="16" rx="1.400"/>', 1),
      son: svg('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" fill="currentColor"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.500a8 8 0 0 1 0 11"/>'),
      soff: svg('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" fill="currentColor"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>'),
      shield: svg('<path d="M12 2.500l8 3v6c0 5-3.400 8.600-8 10-4.600-1.400-8-5-8-10v-6z"/>', 1),
      magnet: svg('<path d="M5 3v9a7 7 0 0 0 14 0V3h-4.500v9a2.500 2.500 0 0 1-5 0V3zM5 7h4.500M14.500 7H19"/>'),
      slow: svg('<circle cx="12" cy="13" r="8"/><path d="M12 8.500V13l3 2M9.500 2.500h5"/>'),
      bolt: svg('<path d="M13.500 2L4.500 13.500h6L9.500 22l9.500-12h-6.300z"/>', 1),
      again: svg('<path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500"/>'),
      l: svg('<path d="M15 5l-7 7 7 7"/>'), r: svg('<path d="M9 5l7 7-7 7"/>'), u: svg('<path d="M5 15l7-7 7 7"/>'), d: svg('<path d="M5 9l7 7 7-7"/>'),
      ok: svg('<path d="M4.500 12.500l5 5 10-11"/>'), no: svg('<path d="M6 6l12 12M18 6L6 18"/>'), hand: svg('<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>'),
    };

    /* ---------- цвета мира ---------- */
    const TIMES = {
      day: { top: '#1c62c4', mid: '#5fa8ec', hor: '#cfe3f2', sun: '#fff0d2', si: 3.3, hs: '#c4deff', hg: '#8d8a70', hi: 1.15, dir: [-.5, .72, -.42], env: .75, cl: '#ffffff', cd: '#a9bcd2', night: 0 },
      sunset: { top: '#26306e', mid: '#b8557f', hor: '#ffb27a', sun: '#ffbe85', si: 3.3, hs: '#cdb4dc', hg: '#6f625e', hi: 1.15, dir: [.3, .27, -.92], env: .8, cl: '#ffc9a3', cd: '#7e4b78', night: .35 },
      night: { top: '#040818', mid: '#0b1738', hor: '#22365f', sun: '#a8c3ff', si: 1.15, hs: '#6483c4', hg: '#262c3c', hi: .75, dir: [-.38, .5, -.72], env: .9, cl: '#33456f', cd: '#0d1630', night: 1 },
    };
    const WD = {
      city: { g1: '#7f9a5e', g2: '#5e7d48', rock: '#6f7f97', haze: null, hill: 3, tint: null },
      desert: { g1: '#e0b277', g2: '#c98f55', rock: '#b8683f', hill: 9, tint: ['#e8b98a', .22] },
      snow: { g1: '#f1f6fc', g2: '#cfdeee', rock: '#7d90aa', hill: 13, tint: ['#dcebfa', .2] },
      forest: { g1: '#6da048', g2: '#466f33', rock: '#5f7a72', hill: 9, tint: null },
      space: { g1: '#3a3560', g2: '#241f45', rock: '#4b4580', hill: 0, tint: null },
      sea: { g1: '#e6cf9c', g2: '#c9ab74', rock: '#5f86a0', hill: 0, tint: ['#9adcf0', .14] },
      volcano: { g1: '#5a4a4e', g2: '#3a2f35', rock: '#5e4246', hill: 12, tint: ['#8a3524', .46] },
      candy: { g1: '#ffc4e0', g2: '#f79ac8', rock: '#c79bf2', hill: 9, tint: ['#ffb3e2', .4] },
    }[WORLD];
    const TM = TIMES[CFG.time], C = (h) => new Color(h);
    const PAL = { top: C(TM.top), mid: C(TM.mid), hor: C(TM.hor), sun: C(TM.sun), cl: C(TM.cl), cd: C(TM.cd) };
    if (WD.tint) { const t = C(WD.tint[0]).multiplyScalar(NIGHT ? .22 : 1); PAL.top.lerp(t, WD.tint[1] * .7); PAL.mid.lerp(t, WD.tint[1]); PAL.hor.lerp(t, WD.tint[1] * 1.1); PAL.cl.lerp(t, WD.tint[1] * .6); }
    if (WORLD === 'candy' && CFG.time === 'day') { PAL.top.set('#4f9dff'); PAL.mid.set('#a5cdff'); PAL.hor.set('#ffd3ec'); PAL.cl.set('#ffffff'); }
    let sunI = TM.si, hemiI = TM.hi, fogN = 55, fogF = 262, cover = .5, envI = TM.env;
    const grey = (k, c) => { const g = C(c); PAL.top.lerp(g, k); PAL.mid.lerp(g, k); PAL.hor.lerp(g, k * .85); PAL.cl.lerp(g, k * .6); };
    if (RAIN) { grey(.68, NIGHT ? '#141c2e' : CFG.time === 'sunset' ? '#7a6a78' : '#8795a6'); sunI *= .42; hemiI *= 1.05; fogN = 25; fogF = 215; cover = .2; }
    if (CFG.weather === 'snow') { grey(.5, NIGHT ? '#1a2540' : '#c2cedc'); sunI *= .6; fogN = 20; fogF = 200; cover = .28; }
    if (CFG.weather === 'fog') { grey(.7, NIGHT ? '#1c273c' : CFG.time === 'sunset' ? '#d9a58c' : '#c5d0da'); sunI *= .6; fogN = 6; fogF = 135; cover = .3; }
    if (SPACEW) { PAL.top.set('#03040f'); PAL.mid.set('#0a0a26'); PAL.hor.set('#1a1448'); fogN = 90; fogF = 290; sunI = 3; hemiI = .9; envI = 1; PAL.sun.set('#fff2dc'); }
    const LIT = NIGHT || SPACEW || (RAIN && CFG.time !== 'day') || CFG.time === 'sunset';
    const SMALL = Math.min(innerWidth, innerHeight) < 560 && (navigator.maxTouchPoints > 0 || innerWidth < 560); // телефон — меньше зелени и камней
    const ACC = C(CFG.color), accHex = ACC.getHex();
    const ACCL = ACC.clone().lerp(C('#ffffff'), .45), ACCD = ACC.clone().multiplyScalar(.45);
    const sunDir = new V3(...(SPACEW ? [-.45, .5, .35] : TM.dir)).normalize();

    /* ---------- рендер ---------- */
    const canvas = document.createElement('canvas'); canvas.tabIndex = 0; canvas.setAttribute('aria-label', CFG.title);
    let R;
    try { R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { window.__fail({ ru: 'Это устройство не показывает 3D-графику.', kk: 'Бұл құрылғы 3D-графиканы көрсетпейді.', en: 'This device cannot show 3D graphics.' }[CFG.lang]); return; }
    document.body.appendChild(canvas);
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = SPACEW ? 1.05 : NIGHT ? 1.2 : CFG.time === 'sunset' ? .92 : .84;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 1, .1, 900);
    scene.fog = new THREE.Fog(PAL.hor.clone(), fogN, fogF);
    const U = { bend: { value: new THREE.Vector2(0, 0) }, t: { value: 0 }, dist: { value: 0 }, px: { value: 1 } };
    const BEND = '\n{float bd=mvPosition.z*mvPosition.z;mvPosition.x+=uBend.x*bd;mvPosition.y-=uBend.y*bd;}\ngl_Position=projectionMatrix*mvPosition;\n';
    /* изгиб дороги и «свечение» цветом вершин — общие добавки к стандартным материалам */
    function bend(mat, glow) {
      mat.onBeforeCompile = (s) => {
        s.uniforms.uBend = U.bend; s.vertexShader = 'uniform vec2 uBend;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + BEND);
        if (glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*' + glow.toFixed(3) + ';');
      };
      mat.customProgramCacheKey = () => 'b' + (glow || 0); return mat;
    }
    const std = (o, glow) => bend(new THREE.MeshStandardMaterial(o), glow);
    const M = {
      std: std({ vertexColors: true, roughness: .78, metalness: 0 }, NIGHT ? .05 : .02),
      gloss: std({ vertexColors: true, roughness: .24, metalness: .45, envMapIntensity: 1.25 }, .04),
      item: std({ vertexColors: true, roughness: .22, metalness: .5, envMapIntensity: 1.3 }, .3),
      soft: std({ vertexColors: true, roughness: .4, transparent: true, opacity: .72, depthWrite: false }, .55),
      glow: bend(new THREE.MeshBasicMaterial({ vertexColors: true, color: new Color(2.3, 2.3, 2.3) })),
    };

    /* ---------- сборка моделей из простых форм в одну сетку ---------- */
    const _n = new V3(), _v = new V3(), _m = new Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new Color(), _c2 = new Color(), dummy = new Object3D();
    function crease(geo, deg) { // плавные нормали с острыми рёбрами
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, fn = [], map = new Map(), lim = Math.cos((deg || 40) * PI / 180), nor = new Float32Array(n * 3);
      const a = new V3(), b = new V3(), c = new V3(), key = (i) => Math.round(p.getX(i) * 500) + '_' + Math.round(p.getY(i) * 500) + '_' + Math.round(p.getZ(i) * 500);
      for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const f = b.clone().sub(a).cross(c.clone().sub(a)); const l = f.length() || 1; f.userLen = l; f.divideScalar(l); fn.push(f); for (let k = 0; k < 3; k++) { const q = key(i + k); (map.get(q) || map.set(q, []).get(q)).push(fn.length - 1); } }
      for (let i = 0; i < n; i++) { const f = fn[Math.floor(i / 3)]; a.set(0, 0, 0); for (const j of map.get(key(i))) if (fn[j].dot(f) > lim) a.addScaledVector(fn[j], fn[j].userLen); a.normalize(); nor.set([a.x, a.y, a.z], i * 3); }
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
    }
    const sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
    const cyl = (r1, r2, h, n = 16) => new THREE.CylinderGeometry(r1, r2, h, n);
    const cap = (r, l, n = 10) => new THREE.CapsuleGeometry(r, l, 5, n);
    const cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n);
    const tor = (r, t, n = 24, arc = TAU, m = 8) => new THREE.TorusGeometry(r, t, m, n, arc);
    const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
    const lathe = (pts, n = 20) => { if (pts[pts.length - 1][1] < pts[0][1]) pts = pts.slice().reverse(); return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), n); };
    function rbox(w, h, d, r = .05, s = 2) { // коробка со скруглёнными краями
      const n = 2 * s + 1, g = new THREE.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2];
      r = Math.min(r, H[0], H[1], H[2]);
      for (let i = 0; i < p.count; i++) {
        const o = [0, 0, 0], inn = [0, 0, 0];
        for (let k = 0; k < 3; k++) { const c = p.getComponent(i, k), id = Math.round((c + 1) / 2 * n); const v = id <= s ? -H[k] + r * (id / s) : H[k] - r * ((n - id) / s); inn[k] = clamp(v, -(H[k] - r), H[k] - r); o[k] = v - inn[k]; }
        const l = Math.hypot(o[0], o[1], o[2]) || 1;
        for (let k = 0; k < 3; k++) { p.setComponent(i, k, inn[k] + o[k] / l * r); N.setComponent(i, k, o[k] / l); }
      }
      return g;
    }
    function extr(fn, depth, bev = .03, seg = 2, deg = 35) { const s = new THREE.Shape(); fn(s); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: seg, curveSegments: 10 }); g.translate(0, 0, -depth / 2); return crease(g, deg); }
    const warp = (g, fn) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); fn(_v); p.setXYZ(i, _v.x, _v.y, _v.z); } return g; };
    const h3 = (x, y, z) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.55; return s - Math.floor(s); };
    const rockG = (r, d, k, s) => { const g = warp(ico(r, d), (v) => v.multiplyScalar(1 - k + 2 * k * h3(Math.round(v.x * 40 / r) + s, Math.round(v.y * 40 / r), Math.round(v.z * 40 / r)))); g.computeVertexNormals(); return g; };
    const blob = (r, s, k = .1) => warp(ico(r, 2), (v) => v.multiplyScalar(1 - k + 2 * k * h3(Math.round(v.x * 40 / r) + s, Math.round(v.y * 40 / r), Math.round(v.z * 40 / r))));
    class Kit {
      constructor() { this.p = {}; }
      a(layer, geo, col, pos, rot, scl) {
        (this.p[layer] || (this.p[layer] = [])).push([geo, col, pos || [0, 0, 0], rot || [0, 0, 0], scl == null ? [1, 1, 1] : Array.isArray(scl) ? scl : [scl, scl, scl]]); return this;
      }
      geos() {
        const out = {};
        for (const l in this.p) {
          let n = 0; for (const q of this.p[l]) n += (q[0].index || q[0].attributes.position).count;
          const P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3); let o = 0;
          for (const [g, col, pos, rot, scl] of this.p[l]) {
            const p = g.attributes.position, nn = g.attributes.normal, ix = g.index, cnt = (ix || p).count;
            dummy.position.set(...pos); dummy.rotation.set(...rot); dummy.scale.set(...scl); dummy.updateMatrix(); const m = dummy.matrix, nm = new THREE.Matrix3().getNormalMatrix(m);
            const two = Array.isArray(col); let y0 = 0, y1 = 1;
            if (two) { _c.set(col[1]); _c2.set(col[0]); y0 = 1e9; y1 = -1e9; for (let i = 0; i < p.count; i++) { const y = _v.fromBufferAttribute(p, i).applyMatrix4(m).y; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } else _c.set(col);
            for (let i = 0; i < cnt; i++) {
              const j = ix ? ix.getX(i) : i; _v.fromBufferAttribute(p, j).applyMatrix4(m); _n.fromBufferAttribute(nn, j).applyMatrix3(nm).normalize();
              P[o] = _v.x; P[o + 1] = _v.y; P[o + 2] = _v.z; N[o] = _n.x; N[o + 1] = _n.y; N[o + 2] = _n.z;
              const t = two ? (_v.y - y0) / (y1 - y0 || 1) : 0; K[o] = lerp(_c.r, _c2.r, t); K[o + 1] = lerp(_c.g, _c2.g, t); K[o + 2] = lerp(_c.b, _c2.b, t); if (!two) { K[o] = _c.r; K[o + 1] = _c.g; K[o + 2] = _c.b; } o += 3;
            }
          }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); out[l] = g;
        }
        return out;
      }
    }
    const cache = {}, K = (key, fn) => { if (!cache[key]) { const k = new Kit(); fn(k); cache[key] = k.geos(); } return cache[key]; };
    function mk(geos) { const g = new Group(); for (const l in geos) { const m = new Mesh(geos[l], M[l]); m.castShadow = l !== 'glow' && l !== 'soft'; m.receiveShadow = l === 'std' || l === 'gloss'; m.frustumCulled = false; g.add(m); } return g; }
    const part = (key, fn, parent, x = 0, y = 0, z = 0) => { const g = mk(K(key, fn)); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
    const at = (parent, x, y, z) => { const g = new Group(); g.position.set(x, y, z); parent.add(g); return g; };

    /* ---------- текстуры ---------- */
    const maxA = Math.min(8, R.capabilities.getMaxAnisotropy());
    function cv(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
    function tex(c, srgb, rx, ry) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxA; if (rx) t.repeat.set(rx, ry); return t; }
    const lat = []; for (let i = 0; i < 4096; i++) lat.push(srnd());
    function vn(x, y, p, s) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), g = (a, b) => lat[(((a % p + p) % p) * 57 + ((b % p + p) % p) * 131 + s * 977) & 4095]; return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v); }
    const fbm = (u, v, p, oct, s = 0) => { let a = .5, r = 0, t = 0; for (let i = 0; i < oct; i++) { r += a * vn(u * p, v * p, p, s + i); t += a; a *= .5; p *= 2; } return r / t; };
    function heightTile(n, fn) { const h = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = fn(x / n, y / n); return h; }
    function normalTex(h, n, k) { const c = cv(n, n, (g) => { const im = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (h[y * n + (x + n - 1) % n] - h[y * n + (x + 1) % n]) * k, dy = (h[((y + n - 1) % n) * n + x] - h[((y + 1) % n) * n + x]) * k, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4; im.data[i] = (dx / l * .5 + .5) * 255; im.data[i + 1] = (-dy / l * .5 + .5) * 255; im.data[i + 2] = (1 / l * .5 + .5) * 255; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }); return tex(c); }
    function grayTex(h, n, a, b) { return cv(n, n, (g) => { const im = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = clamp(lerp(a, b, h[i]), 0, 255); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }); }
    const glowTex = tex(cv(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(.6, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }));

    /* ---------- небо ---------- */
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { t: U.t, top: { value: PAL.top }, mid: { value: PAL.mid }, hor: { value: PAL.hor }, sunC: { value: PAL.sun }, cl: { value: PAL.cl }, cd: { value: PAL.cd }, sun: { value: sunDir }, cover: { value: cover }, night: { value: SPACEW ? 1 : TM.night }, space: { value: SPACEW ? 1 : 0 }, si: { value: RAIN || CFG.weather === 'fog' ? .12 : 1 }, neb: { value: ACC.clone().lerp(C('#7b3dff'), .55) } },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform float t,cover,night,space,si;uniform vec3 top,mid,hor,sunC,cl,cd,sun,neb;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*n(p);p=p*2.03+17.1;a*=.5;}return r;}
void main(){vec3 v=normalize(d);float y=v.y;
vec3 c=mix(hor,mid,smoothstep(0.,.3,y));c=mix(c,top,smoothstep(.2,.85,y));
float s=max(dot(v,sun),0.);
c+=sunC*(pow(s,7.)*.16+pow(s,70.)*.3)*si*mix(1.,.45,night);
float disc=smoothstep(.99935,.9996,s);if(night>.9)disc=smoothstep(.9990,.9993,s);
c+=sunC*disc*si*mix(14.,1.7,step(.9,night));
if(night>.2){vec2 q=vec2(atan(v.x,v.z)*42.,asin(clamp(v.y,-1.,1.))*42.);vec2 id=floor(q);float r=h(id);vec2 f=fract(q)-.5-(vec2(h(id+3.),h(id+7.))-.5)*.6;float st=smoothstep(.13*r,0.,length(f))*step(.72-space*.2,r)*(.6+.4*sin(t*2.+r*60.));c+=vec3(.8,.88,1.)*st*2.2*smoothstep(.02,.3,abs(y)+space)*(night-.15)*si;}
if(space>.5){vec2 q=v.xy*1.7+v.z*.6;float a=fb(q*1.6+3.),b=fb(q*2.3-a*1.5+9.);c+=neb*pow(b,3.6)*1.15+vec3(.03,.2,.36)*pow(a,4.)*1.5+vec3(.5,.16,.1)*pow(fb(q*1.2+30.),5.)*2.;}
else if(y>0.){vec2 q=v.xz/(y+.14)*1.15+vec2(t*.006,t*.003);float a=fb(q),k=smoothstep(cover,cover+.36,a);float l=clamp((a-fb(q+sun.xz*.22))*3.2+.55,0.,1.);vec3 cc=mix(cd,cl,l)+sunC*pow(s,9.)*.35*si*(1.-night);c=mix(c,cc,k*.86*smoothstep(.015,.2,y));}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    });
    const sky = new Mesh(sph(500, 40, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);
    const hdr = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float');
    (function env() {
      if (!hdr) return; // старые телефоны: без отражений и свечения
      const s = new THREE.Scene(), b = sky.clone(); b.renderOrder = -1; s.add(b);
      s.add(new Mesh(new THREE.CircleGeometry(400, 24).rotateX(-PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: SPACEW ? '#0b0a22' : C(WD.g2).multiplyScalar(NIGHT ? .06 : .4) })));
      if (LIT) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, m = new Mesh(new THREE.PlaneGeometry(srnd(3, 8), srnd(1, 6)), new THREE.MeshBasicMaterial({ side: 2, color: C(['#ffd9a0', '#8fd0ff', '#ff9a6b', '#ffffff', CFG.color][i % 5]).multiplyScalar(NIGHT ? 5 : 2.5) })); m.position.set(Math.cos(a) * 32, srnd(1, 15), Math.sin(a) * 32); m.lookAt(0, 2, 0); s.add(m); }
      const pm = new THREE.PMREMGenerator(R), tm = R.toneMapping; scene.environment = pm.fromScene(s, .015, .1, 900).texture; scene.environmentIntensity = envI; R.toneMapping = tm; pm.dispose();
    })();
    const sun = new THREE.DirectionalLight(PAL.sun, sunI); sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
    { const s = sun.shadow.camera, A = KIND === 'arena' ? 30 : 0; s.left = A ? -A : -30; s.right = A || 30; s.top = A || 42; s.bottom = -(A || 26); s.near = 1; s.far = 190; }
    scene.add(sun, sun.target);
    const placeSun = (x, z) => { sun.target.position.set(x, 0, z); sun.position.copy(sun.target.position).addScaledVector(sunDir, 95); };
    placeSun(0, KIND === 'arena' ? 0 : -18);
    scene.add(new THREE.HemisphereLight(WORLD === 'volcano' ? C(TM.hs).lerp(C('#ff9a70'), .35) : TM.hs, WORLD === 'snow' ? '#aebccc' : WORLD === 'volcano' ? '#8a4028' : TM.hg, hemiI * (WORLD === 'volcano' && NIGHT ? 1.5 : 1)));

    /* ---------- окружение ---------- */
    const WARM = ['#ffd58a', '#ffe9c4', '#bfe2ff', '#ffc46b', '#fff4dd'];
    let wallMat, wallMat2;
    function facade(style) { // стена с окнами: цвет, свет в окнах, шероховатость
      const N = 8, S = 512, c = S / N, r = []; for (let i = 0; i < 64; i++) r.push(srnd());
      const lit = (i, j) => r[(i * 13 + j * 29) & 63] < (NIGHT ? (style ? .34 : .44) : CFG.time === 'sunset' ? .24 : 0);
      const each = (g, fn) => { for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) fn(g, i, j, i * c, j * c, r[(i * 7 + j * 23) & 63]); };
      const win = style ? [2, 5, c - 4, c - 15] : [13, 12, c - 26, c - 22];
      const map = cv(S, S, (g) => { g.fillStyle = style ? '#8fa0b4' : '#e4dfd6'; g.fillRect(0, 0, S, S); if (!style) for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(60,50,40,' + rnd(.05) + ')'; g.fillRect(rnd(S), rnd(S), 3, 2); }
        each(g, (g, i, j, x, y, q) => { const [a, b, w, h] = win; if (!style) { g.fillStyle = '#00000022'; g.fillRect(x + a - 3, y + b - 3, w + 6, h + 8); g.fillStyle = '#f7f4ee'; g.fillRect(x + a - 3, y + b - 3, w + 6, h + 5); } const l = g.createLinearGradient(x, y + b, x, y + b + h); l.addColorStop(0, style ? '#7ba6cc' : '#5e7f9d'); l.addColorStop(.55, style ? '#3b5f86' : '#2c4157'); l.addColorStop(1, '#1d2c3e'); g.fillStyle = l; g.fillRect(x + a, y + b, w, h); g.fillStyle = 'rgba(255,255,255,' + (.05 + q * .16) + ')'; g.beginPath(); g.moveTo(x + a, y + b + h); g.lineTo(x + a + w * .6, y + b); g.lineTo(x + a + w, y + b); g.lineTo(x + a + w * .4, y + b + h); g.fill(); if (!style) { g.fillStyle = '#f7f4ee'; g.fillRect(x + c / 2 - 1.5, y + b, 3, h); } else { g.fillStyle = '#c9d4e0'; g.fillRect(x, y + c - 9, c, 4); } });
      });
      const em = cv(S, S, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); each(g, (g, i, j, x, y, q) => { if (!lit(i, j)) return; const [a, b, w, h] = win; g.fillStyle = style ? pick(['#cfe6ff', '#ffe7bd', '#a9d4ff']) : pick(WARM); g.globalAlpha = .55 + q * .45; g.fillRect(x + a, y + b, w, h); g.globalAlpha = .35; g.fillStyle = '#2b1c10'; if (q > .5) g.fillRect(x + a, y + b, w * .28, h); if (q < .3) g.fillRect(x + a + w * .5, y + b + h * .45, w * .3, h * .55); g.globalAlpha = 1; if (!style) { g.fillStyle = '#000'; g.fillRect(x + c / 2 - 1.5, y + b, 3, h); } }); });
      const ro = cv(S, S, (g) => { g.fillStyle = 'rgb(0,215,0)'; g.fillRect(0, 0, S, S); each(g, (g, i, j, x, y) => { g.fillStyle = 'rgb(0,28,120)'; g.fillRect(x + win[0], y + win[1], win[2], win[3]); }); });
      const rt = tex(ro);
      return std({ map: tex(map, 1), emissiveMap: tex(em, 1), emissive: '#ffffff', emissiveIntensity: NIGHT ? (style ? .95 : 1.25) : .9, roughnessMap: rt, metalnessMap: rt, roughness: 1, metalness: 1, envMapIntensity: 1.2 });
    }
    function wallBox(list, w, h, d, x, y, z) { // боковые грани с развёрткой «одно окно = 3 м»
      const f = [[-1, 1, 1, 1, w, 0, 1], [1, -1, -1, -1, w, 0, -1], [1, 1, 1, -1, d, 1, 0], [-1, -1, -1, 1, d, -1, 0]];
      for (const [x0, z0, x1, z1, len, nx, nz] of f) {
        const a = [x + x0 * w / 2, z + z0 * d / 2], b = [x + x1 * w / 2, z + z1 * d / 2], u = Math.max(1, Math.round(len / 3)) / 8, v0 = 0, v1 = Math.max(1, Math.round(h / 3.2)) / 8, o = Math.round(y / 3.2) / 8;
        const P = [[a[0], y, a[1], 0, v0], [b[0], y, b[1], u, v0], [b[0], y + h, b[1], u, v1], [a[0], y, a[1], 0, v0], [b[0], y + h, b[1], u, v1], [a[0], y + h, a[1], 0, v1]];
        for (const q of P) list.push(q[0], q[1], q[2], nx, 0, nz, q[3], q[4] + o);
      }
    }
    function wallGeo(l) { const n = l.length / 8, p = [], no = [], u = []; for (let i = 0; i < n; i++) { p.push(l[i * 8], l[i * 8 + 1], l[i * 8 + 2]); no.push(l[i * 8 + 3], l[i * 8 + 4], l[i * 8 + 5]); u.push(l[i * 8 + 6], l[i * 8 + 7]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; }
    function building(w, h, d, style, top, sign) {
      const l = [], k = new Kit(), roof = style ? '#77869a' : '#a79f95', H = h + 4;
      k.a('std', rbox(w + .5, 4, d + .5, .12, 1), ['#5a5f6b', '#33373f'], [0, 2, 0]);
      wallBox(l, w, h, d, 0, 4, 0); k.a('std', new THREE.BoxGeometry(w + .5, .7, d + .5), roof, [0, H + .2, 0]);
      let y = H + .5;
      if (top) { const h2 = h * .42; wallBox(l, w * .66, h2, d * .66, 0, H, 0); k.a('std', new THREE.BoxGeometry(w * .66 + .4, .6, d * .66 + .4), roof, [0, H + h2 + .2, 0]); y = H + h2 + .5; k.a('gloss', cyl(.09, .16, 9, 6), '#8b97a8', [0, y + 4.5, 0]); k.a('glow', sph(.32, 8, 6), '#ff2a2a', [0, y + 9, 0]); }
      for (let i = 0; i < 3; i++) k.a('std', new THREE.BoxGeometry(1.8, 1.3, 1.6), '#8f969f', [srnd(-w, w) * .22, y + .5, srnd(-d, d) * .22]);
      const g = LIT ? 1 : .32, sc = (c) => C(c).multiplyScalar(g);
      for (const s of [-1, 1]) { // витрины и вывески к дороге и к зрителю
        k.a('glow', new THREE.PlaneGeometry(d * .82, 2.1), sc('#ffcf8a').multiplyScalar(.42), [s * (w / 2 + .27), 1.7, 0], [0, s * PI / 2, 0]);
        k.a('glow', rbox(.18, .75, d * .6, .08, 1), sc(sign), [s * (w / 2 + .4), 3.6, 0]);
        for (let i = -2; i <= 2; i++) k.a('std', new THREE.BoxGeometry(.2, 2.3, .16), '#2b2f38', [s * (w / 2 + .3), 1.7, i * d * .2]);
      }
      k.a('glow', new THREE.PlaneGeometry(w * .8, 2.1), sc('#ffd9a0').multiplyScalar(.4), [0, 1.7, d / 2 + .27]);
      if (LIT && !style) k.a('glow', rbox(.7, h * .4, .3, .1, 1), sc(sign).multiplyScalar(.8), [w / 2 - .2, h * .55, d / 2 + .4]);
      const o = k.geos(); o[style ? 'wall2' : 'wall'] = wallGeo(l); return o;
    }
    const foliage = (k, x, y, z, r, a, b, s) => k.a('std', blob(r, s), [a, b], [x, y, z], [0, s, 0], [1, .86, 1]);
    const P = {
      tree: () => { const k = new Kit(), A = CFG.weather === 'snow' ? '#dfe9f0' : '#8cc45a', B = '#2f5b2a'; k.a('std', cyl(.16, .3, 2.6, 8), '#6b4a30', [0, 1.3, 0]); [[0, 4.300, 0, 1.6], [1, 3.500, .3, 1.200], [-.95, 3.600, -.2, 1.250], [.1, 3.400, 1, 1.150], [-.1, 3.500, -1, 1.150], [.3, 5.300, .1, 1]].forEach((p, i) => foliage(k, p[0], p[1], p[2], p[3], A, B, i)); return k.geos(); },
      pine: () => { const k = new Kit(), sn = WORLD === 'snow' || CFG.weather === 'snow'; k.a('std', cyl(.14, .26, 1.6, 7), '#5c402b', [0, .8, 0]); for (let i = 0; i < 5; i++) { const r = 2.05 - i * .37, g = warp(cone(r, 2, 14), (v) => { if (v.y < 0) { const a = Math.atan2(v.z, v.x), q = 1 + .13 * Math.sin(a * 7 + i); v.x *= q; v.z *= q; v.y -= .12 * Math.sin(a * 7 + i); } }); g.computeVertexNormals(); k.a('std', g, sn ? ['#ffffff', '#5d8f7c'] : ['#5d9a48', '#1f4526'], [0, 1.9 + i * 1.15, 0], [0, i * .9, 0]); } return k.geos(); },
      bush: () => { const k = new Kit(); [[0, .5, 0, .8], [.7, .38, .2, .6], [-.6, .4, -.1, .62]].forEach((p, i) => foliage(k, ...p, '#86bd52', '#345c2a', i + 9)); return k.geos(); },
      grass: () => { const k = new Kit(), g = new THREE.BufferGeometry(), p = [], n = []; for (let i = 0; i < 9; i++) { const a = srnd(0, TAU), x = srnd(-.35, .35), z = srnd(-.35, .35), h = srnd(.35, .75), w = .06, dx = Math.cos(a) * w, dz = Math.sin(a) * w, bx = srnd(-.16, .16); p.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + bx, h, z, x + dx, 0, z + dz, x - dx, 0, z - dz, x + bx, h, z); for (let j = 0; j < 6; j++) n.push(0, 1, 0); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); k.a('std', g, [WORLD === 'desert' ? '#e6c489' : '#a9d468', WORLD === 'desert' ? '#a57b45' : '#4a7a35']); return k.geos(); },
      flower: () => { const k = new Kit(); for (let i = 0; i < 5; i++) { const x = srnd(-.7, .7), z = srnd(-.7, .7), h = srnd(.3, .55); k.a('std', cyl(.02, .02, h, 4), '#4f8a3a', [x, h / 2, z]); k.a('std', sph(.1, 8, 6), pick(['#ff4f5e', '#ffd24a', '#ffffff', '#c86bff']), [x, h, z], null, [1, .6, 1]); } return k.geos(); },
      rock: () => { const k = new Kit(), c = { snow: ['#f4f9ff', '#76869a'], desert: ['#d79a62', '#8a5434'], volcano: ['#54464a', '#1c1619'], candy: ['#fff0fa', '#d583c8'] }[WORLD] || ['#a3a79d', '#565b57']; k.a('std', rockG(1.1, 1, .2, 3), c, [0, .4, 0], [0, 0, 0], [1.2, .85, 1]); k.a('std', rockG(.6, 1, .2, 5), c, [1.1, .2, .4]); return k.geos(); },
      cactus: () => { const k = new Kit(), A = ['#7fb25a', '#3d6b38']; k.a('std', cap(.34, 2.6, 12), A, [0, 1.6, 0]); for (const s of [-1, 1]) { k.a('std', tor(.55, .22, 8, PI / 2, 8), A, [s * .32, 1.7 + s * .3, 0], [0, s > 0 ? 0 : PI, -PI / 2]); k.a('std', cap(.22, .8, 10), A, [s * .87, 2.2 + s * .3, 0]); } k.a('std', sph(.16, 8, 6), '#ff5b8a', [0, 3.300, 0]); return k.geos(); },
      mesa: () => { const k = new Kit(); let y = 0; for (let i = 0; i < 6; i++) { const r = 11 - i * .9 - (i > 1 ? 1.6 : 0), h = i % 2 ? 2.6 : 3.8, g = warp(cyl(r * .95, r, h, 18), (v) => { const a = Math.atan2(v.z, v.x), q = 1 + .12 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 7 + i * .3); if (Math.hypot(v.x, v.z) > 1) { v.x *= q; v.z *= q; } }); k.a('std', crease(g, 25), i % 2 ? ['#e8b583', '#c98a57'] : ['#bd6a40', '#96492c'], [0, y + h / 2, 0]); y += h - .1; } return k.geos(); },
      palm: () => { const k = new Kit(); for (let i = 0; i < 6; i++) k.a('std', cyl(.17 - i * .012, .21 - i * .012, .95, 8), i % 2 ? '#9a7650' : '#80603e', [Math.sin(i * .22) * .5 * i * .3, .45 + i * .85, 0], [0, 0, -i * .07]); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, g = warp(new THREE.BoxGeometry(2.7, .05, .62, 7, 1, 2), (v) => { const t = (v.x + 1.35) / 2.7; v.z *= Math.sin(Math.min(1, t * 1.15 + .12) * PI) * .95 + .05; v.y += .5 * Math.sin(t * PI * .7) - t * t * 1.45 - Math.abs(v.z) * .5; v.x += 1.35; }); g.computeVertexNormals(); k.a('std', g, ['#8ccf55', '#2f7a36'], [.62, 5.2, 0], [0, a, 0]); } for (let i = 0; i < 3; i++) k.a('std', sph(.17, 8, 6), '#6b4426', [.62 + Math.cos(i * 2.1) * .25, 5, Math.sin(i * 2.1) * .25]); return k; },
      isle: () => { const k = P.palm(), g = warp(sph(6, 22, 12), (v) => { const a = Math.atan2(v.z, v.x), q = 1 + .16 * Math.sin(a * 3) + .07 * Math.sin(a * 5 + 1); v.x *= q; v.z *= q; v.y = Math.max(-1, v.y) * .2; }); g.computeVertexNormals(); k.a('std', g, ['#f0dba8', '#d3b57e'], [0, -.75, 0]); foliage(k, 2.6, .6, 1.4, .9, '#8cc45a', '#3a6b2e', 3); foliage(k, -2.3, .6, -1.3, 1.1, '#8cc45a', '#3a6b2e', 4); k.a('std', rockG(.9, 1, .2, 5), ['#b5ada0', '#6b665f'], [-3.2, .4, 1.7]); return k.geos(); },
      boat: () => { const k = new Kit(); k.a('std', extr((s) => { s.moveTo(-2.4, 1); s.lineTo(2.9, 1.1); s.quadraticCurveTo(2.2, -.1, 1.2, -.2); s.lineTo(-2, -.2); s.closePath(); }, 1.1, .16), ['#ffffff', '#c23b3b']); k.a('std', cyl(.06, .08, 6, 8), '#7d5b3c', [.2, 4, 0]); const sl = (x0, x1, h, c, z) => k.a('std', extr((s) => { s.moveTo(x0, 1.6); s.quadraticCurveTo((x0 + x1) / 2, 1.3, x1, 1.6); s.lineTo(x0, h); }, .05, 0), c, [0, 0, z]); sl(.05, -2.1, 6.7, '#fff6e6', .04); sl(.4, 2.3, 6, CFG.color, -.04); return k.geos(); },
      crystal: () => { const k = new Kit(), cs = WORLD === 'volcano' ? ['#ff9a3a', '#ff3d1a'] : [ '#8fe3ff', '#7a5cff']; [[0, 0, 0, 1, 3.4], [.7, .25, .2, .62, 2.2], [-.6, -.3, .3, .55, 1.9], [.1, .1, -.7, .5, 1.6]].forEach((q, i) => { const g = new THREE.CylinderGeometry(q[3] * .55, q[3] * .42, q[4], 6); warp(g, (v) => { if (v.y > 0 && Math.hypot(v.x, v.z) < .01) v.y += q[3] * .9; }); g.computeVertexNormals(); k.a('item', crease(g, 12), i % 2 ? [cs[1], C(cs[1]).multiplyScalar(.35)] : [cs[0], cs[1]], [q[0], q[4] / 2, q[2]], [q[2] * .5, i, -q[1]]); }); return k.geos(); },
      aster: () => { const k = new Kit(); k.a('std', rockG(1.6, 2, .13, 2), ['#8b7fa8', '#3a3354'], [0, 0, 0], [0, 0, 0], [1.2, .9, 1]); return k.geos(); },
      gate: () => { const k = new Kit(); k.a('gloss', tor(11.5, .42, 48, TAU, 8), '#4a5270', [0, 3, 0]); k.a('glow', tor(11.05, .13, 48, TAU, 6), ACC, [0, 3, 0]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.a('gloss', rbox(1.5, 1.8, 1.4, .2, 1), '#7d88ad', [Math.cos(a) * 11.6, 3 + Math.sin(a) * 11.6, 0], [0, 0, a]); k.a('glow', rbox(.25, .8, 1.5, .05, 1), '#8fe3ff', [Math.cos(a) * 11.6, 3 + Math.sin(a) * 11.6, 0], [0, 0, a]); } return k.geos(); },
      spire: () => { const k = new Kit(); [[0, 0, 1.6, 9], [1.9, .6, 1.1, 5.5], [-1.5, 1, 1.2, 6.5]].forEach((q, i) => { const g = warp(cone(q[2], q[3], 7), (v) => { const s = .82 + .4 * h3(Math.round(v.x * 9), Math.round(v.y * 4), Math.round(v.z * 9) + i); v.x *= s; v.z *= s; }); g.computeVertexNormals(); k.a('std', crease(g, 20), ['#5b4a4f', '#1b1417'], [q[0], q[3] / 2 - .5, q[1]], [srnd(-.1, .1), i, srnd(-.12, .12)]); }); k.a('glow', new THREE.CircleGeometry(2.6, 16).rotateX(-PI / 2), C('#ff5a12').multiplyScalar(.75), [2.6, .12, 2.2], null, [1.3, 1, .8]); return k.geos(); },
      dead: () => { const k = new Kit(), A = '#2a1f22'; k.a('std', cyl(.1, .3, 3.2, 7), A, [0, 1.6, 0], [0, 0, .08]); [[.6, 2.7, .9], [-.6, 2.3, -.8], [.35, 3.4, .5], [-.3, 3.3, -.5]].forEach((q) => k.a('std', cyl(.04, .1, 1.5, 5), A, [q[0], q[1], 0], [.2, q[2], -q[2]])); return k.geos(); },
      lolly: () => { const k = new Kit(), a = pick(['#ff4f8b', '#7a5cff', '#22c3a6']); k.a('std', cyl(.13, .13, 4.6, 10), '#ffffff', [0, 2.3, 0]); k.a('gloss', sph(1.5, 24, 16), '#ffffff', [0, 5.3, 0], null, [1, 1, .38]); for (let i = 0; i < 3; i++) k.a('gloss', tor(.36 + i * .42, .16, 26, TAU, 8), i % 2 ? '#ffd24a' : a, [0, 5.3, 0], null, [1, 1, 3.4 - i * .55]); return k.geos(); },
      cane: () => { const k = new Kit(); for (let i = 0; i < 9; i++) k.a('gloss', cyl(.27, .27, .5, 12), i % 2 ? '#ffffff' : '#f0304e', [0, .25 + i * .5, 0]); for (let i = 0; i < 7; i++) k.a('gloss', tor(.9, .27, 4, PI / 7 + .02, 12), i % 2 ? '#f0304e' : '#ffffff', [.9, 4.5, 0], [0, 0, i * PI / 7]); return k.geos(); },
      gum: () => { const k = new Kit(), c = pick([['#ffe27a', '#f08c1f'], ['#a9f0c8', '#1f9f78'], ['#d6b0ff', '#7a3fd0']]); k.a('gloss', lathe([[0, 2.3], [.7, 2.2], [1.15, 1.7], [1.5, .6], [1.6, .1], [1.4, 0], [0, 0]], 22), c); for (let i = 0; i < 26; i++) { const a = srnd(0, TAU), y = srnd(.3, 2); k.a('std', new THREE.BoxGeometry(.1, .1, .1), '#ffffff', [Math.cos(a) * (1.6 - y * .28), y, Math.sin(a) * (1.6 - y * .28)], [a, y, 0]); } return k.geos(); },
      cake: () => { const k = new Kit(); k.a('std', cyl(2.2, 1.7, 2, 24), ['#f2b56b', '#b8743a'], [0, 1, 0]); for (let i = 0; i < 4; i++) k.a('std', tor(1.75 - i * .45, .55, 24, TAU, 10), i % 2 ? '#fff0f8' : '#ff9fd0', [0, 2.2 + i * .6, 0], [PI / 2, 0, 0]); k.a('gloss', sph(.5, 14, 10), '#e8213f', [0, 4.7, 0]); return k.geos(); },
      lamp: () => { const k = new Kit(); k.a('gloss', cyl(.08, .13, 6.6, 8), '#4b5463', [0, 3.3, 0]); k.a('gloss', cyl(.055, .06, 2.4, 6), '#4b5463', [-1.05, 6.7, 0], [0, 0, PI / 2 - .12]); k.a('gloss', rbox(1, .16, .34, .06, 1), '#3b4350', [-2.2, 6.82, 0]); k.a('glow', rbox(.8, .06, .26, .02, 1), LIT ? '#ffe0a8' : '#8a8f96', [-2.2, 6.72, 0]); const o = k.geos(); if (LIT) o.pool = 1; return o; },
      rail: () => { const k = new Kit(); k.a('gloss', rbox(.1, .32, 15, .04, 1), '#b9c2cf', [0, .72, 0]); for (let i = -2; i <= 2; i++) { k.a('std', new THREE.BoxGeometry(.12, .9, .16), '#7b8592', [.1, .4, i * 3]); k.a('glow', new THREE.BoxGeometry(.05, .1, .12), LIT ? ACC : '#c23a3a', [-.08, .72, i * 3]); } return k.geos(); },
      pylon: () => { const k = new Kit(); k.a('std', rbox(1.2, 26, 1.6, .2, 1), ['#ffffff', '#a8b4c2'], [.9, 11, 0]); for (let i = 1; i < 7; i++) for (const s of [-1, 1]) { const h = 23 - i * 1.2, L = Math.hypot(i * 4.2, h); k.a('std', cyl(.05, .05, L, 4), '#e8edf3', [.4, 1 + h / 2, s * i * 2.1], [s * -Math.atan2(i * 4.2, h), 0, 0]); } k.a('glow', sph(.35, 8, 6), '#ff3a3a', [.9, 24.4, 0]); return k.geos(); },
      cabin: () => { const k = new Kit(); k.a('std', new THREE.BoxGeometry(5, 3, 4.4), ['#a9744a', '#6d4427'], [0, 1.5, 0]); for (let i = 0; i < 6; i++) k.a('std', cyl(.26, .26, 5.4, 8), '#8f5f3a', [0, .3 + i * .5, 2.2], [0, 0, PI / 2]); k.a('std', extr((s) => { s.moveTo(-3.200, 0); s.lineTo(0, 2.6); s.lineTo(3.200, 0); }, 5.8, .12), '#ffffff', [0, 3, 0], [0, 0, 0]); k.a('std', new THREE.BoxGeometry(.8, 2, .8), '#7d6a62', [1.5, 5, -1]); for (const x of [-1.5, 1.5]) k.a('glow', new THREE.PlaneGeometry(1, 1), C('#ffc66b').multiplyScalar(LIT ? .9 : .35), [x, 1.8, 2.48]); for (const s of [-1, 1]) k.a('glow', new THREE.PlaneGeometry(1.2, 1), C('#ffc66b').multiplyScalar(LIT ? .9 : .35), [s * 2.52, 1.7, 0], [0, s * PI / 2, 0]); k.a('std', new THREE.BoxGeometry(1, 2, .1), '#5a3620', [0, 1, 2.46]); return k.geos(); },
      board: () => { const k = new Kit(); k.a('gloss', cyl(.2, .26, 6, 8), '#4b5463', [0, 3, 0]); k.a('std', rbox(8.4, 4.4, .4, .1, 1), '#22262f', [0, 7.6, 0]); const o = k.geos(); o.sign = new THREE.PlaneGeometry(8, 4).translate(0, 7.6, .23); return o; },
    };
    /* что стоит вдоль дороги: n — штук на участок 60 м, x — расстояние от края, s — размер */
    const B3 = () => [building(13, 26, 12, 0, 0, '#ff4f7a'), building(12, 46, 12, 1, 1, '#38c6ff'), building(14, 18, 12, 0, 0, '#ffb02e'), building(12, 34, 12, 1, 0, '#7dff9a')];
    function propList(ring) {
      const G = (f, n, x0, x1, s0 = .8, s1 = 1.3, o) => Object.assign({ g: f(), n: SMALL && n > 5 && !(o && o.step) ? n * .62 : n, x0, x1, s0, s1 }, o);
      const L = {
        city: () => [...B3().map((g, i) => ({ g, build: i, tall: 1 })), G(P.lamp, 4, .9, .9, 1, 1, { step: 1 }), G(P.tree, 5, 2.6, 3.4, .8, 1.1, { off: 1 }), G(P.board, .5, 2.2, 2.4, .58, .58, { face: 1, tall: 1 })],
        desert: () => [G(P.cactus, 5, 3, 40, .8, 1.6), G(P.rock, 8, 2, 50, .5, 2), G(P.mesa, 1.4, 55, 110, .9, 2, { tall: 1 }), G(P.grass, 26, 1, 24, 1, 1.8), G(P.board, .34, 6, 8, 1, 1, { face: 1, tall: 1 })],
        snow: () => [G(P.pine, 26, 4, 70, .8, 1.9, { tall: 1 }), G(P.rock, 6, 2, 40, .5, 1.5), G(P.cabin, 1, 13, 26, 1, 1.2, { turn: 1, tall: 1 }), G(P.lamp, 2, .9, .9, .8, .8, { step: 1 })],
        forest: () => [G(P.pine, 17, 9, 75, .9, 1.9, { tall: 1 }), G(P.tree, 15, 4, 50, .9, 1.7, { tall: 1 }), G(P.bush, 12, 2, 24, .7, 1.4), G(P.grass, 70, .4, 16, .9, 1.8), G(P.flower, 14, .8, 12, .9, 1.5), G(P.rock, 4, 2, 24, .4, 1)],
        space: () => [G(P.crystal, 4, 3, 24, 1, 2.6, { float: [-9, 2] }), G(P.aster, 12, KIND === 'space' ? 13 : 10, 80, .5, 4.2, { float: [-28, 34], spin: 1 }), ...(ring ? [] : [G(P.gate, .5, 0, 0, 1, 1, { center: 1 })])],
        sea: () => [G(P.isle, 1.4, 22, 100, 1, 1.9, { sea: 1 }), G(P.boat, 1.2, 14, 80, .9, 1.4, { sea: 1, turn: 1 }), ...(ring ? [] : KIND === 'space' ? [] : [G(P.rail, 4, 0, 0, 1, 1, { step: 1 }), G(P.lamp, 2, .6, .6, 1, 1, { step: 1 }), G(P.pylon, 1, .4, .4, 1, 1, { step: 1, tall: 1 })])],
        volcano: () => [G(P.spire, 9, 5, 60, .6, 1.9, { tall: 1 }), G(P.dead, 5, 2, 30, .8, 1.5), G(P.rock, 9, 1.5, 40, .4, 1.8), G(P.crystal, 4, 3, 26, .5, 1.1)],
        candy: () => [G(P.lolly, 6, 3, 36, .8, 1.7, { tall: 1, turn: 1 }), G(P.cane, 5, 2, 24, .8, 1.5), G(P.gum, 6, 3, 50, .7, 2.2), G(P.cake, 2.5, 10, 50, 1, 2.4, { tall: 1 })],
      }[WORLD]();
      if (KIND === 'race' && !ring && !['city', 'sea', 'space'].includes(WORLD)) { L.push(G(P.rail, 4, 0, 0, 1, 1, { step: 1 })); if (WORLD !== 'snow' && LIT) L.push(G(P.lamp, 2, .7, .7, 1, 1, { step: 1 })); }
      if (KIND === 'space') L.forEach((p) => { if (p.tall && p.x0 < 12) { p.x0 += 8; p.x1 += 8; } });
      return L;
    }
    const poolMat = bend(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: C('#ffc987').multiplyScalar(RAIN ? .34 : .4) }));
    const poolGeo = new THREE.PlaneGeometry(RAIN ? 7 : 11, RAIN ? 24 : 13).rotateX(-PI / 2).translate(-2.6, .06, RAIN ? 5 : 0);
    const streakMat = bend(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new Color(.42, .42, .42) })), streakGeo = new THREE.PlaneGeometry(2.4, 15).rotateX(-PI / 2);
    const redMat = bend(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: C('#ff2a22').multiplyScalar(NIGHT ? (RAIN ? .7 : .4) : .25) })), redGeo = new THREE.PlaneGeometry(2.8, RAIN ? 9 : 5).rotateX(-PI / 2).translate(0, .07, RAIN ? 6 : 4);
    let signMat = null;
    function signTex() { return cv(512, 256, (g) => { const l = g.createLinearGradient(0, 0, 512, 256); l.addColorStop(0, CFG.color); l.addColorStop(1, '#' + ACCD.getHexString()); g.fillStyle = l; g.fillRect(0, 0, 512, 256); g.globalAlpha = .16; g.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(470, 30, 40 + i * 44, 0, TAU); g.lineWidth = 10; g.strokeStyle = '#fff'; g.stroke(); } g.globalAlpha = 1; g.fillStyle = lum > .6 ? '#141821' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const ws = CFG.title.split(' '), ls = []; let c = ''; for (const w of ws) { if ((c + ' ' + w).length > 14 && c) { ls.push(c); c = w; } else c = c ? c + ' ' + w : w; } ls.push(c); const n = Math.min(3, ls.length), fs = Math.min(76, 210 / n, 820 / Math.max(...ls.map((x) => x.length))); g.font = '800 ' + fs + 'px system-ui,Arial,sans-serif'; for (let i = 0; i < n; i++) g.fillText(ls[i], 256, 128 + (i - (n - 1) / 2) * fs * 1.1, 480); }); }
    const lum = ACC.r * .2126 + ACC.g * .7152 + ACC.b * .0722 > .36 ? 1 : 0;
    function matFor(l) { if (l === 'wall') return wallMat || (wallMat = facade(0)); if (l === 'wall2') return wallMat2 || (wallMat2 = facade(1)); if (l === 'pool') return poolMat; if (l === 'sign') return signMat || (signMat = std({ map: tex(signTex(), 1), emissiveMap: tex(signTex(), 1), emissive: '#fff', emissiveIntensity: LIT ? .9 : .12, roughness: .5 })); return M[l]; }
    function instances(prop, mats, parent) {
      if (!mats.length) return;
      const tint = mats.map(() => srnd(.82, 1.1)), hue = prop.build != null ? mats.map(() => C(pick(['#ffffff', '#ffe9d2', '#e2ecff', '#ffd9c4', '#e9ffe9'])).multiplyScalar(srnd(.75, 1))) : null;
      for (const l in prop.g) {
        const im = new THREE.InstancedMesh(l === 'pool' ? poolGeo : prop.g[l], matFor(l), mats.length);
        mats.forEach((m, i) => { im.setMatrixAt(i, m); if (l === 'std') im.setColorAt(i, _c.setScalar(tint[i])); if (hue && l[0] === 'w') im.setColorAt(i, hue[i]); });
        im.castShadow = !['pool', 'glow', 'sign'].includes(l) && prop.g.pool !== 0; im.receiveShadow = l === 'std'; if (l === 'pool') im.renderOrder = 2; parent.add(im);
      }
    }
    const LEN = 60, NCH = 6, LOOP = LEN * NCH;
    const terrA = WD.hill, hill = (x, z, w0) => { const a = Math.abs(x), e = smooth((a - w0 - 4) / 34), k = z / LOOP * TAU; return terrA * e * (.55 + .45 * Math.sin(k * 3 + x * .045) * Math.cos(x * .06 + k * 2)) + terrA * .9 * e * smooth((a - 55) / 70) * (1 + .5 * Math.sin(k * 5 + x * .02)); };
    let groundMat = null, HW = 0;
    function ground() {
      if (groundMat) return groundMat;
      const n = 256, h = heightTile(n, (u, v) => WORLD === 'desert' ? .55 * fbm(u, v, 4, 4) + .45 * (.5 + .5 * Math.sin((v * 9 + fbm(u, v, 3, 3) * 2.4) * TAU)) : fbm(u, v, WORLD === 'forest' || WORLD === 'city' ? 16 : 6, 4));
      return (groundMat = std(Object.assign({ vertexColors: true, map: tex(grayTex(h, n, 165, 275), 1), normalMap: normalTex(h, n, WORLD === 'desert' ? 5 : 3), roughness: RAIN ? .55 : WORLD === 'snow' ? .6 : .95, envMapIntensity: .6 }, WORLD === 'volcano' ? { emissive: '#ffffff', emissiveIntensity: NIGHT ? 2.2 : 1.5, emissiveMap: tex(lava(), 1) } : {})));
    }
    const lava = () => cv(256, 256, (g) => { const im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const u = x / 256, v = y / 256, q = Math.abs(fbm(u, v, 4, 4, 11) - .5), m = smooth((fbm(u, v, 2, 2, 23) - .42) * 6), k = smooth(1 - q / .022) * m, i = (y * 256 + x) * 4; im.data[i] = 255 * k; im.data[i + 1] = 110 * k * k; im.data[i + 2] = 20 * k * k; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }); // трещины с лавой
    function terrain(w0, zi) { // земля одного участка, стыкуется с соседними
      const xs = [0, 1.5, 4, 7, 11, 16, 22, 30, 40, 52, 68, 90, 120, 165], nz = 12, p = [], no = [], u = [], k = [], ix = [], a = C(WD.g1), b = C(WD.g2);
      for (const s of [-1, 1]) for (let j = 0; j <= nz; j++) for (const dx of xs) {
        const x = s * (w0 + dx), z = -j / nz * LEN, gz = z - zi * LEN, y = hill(x, gz, HW), e = .5; p.push(x, y - .04, z);
        _v.set(hill(x - e, gz, HW) - hill(x + e, gz, HW), 2 * e, hill(x, gz - e, HW) - hill(x, gz + e, HW)).normalize(); no.push(_v.x, _v.y, _v.z); u.push(x / 7.5, z / 7.5);
        const t = clamp(.5 + .5 * Math.sin(gz * TAU / LOOP * 7 + x * .11) * Math.cos(x * .07 + 2), 0, 1); _c.copy(a).lerp(b, t); if (WORLD === 'snow' || WORLD === 'desert') _c.multiplyScalar(.94 + .06 * _v.y); k.push(_c.r, _c.g, _c.b);
      }
      const W = xs.length, off = W * (nz + 1); for (let s = 0; s < 2; s++) for (let j = 0; j < nz; j++) for (let i = 0; i < W - 1; i++) { const q = s * off + j * W + i, r = q + W; if (s) ix.push(q, q + 1, r, q + 1, r + 1, r); else ix.push(q, r, q + 1, q + 1, r, r + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix); return g;
    }
    function waterMat() { const n = 256, h = heightTile(n, (u, v) => fbm(u, v, 5, 4)); const t = normalTex(h, n, 7); t.repeat.set(46, 46); const m = std({ color: NIGHT ? '#0a2a44' : CFG.time === 'sunset' ? '#2b5570' : '#0f7fa0', roughness: .09, metalness: .12, normalMap: t, normalScale: new THREE.Vector2(.55, .55), envMapIntensity: 1.35 }); m.userData.t = t; return m; }
    let roadMat, roadTexs = [], water = null; const chunks = [], ROAD = { half: 0 };
    function roadSurface(W, lanes, race) {
      const w = 512, h = 1024, L = 24, u = w / W, dirt = !race && ['forest', 'desert'].includes(WORLD), sty = { snow: ['#93a2b3', 26], forest: dirt ? ['#a5825a', 34] : ['#565b60', 20], desert: dirt ? ['#cf9f68', 26] : ['#6f665d', 22], space: ['#12132c', 8], sea: ['#7d8690', 18], volcano: ['#332c30', 20], candy: ['#f5a9d0', 14], city: ['#4b4f56', 22] }[WORLD];
      const wet = RAIN ? 1 : 0, noise = heightTile(256, (a, b) => .6 * fbm(a, b, 32, 3) + .4 * srnd());
      const grain = grayTex(noise, 256, 70, 190), big = heightTile(256, (a, b) => fbm(a, b, 4, 4, 5));
      const map = cv(w, h, (g) => {
        g.fillStyle = C(sty[0]).multiplyScalar(wet ? .62 : 1).getStyle(); g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'overlay'; g.globalAlpha = .55; for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) g.drawImage(grain, x * 256, y * 256); g.globalAlpha = .35; g.drawImage(grayTex(big, 256, 20, 240), 0, 0, w, h / 2); g.drawImage(grayTex(big, 256, 20, 240), 0, h / 2, w, h / 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        const lw = W * u / lanes, ln = (x, ww, c, y0 = 0, y1 = h) => { g.fillStyle = c; g.fillRect(x - ww / 2, y0, ww, y1 - y0); };
        if (race) { const m = (w - lanes * 3.35 * u) / 2, l3 = 3.35 * u; for (let i = 0; i < lanes; i++) for (const s of [-.24, .24]) { const x = m + (i + .5 + s) * l3, gr = g.createLinearGradient(x - 14, 0, x + 14, 0); gr.addColorStop(0, 'rgba(10,10,14,0)'); gr.addColorStop(.5, 'rgba(10,10,14,.2)'); gr.addColorStop(1, 'rgba(10,10,14,0)'); g.fillStyle = gr; g.fillRect(x - 14, 0, 28, h); }
          const wc = WORLD === 'space' ? '#7fd8ff' : WORLD === 'candy' ? '#ffffff' : '#eef1f4'; for (let i = 1; i < lanes; i++) for (let y = 0; y < 2; y++) ln(m + i * l3, 5, wc, y * h / 2 + 60, y * h / 2 + 310); ln(m - 4, 6, WORLD === 'snow' ? '#ffd23f' : wc); ln(w - m + 4, 6, WORLD === 'snow' ? '#ffd23f' : wc);
        } else if (dirt) { for (let i = 0; i < 260; i++) { g.fillStyle = pick(['#00000018', '#ffffff1c', '#5b3f2433']); g.beginPath(); g.ellipse(rnd(w), rnd(h), rnd(2, 9), rnd(2, 7), 0, 0, TAU); g.fill(); } }
        else { const rows = 16, cols = 8; for (let r = 0; r < rows; r++) for (let q = -1; q < cols; q++) { const x = (q + (r % 2) * .5) * w / cols, y = r * h / rows; g.fillStyle = pick(['rgba(255,255,255,.07)', 'rgba(0,0,0,.09)', 'rgba(0,0,0,0)']); g.fillRect(x, y, w / cols, h / rows); g.strokeStyle = 'rgba(0,0,0,.34)'; g.lineWidth = 3; g.strokeRect(x, y, w / cols, h / rows); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5; g.strokeRect(x + 3, y + 3, w / cols - 4, h / rows - 4); } for (let i = 1; i < lanes; i++) for (let y = 0; y < 4; y++) ln(i * lw, 4, 'rgba(255,255,255,.4)', y * 256 + 40, y * 256 + 130); }
        if (race && !['space', 'candy'].includes(WORLD)) { g.strokeStyle = 'rgba(8,8,12,.4)'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { let x = rnd(w), y = rnd(h); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) g.lineTo(x += rnd(-26, 26), y += rnd(4, 26)); g.stroke(); } }
      });
      const ro = cv(256, 512, (g) => { for (let y = 0; y < 2; y++) g.drawImage(wet ? grayTex(big, 256, -190, 400) : grayTex(noise, 256, 190, 255), 0, y * 256); });
      const nm = normalTex(noise, 256, wet ? .7 : 2.2);
      const t1 = tex(map, 1, 1, 420 / L), t2 = tex(ro, 0, 1, 420 / L), t3 = nm; t3.repeat.set(W / 5, 420 / 6); roadTexs = [t1, t2, t3]; t1.userData = { L }; t2.userData = { L }; t3.userData = { L: 6 };
      return std({ map: t1, roughnessMap: t2, normalMap: t3, normalScale: new THREE.Vector2(race && !wet ? .5 : .8, race && !wet ? .5 : .8), roughness: WORLD === 'space' || WORLD === 'candy' ? .35 : wet ? .62 : 1, metalness: WORLD === 'space' ? .5 : wet ? .25 : 0, envMapIntensity: wet || SPACEW ? 1.5 : .7 });
    }
    function strip(w, h, x, mat, y = 0) { const m = new Mesh(new THREE.BoxGeometry(w, h, 420, 1, 1, 90), mat); m.position.set(x, y + h / 2, -150); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }
    function buildRoadWorld(half, lanes, race) { // half = 0 — без дороги (полёт)
      const list = propList(false), w0 = half || 10; ROAD.half = half; HW = half ? half + (WORLD === 'city' ? 4.4 : -.1) : 8;
      if (half) {
        roadMat = roadSurface(half * 2, lanes, race); const g = new THREE.PlaneGeometry(half * 2, 420, 6, 110).rotateX(-PI / 2); const m = new Mesh(g, roadMat); m.position.z = -150; m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
        if (WORLD === 'city') { const n = 256, h = heightTile(n, (u, v) => { const a = (u * 4) % 1, b = (v * 4) % 1; return (Math.min(a, b, 1 - a, 1 - b) < .035 ? 0 : .75) + .25 * fbm(u, v, 16, 3); }); const t = tex(grayTex(h, n, 80, 175), 1, 2, 420 / 4.2), nt = normalTex(h, n, 3); nt.repeat.set(2, 100); t.userData = { L: 4.2 }; nt.userData = { L: 4.2 }; roadTexs.push(t, nt); const sm = std({ map: t, normalMap: nt, roughness: RAIN ? .4 : .9 }); for (const s of [-1, 1]) { strip(4.6, .2, s * (half + 2.3), sm); strip(.24, .24, s * (half + .1), std({ color: '#b9bec6', roughness: .8 })); } }
        const edge = { space: ACC, volcano: C('#ff5a1a'), candy: C('#ffffff') }[WORLD];
        if (edge) for (const s of [-1, 1]) { strip(.22, .3, s * (half + .1), SPACEW || WORLD === 'volcano' ? bend(new THREE.MeshBasicMaterial({ color: edge.clone().multiplyScalar(2.6) })) : std({ color: edge, roughness: .4 })); if (SPACEW) strip(1.2, 1, s * (half + .1), std({ color: '#2a2d52', roughness: .3, metalness: .7 }), -1.1); }
        if (WORLD === 'sea') for (const s of [-1, 1]) strip(1.4, .5, s * (half + .6), std({ color: '#dfe5ec', roughness: .7 }), -.2);
      }
      const seaY = half ? -7 : 0;
      if (WORLD === 'sea') { water = new Mesh(new THREE.PlaneGeometry(760, 520, 50, 70).rotateX(-PI / 2), waterMat()); water.position.set(0, seaY, -190); water.receiveShadow = true; water.frustumCulled = false; scene.add(water); }
      for (let c = 0; c < NCH; c++) {
        const ch = new Group(); ch.position.z = LEN - c * LEN; scene.add(ch); chunks.push(ch);
        if (WORLD !== 'sea' && !SPACEW) { const t = new Mesh(terrain(half ? HW : 0, c), ground()); t.receiveShadow = true; ch.add(t); }
        for (const pr of list) {
          const ms = [], put = (x, y, z, s, ry) => { dummy.position.set(x, y, z); dummy.rotation.set(pr.float ? srnd(0, 3) : 0, ry, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); ms.push(dummy.matrix.clone()); };
          if (pr.build != null) {
            for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) if ((i + c * 3 + (s > 0 ? 1 : 0) + (i * c) % 3) % 4 === pr.build) put(s * (w0 + 4.6 + 6.8), 0, -7.5 - i * 15, 1, s > 0 ? PI : 0); for (let i = 0; i < 3; i++) if ((i * 2 + c + (s > 0 ? 3 : 0)) % 4 === pr.build) put(s * (w0 + 27 + i * 2), 0, -10 - i * 20, 1.45, 0); }
          } else if (pr.center) { if (c % 2 === 0) put(0, half ? 0 : 2.4, -30, half ? half / 9 : 1.1, 0); }
          else for (const s of [-1, 1]) {
            const n = pr.n < 1 ? (srnd() < pr.n ? 1 : 0) : Math.floor(pr.n / 2 + srnd()) || (pr.step ? 1 : 0), cnt = pr.step ? pr.n : n;
            for (let i = 0; i < cnt; i++) {
              const x = s * (w0 + srnd(pr.x0, pr.x1)), z = pr.step ? -(i + .5) * LEN / cnt : pr.off ? -(i + .02 + .5) * LEN / cnt * .98 - 3 : -srnd(0, LEN), sc = srnd(pr.s0, pr.s1);
              const y = pr.float ? srnd(...pr.float) : pr.sea ? seaY : WORLD === 'sea' || WORLD === 'city' ? .15 * (WORLD === 'city') : hill(x, z - c * LEN, HW) - .12 * sc;
              put(x, y, z, sc, pr.step ? (s > 0 ? 0 : PI) : pr.face ? -s * .22 : pr.turn ? (s > 0 ? -1 : 1) * srnd(.3, 1.2) : srnd(0, TAU));
            }
          }
          instances(pr, ms, ch);
        }
        if (WORLD === 'city' && LIT && half) { // отражения вывесок на асфальте
          const im = new THREE.InstancedMesh(streakGeo, streakMat, 10); for (let i = 0; i < 10; i++) { dummy.position.set((i % 2 ? 1 : -1) * srnd(half - 4.5, half - .4), .05 + i * .002, -i * 6 - srnd(0, 4)); dummy.rotation.set(0, 0, 0); dummy.scale.set(srnd(.7, 1.5), 1, srnd(.7, 1.3)); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, _c.set(pick(['#ff4f7a', '#38c6ff', '#ffb02e', '#7dff9a', '#ffd9a0'])).multiplyScalar(RAIN ? 1 : .4)); } im.renderOrder = 2; ch.add(im);
        }
      }
      backdrop(half ? -1 : 0);
    }
    function scroll(d) {
      U.dist.value += d;
      for (const c of chunks) { c.position.z += d; if (c.position.z > LEN + 26) c.position.z -= LOOP; }
      for (const t of roadTexs) t.offset.y = (t.offset.y + d / t.userData.L) % 1;
      if (water) { const t = water.material.userData.t; t.offset.y = (t.offset.y + d / 520 * 46) % 1; }
    }
    function backdrop(front) { // дальние горы по кругу, планеты, вулкан
      if (SPACEW) {
        const pl = (r, x, y, z, a, b, ring) => { const t = tex(cv(256, 128, (g) => { for (let y0 = 0; y0 < 128; y0++) { const q = fbm(.3, y0 / 128, 8, 4); g.fillStyle = C(a).lerp(C(b), clamp(q * 1.9 - .4, 0, 1)).getStyle(); g.fillRect(0, y0, 256, 1); } g.globalAlpha = .25; for (let i = 0; i < 70; i++) { g.fillStyle = pick([a, b, '#ffffff']); g.beginPath(); g.ellipse(rnd(256), rnd(128), rnd(4, 26), rnd(1, 4), 0, 0, TAU); g.fill(); } }), 1); const o = new Group(), m = new Mesh(sph(r, 48, 32), new THREE.MeshStandardMaterial({ map: t, roughness: .9, fog: false, envMapIntensity: .15 })); o.add(m); m.rotation.z = .3; const at = new Mesh(sph(r * 1.12, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: C(b) } }, vertexShader: 'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=normalize(q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n,p;uniform vec3 c;void main(){float k=pow(clamp(dot(n,p)*1.7,0.,1.),2.4);gl_FragColor=vec4(c*k*1.5,1.);}' })); o.add(at); if (ring) { const rg = new THREE.RingGeometry(r * 1.4, r * 2.2, 90, 1), rt = tex(cv(256, 4, (g) => { for (let i = 0; i < 256; i++) { g.fillStyle = 'rgba(255,226,190,' + clamp(fbm(i / 256, .2, 24, 3) * 1.5 - .3, 0, .85) + ')'; g.fillRect(i, 0, 1, 4); } }), 1), uv = rg.attributes.uv, ps = rg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.hypot(ps.getX(i), ps.getY(i)) / r - 1.4) / .8, .5); const rm = new Mesh(rg, new THREE.MeshBasicMaterial({ map: rt, transparent: true, side: 2, fog: false, depthWrite: false })); rm.rotation.set(1.25, .35, 0); o.add(rm); } o.position.set(x, y, z); scene.add(o); return o; };
        planets.push(pl(46, -135, 62, -330, '#d98a5a', '#ffd9a0', 1), pl(17, 120, 78, -330, '#4a7fd0', '#a8ecff'), pl(8, 62, 26, -330, '#8d93a8', '#d8deee')); return;
      }
      if (WORLD === 'candy' || WORLD === 'sea') if (WORLD === 'sea' && KIND === 'arena') return;
      const n = 260, rows = 7, Rr = 400, p = [], k = [], ix = [], hz = PAL.hor, rk = C(WD.rock).multiplyScalar(NIGHT ? .16 : CFG.time === 'sunset' ? .7 : .95), sn = C(WORLD === 'candy' ? '#fff0fb' : '#f3f8ff').multiplyScalar(NIGHT ? .28 : CFG.time === 'sunset' ? .95 : 1).lerp(PAL.sun.clone().multiplyScalar(NIGHT ? .2 : 1), CFG.time === 'day' ? .05 : .3), amp = { sea: 34, desert: 62, city: 92, candy: 62, forest: 86, snow: 118, volcano: 74 }[WORLD];
      const H = (a) => { let q = 0, f = 1, w = .55; for (let i = 0; i < 5; i++) { q += w * (1 - Math.abs(Math.sin(a * 3.5 * f + i * 1.7 + 2 * Math.sin(a * f)))); f = Math.round(f * 2 + .01); w *= .52; } let y = amp * (.25 + q * .8); return WORLD === 'volcano' ? y * .7 : y; };
      if (WORLD === 'volcano') volcano();
      for (let i = 0; i <= n; i++) for (let j = 0; j < rows; j++) {
        const a = i / n * TAU, t = j / (rows - 1), h = H(a), y = t * h + (j && j < rows - 1 ? (h3(i, j, 1) - .5) * h * .12 : 0) - (j ? 0 : 60), r = Rr - t * 26 - h3(i, j, 4) * 16; p.push(Math.cos(a) * r, y, Math.sin(a) * r);
        const sl = clamp(.62 + (H(a + .02) - H(a - .02)) / 34 * sunDir.x * (a > PI ? 1.4 : -1.4) + (h3(i, j, 7) - .5) * .5, .25, 1.25); _c.copy(rk).multiplyScalar(sl); if (WORLD !== 'desert' && WORLD !== 'volcano' && WORLD !== 'sea') _c.lerp(sn, smooth((y / amp - (WORLD === 'snow' ? .32 : .52) + (h3(i, j, 9) - .5) * .24) * 6) * clamp(sl + .1, .5, 1));
        const hzk = clamp(1 - t * 1.05, .2, 1); _c.lerp(hz, RAIN || CFG.weather === 'fog' ? Math.max(.75, hzk) : hzk); k.push(_c.r, _c.g, _c.b);
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < rows - 1; j++) { const q = i * rows + j; ix.push(q, q + 1, q + rows, q + 1, q + rows + 1, q + rows); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix); const m = new Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: 2 })); m.position.y = front ? -22 : -8; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); planets.push(m);
    }
    const planets = [];
    function volcano() { // большая гора с потоками лавы
      const K2 = 2.4, S = 512, t = tex(cv(S, S, (g) => {
        const im = g.createImageData(S, S), lo = PAL.hor, rk = C('#4a3338').multiplyScalar(NIGHT ? .3 : CFG.time === 'sunset' ? .8 : 1); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, r = 1 - Math.abs(fbm(u, v * .3, 14, 4, 3) - .5) * 3.4, l = (.55 + .45 * Math.sin(u * TAU + 2.2)) * (.45 + .65 * r); _c.copy(rk).multiplyScalar(Math.max(.1, l)).lerp(lo, smooth(v * 1.25 - .25) * .9).multiplyScalar(1 / K2); _c.convertLinearToSRGB(); const i = (y * S + x) * 4; im.data[i] = _c.r * 255; im.data[i + 1] = _c.g * 255; im.data[i + 2] = _c.b * 255; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
        g.lineCap = g.lineJoin = 'round'; g.shadowColor = '#ff4a10'; for (let i = 0; i < 15; i++) { let x = (i + srnd(.2, .8)) / 15 * S, y = 0; const L = srnd(.18, .72) * S, w = srnd(3, 8), p = [[x, y]]; while (y < L) { x += srnd(-7, 7); y += srnd(8, 16); p.push([x, y]); } for (const [c, k, b] of [['#d8330c', 1, 16], ['#ff7a22', .55, 6], ['#ffd27a', .2, 0]]) { g.shadowBlur = b; g.strokeStyle = c; for (let j = 1; j < p.length; j++) { g.lineWidth = Math.max(1, w * k * (1 - j / p.length * .8)); g.beginPath(); g.moveTo(...p[j - 1]); g.lineTo(...p[j]); g.stroke(); } } }
        g.shadowBlur = 18; g.fillStyle = '#ffb14a'; g.fillRect(0, 0, S, 7);
      }), 1); t.wrapT = THREE.ClampToEdgeWrapping;
      const geo = new THREE.CylinderGeometry(24, 190, 190, 72, 24, true); warp(geo, (v) => { const h = (v.y + 95) / 190, a = Math.atan2(v.z, v.x), q = (1 + .07 * Math.sin(a * 5) + .035 * Math.sin(a * 13 + h * 5)) * (1 - .42 * Math.sin(h * PI) * .62); v.x *= q; v.z *= q; v.y += h > .98 ? 5 * Math.sin(a * 4) + 3 * Math.sin(a * 9) : 0; });
      const o = new Group(), m = new Mesh(geo, new THREE.MeshBasicMaterial({ map: t, color: new Color(K2, K2, K2), fog: false })); m.renderOrder = 3; o.add(m); const gl = new Mesh(new THREE.PlaneGeometry(190, 150), new THREE.MeshBasicMaterial({ map: glowTex, color: C('#ff6a20').multiplyScalar(NIGHT ? .75 : .45), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); gl.position.set(0, 108, 20); gl.renderOrder = 6; o.add(gl); o.position.set(-125, 62, -400); scene.add(o);
    }

    /* ---------- погода ---------- */
    let wet = null;
    if (RAIN || CFG.weather === 'snow') {
      const sn = !RAIN, n = sn ? 1300 : 1100, p = [], e = []; for (let i = 0; i < n; i++) { const x = rnd(-24, 24), y = rnd(26), z = rnd(60); p.push(x, y, z); e.push(0); if (!sn) { p.push(x, y, z); e.push(1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 1));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, dist: U.dist, px: U.px, off: { value: new V3() }, v: { value: 0 }, c: { value: sn ? C('#ffffff').multiplyScalar(NIGHT ? .75 : 1) : C(NIGHT ? '#8fa6cc' : '#dfe9f5') } },
        vertexShader: 'attribute float e;uniform float t,dist,px,v;uniform vec3 off;varying float a;void main(){vec3 p=position;' + (sn ? 'p.y=mod(p.y-t*2.6,26.);p.x+=sin(t*.9+p.z*3.)*.8;' : 'p.y=mod(p.y-t*25.,26.);') + 'p.z=mod(p.z+dist-off.z,60.)-46.;p.x=mod(p.x-off.x+24.,48.)-24.;' + (sn ? '' : 'p.y+=e*.75;p.z-=e*v*.022;') + 'p.xz+=off.xz;vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;a=smoothstep(1.,4.,-q.z)*(1.-smoothstep(28.,48.,-q.z));' + (sn ? 'gl_PointSize=px*(.10+.07*fract(position.x*7.))/-q.z;' : '') + '}',
        fragmentShader: 'uniform vec3 c;varying float a;void main(){' + (sn ? 'float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,a*smoothstep(.5,.15,d)*.95);' : 'gl_FragColor=vec4(c,a*.32);') + '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
      wet = new (sn ? THREE.Points : THREE.LineSegments)(g, m); wet.frustumCulled = false; wet.renderOrder = 9; scene.add(wet);
    }
    let streaks = null;
    if (SPACEW && KIND !== 'arena') {
      const n = 240, p = [], e = []; for (let i = 0; i < n; i++) { const a = rnd(TAU), r = rnd(9, 55), z = rnd(220); for (const q of [0, 1]) { p.push(Math.cos(a) * r, Math.sin(a) * r + 4, z); e.push(q); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 1));
      streaks = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dist: U.dist, v: { value: 20 } }, vertexShader: 'attribute float e;uniform float dist,v;varying float a;void main(){vec3 p=position;p.z=mod(p.z+dist,220.)-205.-e*v*.07;vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;a=(1.-e)*smoothstep(-205.,-120.,p.z);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.7,.85,1.4),a*.75);}' })); streaks.frustumCulled = false; scene.add(streaks);
    }

    /* ---------- частицы ---------- */
    function Particles(max, add) {
      const P = new Float32Array(max * 3), Cc = new Float32Array(max * 4), S = new Float32Array(max), a = []; for (let i = 0; i < max; i++) a.push({ l: 0 }); let cur = 0;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('c', new THREE.BufferAttribute(Cc, 4)); g.setAttribute('s', new THREE.BufferAttribute(S, 1));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uBend: U.bend, px: U.px, m: { value: glowTex } }, vertexShader: 'attribute vec4 c;attribute float s;uniform vec2 uBend;uniform float px;varying vec4 k;void main(){k=c;vec4 mvPosition=modelViewMatrix*vec4(position,1.);' + BEND + 'gl_PointSize=min(400.,s*px/-mvPosition.z);}', fragmentShader: 'uniform sampler2D m;varying vec4 k;void main(){float a=texture2D(m,gl_PointCoord).a;gl_FragColor=vec4(k.rgb,k.a*a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
      const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 8; scene.add(o);
      this.add = (x, y, z, vx, vy, vz, life, size, col, k = 1, grav = 0, grow = 0, drift = 1) => { const q = a[cur]; cur = (cur + 1) % max; Object.assign(q, { x, y, z, vx, vy, vz, l: life, L: life, s: size, r: col.r * k, g: col.g * k, b: col.b * k, grav, grow, drift }); };
      this.up = (dt, adv) => { for (let i = 0; i < max; i++) { const q = a[i]; if (q.l > 0) { q.l -= dt; q.vy -= q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt + adv * q.drift; if (q.grav && q.y < .05 && q.vy < 0 && KIND !== 'space') { q.y = .05; q.vy *= -.4; q.vx *= .7; q.vz *= .7; } const t = Math.max(0, q.l / q.L); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; Cc[i * 4] = q.r; Cc[i * 4 + 1] = q.g; Cc[i * 4 + 2] = q.b; Cc[i * 4 + 3] = add ? t : t * .55 * Math.min(1, (1 - t) * 8); S[i] = q.s * (1 + q.grow * (1 - t)); } else if (S[i]) { S[i] = 0; Cc[i * 4 + 3] = 0; P[i * 3 + 1] = -999; } } g.attributes.position.needsUpdate = g.attributes.c.needsUpdate = g.attributes.s.needsUpdate = true; };
      return this;
    }
    const spark = new Particles(420, true), dust = new Particles(240, false);
    const burst = (x, y, z, col, n = 14, v = 7, size = .5) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), b = rnd(-.4, 1.4), s = v * rnd(.4, 1); spark.add(x, y, z, Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s, Math.sin(a) * Math.cos(b) * s, rnd(.35, .8), size * rnd(.5, 1.2), col, 2.4, 9, 0, .5); } };
    const smokeC = C(WORLD === 'snow' ? '#ffffff' : WORLD === 'desert' ? '#dcb582' : WORLD === 'candy' ? '#ffd9ee' : '#9aa2ad').multiplyScalar(NIGHT ? .35 : .9);
    const puff = (x, y, z, n = 1, s = 1) => { for (let i = 0; i < n; i++) dust.add(x + rnd(-.3, .3), y, z, rnd(-1, 1) * s, rnd(.4, 1.6) * s, rnd(-1, 1) * s, rnd(.5, 1), .7 * s, smokeC, 1, 0, 2.2, .85); };
    const confetti = () => { for (let i = 0; i < 90; i++) spark.add(hero.x + rnd(-5, 5), hero.y + rnd(3, 7), hero.z + rnd(-5, 1), rnd(-5, 5), rnd(3, 11), rnd(-4, 4), rnd(1.2, 2.4), rnd(.3, .6), C(pick([CFG.color, '#ffd23f', '#38c6ff', '#ff4f8b', '#5dff9a'])), 2, 9, 0, 0); };

    /* ---------- герои и враги (все формы собственные) ---------- */
    const WH = '#f6f8fb', DK = '#1a1d25', DARKC = '#' + ACCD.getHexString();
    function wheelKit(k, r, w) { k.a('std', cyl(r, r, w, 24), '#15161a', [0, 0, 0], [0, 0, PI / 2]); k.a('gloss', cyl(r * .66, r * .66, w + .02, 20), '#3c414b', [0, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < 5; i++) k.a('gloss', rbox(w + .05, r * .16, r * 1.2, .02, 1), '#d5dbe4', [0, 0, 0], [i * PI / 5, 0, 0]); k.a('gloss', cyl(r * .16, r * .16, w + .08, 10), '#ffffff', [0, 0, 0], [0, 0, PI / 2]); }
    function carKit(col, type) {
      return (k) => {
        const dk2 = C(col).multiplyScalar(.5).getHex(), taper = (g, y0, y1, q) => crease(warp(g, (v) => { if (v.y > y0) v.x *= 1 - q * Math.min(1, (v.y - y0) / (y1 - y0)); }), 32);
        const side = (fn, d, b) => { const s = new THREE.Shape(); fn(s); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b * .6, bevelSegments: 3, curveSegments: 9 }); g.translate(0, 0, -d / 2); g.rotateY(-PI / 2); return g; };
        if (type === 'truck' || type === 'van') {
          const L = type === 'truck' ? 7.4 : 4.7, H = type === 'truck' ? 2.7 : 1.65;
          k.a('gloss', rbox(2, H, type === 'truck' ? 5.4 : L, .16), [col, dk2], [0, .55 + H / 2, type === 'truck' ? 1 : 0]);
          if (type === 'truck') { k.a('gloss', rbox(1.95, 1.9, 1.7, .22), WH, [0, 1.4, -2.8]); k.a('gloss', rbox(1.7, .75, .1, .05), '#0c1420', [0, 1.8, -3.64]); for (let i = -2; i <= 2; i++) k.a('gloss', rbox(2.05, .06, 5.3, .02, 1), dk2, [0, .9 + (i + 2) * .5, 1]); k.a('std', rbox(1.7, 2.2, .06, .03, 1), '#c9d0d9', [0, 1.9, 3.72]); k.a('std', new THREE.BoxGeometry(.05, 2.2, .1), '#8a929d', [0, 1.9, 3.74]); }
          else { k.a('gloss', rbox(1.7, .62, .1, .05), '#0c1420', [0, 1.72, 2.33]); k.a('gloss', rbox(2.05, .5, 3.4, .1), '#0c1420', [0, 1.75, -.2]); k.a('gloss', rbox(1.8, .7, .2, .08), '#0c1420', [0, 1.65, -2.3]); }
          for (const s of [-1, 1]) { k.a('glow', rbox(.16, .4, .08, .03, 1), '#ff1f1f', [s * .85, 1, L / 2 + (type === 'truck' ? .03 : .02)]); k.a('glow', rbox(.4, .16, .08, .03, 1), '#fff2cf', [s * .68, .85, -L / 2 - (type === 'truck' ? 0 : .02)]); for (const z of [-L * .32, L * .32]) { k.a('std', cyl(.42, .42, .3, 18), '#121316', [s * .86, .42, z], [0, 0, PI / 2]); k.a('gloss', cyl(.24, .24, .33, 12), '#c4ccd6', [s * .86, .42, z], [0, 0, PI / 2]); } }
          k.a('std', rbox(2.02, .26, L - .1, .08, 1), '#20242c', [0, .56, 0]); return;
        }
        const h = type === 'sport' ? 0 : .13;
        k.a('gloss', taper(side((s) => { s.moveTo(-1.74, .25); s.lineTo(-2, .27); s.quadraticCurveTo(-2.18, .34, -2.13, .5); s.quadraticCurveTo(-2.05, .68, -1.7, .73 + h * .5); s.quadraticCurveTo(-1.2, .82 + h * .6, -.8, .86 + h * .7); s.lineTo(1.45, .93 + h); s.quadraticCurveTo(1.95, .97 + h, 2.08, .88 + h); s.quadraticCurveTo(2.16, .6, 2.08, .4); s.quadraticCurveTo(2.05, .27, 1.9, .25); s.lineTo(1.74, .25); s.absarc(1.3, .31, .44, -.13, PI + .13, false); s.lineTo(-.87, .25); s.absarc(-1.3, .31, .44, -.13, PI + .13, false); }, 1.62, .13), .55, 1, .12), [col, dk2]);
        k.a('gloss', taper(side((s) => { s.moveTo(-.92, .84 + h); s.quadraticCurveTo(-.35, 1.2 + h * 1.3, .02, 1.27 + h * 1.5); s.quadraticCurveTo(.5, 1.33 + h * 1.5, .92, 1.25 + h * 1.5); s.quadraticCurveTo(1.4, 1.12 + h, 1.78, .93 + h); }, 1.34, .08), .85, 1.35 + h, .24), '#0a1018');
        k.a('gloss', warp(rbox(1.12, .07, 1.02, .035), (v) => { v.y -= v.z * v.z * .1; }), col, [0, 1.335 + h * 1.5, .47]);
        for (const s of [-1, 1]) {
          k.a('gloss', rbox(.05, .05, 1.05, .02, 1), col, [s * .6, 1.1 + h, 1.36], [.33, s * .1, 0]); k.a('gloss', rbox(.05, .05, 1.02, .02, 1), col, [s * .62, 1.09 + h, -.46], [-.43, s * -.12, 0]);
          k.a('glow', rbox(.4, .1, .1, .04, 1), '#fff6dc', [s * .58, .6 + h * .4, -2.15], [0, s * -.2, 0]); k.a('glow', rbox(.52, .12, .08, .03, 1), '#ff1a1a', [s * .54, .72 + h, 2.21]);
          k.a('gloss', rbox(.24, .13, .15, .05), col, [s * 1.0, 1 + h, -.5]); k.a('std', rbox(.07, .12, 1.7, .03, 1), '#14161b', [s * .93, .28, 0]); k.a('gloss', cyl(.06, .06, .12, 10), '#c9d1db', [s * .5, .33, 2.24], [PI / 2, 0, 0]);
        }
        k.a('glow', rbox(.7, .035, .06, .01, 1), '#ff1a1a', [0, .75 + h, 2.22]); k.a('std', rbox(1.5, .22, .1, .04, 1), '#14161b', [0, .4, 2.18]); k.a('std', rbox(.56, .14, .03, .01, 1), WH, [0, .57 + h * .5, 2.235]); k.a('std', rbox(1.15, .17, .08, .04, 1), '#0d0f13', [0, .4, -2.21]);
        if (type === 'sport') { k.a('gloss', rbox(1.72, .05, .34, .025), col, [0, 1.2, 1.98], [-.1, 0, 0]); for (const s of [-1, 1]) k.a('std', rbox(.06, .27, .22, .02, 1), '#14161b', [s * .6, 1.06, 1.96]); for (const s of [-1, 1]) k.a('gloss', rbox(.2, .015, 1.05, .005, 1), WH, [s * .16, .83, -1.28], [.115, 0, 0]); k.a('gloss', rbox(.5, .015, .9, .005, 1), WH, [0, 1.375, .47]); }
      };
    }
    const WHEELS = [[-.86, .34, -1.3], [.86, .34, -1.3], [-.86, .34, 1.3], [.86, .34, 1.3]];
    function wheels(parent) { return WHEELS.map((p) => { const g = at(parent, ...p); part('wheel', (k) => wheelKit(k, .35, .25), g); return g; }); }

    function person(o) { // двуногий герой; o.robot / o.undead меняют вид
      const g = new Group(), root = at(g, 0, .92, 0), key = JSON.stringify(o), sk = o.skin, rb = o.robot;
      const torso = part('t' + key, (k) => {
        if (rb) { k.a('gloss', rbox(.62, .56, .4, .12), [o.top, C(o.top).multiplyScalar(.55).getHex()], [0, .32, 0]); k.a('gloss', rbox(.36, .16, .3, .06), '#3a4150', [0, -.02, 0]); k.a('glow', cyl(.1, .1, .03, 18), o.eye, [0, .38, -.21], [PI / 2, 0, 0]); k.a('gloss', tor(.12, .025, 20), WH, [0, .38, -.205]); k.a('gloss', rbox(.36, .38, .18, .07), '#59627a', [0, .36, .26]); for (const s of [-1, 1]) { k.a('gloss', cyl(.055, .07, .2, 10), '#2c313c', [s * .1, .2, .3]); k.a('glow', cone(.05, .16, 10), o.eye, [s * .1, .05, .3], [PI, 0, 0]); } }
        else {
          k.a('std', warp(rbox(.52, .6, .32, .14), (v) => { v.x *= 1 + v.y * .28; }), [o.top, C(o.top).multiplyScalar(.6).getHex()], [0, .3, 0]); k.a('std', rbox(.46, .16, .3, .07), o.pants, [0, -.02, 0]); k.a('std', cyl(.08, .1, .14, 10), sk, [0, .62, 0]);
          if (!o.undead) { k.a('std', rbox(.38, .42, .2, .08), [o.bag, C(o.bag).multiplyScalar(.6).getHex()], [0, .34, .24]); k.a('std', rbox(.28, .16, .08, .03), C(o.bag).multiplyScalar(.75).getHex(), [0, .24, .36]); k.a('std', rbox(.4, .09, .22, .04), C(o.bag).multiplyScalar(1.25).getHex(), [0, .52, .25]); for (const s of [-1, 1]) k.a('std', rbox(.06, .46, .34, .02, 1), C(o.bag).multiplyScalar(.7).getHex(), [s * .17, .34, .02]); k.a('std', tor(.14, .05, 16), WH, [0, .58, 0], [PI / 2, 0, 0]); }
          else { k.a('std', rbox(.18, .2, .02, .01, 1), '#7a2f33', [.1, .36, -.17], [0, 0, .3]); k.a('std', rbox(.05, .5, .02, .01, 1), '#5b4a3a', [-.05, .3, -.17]); }
        }
      }, root);
      const head = part('h' + key, (k) => {
        if (rb) { k.a('gloss', rbox(.5, .42, .42, .13), [WH, '#aab4c4'], [0, .2, 0]); k.a('gloss', rbox(.42, .22, .08, .06), '#0a0e16', [0, .21, -.2]); for (const s of [-1, 1]) { k.a('glow', rbox(.1, .1, .03, .03), o.eye, [s * .1, .22, -.245]); k.a('gloss', cyl(.08, .08, .08, 12), o.top, [s * .27, .2, 0], [0, 0, PI / 2]); } k.a('gloss', cyl(.015, .02, .2, 6), '#7c8699', [0, .5, .04]); k.a('glow', sph(.045, 10, 8), o.eye, [0, .62, .04]); return; }
        k.a('std', sph(.265, 22, 16), sk, [0, .24, 0], null, [1, 1.04, .98]);
        for (const s of [-1, 1]) { k.a('std', sph(.055, 8, 6), sk, [s * .26, .22, 0]); if (o.undead) { k.a('glow', sph(.05, 10, 8), '#ffe14d', [s * .1, .27, -.225]); } else { k.a('std', sph(.066, 14, 12), WH, [s * .1, .25, -.222], null, [.95, 1.3, .45]); k.a('gloss', sph(.045, 12, 10), '#4a2c17', [s * .096, .245, -.243], null, [.95, 1.25, .45]); k.a('glow', sph(.013, 6, 5), WH, [s * .096 + .016, .275, -.265]); k.a('std', sph(.045, 10, 8), C(sk).lerp(C('#ff5a5a'), .4).getHex(), [s * .165, .15, -.205], null, [1, .7, .35]); } k.a('std', rbox(.1, .022, .02, .008, 1), o.hair, [s * .1, .36, -.24], [0, 0, s * -.1 * (o.undead ? -3 : 1)]); }
        if (o.undead) k.a('std', rbox(.14, .05, .02, .008, 1), '#2a0d10', [0, .13, -.243]); else k.a('std', tor(.055, .011, 10, PI * .8, 5), '#9c3b36', [0, .155, -.252], [.25, 0, PI + PI * .1]); k.a('std', sph(.028, 8, 6), C(sk).multiplyScalar(.93).getHex(), [0, .195, -.262]);
        if (o.undead) { for (let i = 0; i < 7; i++) k.a('std', cone(.05, .16, 5), o.hair, [srnd(-.18, .18), .5, srnd(-.1, .18)], [srnd(-.6, .6), 0, srnd(-.6, .6)]); return; }
        k.a('std', new THREE.SphereGeometry(.292, 22, 14, 0, TAU, 0, PI * .56), [C(o.hair).lerp(C('#c98a55'), .3).getHex(), o.hair], [0, .265, .025], [.34, 0, 0]);
        if (o.girl) { k.a('std', sph(.13, 14, 10), o.hair, [0, .4, .28]); k.a('gloss', tor(.075, .03, 14), o.top, [0, .39, .22]); for (const s of [-1, 1]) k.a('std', cap(.045, .16, 8), o.hair, [s * .235, .2, -.08]); }
        else { k.a('std', new THREE.SphereGeometry(.305, 22, 12, 0, TAU, 0, PI * .44), [o.top, C(o.top).multiplyScalar(.7).getHex()], [0, .29, .01], [.1, 0, 0]); k.a('std', rbox(.36, .035, .24, .016), C(o.top).multiplyScalar(.7).getHex(), [0, .37, -.33], [.12, 0, 0]); k.a('std', sph(.03, 8, 6), WH, [0, .595, .03]); }
      }, torso, 0, .64, 0);
      const tail = o.girl ? part('p' + key, (k) => { k.a('std', cap(.075, .34, 10), [o.hair, C(o.hair).multiplyScalar(.65).getHex()], [0, -.2, 0]); k.a('std', cone(.07, .16, 10), C(o.hair).multiplyScalar(.65).getHex(), [0, -.46, 0], [PI, 0, 0]); }, head, 0, .38, .37) : null;
      const arm = [], leg = [];
      for (const s of [-1, 1]) {
        const a = part('a' + key, (k) => { if (rb) { k.a('gloss', sph(.13, 14, 10), o.top); k.a('gloss', cap(.065, .18, 10), '#59627a', [0, -.17, 0]); } else { k.a('std', cap(.09, .18, 10), o.top, [0, -.12, 0]); } }, torso, s * .34, .52, 0);
        const b = part('b' + key, (k) => { if (rb) { k.a('gloss', rbox(.17, .28, .17, .06), WH, [0, -.15, 0]); k.a('gloss', sph(.09, 12, 8), '#2c313c', [0, -.33, 0]); } else { k.a('std', cap(.068, .2, 10), o.undead ? sk : o.sleeve || sk, [0, -.14, 0]); k.a('std', sph(.085, 12, 10), sk, [0, -.31, 0]); } }, a, 0, -.27, 0);
        const c = part('c' + key, (k) => { if (rb) { k.a('gloss', sph(.1, 12, 8), '#2c313c'); k.a('gloss', cap(.075, .24, 10), '#59627a', [0, -.22, 0]); } else k.a('std', cap(.115, .24, 12), [o.pants, C(o.pants).multiplyScalar(.75).getHex()], [0, -.19, 0]); }, root, s * .145, -.02, 0);
        const d = part('d' + key, (k) => { if (rb) { k.a('gloss', rbox(.2, .34, .2, .07), [WH, '#9da8ba'], [0, -.18, 0]); k.a('gloss', rbox(.23, .12, .36, .05), o.top, [0, -.4, -.05]); } else { k.a('std', cap(.09, .22, 10), C(o.pants).multiplyScalar(.8).getHex(), [0, -.16, 0]); k.a('std', rbox(.19, .13, .34, .06), o.shoes, [0, -.37, -.05]); k.a('std', rbox(.2, .05, .36, .02, 1), o.undead ? '#2a2420' : WH, [0, -.425, -.05]); } }, c, 0, -.42, 0);
        arm.push([a, b, s]); leg.push([c, d, s]);
      }
      let ph = rnd(TAU);
      return { g, h: 1.75, r: .5, anim(dt, st) {
        const v = st.run, hit = st.sit; ph += dt * (4 + v * 9.5) * (v > .05 ? 1 : .35);
        if (hit) { root.position.y = .52; torso.rotation.x = .12; leg.forEach(([c, d, s]) => { c.rotation.set(1.35, 0, s * .12); d.rotation.x = -.7; }); arm.forEach(([a, b, s]) => { a.rotation.set(1.05, 0, s * -.12); b.rotation.x = .5; }); head.rotation.z = damp(head.rotation.z, -(st.steer || 0) * .18, 8, dt); head.rotation.y = -(st.steer || 0) * .3; if (tail) tail.rotation.x = .9; return; }
        if (st.stand) { root.position.y = .82 + Math.sin(st.t * 3) * .015; leg.forEach(([c, d, s]) => { c.rotation.set(.5, 0, s * .25); d.rotation.x = -.8; }); arm.forEach(([a, b, s]) => { a.rotation.set(.1 + Math.sin(st.t * 2) * .05, 0, s * 1.05); b.rotation.x = .3; }); torso.rotation.x = -.2; if (tail) tail.rotation.x = 1.2 + Math.sin(st.t * 9) * .12; return; }
        const A = Math.min(1, v) * (o.undead ? .55 : .95), sl = st.slide || 0, air = st.air || 0;
        root.position.y = lerp(.92 + Math.abs(Math.cos(ph)) * .07 * Math.min(1, v), .34, sl); root.rotation.x = damp(root.rotation.x, sl * 1.1 + (air ? -.08 : 0), 14, dt);
        torso.rotation.x = lerp(-.05 - .16 * Math.min(1, v), .25, sl); torso.rotation.y = Math.sin(ph) * .16 * A; head.rotation.x = -torso.rotation.x * .7; head.rotation.z = o.undead ? .22 + Math.sin(ph * .5) * .1 : 0;
        leg.forEach(([c, d, s]) => { const p = ph + (s > 0 ? PI : 0); c.rotation.x = air ? (s > 0 ? 1.15 : -.35) : lerp(Math.sin(p) * A + .06, s > 0 ? .55 : .25, sl); d.rotation.x = air ? (s > 0 ? -1.3 : -.9) : lerp(-(.08 + 1.15 * A * Math.max(0, Math.cos(p))), s > 0 ? -.4 : -.1, sl); });
        arm.forEach(([a, b, s]) => { const p = ph + (s > 0 ? 0 : PI); a.rotation.z = s * (air ? 1.5 : .12 + sl * .7); if (o.undead) { a.rotation.x = 1.35 + Math.sin(ph + s) * .15; b.rotation.x = .2; } else { a.rotation.x = air ? .3 : Math.sin(p) * A * .9 + (st.aim && s > 0 ? 1.4 : 0); b.rotation.x = st.aim && s > 0 ? .1 : .3 + A * 1.15; } });
        if (tail) { tail.rotation.x = .35 + Math.min(1.1, v) * .75 + Math.sin(ph * 2) * .16; tail.rotation.z = Math.sin(ph) * .22; }
      } };
    }
    function quad(o) { // кошка и дракон
      const g = new Group(), root = at(g, 0, .62, 0), key = o.k, dr = o.dragon, main = o.c, bel = o.belly;
      const body = part('qb' + key, (k) => {
        k.a('std', warp(sph(.36, 22, 16), (v) => { v.z *= 1.85; v.y *= .92 + .1 * Math.cos(v.z * 2); }), [main, bel], [0, 0, 0]);
        if (dr) { for (let i = 0; i < 7; i++) k.a('gloss', cone(.09, .26, 4), o.sp, [0, .36 - Math.abs(i - 3) * .028, -.55 + i * .2], [.3, PI / 4, 0], [.5, 1, 1.1]); for (let i = 0; i < 5; i++) k.a('std', rbox(.36, .06, .16, .03), '#ffe2a6', [0, -.31 + Math.abs(i - 2) * .02, -.4 + i * .2]); }
        else { for (let i = 0; i < 5; i++) k.a('std', tor(.345 - Math.abs(i - 2) * .018, .028, 16, PI * .8, 5), o.st, [0, .01, -.38 + i * .19], [0, 0, PI * .1]); k.a('std', tor(.24, .055, 18), CFG.color, [0, .14, -.6], [.9, 0, 0]); k.a('std', extr((s) => { s.moveTo(-.12, 0); s.lineTo(.12, 0); s.lineTo(0, -.3); }, .03, .015), CFG.color, [.12, .38, -.42], [-1.1, .4, 0]); }
      }, root);
      const head = part('qh' + key, (k) => {
        if (dr) { k.a('std', cyl(.15, .22, .5, 12), [main, main], [0, .1, .1], [-.75, 0, 0]); k.a('std', sph(.25, 18, 14), main, [0, .36, -.14], null, [1, .92, 1.1]); k.a('std', rbox(.3, .2, .34, .09), [main, bel], [0, .3, -.4]); for (const s of [-1, 1]) { k.a('gloss', cone(.06, .36, 8), '#ffe9bd', [s * .14, .62, .06], [.75, 0, s * -.25]); k.a('gloss', sph(.07, 12, 10), WH, [s * .17, .43, -.27], null, [.7, 1.1, .8]); k.a('gloss', sph(.042, 10, 8), '#171005', [s * .2, .43, -.31], null, [.6, 1.2, .8]); k.a('std', sph(.025, 6, 5), '#2b0f0f', [s * .07, .37, -.565]); k.a('std', cone(.09, .26, 4), o.sp, [s * .28, .4, .02], [0, 0, s * -1.2], [1, 1, .3]); } }
        else { k.a('std', sph(.32, 22, 16), [main, main], [0, .14, 0], null, [1.08, .96, .95]); k.a('std', sph(.15, 14, 10), WH, [0, .04, -.24], null, [1.15, .75, .7]); k.a('std', sph(.035, 8, 6), '#ff8fa0', [0, .09, -.345]); for (const s of [-1, 1]) { k.a('std', cone(.13, .27, 4), [o.st, main], [s * .2, .46, .02], [0, PI / 4, s * -.18], [1, 1, .6]); k.a('std', cone(.07, .16, 4), '#ffb3bd', [s * .195, .43, -.035], [0, PI / 4, s * -.18], [1, 1, .4]); k.a('gloss', sph(.075, 14, 10), '#c9f26a', [s * .135, .19, -.255], null, [.95, 1.1, .5]); k.a('gloss', sph(.042, 10, 8), '#10140a', [s * .135, .19, -.29], null, [.7, 1.4, .4]); for (let i = 0; i < 3; i++) k.a('std', cyl(.006, .006, .3, 3), '#ffffff', [s * .27, .04 + i * .035, -.24], [0, s * .4, PI / 2 + s * (i - 1) * .16]); } for (let i = -1; i <= 1; i++) k.a('std', rbox(.035, .16, .03, .01, 1), o.st, [i * .08, .405, -.1], [-.7, 0, 0]); }
      }, root, 0, .2, dr ? -.62 : -.68);
      const tl = []; let pr = root; for (let i = 0; i < 5; i++) { const q = part('qt' + key + i, (k) => { const r = dr ? .17 - i * .03 : .07 - i * .004; k.a('std', cap(r, .24, 10), i % 2 && !dr ? o.st : main, [0, 0, .14], [PI / 2, 0, 0]); if (dr) k.a('gloss', cone(.07, .18, 4), o.sp, [0, r + .06, .12], [.3, PI / 4, 0], [.5, 1, 1]); if (dr && i === 4) k.a('gloss', cone(.16, .3, 4), o.sp, [0, 0, .4], [PI / 2, 0, 0], [1, 1, .4]); if (!dr && i === 4) k.a('std', sph(.078, 10, 8), WH, [0, 0, .28]); }, pr, 0, i ? 0 : dr ? 0 : .12, i ? .27 : .6); tl.push(q); pr = q; }
      const lg = []; for (const [x, z] of [[-.2, -.42], [.2, -.42], [-.21, .42], [.21, .42]]) { const a = part('ql' + key, (k) => { k.a('std', cap(dr ? .12 : .09, .16, 10), main, [0, -.12, 0]); }, root, x, -.12, z), b = part('qm' + key, (k) => { k.a('std', cap(dr ? .09 : .07, .16, 10), main, [0, -.12, 0]); k.a('std', rbox(dr ? .2 : .16, .1, dr ? .28 : .22, .05), dr ? main : WH, [0, -.24, -.04]); if (dr) for (const s of [-1, 0, 1]) k.a('gloss', cone(.025, .1, 5), WH, [s * .06, -.25, -.2], [-PI / 2, 0, 0]); }, a, 0, -.24, 0); lg.push([a, b, z < 0 ? 0 : PI * .85, x > 0 ? .5 : 0]); }
      const wg = dr ? [-1, 1].map((s) => part('qw' + key + s, (k) => { const m = (x) => x * s; const sh = (z0) => { const G = extr((q) => { q.moveTo(0, 0); q.lineTo(.5, .42); q.lineTo(1.5, .5); q.quadraticCurveTo(1.35, .1, 1.45, -.25); q.quadraticCurveTo(1.05, -.2, .95, -.55); q.quadraticCurveTo(.6, -.38, .42, -.62); q.quadraticCurveTo(.2, -.36, 0, -.35); }, .025, .008, 1); G.rotateX(-PI / 2); if (s < 0) G.rotateZ(PI); return G; }; k.a('std', sh(), [C(o.sp).lerp(C(main), .3).getHex(), o.sp]); for (const q of [[.5, .42, 1.5, .5], [0, 0, .5, .42], [.5, .42, 1.45, -.22], [.5, .42, .95, -.52], [.5, .42, .42, -.58]]) { const L = Math.hypot(q[2] - q[0], q[3] - q[1]); k.a('std', cap(.03, L, 6), main, [m((q[0] + q[2]) / 2), 0, -(q[1] + q[3]) / 2], [PI / 2, 0, m(1) * Math.atan2(q[2] - q[0], q[3] - q[1])]); } }, root, s * .22, .22, -.18)) : [];
      let ph = rnd(TAU);
      return { g, h: dr ? 1.5 : 1.2, r: .6, anim(dt, st) {
        const v = Math.min(1.2, st.run), fly = st.fly || (st.air ? .8 : 0); ph += dt * (3 + v * 11); const A = st.sit || st.stand ? 0 : Math.min(1, v) * .95;
        root.position.y = lerp(.6, .3, st.slide || 0) + (fly ? 0 : Math.abs(Math.sin(ph)) * .1 * A) + (st.sit ? .1 : 0); root.rotation.x = st.sit ? .3 : fly ? 0 : Math.sin(ph) * .1 * A; body.rotation.x = 0;
        lg.forEach(([a, b, p, q]) => { a.rotation.x = st.sit ? (p ? 1.1 : .7) : fly ? lerp(-1, -1.15, Math.sin(ph) * .5 + .5) : Math.sin(ph + p + q) * A; b.rotation.x = st.sit ? -.9 : fly ? -.3 : -(.1 + .9 * A * Math.max(0, Math.cos(ph + p + q))); });
        tl.forEach((t, i) => { t.rotation.y = Math.sin(st.t * (dr ? 2.6 : 3.4) - i * .7) * (dr ? .16 : .2); t.rotation.x = dr ? (fly ? .02 : -.08) + Math.sin(st.t * 2 - i * .6) * .07 : i ? -.26 : -.42; });
        head.rotation.x = Math.sin(ph) * .05 * A - (st.sit ? .3 : 0); head.rotation.y = -(st.steer || 0) * .3;
        wg.forEach((w, i) => { const s = i ? 1 : -1, f = fly ? Math.sin(ph * .62) * .55 + .12 : .65 + Math.sin(ph) * .1; w.rotation.z = s * f; w.rotation.y = s * (fly ? .0 : .75); });
      } };
    }
    function eagle() {
      const g = new Group(), root = at(g, 0, .8, 0), br = '#5b3a20', lt = '#c98f3c';
      part('eb', (k) => { k.a('std', warp(sph(.25, 20, 16), (v) => { v.z *= 2.5; if (v.z > 0) { v.x *= 1 - v.z * .5; v.y *= 1 - v.z * .55; } }), [br, '#8b5f33']); for (let i = 0; i < 16; i++) k.a('std', sph(.075, 7, 5), i % 2 ? '#6d4828' : '#4a2f1a', [Math.sin(i * 2.4) * .16, .15 + Math.cos(i * 2.4) * .05, -.35 + i * .045], [.3, 0, 0], [1, .5, 1.7]); for (let i = -3; i <= 3; i++) k.a('std', extr((s) => { s.moveTo(-.055, 0); s.lineTo(-.085, .5); s.quadraticCurveTo(0, .62, .085, .5); s.lineTo(.055, 0); }, .015, .006, 1), i % 2 ? '#e9dcc4' : '#fff6e2', [i * .045, .02, .45], [PI / 2 + .06, 0, i * -.13]); for (let i = -3; i <= 3; i++) k.a('std', rbox(.13, .02, .13, .01, 1), '#33200f', [i * .115, -.03, 1 - Math.abs(i) * .03], [0, i * -.13, 0]); for (const s of [-1, 1]) { k.a('std', cap(.06, .12, 8), '#7c5530', [s * .11, -.17, .15]); for (let i = -1; i <= 1; i++) k.a('gloss', cone(.022, .13, 5), '#ffc02e', [s * .11 + i * .04, -.28, .1], [-2, 0, i * .3]); } }, root);
      const head = part('eh', (k) => { k.a('std', sph(.175, 18, 14), [lt, '#8a5a28'], [0, .06, .02], null, [.95, 1, 1.25]); k.a('gloss', warp(cone(.085, .26, 12), (v) => { v.x *= .7; if (v.y > 0) v.z += v.y * v.y * 3.4; }), ['#2b2b2e', '#ffc02e'], [0, .035, -.28], [-PI / 2, 0, 0]); for (const s of [-1, 1]) { k.a('gloss', sph(.042, 10, 8), '#ffb400', [s * .115, .11, -.12]); k.a('gloss', sph(.025, 8, 6), '#120a04', [s * .135, .11, -.14]); k.a('std', rbox(.05, .03, .14, .012, 1), '#6b4420', [s * .115, .16, -.12], [.25, s * -.3, 0]); } }, root, 0, .13, -.56);
      const wing = [-1, 1].map((s) => {
        const a = part('ew1' + s, (k) => { k.a('std', warp(rbox(.85, .07, .52, .03), (v) => { v.z -= Math.abs(v.x + .42) * .12; }), ['#7a5230', br], [s * .42, 0, .02], [0, s > 0 ? 0 : 0, 0]); for (let i = 0; i < 6; i++) k.a('std', rbox(.15, .025, .52, .012, 1), i % 2 ? '#4a2f1a' : '#5f3f24', [s * (.12 + i * .14), -.02, .36], [0, s * .06, 0]); for (let i = 0; i < 6; i++) k.a('std', rbox(.13, .02, .2, .01, 1), lt, [s * (.12 + i * .14), .035, .08]); }, root, s * .2, .08, -.12);
        const b = part('ew2' + s, (k) => { k.a('std', warp(rbox(.5, .055, .36, .025), (v) => { v.z += Math.abs(v.x + .25) * .1; }), br, [s * .25, 0, -.06]); for (let i = 0; i < 7; i++) k.a('std', extr((q) => { q.moveTo(-.05, 0); q.lineTo(-.075, .5); q.quadraticCurveTo(-.03, .86, .035, .82); q.lineTo(.05, 0); }, .012, .005, 1), i % 2 ? '#2f1d0f' : '#4a2f1a', [s * (.08 + i * .068), -.01, .02], [PI / 2, 0, s * -(.1 + i * .2)]); }, a, s * .82, 0, -.05);
        return [a, b, s];
      });
      let ph = 0;
      return { g, h: 1.3, r: .7, anim(dt, st) {
        const f = st.fly ? 1 : st.run; ph += dt * (st.air || st.fly ? 6.5 : 5 + 3 * f); const q = Math.sin(ph), gl = .5 + .5 * Math.sin(st.t * .8), A = (st.sit ? .06 : .5) * (st.fly ? .6 + .4 * gl : 1); const sl = st.slide || 0;
        root.position.y = lerp(.95 + (st.sit ? -.1 : q * -.07), .45, sl); head.rotation.y = -(st.steer || 0) * .4;
        wing.forEach(([a, b, s]) => { a.rotation.z = s * (st.sit ? .5 : .1 + q * A); a.rotation.y = s * -(st.sit ? 1.1 : sl * .9); b.rotation.z = s * (st.sit ? .3 : -.12 + Math.sin(ph - .9) * A * .8); b.rotation.y = s * -(st.sit ? .8 : sl * .7); });
      } };
    }
    function rocket() {
      const g = new Group(), root = at(g, 0, .8, 0);
      part('rk', (k) => {
        k.a('gloss', lathe([[0, -1.55], [.1, -1.45], [.24, -1.12], [.36, -.65], [.43, -.1], [.42, .45], [.34, .9], [.27, 1.05], [0, 1.05]], 28).rotateX(PI / 2).rotateX(0), WH, [0, 0, 0], [0, 0, 0], [1, 1, 1]);
        k.a('gloss', lathe([[0, -1.57], [.11, -1.46], [.255, -1.12], [.3, -.93]], 28).rotateX(PI / 2), CFG.color); k.a('gloss', tor(.425, .035, 30), CFG.color, [0, 0, .42]); k.a('gloss', tor(.38, .03, 30), DARKC, [0, 0, -.55]);
        k.a('gloss', warp(sph(.27, 20, 14), (v) => { v.z *= 1.7; }), '#0b1a2c', [0, .24, -.36]); k.a('gloss', tor(.285, .03, 24), '#c6cfdb', [0, .245, -.36], [PI / 2, 0, 0], [1, 1.66, 1]); k.a('gloss', cyl(.29, .35, .24, 22), '#3b424f', [0, 0, 1.12], [-PI / 2, 0, 0]); k.a('glow', cyl(.22, .22, .02, 18), '#ffd38a', [0, 0, 1.24], [PI / 2, 0, 0]);
        for (const s of [-1, 1]) { const f = extr((q) => { q.moveTo(0, -.35); q.lineTo(1.05, .75); q.lineTo(1.08, 1.12); q.lineTo(.6, .92); q.lineTo(0, .85); }, .05, .02); f.rotateX(PI / 2); if (s < 0) f.rotateZ(PI); k.a('gloss', f, [CFG.color, CFG.color], [s * .32, -.05, 0]); k.a('gloss', cap(.1, .6, 12), '#dfe5ed', [s * 1.32, -.05, .85], [PI / 2, 0, 0]); k.a('glow', cyl(.07, .07, .03, 12), '#7fe0ff', [s * 1.32, -.05, 1.26], [PI / 2, 0, 0]); k.a('glow', rbox(.04, .04, .5, .01, 1), '#7fe0ff', [s * 1.32, .06, .8]); }
        k.a('gloss', extr((q) => { q.moveTo(.1, 0); q.lineTo(.95, .72); q.lineTo(1.15, .72); q.lineTo(1.02, 0); }, .05, .02).rotateY(-PI / 2), CFG.color, [0, .28, 0]);
      }, root);
      const fl = [[0, 0, 1.25, 1], [-1.32, -.05, 1.27, .4], [1.32, -.05, 1.27, .4]].map((q) => { const f = part('fl', (k) => { k.a('glow', cone(.2, 1.3, 14), ['#2f5dff', '#ffb04a'], [0, 0, .65], [PI / 2, 0, 0]); k.a('glow', cone(.11, .8, 10), '#fff1c9', [0, 0, .4], [PI / 2, 0, 0]); }, root, q[0], q[1], q[2]); f.userData.s = q[3]; return f; });
      return { g, h: 1.4, r: .8, anim(dt, st) { root.position.y = lerp(.85, .5, st.slide || 0) + Math.sin(st.t * 3) * .05; root.rotation.x = st.air ? .25 : 0; fl.forEach((f) => { const s = f.userData.s * (.75 + rnd(.35) + st.run * .35 + (st.boost ? .9 : 0)); f.scale.set(f.userData.s, f.userData.s, s); }); } };
    }
    function ball() {
      const g = new Group(), root = at(g, 0, .62, 0), b = part('bl', (k) => { k.a('gloss', sph(.6, 32, 24), WH); for (let i = 0; i < 6; i++) k.a('gloss', new THREE.SphereGeometry(.606, 8, 24, i * TAU / 6, TAU / 12), i % 2 ? CFG.color : DARKC, null, [0, 0, PI / 2]); for (const s of [-1, 1]) { k.a('gloss', new THREE.SphereGeometry(.615, 20, 5, 0, TAU, 0, .42), CFG.color, null, [0, 0, s * PI / 2]); k.a('gloss', new THREE.SphereGeometry(.622, 5, 3, 0, TAU, 0, .24), '#ffd23f', null, [0, 0, s * PI / 2]); } }, root);
      let v = 0; return { g, h: 1.2, r: .6, anim(dt, st) { b.rotation.x -= dt * (st.fly ? 5 : st.run * 11); v = damp(v, st.steer || 0, 8, dt); root.rotation.z = -v * .5; root.position.y = .62; root.scale.y = lerp(1, .6, st.slide || 0); } };
    }
    function car(col = CFG.color, type = 'sport') {
      const g = new Group(), root = at(g, 0, 0, 0); part('car' + col + type, carKit(col, type), root); const w = wheels(g); let rl = 0, sp = 0;
      const fl = part('cfl', (k) => { for (const s of [-1, 1]) { k.a('glow', cone(.09, .9, 10), ['#2f5dff', '#8fe0ff'], [s * .5, .34, 2.6], [PI / 2, 0, 0]); } }, root);
      return { g, h: 1.4, r: 1, anim(dt, st) { sp += dt * st.run * 26; rl = damp(rl, st.steer || 0, 7, dt); w.forEach((q, i) => { q.rotation.order = 'YXZ'; q.rotation.y = i < 2 ? -rl * .35 : 0; q.rotation.x = -sp; q.position.y = .34 + (st.fly ? -.05 : 0); }); root.rotation.z = rl * .055; root.rotation.x = (st.boost ? .03 : 0) - (st.brake ? .03 : 0) + (st.air ? .1 : 0); root.position.y = Math.sin(st.t * 31) * .006 * st.run - .22 * (st.slide || 0); fl.visible = !!st.boost || !!st.fly; fl.scale.z = 1 + rnd(.6); fl.position.z = -1.1 * (fl.scale.z - 1) * 1; } };
    }
    const PEOPLE = {
      girl: { girl: 1, skin: '#f0b98f', hair: '#4a2614', top: CFG.color, pants: '#2f3f6b', shoes: '#ff5f8a', bag: '#ffc83d', sleeve: WH },
      boy: { skin: '#e2a677', hair: '#1f1510', top: CFG.color, pants: '#3b4252', shoes: '#e8eef5', bag: '#2f7dd1' },
      robot: { robot: 1, top: CFG.color, eye: '#6ff2ff' },
    };
    function heroBody(t) { return t === 'car' ? car() : t === 'cat' ? quad({ k: 'cat', c: '#f2a24b', belly: '#ffe7c4', st: '#b8621f' }) : t === 'dragon' ? quad({ k: 'dr' + CFG.color, dragon: 1, c: CFG.color, belly: '#' + ACCL.getHexString(), sp: DARKC }) : t === 'eagle' ? eagle() : t === 'rocket' ? rocket() : t === 'ball' ? ball() : person(PEOPLE[t] || PEOPLE.robot); }
    const FLYERS = ['dragon', 'eagle', 'rocket'];
    let head = null;
    function makeHero() {
      const t = CFG.hero, b = heroBody(t), g = new Group(), out = { g, tilt: at(g, 0, 0, 0), x: 0, y: 0, z: 0, b, r: b.r };
      if (KIND === 'race' && !['car', 'rocket', 'ball'].includes(t)) { // карт с открытым верхом
        const kt = at(out.tilt, 0, 0, 0);
        part('kart', (k) => { k.a('gloss', warp(rbox(1.5, .34, 3, .15), (v) => { if (v.z < -.4) v.x *= 1 + (v.z + .4) * .28; }), [CFG.color, DARKC], [0, .42, 0]); k.a('gloss', rbox(1.7, .1, .5, .05), DARKC, [0, .3, -1.6]); k.a('std', rbox(.8, .75, .2, .09), '#20242d', [0, .85, .72], [.2, 0, 0]); k.a('std', rbox(.8, .16, .7, .07), '#20242d', [0, .56, .35]); k.a('gloss', rbox(.95, .5, .55, .14), '#4a5160', [0, .72, 1.15]); for (const s of [-1, 1]) { k.a('gloss', cyl(.09, .11, .7, 12), '#dbe2ea', [s * .35, .8, 1.5], [PI / 2 - .5, 0, 0]); k.a('glow', rbox(.34, .1, .06, .03, 1), '#ff1a1a', [s * .5, .5, 1.52]); k.a('glow', rbox(.3, .12, .08, .04, 1), '#fff6dc', [s * .4, .46, -1.52]); k.a('gloss', rbox(.22, .24, 1.3, .1), CFG.color, [s * .82, .42, .1]); k.a('gloss', rbox(.14, .012, 1.2, .005, 1), WH, [s * .16, .6, -.95]); } k.a('gloss', cyl(.03, .03, .6, 8), '#3b414d', [0, .8, -.42], [.9, 0, 0]); k.a('std', tor(.19, .035, 20), '#15171c', [0, 1, -.28], [-.5, 0, 0]); }, kt);
        const w = WHEELS.map((p) => { const q = at(out.tilt, p[0] * 1.04, .36, p[2] * .82); part('wheel', (k) => wheelKit(k, .35, .25), q); q.scale.set(1.25, 1.03, 1.03); return q; }); b.g.position.set(0, t === 'cat' || t === 'dragon' ? .62 : t === 'eagle' ? .35 : .28, .3); if (t === 'dragon') b.g.scale.setScalar(.9); out.tilt.add(b.g); let sp = 0;
        out.anim = (dt, st) => { st.sit = 1; sp += dt * st.run * 26; w.forEach((q, i) => { q.rotation.order = 'YXZ'; q.rotation.y = i < 2 ? -(st.steer || 0) * .35 : 0; q.rotation.x = -sp; }); b.anim(dt, st); }; out.r = 1; out.h = 1.9;
      } else if (KIND === 'space' && !FLYERS.includes(t)) { // летающая платформа
        part('board', (k) => { const big = t === 'car' ? 1.5 : 1; k.a('gloss', rbox(1.15 * big, .14, 2.5 * big, .07), [CFG.color, DARKC], [0, 0, 0]); k.a('glow', rbox(1.2 * big, .03, 2.3 * big, .01, 1), '#7fe0ff', [0, -.05, 0]); for (const s of [-1, 1]) { k.a('gloss', cap(.15, .8, 12), '#3b424f', [s * .62 * big, -.08, .75 * big], [PI / 2, 0, 0]); k.a('glow', cone(.12, 1, 12), ['#2f5dff', '#9fe8ff'], [s * .62 * big, -.08, 1.75 * big], [PI / 2, 0, 0]); } }, out.tilt, 0, 0, 0);
        b.g.position.y = .07; if (t === 'car') b.g.scale.setScalar(.8); out.tilt.add(b.g); out.anim = (dt, st) => { st.stand = t !== 'ball' && t !== 'car'; b.anim(dt, st); }; out.h = b.h;
      } else { const s = KIND === 'space' ? (t === 'rocket' ? .95 : 1.35) : KIND === 'race' ? (t === 'rocket' ? 1.25 : 1.35) * (t === 'car' ? .74 : 1) : t === 'car' ? (KIND === 'runner' ? .82 : .78) : t === 'rocket' ? .82 : 1.12; b.g.scale.setScalar(s); if (KIND === 'space') b.g.position.y = -.75 * s; out.tilt.add(b.g); out.anim = (dt, st) => { if (KIND === 'space') st.fly = 1; b.anim(dt, st); }; out.h = b.h * s; }
      const sh = new Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: '#000000', transparent: true, opacity: .55, depthWrite: false })); sh.scale.set(KIND === 'race' ? 3 : 1.9, 1, KIND === 'race' ? 5.6 : 1.9); if (KIND === 'space') sh.visible = false; sh.renderOrder = 1; scene.add(sh); out.shadow = sh;
      out.bubble = new Mesh(sph(1, 28, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: U.t, a: { value: 1 } }, vertexShader: 'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=normalize(q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n,p;uniform float t,a;void main(){float k=pow(1.-abs(dot(n,p)),2.2);gl_FragColor=vec4(vec3(.25,.75,1.4)*(k*1.7+.07+.05*sin(n.y*24.+t*7.)),a);}' })); out.bubble.visible = false; out.bubble.scale.setScalar(KIND === 'race' ? 2.5 : 1.5); g.add(out.bubble);
      if (NIGHT && !SPACEW && (KIND === 'race' || KIND === 'runner')) { head = new THREE.SpotLight('#ffeccb', KIND === 'race' ? 900 : 260, 95, .5, .75, 1.55); head.position.set(0, 2.6, KIND === 'race' ? -.5 : 3); head.target.position.set(0, 0, -24); g.add(head, head.target); }
      if (KIND === 'race' && (NIGHT || RAIN)) { const q = new Mesh(redGeo, redMat); q.renderOrder = 2; g.add(q); }
      scene.add(g); return out;
    }

    /* враги */
    const TC = ['#2f7de0', '#f2f4f7', '#ffb11f', '#2fae6b', '#2a2e38', '#8a5cf0', '#d9dee6'];
    const ROCKC = { snow: ['#eef6ff', '#6f8299'], desert: ['#c98a55', '#74452a'], volcano: ['#6a4038', '#1d1416'], candy: ['#ffb0dc', '#a04f9e'], space: ['#9c8fb8', '#362f50'] }[WORLD] || ['#a7a8a4', '#4d4f4c'];
    const EN = {
      car: () => { const g = new Group(), ty = pick(['sedan', 'sedan', 'sport', 'van', 'truck']), c = pick(TC); const m = part('car' + c + ty, carKit(c, ty), g); if (ty === 'sedan' || ty === 'sport') wheels(g); if (NIGHT || RAIN) { const q = new Mesh(redGeo, redMat); q.renderOrder = 2; g.add(q); } return { g, w: 1, l: ty === 'truck' ? 3.8 : 2.2, h: ty === 'truck' ? 3.2 : 1.5, hp: 2, anim() { m.position.y = 0; } }; },
      rock: () => { const g = new Group(), i = 1 + Math.floor(rnd(3)), m = part('erk' + i, (k) => { k.a('std', rockG(1, 2, .1, i * 3), ROCKC, null, null, [1.1, .95, 1]); k.a('std', rockG(.5, 1, .15, i), ROCKC, [.8, -.4, .4]); if (WORLD === 'volcano') for (let j = 0; j < 7; j++) { const a = j * 2.4; k.a('glow', rockG(.17, 1, .2, j), '#ff5a14', [Math.cos(a) * .85, Math.sin(a * 1.7) * .6, Math.sin(a) * .85]); } }, g, 0, .85, 0); const rx = rnd(-1.5, 1.5), ry = rnd(-1.5, 1.5); return { g, w: 1, l: 1, h: 1.7, hp: 2, anim(dt, st) { if (KIND === 'space') { m.rotation.x += rx * dt; m.rotation.y += ry * dt; } else if (KIND !== 'race') { m.rotation.x += dt * 5 * (st.v || 0); } } }; },
      zombie: () => { const o = person({ undead: 1, skin: '#8fb573', hair: '#2f3326', top: pick(['#a5745a', '#6484a8', '#a5749a']), pants: '#5a6176', shoes: '#33291f' }); o.g.scale.setScalar(1.12); return { g: o.g, w: .55, l: .5, h: 1.8, hp: 2, anim(dt, st) { o.anim(dt, { run: .28 + (st.v || 0) * .3, t: st.t }); } }; },
      robot: () => { const o = person({ robot: 1, top: '#b93a3a', eye: '#ff4a2e' }); o.g.scale.setScalar(1.15); return { g: o.g, w: .6, l: .5, h: 1.9, hp: 3, anim(dt, st) { o.anim(dt, { run: .35 + (st.v || 0) * .3, t: st.t }); } }; },
      ghost: () => { const g = new Group(), m = part('gh', (k) => { k.a('soft', warp(lathe([[0, 1.75], [.25, 1.7], [.46, 1.48], [.54, 1.1], [.56, .7], [.64, .25], [.7, 0]], 28), (v) => { const a = Math.atan2(v.z, v.x); if (v.y < .5) { const q = 1 + .16 * Math.sin(a * 6) * (1 - v.y * 2); v.x *= q; v.z *= q; v.y += .12 * Math.sin(a * 6) * (1 - v.y * 2); } }), ['#eaf6ff', '#7fb0ff']); for (const s of [-1, 1]) { k.a('gloss', sph(.1, 14, 10), '#141c3a', [s * .18, 1.28, -.45], null, [.8, 1.35, .4]); k.a('glow', sph(.028, 8, 6), WH, [s * .15, 1.33, -.5]); k.a('soft', cap(.09, .22, 10), '#cfe3ff', [s * .6, .95, -.2], [.9, 0, s * .8]); } k.a('gloss', sph(.09, 14, 10), '#141c3a', [0, 1, -.52], null, [1, 1.3, .3]); }, g); const q = rnd(9); return { g, w: .6, l: .5, h: 1.8, hp: 1, anim(dt, st) { m.position.y = .25 + Math.sin(st.t * 2.6 + q) * .18; m.rotation.z = Math.sin(st.t * 1.7 + q) * .1; } }; },
      ufo: () => { const g = new Group(), m = part('uf', (k) => { k.a('gloss', lathe([[0, -.28], [.5, -.24], [1.25, 0], [1.3, .06], [1.2, .12], [.62, .34], [0, .36]], 34), ['#d3dcea', '#5b6479']); k.a('soft', new THREE.SphereGeometry(.56, 24, 12, 0, TAU, 0, PI / 2), '#8ff5ff', [0, .3, 0], null, [1, 1.1, 1]); k.a('std', sph(.26, 14, 10), '#86e05a', [0, .46, 0]); for (const s of [-1, 1]) k.a('gloss', sph(.07, 10, 8), '#10210a', [s * .1, .54, -.2], null, [1, 1.4, .6]); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.a('glow', sph(.075, 8, 6), i % 2 ? '#ff4fd0' : '#ffe14d', [Math.cos(a) * 1.02, -.09, Math.sin(a) * 1.02]); } k.a('glow', cyl(.34, .22, .06, 18), '#7dffea', [0, -.3, 0]); }, g, 0, 1, 0); const q = rnd(9); return { g, w: 1.2, l: 1.1, h: 1.7, hp: 2, anim(dt, st) { m.rotation.y += dt * 2.2; m.position.y = (KIND === 'space' ? 0 : .85) + Math.sin(st.t * 3 + q) * .12; m.rotation.z = Math.sin(st.t * 2.1 + q) * .14; } }; },
      slime: () => { const g = new Group(), c = pick([['#a6ff7a', '#1f8f45'], ['#ff9ae0', '#a02f9a'], ['#8fe8ff', '#1f6fb5']]), m = part('sl' + c[0], (k) => { k.a('item', warp(sph(.75, 26, 18), (v) => { if (v.y < 0) { v.y *= .35; v.x *= 1.12; v.z *= 1.12; } }), c, [0, .26, 0]); for (const s of [-1, 1]) { k.a('gloss', sph(.16, 14, 10), WH, [s * .24, .6, -.6], null, [1, 1.15, .6]); k.a('gloss', sph(.08, 10, 8), '#10140a', [s * .22, .59, -.69], null, [1, 1.2, .5]); } k.a('std', rbox(.26, .07, .06, .03), '#1a2a14', [0, .32, -.8]); }, g); const q = rnd(9); return { g, w: .8, l: .8, h: 1.1, hp: 1, anim(dt, st) { const s = Math.sin(st.t * 6.5 + q); m.scale.set(1 - s * .1, 1 + s * .18, 1 - s * .1); m.position.y = Math.max(0, s) * .28; } }; },
      snowman: () => { const g = new Group(), m = part('sm', (k) => { k.a('std', sph(.62, 22, 16), [WH, '#b9cbe0'], [0, .52, 0]); k.a('std', sph(.44, 20, 14), [WH, '#c6d5e6'], [0, 1.22, 0]); k.a('std', sph(.32, 20, 14), [WH, '#d2dfec'], [0, 1.78, 0]); k.a('std', cone(.07, .4, 10), '#ff8a2a', [0, 1.78, -.46], [-PI / 2, 0, 0]); for (const s of [-1, 1]) { k.a('glow', sph(.045, 8, 6), '#ff4a3a', [s * .12, 1.88, -.28]); k.a('std', rbox(.14, .03, .03, .01, 1), DK, [s * .12, 1.96, -.28], [0, 0, s * .4]); k.a('std', cyl(.025, .035, .8, 6), '#5a3f28', [s * .7, 1.35, -.1], [0, 0, s * -1.1]); } k.a('std', cyl(.24, .24, .32, 18), DK, [0, 2.2, 0]); k.a('std', cyl(.36, .36, .05, 20), DK, [0, 2.06, 0]); k.a('std', tor(.32, .08, 20), '#e03a4a', [0, 1.52, 0], [PI / 2, 0, 0]); for (let i = 0; i < 3; i++) k.a('std', sph(.04, 6, 5), DK, [0, 1.36 - i * .16, -.42]); }, g); const q = rnd(9); return { g, w: .7, l: .6, h: 2.2, hp: 2, anim(dt, st) { m.rotation.z = Math.sin(st.t * 3.4 + q) * .1; m.position.y = Math.abs(Math.sin(st.t * 3.4 + q)) * .1; } }; },
      low: () => { const g = new Group(); part('lo', (k) => { for (let i = 0; i < 6; i++) k.a('std', rbox(.36, .3, .1, .02, 1), i % 2 ? WH : '#e8372e', [-.9 + i * .36, .72, 0]); k.a('std', rbox(2.2, .05, .12, .02, 1), '#c9ced6', [0, .9, 0]); for (const s of [-1, 1]) { k.a('std', rbox(.1, .9, .1, .03, 1), '#5a616d', [s * .85, .45, 0]); k.a('std', rbox(.14, .08, .7, .03, 1), '#3c424d', [s * .85, .05, 0]); k.a('glow', sph(.09, 10, 8), '#ffb01f', [s * .85, 1.02, 0]); } }, g); return { g, w: 1.05, l: .2, h: .9, anim() {} }; },
      high: () => { const g = new Group(); part('hi', (k) => { for (const s of [-1, 1]) { k.a('gloss', cyl(.09, .11, 2.9, 10), '#8d97a6', [s * 1.12, 1.45, 0]); k.a('glow', sph(.1, 10, 8), '#ff3a3a', [s * 1.12, 2.95, 0]); } k.a('std', rbox(2.5, 1.35, .22, .06), '#20242e', [0, 2.02, 0]); for (let i = 0; i < 5; i++) k.a('glow', extr((q) => { q.moveTo(-.17, .22); q.lineTo(0, 0); q.lineTo(.17, .22); q.lineTo(.17, .02); q.lineTo(0, -.2); q.lineTo(-.17, .02); }, .03, 0), C('#ffc21f').multiplyScalar(.7), [-.9 + i * .45, 2.02, .13]); }, g); return { g, w: 1.15, l: .2, h: 2.7, anim() {} }; },
      cone: () => { const g = new Group(); part('cn', (k) => { k.a('std', rbox(.62, .07, .62, .03), '#e2541d', [0, .04, 0]); k.a('std', cyl(.05, .24, .85, 16), '#ff6a1f', [0, .48, 0]); k.a('std', cyl(.115, .175, .22, 16), WH, [0, .56, 0], null, 1.03); }, g); return { g, w: .35, l: .35, h: .9, soft: 1, anim() {} }; },
    };
    const pool = {};
    function spawn(type, x, y, z, o) { const l = pool[type] || (pool[type] = []); let e = l.length > 5 || (l.length && type !== 'car') ? l.shift() : null; if (!e) e = EN[type](); if (!e.fresh) { e.fresh = 1; e.w0 = e.w; e.l0 = e.l; if (KIND === 'space' && ['zombie', 'robot', 'snowman', 'slime', 'car'].includes(type)) part('plate' + (type === 'car'), (k) => { const q = type === 'car' ? 1.7 : 1; k.a('gloss', cyl(1.05 * q, .6 * q, .22, 28), ['#cfd8e6', '#4b5468'], [0, -.12, 0]); k.a('glow', tor(1.02 * q, .05, 30), '#ff4fd0', [0, -.04, 0], [PI / 2, 0, 0]); k.a('glow', cone(.4 * q, .8, 16), ['#7dffea', '#1d4f7a'], [0, -.6, 0], [PI, 0, 0]); }, e.g); } Object.assign(e, { type, x, y, z, v: 0, vx: 0, vy: 0, dead: 0, done: 0, hpn: 0, sc: 1, ph: rnd(TAU), hurt: 0, big: 0, gate: 0 }, o); e.w = e.w0 * e.sc; e.l = e.l0 * e.sc; e.life = (e.hp + (DIFF > 3 ? 1 : 0) + Math.floor(S.level / 4)) * (e.big ? 6 : 1); e.g.visible = true; e.g.rotation.set(0, e.face || 0, 0); e.g.scale.setScalar(e.sc * (type === 'zombie' ? 1.12 : type === 'robot' ? 1.15 : 1)); e.base = e.g.scale.x; e.g.position.set(x, y, z); scene.add(e.g); foes.push(e); return e; }
    function free(e) { scene.remove(e.g); pool[e.type].push(e); }
    const foes = [];

    /* предметы, бонусы, снаряды */
    const starS = (r, q) => (s) => { for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, d = i % 2 ? r * q : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } s.closePath(); };
    const IT = {
      coin: (k) => { k.a('item', cyl(.46, .46, .1, 28), '#ffb81c', null, [PI / 2, 0, 0]); k.a('item', tor(.44, .055, 28), '#ffd75a'); for (const s of [-1, 1]) k.a('item', extr(starS(.27, .48), .03, .01, 1), '#ffe48a', [0, 0, s * .06]); },
      star: (k) => { k.a('item', extr(starS(.5, .52), .14, .08, 3, 25), ['#ffe25a', '#ff9d1c']); },
      gem: (k) => { const g = new THREE.CylinderGeometry(.27, .5, .2, 8).toNonIndexed(), b = new THREE.ConeGeometry(.5, .6, 8).toNonIndexed(); g.computeVertexNormals(); b.computeVertexNormals(); k.a('item', g, ['#8ff0ff', '#25b8ff'], [0, .22, 0]); k.a('item', b, ['#2fb9ff', '#1a55d8'], [0, -.18, 0], [PI, 0, 0]); },
      heart: (k) => { k.a('item', extr((s) => { s.moveTo(0, -.45); s.bezierCurveTo(-.7, .02, -.5, .5, -.22, .46); s.bezierCurveTo(-.08, .44, 0, .3, 0, .24); s.bezierCurveTo(0, .3, .08, .44, .22, .46); s.bezierCurveTo(.5, .5, .7, .02, 0, -.45); }, .14, .1, 4, 50), ['#ff6a86', '#d4123a']); },
      apple: (k) => { k.a('item', warp(sph(.44, 24, 18), (v) => { const r = Math.hypot(v.x, v.z); v.y -= Math.max(0, .16 - r) * (v.y > 0 ? 1.3 : -.7); if (v.y < 0) { v.x *= 1 + v.y * .3; v.z *= 1 + v.y * .3; } }), ['#ff5340', '#b8141f']); k.a('std', cyl(.025, .035, .24, 6), '#5b3a1f', [.02, .43, 0], [0, 0, -.2]); k.a('item', sph(.14, 10, 8), '#6fd04a', [.17, .5, 0], [0, 0, .5], [1.2, .25, .6]); },
      fish: (k) => { k.a('item', warp(sph(.4, 22, 14), (v) => { v.x *= 1.25; v.y *= .78; v.z *= .5; if (v.x > .1) { v.y *= 1 - (v.x - .1) * .8; } }), ['#ff9b3d', '#ffd9a0']); k.a('item', extr((s) => { s.moveTo(0, 0); s.lineTo(.34, .3); s.quadraticCurveTo(.24, 0, .34, -.3); }, .05, .02), '#ff6a1f', [.38, 0, 0]); k.a('item', extr((s) => { s.moveTo(-.2, 0); s.quadraticCurveTo(0, .3, .22, .22); s.lineTo(.14, 0); }, .04, .015), '#ff6a1f', [0, .24, 0]); for (const s of [-1, 1]) { k.a('gloss', sph(.07, 10, 8), WH, [-.3, .07, s * .13]); k.a('gloss', sph(.04, 8, 6), DK, [-.33, .07, s * .175]); } },
      flower: (k) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.a('item', sph(.2, 14, 10), ['#ff7ba8', '#e02f63'], [Math.cos(a) * .3, Math.sin(a) * .3, 0], [0, 0, a], [1.2, .8, .4]); } k.a('item', sph(.17, 14, 10), '#ffd23f', null, null, [1, 1, .7]); },
      candy: (k) => { k.a('item', sph(.32, 22, 16), '#ff4f9a'); for (let i = 0; i < 3; i++) k.a('item', tor(.325, .035, 22), WH, null, [0, i * PI / 3 + .3, 0]); for (const s of [-1, 1]) k.a('item', cone(.22, .34, 10), ['#ff9ac8', '#ffffff'], [s * .46, 0, 0], [0, 0, s * PI / 2]); },
    };
    const itemG = K('it' + CFG.collect, (k) => { const q = new Kit(); IT[CFG.collect](q); for (const l in q.p) for (const e of q.p[l]) k.a('item', ...e); }).item, IMAX = 110;
    const itemM = new THREE.InstancedMesh(itemG, M.item, IMAX); itemM.frustumCulled = false; itemM.castShadow = true; scene.add(itemM); const items = []; const zero = new Matrix4().makeScale(0, 0, 0); for (let i = 0; i < IMAX; i++) { items.push({ on: 0 }); itemM.setMatrixAt(i, zero); }
    const addItem = (x, y, z, o) => { const q = items.find((i) => !i.on); if (q) Object.assign(q, { on: 1, x, y, z, vx: 0, vz: 0, pull: 0, life: 1e9, ph: z * .12 }, o); return q; };
    const drawItems = (t) => { for (let i = 0; i < IMAX; i++) { const q = items[i]; if (!q.on) { if (q.was) { itemM.setMatrixAt(i, zero); q.was = 0; } continue; } q.was = 1; dummy.position.set(q.x, q.y + Math.sin(t * 3 + q.ph) * .09, q.z); dummy.rotation.set(0, t * 2.6 + q.ph, 0); dummy.scale.setScalar(KIND === 'space' ? 1.25 : 1); dummy.updateMatrix(); itemM.setMatrixAt(i, dummy.matrix); } itemM.instanceMatrix.needsUpdate = true; };
    const PUC = { shield: '#4fb4ff', magnet: '#ff5a6e', slow: '#b98bff' };
    const pups = {}; for (const t in PUC) {
      const g = new Group(), inn = part('pu' + t, (k) => {
        if (t === 'shield') k.a('item', extr((s) => { s.moveTo(0, .42); s.lineTo(.36, .28); s.quadraticCurveTo(.4, -.2, 0, -.45); s.quadraticCurveTo(-.4, -.2, -.36, .28); }, .12, .05), ['#8fd4ff', '#1f6fe0']);
        else if (t === 'magnet') { k.a('item', tor(.28, .11, 18, PI, 10), '#ff3347', [0, 0, 0], [0, 0, PI]); for (const s of [-1, 1]) { k.a('item', cyl(.11, .11, .2, 14), '#ff3347', [s * .28, .1, 0]); k.a('item', cyl(.112, .112, .16, 14), WH, [s * .28, .28, 0]); } }
        else { k.a('item', cyl(.4, .4, .12, 28), WH, null, [PI / 2, 0, 0]); k.a('item', tor(.4, .06, 28), '#8b4dff'); for (const s of [-1, 1]) { k.a('item', rbox(.05, .3, .04, .02, 1), '#2a1f4a', [0, .12, s * .09]); k.a('item', rbox(.2, .05, .04, .02, 1), '#2a1f4a', [.08, 0, s * .09]); } }
      }, g); const b = new Mesh(sph(.78, 24, 18), new THREE.MeshStandardMaterial({ color: PUC[t], emissive: PUC[t], emissiveIntensity: .35, transparent: true, opacity: .26, roughness: .05, depthWrite: false })); g.add(b); g.visible = false; scene.add(g); pups[t] = { t, g, inn, on: 0, x: 0, y: 0, z: 0 };
    }
    const BMAX = 70, bulM = new THREE.InstancedMesh(cap(.09, .7, 8).rotateX(PI / 2), bend(new THREE.MeshBasicMaterial({ color: new Color(3, 3, 3) })), BMAX), bul = []; bulM.frustumCulled = false; scene.add(bulM); for (let i = 0; i < BMAX; i++) { bul.push({ on: 0 }); bulM.setMatrixAt(i, zero); bulM.setColorAt(i, ACCL); }
    const shoot = (x, y, z, vx, vy, vz, foe) => { const b = bul.find((q) => !q.on); if (!b) return; Object.assign(b, { on: 1, x, y, z, vx, vy, vz, foe, l: foe ? 5 : 1.6 }); bulM.setColorAt(bul.indexOf(b), foe ? _c.set('#ff3a4a') : _c.copy(ACCL)); bulM.instanceColor.needsUpdate = true; };
    const drawBul = () => { for (let i = 0; i < BMAX; i++) { const b = bul[i]; if (!b.on) { bulM.setMatrixAt(i, zero); continue; } dummy.position.set(b.x, b.y, b.z); _v.set(b.x + b.vx, b.y + b.vy, b.z + b.vz); dummy.lookAt(_v); dummy.scale.setScalar(b.foe ? 1.7 : 1.15); if (b.foe) dummy.scale.z = .5; dummy.updateMatrix(); bulM.setMatrixAt(i, dummy.matrix); } bulM.instanceMatrix.needsUpdate = true; };

    /* ---------- интерфейс ---------- */
    const root = document.documentElement.style; root.setProperty('--a', CFG.color); root.setProperty('--al', '#' + ACCL.getHexString()); root.setProperty('--at', lum ? '#12161f' : '#ffffff');
    const ui = document.createElement('div'); ui.id = 'ui';
    const key = (s) => '<kbd>' + s + '</kbd>', touchy = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || (navigator.maxTouchPoints > 0 && Math.min(innerWidth, innerHeight) < 600);
    const arrows = key(IC.l) + key(IC.r), space = key('Space');
    const HINT = touchy ? { race: ['<span>' + IC.hand + TXT.tRace + '</span>', '<span>' + IC.bolt + TXT.nitro + '</span>'], runner: ['<span>' + IC.hand + TXT.tRun + '</span>'], space: ['<span>' + IC.hand + TXT.tFly + '</span>', '<span>' + TXT.auto + '</span>'], arena: ['<span>' + IC.hand + TXT.tArena + '</span>', '<span>' + TXT.auto + '</span>'], quiz: ['<span>' + TXT.tQuiz + '</span>'] }[KIND]
      : { race: ['<span>' + arrows + TXT.steer + '</span>', '<span>' + space + TXT.nitro + '</span>', '<span>' + key(IC.d) + TXT.brake + '</span>'], runner: ['<span>' + arrows + TXT.steer + '</span>', '<span>' + key(IC.u) + TXT.jump + '</span>', '<span>' + key(IC.d) + TXT.slide + '</span>'], space: ['<span>' + arrows + key(IC.u) + key(IC.d) + TXT.steer + '</span>', '<span>' + space + TXT.roll + '</span>', '<span>' + TXT.auto + '</span>'], arena: ['<span>' + arrows + key(IC.u) + key(IC.d) + TXT.steer + '</span>', '<span>' + space + TXT.dash + '</span>', '<span>' + TXT.auto + '</span>'], quiz: ['<span>' + key('1') + key('2') + key('3') + key('4') + TXT.kQuiz + '</span>'] }[KIND];
    ui.innerHTML = '<div class="hurt" id="hurt"></div><div class="joy" id="joy"><i></i></div><div class="hud off" id="hud"><div class="box sc"><small>' + TXT.score + '</small><b id="score">0</b><em id="best"></em><div class="lv" id="lives"></div></div><div class="mid"><div class="gl" id="gl"></div><div class="bar"><i id="bar"></i></div></div><div class="rt"><button class="ic" id="bs" aria-label="' + TXT.sound + '">' + IC.son + '</button><button class="ic" id="bp" aria-label="' + TXT.pause + '">' + IC.pause + '</button></div></div>'
      + '<div class="cb" id="cb" style="opacity:0"></div><div class="pw" id="pw"></div><div class="toast" id="toast" role="status"></div><button class="act off" id="act" aria-label="' + (KIND === 'race' ? TXT.nitro : KIND === 'space' ? TXT.roll : TXT.dash) + '" style="--p:100">' + IC.bolt + '</button><div id="fls"></div>'
      + '<div id="quiz" class="go2"></div>'
      + '<div class="scr" id="start"><div><h1 id="ttl"></h1><p>' + TXT.about[KIND] + '</p></div><div><button class="go" id="play">' + IC.play + TXT.play + '</button><div class="hint">' + HINT.join('') + '</div></div></div>'
      + '<div class="scr off" id="pause"><div class="card"><h2>' + TXT.pause + '</h2><p class="sub" id="psub"></p><button class="go" id="cont">' + IC.play + TXT.cont + '</button><button class="g2" id="rest">' + TXT.restart + '</button></div></div>'
      + '<div class="scr off" id="end"><div class="card"><h2 id="eh"></h2><div class="big" id="es"></div><div class="sub">' + TXT.score + '</div><span class="nb off" id="enb">' + TXT.nb + '</span><div class="st" id="est"></div><button class="go" id="again">' + IC.again + TXT.again + '</button></div></div>';
    document.body.appendChild(ui); el('ttl').textContent = CFG.title;
    const show = (id, on) => el(id).classList.toggle('off', !on);
    const seen = {}, set = (id, v, html) => { if (seen[id] !== v) { seen[id] = v; if (html) el(id).innerHTML = v; else el(id).textContent = v; } };
    let toastT; const toast = (s) => { const t = el('toast'); t.textContent = s; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1600); };
    const fls = []; let flc = 0; for (let i = 0; i < 7; i++) { const d = document.createElement('div'); d.className = 'fl'; el('fls').appendChild(d); fls.push(d); }
    const label = (s, x, y, z, col) => { if (quiet) return; _v.set(x, y, z).project(cam); if (_v.z > 1) return; const d = fls[flc++ % 7], X = (_v.x * .5 + .5) * innerWidth, Y = (-_v.y * .5 + .5) * innerHeight; d.textContent = s; d.style.color = col || '#fff'; if (d.animate) d.animate([{ opacity: 0, transform: 'translate(' + X + 'px,' + Y + 'px) translate(-50%,-50%) scale(.6)' }, { opacity: 1, offset: .2, transform: 'translate(' + X + 'px,' + (Y - 26) + 'px) translate(-50%,-50%) scale(1.1)' }, { opacity: 0, transform: 'translate(' + X + 'px,' + (Y - 78) + 'px) translate(-50%,-50%) scale(1)' }], { duration: 850, easing: 'ease-out' }); };

    /* ---------- звук ---------- */
    let quiet = false;
    const snd = {
      on: true, c: null, eng: null, step: 0, next: 0,
      init() { if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; } try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = (this.c = new A()); this.m = c.createGain(); this.m.gain.value = this.on ? .5 : 0; const k = c.createDynamicsCompressor(); this.m.connect(k); k.connect(c.destination); const b = (this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; if (c.state === 'suspended') c.resume(); if (KIND === 'race' || KIND === 'space') { const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(this.m); o.start(); o2.start(); this.eng = { o, o2, f, g }; } } catch (e) { this.c = null; } },
      mute(v) { this.on = v; if (this.c) this.m.gain.setTargetAtTime(v ? .5 : 0, this.c.currentTime, .03); el('bs').innerHTML = v ? IC.son : IC.soff; },
      tone(f, d, ty = 'sine', v = .2, to = 0, at = 0) { if (!this.c || quiet) return; const t = this.c.currentTime + at, o = this.c.createOscillator(), g = this.c.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(this.m); o.start(t); o.stop(t + d + .03); },
      noise(d, v = .2, f = 900, to = 200, at = 0) { if (!this.c || quiet) return; const t = this.c.currentTime + at, s = this.c.createBufferSource(), q = this.c.createBiquadFilter(), g = this.c.createGain(); s.buffer = this.nb; s.loop = true; q.type = 'lowpass'; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(q); q.connect(g); g.connect(this.m); s.start(t); s.stop(t + d + .03); },
      fx(n, k = 0) { if (!this.c) return; ({ item: () => { const f = 880 * Math.pow(1.0595, Math.min(12, k)); this.tone(f, .09, 'triangle', .16); this.tone(f * 1.5, .16, 'triangle', .13, 0, .055); }, hit: () => { this.noise(.45, .55, 1600, 90); this.tone(150, .35, 'sawtooth', .22, 42); }, pow: () => [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .18, 'triangle', .15, 0, i * .06)), jump: () => this.tone(300, .2, 'sine', .2, 720), slide: () => this.noise(.28, .16, 2600, 500), dash: () => { this.noise(.35, .22, 3400, 300); this.tone(220, .25, 'sawtooth', .07, 620); }, shot: () => this.tone(1150, .09, 'square', .035, 320), boom: () => { this.noise(.4, .34, 1300, 70); this.tone(190, .25, 'triangle', .18, 50); }, lane: () => this.tone(420, .06, 'sine', .06, 560), near: () => this.tone(700, .18, 'triangle', .13, 1250), ok: () => [659, 880, 1319].forEach((f, i) => this.tone(f, .2, 'triangle', .17, 0, i * .08)), no: () => { this.tone(220, .3, 'square', .09, 130); this.tone(165, .42, 'square', .08, 90, .12); }, win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, .3, 'triangle', .17, 0, i * .12)), lose: () => [392, 349, 294, 196].forEach((f, i) => this.tone(f, .4, 'triangle', .17, 0, i * .18)), up: () => [440, 554, 659].forEach((f, i) => this.tone(f, .15, 'square', .05, 0, i * .07)), click: () => this.tone(620, .06, 'sine', .11, 840) }[n] || (() => {}))(); },
      tick(playing, v) { if (!this.c) return; const t = this.c.currentTime; if (this.eng) { const on = playing ? (KIND === 'race' ? .055 : .03) : 0, f = 38 + v * 1.5; this.eng.g.gain.setTargetAtTime(on, t, .1); this.eng.o.frequency.setTargetAtTime(f, t, .08); this.eng.o2.frequency.setTargetAtTime(f * .5, t, .08); this.eng.f.frequency.setTargetAtTime(170 + v * 9, t, .1); }
        if (!playing) { this.next = 0; return; } const bpm = 100 + CFG.speed * 6 + S.level * 2, sp = 60 / bpm / 2, B = NIGHT || SPACEW || WORLD === 'volcano' ? [110, 87.31, 130.81, 98] : [130.81, 98, 110, 87.31], mi = NIGHT || SPACEW || WORLD === 'volcano'; if (!this.next) this.next = t + .05;
        while (this.next < t + .12) { const i = this.step++, b = B[Math.floor(i / 8) % 4], at = this.next - t, min = (mi ? [1, 0, 1, 0] : [0, 0, 1, 0])[Math.floor(i / 8) % 4], ch = [1, min ? 1.189 : 1.26, 1.498, 2, 2.245, min ? 2.378 : 2.52]; if (i % 4 === 0) { this.tone(b / 2, sp * 1.7, 'triangle', .15, 0, at); this.tone(120, .1, 'sine', .22, 42, at); } if (i % 4 === 2) this.noise(.05, .035, 7000, 4000, at); if ([0, 2, 3, 5, 6].includes(i % 8)) this.tone(b * 2 * ch[(i * 5 + Math.floor(i / 16) * 3) % 6], sp * 1.3, 'triangle', .045, 0, at); this.next += sp; } },
    };

    /* ---------- состояние ---------- */
    const S = { phase: 'menu', score: 0, lives: CFG.lives, chain: 0, combo: 1, maxCombo: 1, comboT: 0, got: 0, level: 1, t: 0, dist: 0, v: 0, inv: 0, shield: 0, magnet: 0, slow: 0, energy: .5, next: 40, pupT: 9, cd: 0, endT: 0, right: 0, qi: 0, near: 0 };
    const ST = { t: 0, run: 0, steer: 0, air: 0, slide: 0, boost: 0, v: 0 };
    const hero = makeHero(); hero.tx = 0; hero.ty = 0; hero.vy = 0; hero.vx = 0; hero.vz = 0;
    let bkey = 5381; for (const ch of CFG.title + CFG.goal) bkey = (bkey * 33 + ch.charCodeAt(0)) >>> 0; bkey = 'qyran-best-' + KIND + '-' + bkey;
    let best = 0; try { best = +localStorage.getItem(bkey) || 0; } catch (e) { /* в песочнице хранилища нет — рекорд живёт до закрытия */ }
    const keys = {}; let shake = 0, portrait = false; const joy = { x: 0, y: 0 };
    const camP = new V3(0, 5, 12), camL = new V3(0, 1, -8); let camF = 60, camReady = false;
    const byItems = KIND !== 'quiz' && CFG.goal > 0 && CFG.goal < 100; // маленькая цель — это «собрать N предметов»
    const reach = () => { if (S.phase === 'play' && KIND !== 'quiz' && CFG.goal && (byItems ? S.got : S.score) >= CFG.goal) end(true); };
    const add = (n) => { S.score += n; reach(); };
    function chain(n = 1) { S.chain += n; S.comboT = 4.5; const c = Math.min(KIND === 'arena' || KIND === 'space' ? 5 : 9, 1 + Math.floor(S.chain / 5)); if (c > S.combo) { S.combo = c; const b = el('cb'); if (b.animate && !quiet) b.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 260); } S.maxCombo = Math.max(S.maxCombo, S.combo); }
    function hurt(e) { // true — жизнь потеряна
      if (S.inv > 0 || S.phase !== 'play') return false; shake = 1; snd.fx('hit');
      if (S.shield > 0) { S.shield = 0; S.inv = 1.1; burst(hero.x, hero.y + .8, hero.z, C('#6fc4ff'), 26, 9, .6); label(TXT.shield, hero.x, hero.y + 2, hero.z, '#9ad8ff'); return false; }
      S.lives--; S.chain = 0; S.combo = 1; S.inv = 1.9; burst(hero.x, hero.y + .8, hero.z, C('#ffb04a'), 26, 9, .7); puff(hero.x, .5 + hero.y, hero.z, KIND === 'space' ? 3 : 8, KIND === 'space' ? 1 : 2);
      if (!quiet) { const h = el('hurt'); h.style.transition = 'none'; h.style.opacity = 1; void h.offsetWidth; h.style.transition = ''; h.style.opacity = 0; } if (S.lives <= 0) end(false); return true;
    }
    function takeItem(q) { q.on = 0; S.got++; chain(); S.energy = Math.min(1, S.energy + .07); const p = 10 * S.combo; snd.fx('item', S.chain % 13); burst(q.x, q.y, q.z, itC, 7, 4.5, .4); if (S.got % 2 || S.combo > 1) label('+' + p, q.x, q.y + .6, q.z, '#ffe28a'); add(p); }
    const itC = C({ coin: '#ffc93d', star: '#ffd94a', gem: '#59d8ff', heart: '#ff5a7a', apple: '#ff5a4a', fish: '#ffa04a', flower: '#ff7ba8', candy: '#ff6fb0' }[CFG.collect]);
    function updItems(dt, d, cy, rad) {
      for (const q of items) { if (!q.on) continue; q.z += d; q.life -= dt; const dx = hero.x - q.x, dy = hero.y + cy - q.y, dz = hero.z - q.z, L = Math.hypot(dx, dy, dz); if (S.magnet > 0 && L < 15 && S.phase === 'play') q.pull = Math.min(1, q.pull + dt * 3); if (q.pull) { const s = Math.min(1, dt * (5 + q.pull * 13)); q.x += dx * s; q.y += dy * s; q.z += dz * s; } if (S.phase === 'play' && (L < rad || (KIND === 'race' && Math.abs(dx) < 1.5 && Math.abs(dz) < 2 && Math.abs(dy) < 1.5))) takeItem(q); else if (q.z > 12 + (KIND === 'arena' ? 40 : 0) || q.life < 0) q.on = 0; }
      for (const t in pups) { const p = pups[t]; if (!p.on) continue; p.z += d; p.life -= dt; p.g.position.set(p.x, p.y + Math.sin(S.t * 2.4) * .12, p.z); p.inn.rotation.y += dt * 2; const L = Math.hypot(hero.x - p.x, hero.y + cy - p.y, hero.z - p.z); if (S.phase === 'play' && (L < rad + .6 || (KIND === 'race' && Math.abs(hero.x - p.x) < 1.7 && Math.abs(hero.z - p.z) < 2.2))) { p.on = 0; S[t] = t === 'slow' ? 5 : t === 'shield' ? 12 : 9; snd.fx('pow'); burst(p.x, p.y, p.z, C(PUC[t]), 24, 8, .6); toast(TXT[t]); chain(2); } else if (p.z > 12 + (KIND === 'arena' ? 40 : 0) || p.life < 0) p.on = 0; p.g.visible = !!p.on; }
    }
    function dropPup(x, y, z, life = 1e9) { if (!CFG.powerups) return; const l = Object.values(pups).filter((p) => !p.on && !(S[p.t] > 0)); if (!l.length) return; Object.assign(pick(l), { on: 1, x, y, z, life }); }
    function clear() { for (const e of foes.splice(0)) free(e); for (const q of items) q.on = 0; for (const b of bul) b.on = 0; for (const t in pups) { pups[t].on = 0; pups[t].g.visible = false; } }
    function kill(e, pts) { e.dead = 1; S.kills = (S.kills || 0) + 1; snd.fx('boom'); burst(e.x, e.y + e.h * .5, e.z, C('#ffb347'), e.big ? 40 : 16, e.big ? 12 : 7, .7); puff(e.x, e.y + .6, e.z, e.big ? 10 : KIND === 'space' ? 2 : 4, 1.6); chain(); const p = pts * S.combo; label('+' + p, e.x, e.y + e.h + .4, e.z, '#ffd27a'); add(p); }
    const fling = (e) => { e.dead = 1; e.vx = (e.x - hero.x) * 5 + rnd(-3, 3); e.vy = rnd(6, 10); e.vz = -14; };
    function updFoes(dt, each) { for (let i = foes.length - 1; i >= 0; i--) { const e = foes[i]; ST.t = S.t; if (e.dead) { if (e.vy || e.vx) { e.vy -= 24 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.g.rotation.x += dt * 5; e.g.rotation.z += dt * 4; e.dead += dt; } else { e.dead += dt * 5; e.g.scale.setScalar(Math.max(.01, e.base * (2 - e.dead))); } if (e.dead > 2) { free(e); foes.splice(i, 1); continue; } } else { each(e); if (e.done === 2) { free(e); foes.splice(i, 1); continue; } if (e.hurt > 0) { e.hurt -= dt; e.g.scale.setScalar(e.base * (1 + Math.sin(e.hurt * 40) * .07)); } else e.g.scale.setScalar(e.base); } e.g.position.set(e.x, e.y, e.z); e.anim(dt, { t: S.t, v: Math.abs(e.v) || Math.hypot(e.vx, e.vz || 0) }); } }
    const FACE = { car: 0, low: 0, high: 0, cone: 0 }, faceOf = (t) => (t in FACE ? FACE[t] : PI);
    const slowK = () => (S.slow > 0 ? .5 : 1);
    const lvl = () => 1 + .075 * (S.level - 1);

    /* ---------- режимы ---------- */
    const MODES = {
      race: {
        init() { buildRoadWorld(7.6, 4, true); hero.lim = 5.7; },
        start() { S.v = 8; S.next = 30; },
        row() {
          const free = [0, 1, 2, 3], z = -190, X = (i) => (i - 1.5) * 3.35, n = Math.min(3, 1 + (rnd() < .2 + DIFF * .09 + S.level * .03 ? 1 : 0) + (rnd() < DIFF * .05 + S.level * .015 ? 1 : 0));
          for (let i = 0; i < n; i++) { const l = free.splice(Math.floor(rnd(free.length)), 1)[0], ty = rnd() < .13 ? 'cone' : CFG.enemy, sc = ty === 'car' || ty === 'cone' ? 1 : ty === 'rock' ? rnd(1.1, 1.4) : 1.35; if (ty === 'cone') { for (const q of [-.9, 0, .9]) spawn('cone', X(l) + q, 0, z + q * 2, {}); } else spawn(ty, X(l), 0, z - rnd(9), { v: ty === 'car' ? 12 + S.level * .4 : ty === 'rock' ? 0 : rnd(-1.5, 2), face: faceOf(ty), sc, tx: X(l), turn: rnd(3, 9), wv: ty === 'car' || ty === 'rock' ? 0 : rnd(.4, 1.3) }); }
          const l = pick(free), l2 = clamp(l + pick([-1, 0, 0, 1]), 0, 3), g = Math.max(27, 66 - DIFF * 6 - S.level * 1.6); for (let i = 0; i < 6; i++) addItem(lerp(X(l), X(l2), smooth(i / 5)), .95, z - 8 - i * 3.6); S.next = g + rnd(12);
        },
        update(dt, play) {
          const k = slowK(), base = (22 + CFG.speed * 4.6) * Math.min(1.9, lvl()); let boost = play && (keys.act || keys.up) && S.energy > .02;
          if (boost) { S.energy -= dt * .34; if (!ST.boost) snd.fx('dash'); if (S.energy <= .02) keys.act = false; } else S.energy = Math.min(1, S.energy + dt * .03);
          S.v = damp(S.v, play ? base * (boost ? 1.55 : 1) * (keys.down ? .5 : 1) : S.phase === 'menu' ? 15 : 0, play ? 1.7 : 1.6, dt); const d = S.v * dt * k;
          if (play) { hero.tx = clamp(hero.tx + ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * dt * (11 + S.v * .1), -hero.lim, hero.lim); S.next -= d; if (S.next <= 0) this.row(); if ((S.pupT -= dt) <= 0) { S.pupT = rnd(13, 20); dropPup(pick([-5, -1.7, 1.7, 5]), 1.2, -180); } S.dist += d; add(d * .3 * (boost ? 2 : 1)); }
          const px = hero.x; hero.x = damp(hero.x, hero.tx, 8, dt); hero.vx = (hero.x - px) / dt; ST.steer = clamp(hero.vx / 11, -1, 1); ST.boost = boost; ST.brake = keys.down; ST.run = S.v / 40; hero.g.rotation.y = -ST.steer * .2; scroll(d);
          if (S.v > 20 && rnd() < dt * (RAIN ? 60 : 16)) puff(hero.x + pick([-.8, .8]), .15, 2, 1, .7); if (boost) for (const s of [-.5, .5]) spark.add(hero.x + s, .4, 2.3, rnd(-1, 1), rnd(0, 1), 9, .25, .5, C('#59b4ff'), 3);
          updFoes(dt, (e) => {
            e.z += d - e.v * dt * k; if (e.type === 'car') { if (play && (e.turn -= dt) < 0 && DIFF + S.level > 3 && e.z < -28) { e.turn = rnd(5, 10); e.tx = clamp(e.tx + pick([-3.35, 3.35]), -5.03, 5.03); } const o = e.x; e.x = damp(e.x, e.tx, 1.6, dt); e.g.rotation.y = -(e.x - o) / dt * .06; } else if (e.wv) { e.x = clamp(e.tx + Math.sin(S.t * e.wv + e.ph) * 1.5, -6, 6); }
            const dx = Math.abs(e.x - hero.x), hw = e.w + (hero.b.r > .9 || hero.r > .9 ? .82 : .6); if (play && dx < hw && Math.abs(e.z) < e.l + 1.65) { if (e.soft) { fling(e); shake = Math.max(shake, .25); snd.fx('slide'); add(5); } else { const inv = S.inv > 0; hurt(e); fling(e); if (!inv) S.v *= .55; } }
            else if (play && !e.done && e.z > 1.5) { e.done = 1; if (!e.soft && dx < hw + 1.05) { chain(2); S.near++; const p = 15 * S.combo; snd.fx('near'); label(TXT.near + ' +' + p, hero.x + (e.x > hero.x ? -1 : 1), 2.2, 0, '#8fe8ff'); add(p); } } if (e.z > 16) e.done = 2;
          });
          updItems(dt, d, .9, 1.5);
        },
        cam() { const b = ST.boost ? 1 : 0; return portrait ? [hero.x * .72, 5.6, 12.8 + b, hero.x * .5, 1.1, -13, 66 + b * 9] : [hero.x * .72, 3.9, 8.6 + b * .8, hero.x * .45, 1.15, -14, 58 + b * 13]; },
      },
      runner: {
        init() { buildRoadWorld(4.1, 3, false); hero.lane = 1; },
        start() { S.v = 6; S.next = 26; hero.lane = 1; hero.vy = 0; S.slideT = 0; },
        lane(d) { if (S.phase !== 'play') return; const l = clamp(hero.lane + d, 0, 2); if (l !== hero.lane) { hero.lane = l; snd.fx('lane'); } },
        jump() { if (S.phase === 'play' && hero.y < .12) { hero.vy = 9.6; S.slideT = 0; snd.fx('jump'); puff(hero.x, .1, .2, 4); } else S.jq = .14; },
        slide() { if (S.phase !== 'play') return; if (hero.y > .1) hero.vy = -17; S.slideT = .72; snd.fx('slide'); },
        row() {
          const X = (i) => (i - 1) * 2.5, z = -150, L = [0, 1, 2].map(() => { const r = rnd(); return r < .3 - DIFF * .025 ? 0 : r < .52 ? 'low' : r < .7 ? 'high' : 'foe'; }), hard = S.level + DIFF; if (L.every((q) => q === 'foe') || (hard < 5 && L.every((q) => q))) L[Math.floor(rnd(3))] = hard < 5 ? 0 : pick([0, 'low', 'high']); const lane = L.findIndex((q) => !q), use = lane >= 0 ? lane : L.findIndex((q) => q !== 'foe');
          L.forEach((q, i) => { if (!q) return; if (q === 'foe') { const t = CFG.enemy, sc = t === 'car' ? .85 : t === 'rock' ? 1.05 : t === 'ufo' ? .85 : 1.15; spawn(t, X(i), 0, z, { v: t === 'car' ? 0 : -rnd(.5, 1.5 + DIFF * .5), face: faceOf(t), sc }); } else spawn(q, X(i), 0, z, {}); });
          const arc = L[use] === 'low'; for (let i = 0; i < 7; i++) { const dz = (i - 3) * 1.7; addItem(X(use), L[use] === 'high' ? .65 : arc ? .9 + Math.max(0, 1.75 - dz * dz * .075) : .95, z + dz); } if (rnd() < .5) { const j = pick([0, 1, 2]); for (let i = 0; i < 4; i++) addItem(X(j), .95, z - 9 - i * 1.7); }
          S.next = Math.max(13, 25 - DIFF * 1.3 - S.level * .3) + S.v * .22 + rnd(4);
        },
        update(dt, play) {
          const k = slowK(), base = (9 + CFG.speed * 1.9) * Math.min(1.8, lvl()); S.v = damp(S.v, play ? base : S.phase === 'menu' ? 7 : 0, 2, dt); const d = S.v * dt * k;
          if (play) { S.dist += d; add(d * .5); S.next -= d; if (S.next <= 0) this.row(); if ((S.pupT -= dt) <= 0) { S.pupT = rnd(12, 18); dropPup(pick([-2.5, 0, 2.5]), 1.1, -140); } }
          hero.tx = (hero.lane - 1) * 2.5; const px = hero.x; hero.x = damp(hero.x, hero.tx, 13, dt); ST.steer = clamp((hero.x - px) / dt / 9, -1, 1); hero.g.rotation.y = -ST.steer * .45; hero.tilt.rotation.z = -ST.steer * .12;
          S.jq = Math.max(0, (S.jq || 0) - dt); hero.vy -= 26 * dt; hero.y += hero.vy * dt; if (hero.y <= 0) { if (hero.vy < -6) puff(hero.x, .1, .1, 5); hero.y = 0; hero.vy = 0; if (S.jq > 0) this.jump(); }
          S.slideT = Math.max(0, (S.slideT || 0) - dt); ST.air = hero.y > .1 ? 1 : 0; ST.slide = damp(ST.slide, S.slideT > 0 && !ST.air ? 1 : 0, 16, dt); ST.run = S.v / 12; scroll(d); if (ST.slide > .5 || (!ST.air && rnd() < dt * 9)) puff(hero.x, .08, .3, 1, .6);
          updFoes(dt, (e) => {
            e.z += d - e.v * dt * k; const dx = Math.abs(e.x - hero.x); if (play && !e.done && dx < e.w * .55 + .45 && Math.abs(e.z) < e.l + .4) { const hit = e.type === 'low' ? hero.y < .72 : e.type === 'high' ? !(S.slideT > 0 && hero.y < .3) : hero.y < e.h * e.sc * .8; if (hit) { hurt(e); fling(e); return; } }
            if (!e.done && e.z > .9) { e.done = 1; if (play && dx < .9) { chain(); add(10 * S.combo); } } if (e.z > 14) e.done = 2;
          });
          updItems(dt, d, ST.slide > .5 ? .45 : .95, 1.15);
        },
        cam() { return portrait ? [hero.x * .7, 4.7 + hero.y * .25, 8.8, hero.x * .6, 1.5 + hero.y * .2, -9, 64] : [hero.x * .6, 3.7 + hero.y * .25, 6.6, hero.x * .5, 1.35 + hero.y * .25, -9, 60]; },
      },
      space: {
        init() { if (WORLD === 'city') buildRoadWorld(7.6, 4, true); else buildRoadWorld(0); hero.y = hero.ty = 5; },
        start() { S.v = 14; S.next = 30; S.fire = 0; hero.ty = 5; S.spin = 0; },
        act() { if (S.cd <= 0 && S.phase === 'play') { S.cd = 2.2; S.spin = .65; S.inv = Math.max(S.inv, .7); snd.fx('dash'); } },
        row() {
          const bx = portrait ? 4.6 : 8, z = -200, y = () => rnd(1.9, 8.4), r = rnd(), n = 1 + Math.floor(rnd(1, 1.6 + DIFF * .45 + S.level * .16)); if (r < .74) for (let i = 0; i < Math.min(6, n); i++) { const t = rnd() < .35 && (SPACEW || WORLD === 'volcano') ? 'rock' : CFG.enemy, big = t === 'rock' ? rnd(.9, 2.1) : rnd(.95, 1.25); const near = rnd() < .22 + DIFF * .06; spawn(t, near ? clamp(hero.x + rnd(-1.5, 1.5), -bx, bx) : rnd(-bx, bx), near ? clamp(hero.y + rnd(-1.2, .6), 1.6, 8.4) : y(), z - i * 13, { v: t === 'rock' ? rnd(-4, 0) : -rnd(1, 4 + DIFF), face: faceOf(t), sc: big, wv: t === 'rock' ? 0 : rnd(.6, 1.6), ox: 0, fire: rnd(1, 3) }); if (t !== 'rock') foes[foes.length - 1].ox = foes[foes.length - 1].x; }
          if (r > .35) { const cx = rnd(-bx * .6, bx * .6), cy = rnd(3.4, 6.8), m = pick([0, 1, 2]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; if (m === 0) addItem(cx + Math.cos(a) * 1.7, cy + Math.sin(a) * 1.7, z - 26); else if (m === 1) addItem(cx + Math.sin(i * .7) * 2, cy + Math.cos(i * .5), z - 20 - i * 4.2); else addItem(lerp(-cx, cx, i / 7), cy, z - 20 - i * 4.2); } } S.next = Math.max(24, 52 - DIFF * 4 - S.level) + rnd(10);
        },
        update(dt, play) {
          const k = slowK(), bx = portrait ? 5 : 8.8, base = (24 + CFG.speed * 5) * Math.min(1.8, lvl()); S.v = damp(S.v, play ? base : S.phase === 'menu' ? 16 : 5, 1.6, dt); const d = S.v * dt * k; S.cd = Math.max(0, S.cd - dt);
          if (play) { S.dist += d; add(d * .15); const s = dt * 13; hero.tx = clamp(hero.tx + ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * s, -bx, bx); hero.ty = clamp(hero.ty + ((keys.up ? 1 : 0) - (keys.down ? 1 : 0)) * s, 1.7, 8.8); S.next -= d; if (S.next <= 0) this.row(); if ((S.pupT -= dt) <= 0) { S.pupT = rnd(12, 19); dropPup(rnd(-4, 4), rnd(3, 7), -170); }
            if ((S.fire -= dt) <= 0) { S.fire = .17; const on = foes.some((e) => !e.dead && e.z < -4 && e.z > -125 && Math.abs(e.x - hero.x) < e.w + 1.8 && Math.abs(e.y + e.h * .4 - hero.y) < 2.6); if (on) { for (const q of [-.45, .45]) shoot(hero.x + q, hero.y, -1.8, 0, 0, -130); snd.fx('shot'); } } }
          const px = hero.x, py = hero.y; hero.x = damp(hero.x, hero.tx, 7, dt); hero.y = damp(hero.y, hero.ty, 7, dt); const vx = (hero.x - px) / dt, vy = (hero.y - py) / dt; ST.steer = clamp(vx / 10, -1, 1); S.spin = Math.max(0, (S.spin || 0) - dt); hero.tilt.rotation.z = -ST.steer * .75 + (S.spin ? (S.spin / .65) * TAU * (ST.steer < 0 ? 1 : -1) : 0); hero.tilt.rotation.x = clamp(vy / 22, -.4, .4); hero.g.rotation.y = -ST.steer * .22; ST.run = .8; ST.boost = S.spin > 0; ST.fly = 1; scroll(d); if (streaks) streaks.material.uniforms.v.value = S.v;
          if (rnd() < dt * 55 && CFG.hero !== 'eagle' && CFG.hero !== 'dragon') spark.add(hero.x + rnd(-.2, .2), hero.y, 1.6, rnd(-.5, .5), rnd(-.5, .5), 5, .13, .26, C('#7fb8ff'), 2);
          for (const b of bul) { if (!b.on) continue; b.l -= dt; b.x += b.vx * dt * (b.foe ? k : 1); b.y += b.vy * dt * (b.foe ? k : 1); b.z += b.vz * dt * (b.foe ? k : 1); if (b.l < 0 || b.z > 12) { b.on = 0; continue; } if (b.foe && play && Math.hypot(b.x - hero.x, b.y - hero.y, b.z) < 1.1) { b.on = 0; hurt(); } }
          updFoes(dt, (e) => {
            e.z += d - e.v * dt * k; if (e.wv) { e.x = e.ox + Math.sin(S.t * e.wv + e.ph) * 2; e.y += Math.cos(S.t * e.wv * 1.3 + e.ph) * dt * .8; } if (play && DIFF > 2 && e.type !== 'rock' && e.z > -115 && e.z < -35 && (e.fire -= dt) < 0) { e.fire = rnd(2.4, 4.6) - DIFF * .2; const q = 34 / Math.abs(e.z); shoot(e.x, e.y, e.z + 1, (hero.x - e.x) * q, (hero.y - e.y) * q, S.v * .5 + 34, 1); }
            const cy = e.type === 'rock' ? .85 * e.sc : e.h * .4 * e.sc; for (const b of bul) if (b.on && !b.foe && Math.abs(b.z - e.z) < e.l + 2 && Math.abs(b.x - e.x) < e.w + .5 && Math.abs(b.y - e.y - cy) < e.h * .5 * e.sc + .5) { b.on = 0; e.life--; e.hurt = .15; burst(b.x, b.y, e.z + 1, ACCL, 4, 5, .35); if (e.life <= 0) { kill(e, e.type === 'rock' ? 10 : 15); if (rnd() < .3) addItem(e.x, e.y + .5, e.z); return; } }
            if (play && Math.abs(e.z) < e.l + 1 && Math.hypot(e.x - hero.x, e.y + cy - hero.y) < e.w + .85) { hurt(e); kill(e, 0); } if (e.z > 14) e.done = 2;
          });
          updItems(dt, d, 0, 1.75);
        },
        cam() { return portrait ? [hero.x * .8, hero.y * .7 + 3.9, 14.5, hero.x * .72, hero.y * .72 + .7, -20, 64] : [hero.x * .74, hero.y * .68 + 3.5, 10.5, hero.x * .62, hero.y * .7 + 1, -20, 62]; },
      },
      arena: {
        init() { buildArena(); hero.fx = 0; hero.fz = -1; }, obs: [],
        start() { S.next = 1; S.fire = .4; S.bossL = 1; for (let i = 0; i < 9; i++) this.item(); hero.x = hero.z = 0; hero.face = 0; S.dash = 0; },
        item() { const a = rnd(TAU), r = Math.sqrt(rnd()) * 21; addItem(Math.cos(a) * r, .95, Math.sin(a) * r); },
        act() { if (S.cd <= 0 && S.phase === 'play') { S.cd = 1.7; S.dash = .24; S.inv = Math.max(S.inv, .35); snd.fx('dash'); puff(hero.x, .3, hero.z, 8, 1.4); } },
        foe(big) { const a = rnd(TAU), t = CFG.enemy; const x = Math.cos(a) * 24, z = Math.sin(a) * 24; const e = spawn(t, x, 0, z, { sc: big ? 2.3 : t === 'car' ? .72 : t === 'rock' ? 1.1 : rnd(.95, 1.15), sp: (2 + DIFF * .55 + CFG.speed * .25 + rnd(.9) + S.level * .2) * (big ? .7 : t === 'rock' ? 1.9 : t === 'car' ? 1.6 : 1), big, face: 0 }); puff(x, .5, z, 6, 1.6); if (t === 'rock') { const l = Math.hypot(hero.x - x, hero.z - z) || 1; e.vx = (hero.x - x) / l * e.sp; e.vz = (hero.z - z) / l * e.sp; } return e; },
        update(dt, play) {
          const k = slowK(); S.cd = Math.max(0, S.cd - dt); S.dash = Math.max(0, (S.dash || 0) - dt); let ix = 0, iz = 0; if (play) { ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + joy.x; iz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0) + joy.y; } const L = Math.hypot(ix, iz); if (L > 1) { ix /= L; iz /= L; } if (L > .1) { hero.fx = ix / Math.max(.01, Math.min(1, L)); hero.fz = iz / Math.max(.01, Math.min(1, L)); }
          const sp = 7.4 + CFG.speed * .65; if (S.dash > 0) { const q = Math.hypot(hero.fx, hero.fz) || 1; hero.vx = hero.fx / q * 27; hero.vz = hero.fz / q * 27; spark.add(hero.x, .8, hero.z, 0, 1, 0, .4, 1.1, ACCL, 1.6); } else { hero.vx = damp(hero.vx, ix * sp, 12, dt); hero.vz = damp(hero.vz, iz * sp, 12, dt); }
          hero.x += hero.vx * dt; hero.z += hero.vz * dt; const r = Math.hypot(hero.x, hero.z); if (r > 23.6) { hero.x *= 23.6 / r; hero.z *= 23.6 / r; } for (const o of this.obs) { const dx = hero.x - o[0], dz = hero.z - o[1], q = Math.hypot(dx, dz) || 1; if (q < o[2] + .5) { hero.x = o[0] + dx / q * (o[2] + .5); hero.z = o[1] + dz / q * (o[2] + .5); } }
          const V = Math.hypot(hero.vx, hero.vz); let tgt = null, td = 12.5; for (const e of foes) { if (e.dead) continue; const q = Math.hypot(e.x - hero.x, e.z - hero.z); if (q < td) { td = q; tgt = e; } }
          if (S.phase === 'menu') hero.face = 0; else if (tgt) hero.want = Math.atan2(-(tgt.x - hero.x), -(tgt.z - hero.z)); else if (V > .5) hero.want = Math.atan2(-hero.vx, -hero.vz); { const q = (hero.want || 0) - (hero.face || 0); hero.face = (hero.face || 0) + Math.atan2(Math.sin(q), Math.cos(q)) * (1 - Math.exp(-13 * dt)); } hero.g.rotation.y = hero.face; ST.run = V / 8; ST.aim = !!tgt; ST.steer = 0; if (V > 3 && rnd() < dt * 10) puff(hero.x, .1, hero.z, 1, .6);
          if (play) {
            S.dist += V * dt; if ((S.next -= dt * k) <= 0) { const cap = Math.min(20, 4 + DIFF * 1.5 + S.level * 1.5); if (foes.length < cap) this.foe(false); if (foes.length < cap && S.level > 2 && rnd() < .35) this.foe(false); S.next = Math.max(.32, 1.7 - DIFF * .2 - S.level * .1); } if (S.level % 3 === 0 && S.bossL !== S.level) { S.bossL = S.level; this.foe(true); toast(TXT.boss); }
            if ((S.itT = (S.itT || 1) - dt) <= 0) { S.itT = 1.25; if (items.filter((q) => q.on).length < 16) this.item(); } if ((S.pupT -= dt) <= 0) { S.pupT = rnd(11, 17); const a = rnd(TAU); dropPup(Math.cos(a) * 14, 1.1, Math.sin(a) * 14, 14); }
            if ((S.fire -= dt) <= 0 && tgt) { S.fire = .34; const q = td || 1, sx = hero.x - Math.sin(hero.face) * .9, sz = hero.z - Math.cos(hero.face) * .9; shoot(sx, 1.05, sz, (tgt.x - hero.x) / q * 34, 0, (tgt.z - hero.z) / q * 34); snd.fx('shot'); }
          }
          for (const b of bul) { if (!b.on) continue; b.l -= dt; b.x += b.vx * dt; b.z += b.vz * dt; if (b.l < 0 || Math.hypot(b.x, b.z) > 27) b.on = 0; }
          updFoes(dt, (e) => {
            const dx = hero.x - e.x, dz = hero.z - e.z, q = Math.hypot(dx, dz) || 1; if (e.type === 'rock') { e.x += e.vx * dt * k; e.z += e.vz * dt * k; e.g.rotation.y = Math.atan2(-e.vx, -e.vz); if (Math.hypot(e.x, e.z) > 25.5) { e.vx = dx / q * e.sp; e.vz = dz / q * e.sp; } } else { const go = play && !(e.stun > 0) ? 1 : 0; e.stun = Math.max(0, (e.stun || 0) - dt); e.vx = damp(e.vx, dx / q * e.sp * go, 4, dt); e.vz = damp(e.vz || 0, dz / q * e.sp * go, 4, dt); e.x += e.vx * dt * k; e.z += e.vz * dt * k; e.g.rotation.y = Math.atan2(-dx, -dz); }
            for (const o of foes) if (o !== e && !o.dead) { const ax = e.x - o.x, az = e.z - o.z, l = Math.hypot(ax, az) || 1, m = e.w + o.w; if (l < m) { e.x += ax / l * (m - l) * .3; e.z += az / l * (m - l) * .3; } } for (const o of this.obs) { const ax = e.x - o[0], az = e.z - o[1], l = Math.hypot(ax, az) || 1; if (l < o[2] + e.w) { e.x = o[0] + ax / l * (o[2] + e.w); e.z = o[1] + az / l * (o[2] + e.w); } }
            for (const b of bul) if (b.on && Math.hypot(b.x - e.x, b.z - e.z) < e.w + .45) { b.on = 0; e.life--; e.hurt = .16; e.vx += b.vx * .1 / e.sc; e.vz += b.vz * .1 / e.sc; burst(b.x, 1, b.z, ACCL, 4, 4, .35); if (e.life <= 0) { kill(e, e.big ? 100 : 15); if (rnd() < .5 || e.big) for (let i = 0; i < (e.big ? 6 : 1); i++) addItem(e.x + rnd(-1, 1) * (e.big ? 2 : .2), .95, e.z + rnd(-1, 1) * (e.big ? 2 : .2)); return; } }
            if (play && S.dash <= 0 && q < e.w + .55) { if (S.inv <= 0) { hurt(e); hero.vx = dx / q * 16; hero.vz = dz / q * 16; if (e.type === 'rock') kill(e, 0); for (const o of foes) { const ax = o.x - hero.x, az = o.z - hero.z, l = Math.hypot(ax, az) || 1; if (l < 6 && !o.big && !o.dead) { o.vx = ax / l * 20; o.vz = az / l * 20; o.stun = .55; } } } else if (e.type !== 'rock') { e.x = hero.x - dx / q * (e.w + .55); e.z = hero.z - dz / q * (e.w + .55); } }
          });
          updItems(dt, 0, .95, 1.35); if (planets.length && !SPACEW) planets[0].position.set(0, -8, 0); placeSun(hero.x * .5, hero.z * .5); if (wet) wet.material.uniforms.off.value.set(hero.x, 0, hero.z + 4);
        },
        cam() { return portrait ? [hero.x * .92, 15.5, hero.z * .92 + 11.6, hero.x * .92, .6, hero.z * .92 - .4, 58] : [hero.x * .9, 11.4, hero.z * .9 + 11.2, hero.x * .9, .5, hero.z * .9 - 1.4, 54]; },
      },
      quiz: {
        init() { buildRoadWorld(4.1, 3, false); },
        start() { S.v = 9; S.qi = 0; S.right = 0; S.half = S.plus = CFG.powerups ? 1 : 0; this.ask(); },
        ask() {
          const it = CFG.questions[S.qi], T = 34 - DIFF * 4.500; S.qT = S.qM = T; S.wait = 0; S.ord = it.options.map((_, i) => i); for (let i = S.ord.length - 1; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [S.ord[i], S.ord[j]] = [S.ord[j], S.ord[i]]; }
          const q = el('quiz'); q.textContent = ''; const c = document.createElement('div'); c.className = 'qc'; const h = document.createElement('div'); h.className = 'qh'; h.innerHTML = '<span>' + TXT.q + ' ' + (S.qi + 1) + ' ' + TXT.of + ' ' + CFG.questions.length + '</span><div class="bar"><i id="qb"></i></div><span id="qs"></span>'; const t = document.createElement('div'); t.className = 'qt'; t.textContent = it.q; const o = document.createElement('div'); o.className = 'ops';
          this.btn = S.ord.map((oi, i) => { const b = document.createElement('button'); b.className = 'op'; const n = document.createElement('i'); n.textContent = i + 1; const s = document.createElement('span'); s.textContent = it.options[oi]; b.append(n, s); b.onclick = () => this.pick(i); o.appendChild(b); return b; }); c.append(h, t, o);
          if (CFG.powerups) { const l = document.createElement('div'); l.className = 'hl'; const mkb = (ic, s, on, f) => { const b = document.createElement('button'); b.innerHTML = ic + '<span>' + s + '</span>'; b.disabled = !on; b.onclick = () => { b.disabled = true; f(); snd.fx('pow'); }; l.appendChild(b); }; mkb(IC.magnet, TXT.half, S.half && it.options.length > 2, () => { S.half = 0; let n = Math.floor(it.options.length / 2); this.btn.forEach((b, i) => { if (n && S.ord[i] !== it.answer) { n--; b.disabled = true; b.classList.add('dim'); } }); }); mkb(IC.slow, TXT.plus, S.plus, () => { S.plus = 0; S.qT += 10; S.qM = Math.max(S.qM, S.qT); }); c.appendChild(l); }
          q.appendChild(c); q.classList.remove('go2');
        },
        pick(i) {
          if (S.phase !== 'play' || S.wait) return; const it = CFG.questions[S.qi], ok = i >= 0 && S.ord[i] === it.answer; this.btn.forEach((b, j) => { b.disabled = true; if (S.ord[j] === it.answer) { b.classList.add('ok'); b.firstChild.innerHTML = IC.ok; } else if (j === i) { b.classList.add('no'); b.firstChild.innerHTML = IC.no; } else b.classList.add('dim'); });
          if (ok) { S.right++; S.chain += 2; S.combo = Math.min(5, 1 + Math.floor(S.chain / 4)); S.maxCombo = Math.max(S.maxCombo, S.combo); S.comboT = 99; S.score += Math.round((100 + S.qT / S.qM * 100) * S.combo); snd.fx('ok'); toast(TXT.right); S.v = 24; for (let j = 0; j < 9; j++) addItem(0, .95, -16 - j * 2.4); burst(hero.x, hero.y + 1.6, 0, ACCL, 34, 10, .8); S.wait = 1.7; } else { snd.fx('no'); toast(i < 0 ? TXT.timeup : TXT.wrong); S.wait = 2.6; hurt(); }
        },
        update(dt, play) {
          S.v = damp(S.v, S.phase === 'lose' ? 0 : 9, .9, dt); const d = S.v * dt; scroll(d); ST.run = S.v / 12; ST.steer = 0; if (FLYERS.includes(CFG.hero)) { ST.fly = 1; hero.y = 1.1 + Math.sin(S.t * 1.3) * .2; }
          if (play && S.wait > 0) { S.wait -= dt; if (S.wait <= .35) el('quiz').classList.add('go2'); if (S.wait <= 0) { S.qi++; if (CFG.goal && S.right >= CFG.goal) end(true); else if (S.qi >= CFG.questions.length) end(!CFG.goal && S.right * 2 >= CFG.questions.length); else this.ask(); } } else if (play && S.qT > 0) { S.qT -= dt; if (S.qT <= 0) this.pick(-1); const b = el('qb'); if (b) { b.style.width = clamp(S.qT / S.qM * 100, 0, 100) + '%'; b.style.background = S.qT < 6 ? '#ff4d63' : ''; el('qs').textContent = Math.max(0, Math.ceil(S.qT)); } }
          for (const q of items) { if (!q.on) continue; q.z += d; if (q.z > -.6) { q.on = 0; burst(q.x, q.y, 0, itC, 6, 5, .4); snd.fx('item', 4); } }
        },
        cam() { const a = Math.sin(S.t * .16) * .75 + .25, R = portrait ? 9.5 : 7.6; return [Math.sin(a) * R, 2.1 + Math.sin(S.t * .11) * .4, Math.cos(a) * R, 0, 1.45, -2, portrait ? 60 : 50]; },
      },
    };
    function buildArena() {
      const wet2 = RAIN, sty = { city: ['#8f96a0', '#5c636e'], desert: ['#d9ab72', '#a5713f'], snow: ['#c9d8e8', '#8fa5bd'], forest: ['#9a9f86', '#5f6b4c'], space: ['#2a2d58', '#14152e'], sea: ['#c9a27a', '#8d6642'], volcano: ['#4a4045', '#241d21'], candy: ['#ffcfe6', '#f08fc2'] }[WORLD], N = 1024;
      const n = heightTile(256, (a, b) => .55 * fbm(a, b, 24, 3) + .25 * fbm(a, b, 4, 3) + .2 * srnd());
      const c = cv(N, N, (g) => {
        g.fillStyle = sty[0]; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .6; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.drawImage(grayTex(n, 256, 40, 215), x * 256, y * 256); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.translate(N / 2, N / 2);
        const ring = (r, w, s, a = 1) => { g.globalAlpha = a; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = w; g.strokeStyle = s; g.stroke(); g.globalAlpha = 1; };
        for (let r = 1; r < 9; r++) { const R0 = r * 56, k = 6 * r; for (let i = 0; i < k; i++) { const a = (i + (r % 2) * .5) / k * TAU; g.beginPath(); g.arc(0, 0, R0 + 56, a, a + TAU / k); g.arc(0, 0, R0, a + TAU / k, a, true); g.closePath(); g.fillStyle = pick(['rgba(255,255,255,.08)', 'rgba(0,0,0,.08)', 'rgba(0,0,0,.02)', 'rgba(255,255,255,.02)']); g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.26)'; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,255,255,.18)'; g.stroke(); } }
        g.globalAlpha = .85; g.fillStyle = CFG.color; for (let i = 0; i < 24; i++) { g.save(); g.rotate(i / 24 * TAU); g.beginPath(); g.moveTo(-7, -70); g.quadraticCurveTo(0, -128 - (i % 2) * 20, 7, -70); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, 56, 0, TAU); g.fill(); g.globalAlpha = 1; ring(66, 4, '#ffffff', .6); ring(300, 7, CFG.color, .55); ring(486, 16, sty[1]); ring(474, 3, '#ffffff', .4); ring(500, 5, CFG.color, .9);
      });
      const t = tex(c, 1), nt = normalTex(n, 256, wet2 ? 1 : 3); nt.repeat.set(9, 9); const RA = 26, disc = new Mesh(new THREE.CylinderGeometry(RA, RA - (SPACEW ? 6 : 0), SPACEW ? 4 : .5, 72), [std({ color: sty[1], roughness: .8 }), std({ map: t, normalMap: nt, normalScale: new THREE.Vector2(.45, .45), roughness: wet2 ? .28 : SPACEW ? .42 : .88, metalness: SPACEW ? .4 : 0, envMapIntensity: wet2 || SPACEW ? 1.3 : .7 }), std({ color: '#1b1e30' })]); disc.position.y = SPACEW ? -2 : -.25; disc.receiveShadow = true; scene.add(disc);
      const k = new Kit(); for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, x = Math.cos(a) * 25.4, z = Math.sin(a) * 25.4; k.a('std', rbox(.6, 1.1, .6, .1, 1), [C(sty[0]).lerp(C('#ffffff'), .25).getHex(), sty[1]], [x, .55, z], [0, -a, 0]); if (i % 2) k.a('glow', sph(.2, 12, 8), LIT ? ACC : ACC.clone().multiplyScalar(.5), [x, 1.28, z]); k.a('gloss', rbox(.1, .1, 4.6, .03, 1), '#c3cad4', [Math.cos(a + TAU / 64) * 25.3, .78, Math.sin(a + TAU / 64) * 25.3], [0, -a - TAU / 64, 0]); } scene.add(mk(k.geos()));
      const O = [[-10, -8], [11, -6], [-9, 10], [10, 11], [0, -15]], kk = { city: 'tree', desert: 'cactus', snow: 'pine', forest: 'tree', space: 'crystal', sea: 'palm', volcano: 'crystal', candy: 'gum' }[WORLD]; let og = P[kk](); if (og.geos) og = og.geos(); const ms = O.map(([x, z], i) => { dummy.position.set(x, .3, z); dummy.rotation.set(0, i * 2, 0); dummy.scale.setScalar(kk === 'pine' || kk === 'tree' || kk === 'palm' ? .62 : 1); dummy.updateMatrix(); this_obs.push([x, z, 1.5]); return dummy.matrix.clone(); });
      instances({ g: og }, ms, scene); const pk = new Kit(); O.forEach(([x, z]) => { pk.a('std', cyl(1.35, 1.5, .42, 28), [C(sty[0]).lerp(C('#ffffff'), .3).getHex(), sty[1]], [x, .2, z]); pk.a('glow', tor(1.37, .035, 32), LIT ? ACC : ACC.clone().multiplyScalar(.45), [x, .4, z], [PI / 2, 0, 0]); }); scene.add(mk(pk.geos()));
      if (WORLD === 'sea') { water = new Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-PI / 2), waterMat()); water.position.y = -1.2; scene.add(water); }
      else if (!SPACEW) { const g = new THREE.RingGeometry(25.8, 320, 90, 22).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv, cl = [], a = C(WD.g1), b = C(WD.g2); for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), an = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, -.06 + smooth((r - 46) / 60) * terrA * (.7 + .5 * Math.sin(an * 5 + r * .03))); uv.setXY(i, p.getX(i) / 7.5, p.getZ(i) / 7.5); _c.copy(a).lerp(b, .5 + .5 * Math.sin(an * 9 + r * .09)); cl.push(_c.r, _c.g, _c.b); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); const m = new Mesh(g, ground()); m.receiveShadow = true; scene.add(m); }
      for (const pr of propList(true)) { const ms = [], cnt = pr.build != null ? 9 : Math.max(4, Math.round((pr.n || 1) * (pr.tall ? 5 : 4))); for (let i = 0; i < cnt; i++) { const a = pr.build != null ? (i * 4 + pr.build) / 36 * TAU * 1 : pr.step ? i / cnt * TAU : srnd(0, TAU), r = pr.build != null ? (i % 2 ? 88 : 56) : pr.step ? 28 : 29 + srnd(pr.x0, Math.max(pr.x1, 16)), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 14 && (pr.tall || pr.step) && Math.abs(x) < z * 1.3) continue; const s = pr.build != null ? (i % 2 ? 1.5 : 1) : srnd(pr.s0, pr.s1); dummy.position.set(x, pr.float ? srnd(...pr.float) - 6 : pr.sea ? -1.2 : -.1 + smooth((r - 46) / 60) * terrA * (.7 + .5 * Math.sin(a * 5 + r * .03)), z); dummy.rotation.set(0, pr.build != null || pr.step ? (pr.step ? -a : -a + PI) : pr.face ? -a - PI / 2 : srnd(0, TAU), 0); dummy.scale.setScalar(s); dummy.updateMatrix(); ms.push(dummy.matrix.clone()); } instances(pr, ms, scene); }
      backdrop(0);
    }
    const this_obs = MODES.arena.obs;
    const mode = MODES[KIND]; mode.init();

    /* ---------- ход игры ---------- */
    function start() {
      clear(); Object.assign(S, { phase: 'play', score: 0, lives: CFG.lives, chain: 0, combo: 1, maxCombo: 1, comboT: 0, got: 0, level: 1, t: 0, dist: 0, inv: 0, shield: 0, magnet: 0, slow: 0, energy: .5, pupT: rnd(6, 9), cd: 0, endT: 0, kills: 0, near: 0 });
      hero.x = hero.tx = 0; if (KIND !== 'space') hero.y = 0; hero.z = 0; hero.vx = hero.vy = hero.vz = 0; hero.g.visible = true; hero.tilt.rotation.set(0, 0, 0); for (const k in keys) keys[k] = false; joy.x = joy.y = 0; ST.aim = false;
      show('start', 0); show('end', 0); show('pause', 0); show('hud', 1); show('act', KIND === 'race' || KIND === 'space' || KIND === 'arena'); el('quiz').classList.add('go2'); mode.start(); if (KIND !== 'quiz') toast(TXT.ready); try { window.focus(); canvas.focus({ preventScroll: true }); } catch (e) { /* */ }
    }
    function end(win) {
      if (S.phase !== 'play') return; S.phase = win ? 'win' : 'lose'; S.endT = 0; S.shown = false; snd.fx(win ? 'win' : 'lose'); const sc = Math.floor(S.score); S.nb = sc > best && sc > 0; if (S.nb) { best = sc; try { localStorage.setItem(bkey, best); } catch (e) { /* */ } }
      if (win) confetti(); else { shake = 1.3; burst(hero.x, hero.y + .8, hero.z, C('#ff7a3a'), 40, 12, .9); } show('act', 0); el('quiz').classList.add('go2'); keys.act = keys.up = false;
    }
    function endCard() {
      S.shown = true; el('toast').classList.remove('on'); const w = S.phase === 'win'; show('hud', 0); el('eh').textContent = w ? TXT.win : TXT.lose; el('es').textContent = Math.floor(S.score); show('enb', S.nb); el('enb').style.display = S.nb ? '' : 'none';
      const cells = KIND === 'quiz' ? [[TXT.correct, S.right + '/' + CFG.questions.length], [TXT.max, 'x' + S.maxCombo], [TXT.best, best]] : [[TXT.got, S.got], [TXT.max, 'x' + S.maxCombo], [TXT.best, best]]; el('est').innerHTML = cells.map((c) => '<div><b>' + c[1] + '</b>' + c[0] + '</div>').join(''); show('end', 1);
    }
    function pause(on) { if (on && S.phase === 'play') { S.phase = 'pause'; el('psub').textContent = TXT.score + ': ' + Math.floor(S.score); show('pause', 1); snd.tick(false, 0); } else if (!on && S.phase === 'pause') { S.phase = 'play'; show('pause', 0); last = performance.now(); } }
    const click = (id, f) => { el(id).onclick = (e) => { snd.init(); snd.fx('click'); e.currentTarget.blur(); f(); }; };
    click('play', start); click('again', start); click('rest', start); click('cont', () => pause(false)); click('bp', () => pause(S.phase === 'play')); click('bs', () => snd.mute(!snd.on));
    const act = el('act'); act.onpointerdown = (e) => { e.preventDefault(); if (KIND === 'race') keys.act = true; else mode.act && mode.act(); }; act.onpointerup = act.onpointercancel = act.onpointerleave = () => { if (KIND === 'race') keys.act = false; };
    const KM = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'act', ShiftLeft: 'act' };
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const k = KM[e.code]; if (k || e.code === 'Enter') { if (e.code !== 'Enter' || S.phase !== 'play') e.preventDefault(); } if (e.repeat) return;
      if (e.code === 'KeyP' || e.code === 'Escape') { pause(S.phase === 'play'); return; } if (e.code === 'KeyM') { snd.mute(!snd.on); return; } if (k || e.code === 'Enter') snd.init();
      if (S.phase === 'menu' || ((S.phase === 'win' || S.phase === 'lose') && S.shown && S.endT > 1.6)) { if (e.code === 'Space' || e.code === 'Enter') { snd.fx('click'); start(); } return; } if (S.phase === 'pause') { if (e.code === 'Space' || e.code === 'Enter') pause(false); return; }
      if (KIND === 'quiz') { const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); if (n && mode.btn && mode.btn[n[1] - 1] && !mode.btn[n[1] - 1].disabled) mode.pick(n[1] - 1); return; } if (!k) return; keys[k] = true; if (KIND === 'runner') { if (k === 'left') mode.lane(-1); if (k === 'right') mode.lane(1); if (k === 'up' || k === 'act') mode.jump(); if (k === 'down') mode.slide(); } else if (k === 'act' && mode.act) mode.act();
    });
    addEventListener('keyup', (e) => { const k = KM[e.code]; if (k) keys[k] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    let ptr = null;
    canvas.addEventListener('pointerdown', (e) => { snd.init(); if (ptr) return; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* */ } ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), sw: 0 }; if (KIND === 'arena' && S.phase === 'play') { const j = el('joy'); j.style.left = e.clientX + 'px'; j.style.top = e.clientY + 'px'; j.style.opacity = 1; } });
    canvas.addEventListener('pointermove', (e) => {
      if (!ptr || e.pointerId !== ptr.id || S.phase !== 'play') return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y, w = Math.min(innerWidth, 560) * .62;
      if (KIND === 'race') { hero.tx = clamp(hero.tx + dx / w * 11.4, -hero.lim, hero.lim); ptr.x = e.clientX; ptr.y = e.clientY; } else if (KIND === 'space') { const k = (portrait ? 10.5 : 17.6) / w, bx = portrait ? 5 : 8.8; hero.tx = clamp(hero.tx + dx * k, -bx, bx); hero.ty = clamp(hero.ty - dy * k, 1.7, 8.8); ptr.x = e.clientX; ptr.y = e.clientY; }
      else if (KIND === 'arena') { const l = Math.hypot(dx, dy), q = Math.min(1, l / 46), a = Math.atan2(dy, dx); joy.x = l > 7 ? Math.cos(a) * q : 0; joy.y = l > 7 ? Math.sin(a) * q : 0; el('joy').firstChild.style.transform = 'translate(' + Math.cos(a) * q * 40 + 'px,' + Math.sin(a) * q * 40 + 'px)'; }
      else if (KIND === 'runner' && Math.max(Math.abs(dx), Math.abs(dy)) > 27) { if (Math.abs(dx) > Math.abs(dy)) mode.lane(Math.sign(dx)); else if (dy < 0) mode.jump(); else mode.slide(); ptr.sw = 1; ptr.x = e.clientX; ptr.y = e.clientY; }
    });
    const up = (e) => { if (!ptr || e.pointerId !== ptr.id) return; if (KIND === 'runner' && !ptr.sw && performance.now() - ptr.t < 260) mode.jump(); ptr = null; joy.x = joy.y = 0; el('joy').style.opacity = 0; el('joy').firstChild.style.transform = ''; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

    function hud() {
      if (KIND === 'quiz') set('gl', TXT.correct + ': ' + S.right); else if (CFG.goal) set('gl', TXT.goal + ': ' + (byItems ? S.got + ' / ' : '') + CFG.goal); else set('gl', TXT.level + ' ' + S.level);
      const p = KIND === 'quiz' ? S.qi / CFG.questions.length : CFG.goal ? (byItems ? S.got : S.score) / CFG.goal : (S.t % 20) / 20; set('score', String(Math.floor(S.score))); set('best', best ? TXT.best + ' ' + Math.max(best, Math.floor(S.score)) : ''); const w = Math.round(clamp(p, 0, 1) * 100); if (seen.bar !== w) { seen.bar = w; el('bar').style.width = w + '%'; }
      let l = ''; for (let i = 0; i < CFG.lives; i++) l += i < S.lives ? IC.heart : IC.heart.replace('<svg', '<svg class="x"'); set('lives', l, 1); const c = S.combo > 1 && S.phase === 'play'; if (seen.cbo !== c) { seen.cbo = c; el('cb').style.opacity = c ? 1 : 0; } if (c) set('cb', TXT.combo + ' <span>x' + S.combo + '</span>', 1);
      const M2 = { shield: 12, magnet: 9, slow: 5 }; let h = ''; for (const t in M2) if (S[t] > 0) h += '<div style="--c:' + PUC[t] + ';--p:' + Math.round(S[t] / M2[t] * 50) * 2 + '">' + IC[t] + '</div>'; set('pw', h, 1); const a = Math.round((KIND === 'race' ? S.energy : 1 - S.cd / (KIND === 'space' ? 2.2 : 1.7)) * 50) * 2; if (seen.act !== a) { seen.act = a; act.style.setProperty('--p', a); act.classList.toggle('no', KIND === 'race' ? a < 6 : a < 100); }
    }
    function step(dt) {
      S.t += dt; U.t.value += dt; ST.t = U.t.value; const play = S.phase === 'play';
      if (play) { S.inv = Math.max(0, S.inv - dt); S.shield = Math.max(0, S.shield - dt); S.magnet = Math.max(0, S.magnet - dt); S.slow = Math.max(0, S.slow - dt); if (S.comboT > 0 && KIND !== 'quiz' && (S.comboT -= dt) <= 0) { S.chain = 0; S.combo = 1; } const l = 1 + Math.floor(S.t / 20); if (l > S.level && KIND !== 'quiz') { S.level = l; toast(TXT.level + ' ' + l); snd.fx('up'); } }
      const d0 = U.dist.value; mode.update(dt, play); const adv = U.dist.value - d0;
      if (S.phase === 'win' || S.phase === 'lose') { S.endT += dt; if (S.phase === 'win' && rnd() < dt * 1.6) confetti(); if (S.phase === 'lose') { hero.tilt.rotation.z = damp(hero.tilt.rotation.z, KIND === 'race' ? .12 : .5, 3, dt); if (rnd() < dt * 12) puff(hero.x, hero.y + .8, hero.z, 1, 1.4); } if (S.endT > 1.15 && !S.shown) endCard(); }
      hero.g.position.set(hero.x, hero.y, hero.z); hero.g.visible = !(play && S.inv > 0 && (S.inv * 7) % 1 < .32 && !(S.spin > 0) && !(S.dash > 0)); hero.anim(dt, ST); hero.bubble.visible = S.shield > 0 && (S.shield > 2 || Math.floor(S.shield * 8) % 2 === 0); hero.bubble.position.y = KIND === 'space' ? 0 : KIND === 'race' ? .8 : .95; hero.shadow.position.set(hero.x, .05, hero.z); const sk = clamp(1 - hero.y * .3, .3, 1); hero.shadow.material.opacity = .5 * sk;
      spark.up(dt, KIND === 'arena' ? 0 : adv); dust.up(dt, KIND === 'arena' ? 0 : adv); drawItems(U.t.value); drawBul(); if (wet) wet.material.uniforms.v.value = adv / dt;
      const t = U.t.value, on = KIND !== 'arena' && KIND !== 'space' ? 1 : 0, amt = KIND === 'race' ? 1 : .7; U.bend.value.set(on * amt * (Math.sin(U.dist.value * .0021) * .00062 + Math.sin(U.dist.value * .0009 + 2) * .0004), on * (.00042 + amt * Math.sin(U.dist.value * .0016) * .00024));
      camera(dt); shake = Math.max(0, shake - dt * 2.4);
    }
    const _p = new V3(), _l = new V3(); let offV = 0;
    function camera(dt) {
      let c; if (S.phase === 'menu') { const t = U.t.value, a = (KIND === 'race' ? 2.55 : KIND === 'space' ? 2.5 : 2.62) + Math.sin(t * .3) * .42, R = (KIND === 'race' ? 7 : KIND === 'space' ? 6.6 : 5.7) * (portrait ? 1.3 : 1); c = [hero.x + Math.sin(a) * R, hero.y + (KIND === 'space' ? 1.4 : 1.9), hero.z + Math.cos(a) * R, hero.x, hero.y + (KIND === 'space' ? .25 : KIND === 'race' ? .85 : 1.2), hero.z, 46]; } else c = mode.cam();
      _p.set(c[0], c[1], c[2]); _l.set(c[3], c[4], c[5]); if (!camReady) { camP.copy(_p); camL.copy(_l); camF = c[6]; camReady = true; } const k = S.phase === 'menu' ? 3 : S.t < 1.2 && S.phase === 'play' ? 3.2 : 7; camP.lerp(_p, 1 - Math.exp(-k * dt)); camL.lerp(_l, 1 - Math.exp(-k * dt)); camF = damp(camF, c[6], 4, dt); if (KIND === 'quiz') { const o = S.phase === 'play' && S.wait <= .35 && !(el('quiz').classList.contains('go2')) ? (portrait ? .22 : .2) : 0; offV = damp(offV, o, 4, dt); cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * offV, innerWidth, innerHeight); } cam.position.copy(camP); if (shake > 0) { const q = shake * shake * .45, t = U.t.value * 40; cam.position.x += Math.sin(t * 1.1) * q; cam.position.y += Math.sin(t * 1.7 + 1) * q; } cam.lookAt(camL); if (KIND === 'race' && S.phase === 'play') cam.rotateZ(-ST.steer * .025); if (cam.fov !== camF) { cam.fov = camF; cam.updateProjectionMatrix(); } sky.position.copy(cam.position); U.px.value = R.domElement.height / (2 * Math.tan(cam.fov * PI / 360));
    }

    /* ---------- вывод: свечение ярких мест и виньетка ---------- */
    let Q = 2, rtM = null, rA, rB, rC, rD;
    const fsC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsS = new THREE.Scene(), fsQ = new Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))); fsQ.frustumCulled = false; fsS.add(fsQ);
    const fsM = (u, f) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + f });
    const mBr = fsM({ m: { value: null }, p: { value: new THREE.Vector2() }, th: { value: NIGHT || SPACEW ? .95 : 1.5 } }, 'uniform sampler2D m;uniform vec2 p;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.);vec3 q=min(texture2D(m,v+o*p).rgb,vec3(14.));float l=max(q.r,max(q.g,q.b));c+=q*clamp((l-th)/max(l,.001),0.,1.);}gl_FragColor=vec4(c*.25,1.);}');
    const mBl = fsM({ m: { value: null }, p: { value: new THREE.Vector2() } }, 'uniform sampler2D m;uniform vec2 p;void main(){vec3 c=texture2D(m,v).rgb*.227;c+=(texture2D(m,v+p*1.385).rgb+texture2D(m,v-p*1.385).rgb)*.316;c+=(texture2D(m,v+p*3.231).rgb+texture2D(m,v-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
    const mFi = fsM({ m: { value: null }, a: { value: null }, b: { value: null }, k: { value: NIGHT || SPACEW ? .85 : .42 }, asp: { value: 1 } }, 'uniform sampler2D m,a,b;uniform float k,asp;void main(){vec3 c=min(texture2D(m,v).rgb,vec3(40.));c+=(texture2D(a,v).rgb+texture2D(b,v).rgb*1.3)*k;vec2 q=v-.5;c*=1.-dot(q,q)*.55;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}');
    const pass = (m, to) => { fsQ.material = m; R.setRenderTarget(to); R.render(fsS, fsC); };
    function size() {
      const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight); portrait = w / h < .8; const max = [.7e6, 1.4e6, 2.6e6][Q], pr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(max / (w * h))); R.setPixelRatio(pr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const W = R.domElement.width, H = R.domElement.height; if (rtM) [rtM, rA, rB, rC, rD].forEach((r) => r.dispose()); rtM = null;
      if (hdr && Q > 0) { const o = { type: THREE.HalfFloatType, depthBuffer: false }, q = (d) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(W / d)), Math.max(1, Math.round(H / d)), o); rtM = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: Q > 1 ? 4 : 2 }); rA = q(4); rB = q(4); rC = q(12); rD = q(12); }
    }
    R.info.autoReset = false; let calls = 0, tris = 0;
    function draw() {
      calls = R.info.render.calls; tris = R.info.render.triangles; R.info.reset();
      if (!rtM) { R.setRenderTarget(null); R.render(scene, cam); return; } R.setRenderTarget(rtM); R.render(scene, cam); mBr.uniforms.m.value = rtM.texture; mBr.uniforms.p.value.set(1 / rtM.width, 1 / rtM.height); pass(mBr, rA); const bl = (s, t, x, y) => { mBl.uniforms.m.value = s.texture; mBl.uniforms.p.value.set(x / s.width, y / s.height); pass(mBl, t); }; bl(rA, rB, 1, 0); bl(rB, rA, 0, 1); bl(rA, rC, 1, 0); bl(rC, rD, 0, 1); bl(rD, rC, 1.6, 0); bl(rC, rD, 0, 1.6); mFi.uniforms.m.value = rtM.texture; mFi.uniforms.a.value = rA.texture; mFi.uniforms.b.value = rD.texture; pass(mFi, null);
    }
    let shW = 0; const shadowRes = () => { const s = Q > 1 && !SMALL ? 2048 : 1024; if (s !== shW) { shW = s; sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }; shadowRes();
    addEventListener('resize', () => { size(); if (S.phase === 'pause') draw(); }); size();

    /* ---------- цикл ---------- */
    let last = 0, fN = 0, fT = 0, fps = 0, pf = 0;
    function tick(dt) { const n = Math.max(1, Math.ceil(dt / .026)); for (let i = 0; i < n; i++) step(dt / n); }
    function frame(now) {
      requestAnimationFrame(frame); const raw = last ? (now - last) / 1000 : .016; last = now; if (S.phase === 'pause') return; tick(clamp(raw, .001, .06)); hud(); snd.tick(S.phase === 'play', S.v); draw();
      if (raw < .3 && !document.hidden) { fN++; fT += raw; if (fN >= 70) { fps = Math.round(fN / fT); if (fps < 40 && ++pf > 1 && Q > 0) { Q--; pf = 0; size(); shadowRes(); } else if (fps >= 40) pf = 0; fN = 0; fT = 0; } }
    }
    window.__game = {
      state: () => ({ kind: KIND, phase: S.phase, score: Math.floor(S.score), lives: S.lives, combo: S.combo, collected: S.got, level: S.level, best, time: +S.t.toFixed(2), distance: Math.round(S.dist), speed: +S.v.toFixed(1), hero: { x: +hero.x.toFixed(2), y: +hero.y.toFixed(2), z: +hero.z.toFixed(2) }, enemies: foes.length, items: items.filter((q) => q.on).length, shield: S.shield > 0, magnet: S.magnet > 0, slow: S.slow > 0, question: KIND === 'quiz' ? S.qi : undefined, correct: KIND === 'quiz' ? S.right : undefined, fps, quality: Q, draws: calls, triangles: tris }),
      start: () => start(),
      step: (sec) => { quiet = true; const n = Math.round(clamp(+sec || 0, 0, 600) * 60); for (let i = 0; i < n; i++) step(1 / 60); quiet = false; hud(); draw(); return window.__game.state(); },
    };
    step(.016); draw(); const bt = el('boot'); bt.style.opacity = 0; bt.style.pointerEvents = 'none'; setTimeout(() => bt.remove(), 550); requestAnimationFrame(frame);
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const src = (fn) => fn.toString().replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  function build(cfg, baseUrl) {
    const c = normalize(cfg);
    let b = String(baseUrl == null ? '' : baseUrl);
    if (b && !b.endsWith('/')) b += '/';
    if (!/^([a-z][a-z0-9+.-]*:|\/|\.\.?\/)/i.test(b)) b = './' + b;
    const fail = { ru: 'Игра не загрузилась. Проверьте интернет и откройте её ещё раз.', kk: 'Ойын жүктелмеді. Интернетті тексеріп, қайта ашыңыз.', en: 'The game did not load. Check your connection and open it again.' }[c.lang];
    return '<!doctype html>\n<html lang="' + c.lang + '"><head><meta charset="utf-8">'
      + '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">'
      + '<title>' + esc(c.title) + '</title><style>' + CSS + '</style>'
      + '<script type="importmap">{"imports":{"three":' + json(b + 'vendor/three.module.min.js') + '}}</script></head>'
      + '<body><div id="boot"><i></i><b>' + esc(c.title) + '</b><span id="bootmsg"></span></div>'
      + '<script>window.__fail=function(m){var e=document.getElementById("bootmsg");if(e&&document.getElementById("boot")){document.getElementById("boot").className="bad";e.textContent=m||' + json(fail) + ';}};'
      + 'window.addEventListener("error",function(e){if(!window.__game)window.__fail();},true);window.addEventListener("unhandledrejection",function(){if(!window.__game)window.__fail();});</script>'
      + '<script type="module">import * as THREE from "three";\n(' + src(runtime) + ')(THREE,' + json(c) + ');</script></body></html>';
  }
  (typeof window !== 'undefined' ? window : globalThis).QY_GAMES = { kinds, schema, normalize, build, word, color };
})();
