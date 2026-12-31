/* Qyran — приложение чата. Без сборщиков и внешних библиотек.
   Части: утилиты и тексты · запросы к серверу · вход · оболочка и меню · чат и поток ответа · markdown · игры · голос · окна. */
(() => {
'use strict';

/* ================= утилиты ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, s = 's18', extra = '') => `<i class="ic i-${n} ${s}${extra ? ' ' + extra : ''}"></i>`;
const LOGO = '<svg viewBox="0 0 24 24"><path fill="#1A1205" d="M1.5 7.5c3.4 0 6.6 1.8 10.5 6.6 3.9-4.8 7.1-6.6 10.5-6.6-2.7 1.4-6 5-10.5 11.2C7.5 12.5 4.2 8.9 1.5 7.5z"/></svg>';
const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* приватный режим */ } },
};
const isPhone = () => matchMedia('(max-width:760px)').matches;
const finePointer = () => matchMedia('(pointer:fine)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ================= тексты интерфейса ================= */
const UI_LANGS = ['ru', 'kk', 'en'];
const LANGS = window.QY_LANGS || [['ru', 'RU', 'Русский', 'Русский', 'Russian', 'Орыс', 'ru-RU', 0]];
const LBY = Object.fromEntries(LANGS.map((l) => [l[0], l]));
function detectUi() {
  const n = (navigator.language || 'ru').toLowerCase();
  if (n.startsWith('kk')) return 'kk';
  if (n.startsWith('ru')) return 'ru';
  if (n.startsWith('en')) return 'en';
  return 'ru';
}
const S = {
  ui: UI_LANGS.includes(ls.get('qy_ui')) ? ls.get('qy_ui') : detectUi(),
  lang: ls.get('qy_lang') || null,           // язык ответов (код из QY_LANGS)
  autoLang: ls.get('qy_auto_lang', true),
  recent: ls.get('qy_recent', []),
  model: ['fast', 'smart', 'beyond'].includes(ls.get('qy_model')) ? ls.get('qy_model') : 'smart',
  deep: false, search: false,
  me: null, auth: null, limits: null, features: {}, plans: {}, upload: { max_mb: 20, max_files: 6, ext: [] },
  chats: [], chatQuery: '', chatId: null, chat: null, messages: [],
  section: 'chat', agent: '',
  files: [],        // прикреплённые к следующему сообщению
  stream: null,     // {ctrl, el, ...} пока идёт ответ
  game: null, wsTab: 'play',
  voice: { on: false, rec: null, dictating: false },
};
if (!S.lang) S.lang = S.ui;

function t(key, vars) {
  const d = (window.QY_T || {})[S.ui] || {};
  let s = d[key] ?? ((window.QY_T || {}).ru || {})[key] ?? key;
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  return s;
}
function plural(n, forms) {
  if (!Array.isArray(forms)) return forms;
  if (S.ui === 'en') return n === 1 ? forms[0] : forms[1];
  if (S.ui === 'kk') return forms[0];
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return forms[0];
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return forms[1];
  return forms[2];
}
function secs(s) {
  s = Math.max(1, Math.round(+s || 0));
  return s < 60 ? t('sec_s', { n: s }) : t('sec_m', { m: Math.floor(s / 60), s: s % 60 });
}
function bytes(n) { return n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' ' + t('kb') : (n / 1048576).toFixed(1).replace('.0', '') + ' ' + t('mb'); }
function applyI18n(root = document) {
  $$('[data-t]', root).forEach((e) => { e.textContent = t(e.dataset.t); });
  $$('[data-ph]', root).forEach((e) => { e.placeholder = t(e.dataset.ph); });
  $$('[data-tt]', root).forEach((e) => { e.title = t(e.dataset.tt); e.setAttribute('aria-label', t(e.dataset.tt)); });
  document.documentElement.lang = S.ui;
}
function langName(code) {
  const l = LBY[code];
  if (!l) return code;
  return S.ui === 'en' ? l[4] : S.ui === 'kk' ? l[5] : l[3];
}

/* ================= запросы к серверу ================= */
async function api(path, opt = {}) {
  const init = { method: opt.method || 'GET', credentials: 'same-origin', headers: { 'X-Qyran': '1' } };
  if (opt.body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
  let r;
  try { r = await fetch('/api/' + path, init); } catch (e) { return { ok: false, error: 'net' }; }
  let j = null;
  try { j = await r.json(); } catch (e) { j = { ok: false, error: 'server' }; }
  if (r.status === 401 && path !== 'me' && !path.startsWith('auth/')) { showLogin(); }
  return j || { ok: false, error: 'server' };
}
function errText(code) {
  return ({ net: t('err_net'), limit: t('err_limit'), limit_beyond: t('err_limit_beyond'), rate: t('err_rate'), too_big: t('err_too_big', { n: S.upload.max_mb }),
    format: t('err_format'), not_found: t('err_not_found') })[code] || t('err_server');
}

/* ================= уведомления ================= */
let toastTimer = 0;
function toast(text, bad = false) {
  $('.toast')?.remove();
  const d = document.createElement('div');
  d.className = 'toast' + (bad ? ' bad' : '');
  d.innerHTML = ic(bad ? 'x' : 'check', 's18') + '<span></span>';
  d.lastChild.textContent = text;
  document.body.appendChild(d);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => d.remove(), 3600);
}

/* ================= запуск ================= */
async function boot() {
  applyI18n();
  const me = await api('me');
  $('#splash').hidden = true;
  if (!me.ok) { showLogin(me.error === 'net' ? t('err_net') : ''); return; }
  S.auth = me.auth || {};
  if (!me.user) { showLogin(); return; }
  setMe(me);
  showApp();
}
function setMe(me) {
  S.me = me.user; S.limits = me.limits; S.features = me.features || {}; S.plans = me.plans || {}; S.upload = me.upload || S.upload;
}

/* ================= вход ================= */
let gsiReady = false, appleReady = false;
function loadScript(src) {
  return new Promise((res, rej) => {
    if ($(`script[src="${src}"]`)) { res(); return; }
    const s = document.createElement('script');
    s.src = src; s.async = true; s.onload = () => res(); s.onerror = () => rej(new Error('load'));
    document.head.appendChild(s);
  });
}
function rnd(n = 24) { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join(''); }
function loginErr(msg) { $('#lerr').textContent = msg || ''; }

function showLogin(msg = '') {
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('#splash').hidden = true;
  applyI18n($('#login'));
  $$('#loginLang a').forEach((a) => a.classList.toggle('on', a.dataset.ui === S.ui));
  const saved = localStorage.getItem('qy_login_err');
  if (saved) { localStorage.removeItem('qy_login_err'); msg = t('login_err'); }
  loginErr(msg);
  const auth = S.auth || {};
  $('#bDev').hidden = !auth.dev;
  if (auth.google && !gsiReady) setupGoogle(auth.google);
  if (auth.apple && !appleReady) setupApple(auth.apple);
}

async function afterLogin(r) {
  if (!r || !r.ok) { loginErr(r && r.error === 'net' ? t('err_net') : t('login_err')); return; }
  const me = await api('me');
  if (!me.ok || !me.user) { loginErr(t('login_err')); return; }
  S.auth = me.auth || S.auth;
  setMe(me);
  showApp();
}

async function setupGoogle(clientId) {
  try { await loadScript('https://accounts.google.com/gsi/client'); } catch (e) { return; }
  if (!window.google || !google.accounts || !google.accounts.id) return;
  google.accounts.id.initialize({
    client_id: clientId, ux_mode: 'popup', auto_select: false, itp_support: true, use_fedcm_for_prompt: true,
    callback: async (resp) => {
      loginErr('');
      const r = await api('auth/google', { method: 'POST', body: { credential: resp.credential, lang: S.ui } });
      afterLogin(r);
    },
  });
  /* Официальная кнопка Google лежит прозрачным слоем поверх нашей (вид — как в макете, нажатие — настоящее) */
  const box = $('#gsi');
  const w = Math.min(400, Math.max(200, Math.round($('#bGoogle').getBoundingClientRect().width || 360)));
  box.innerHTML = '<div></div>';
  google.accounts.id.renderButton(box.firstChild, { type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'rectangular', width: w, locale: S.ui });
  box.hidden = false;
  gsiReady = true;
}

async function setupApple(clientId) {
  try { await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'); } catch (e) { return; }
  appleReady = !!window.AppleID;
  $('#bApple').dataset.cid = clientId;
}

async function appleSignIn() {
  const cid = (S.auth || {}).apple;
  if (!cid) { loginErr(t('login_apple_off')); return; }
  if (!window.AppleID) { await setupApple(cid); if (!window.AppleID) { loginErr(t('err_net')); return; } }
  const state = rnd(16), nonce = rnd(16);
  ls.set('qy_apple', { state, nonce, lang: S.ui });
  try {
    AppleID.auth.init({ clientId: cid, scope: 'name email', redirectURI: location.origin + '/apple.php', state, nonce, usePopup: true });
    const res = await AppleID.auth.signIn();
    localStorage.removeItem('qy_apple');
    const a = res && res.authorization;
    if (!a || a.state !== state) { loginErr(t('login_err')); return; }
    const r = await api('auth/apple', { method: 'POST', body: { id_token: a.id_token, nonce, user: res.user || null, lang: S.ui } });
    afterLogin(r);
  } catch (e) {
    const code = e && (e.error || e.message) || '';
    if (code === 'popup_closed_by_user' || code === 'user_cancelled_authorize') { localStorage.removeItem('qy_apple'); return; }
    /* всплывающее окно заблокировано — входим во всю вкладку: Apple вернёт на /apple.php */
    AppleID.auth.init({ clientId: cid, scope: 'name email', redirectURI: location.origin + '/apple.php', state, nonce, usePopup: false });
    AppleID.auth.signIn();
  }
}

function initLogin() {
  $('#bGoogle').addEventListener('click', () => {
    if (!(S.auth || {}).google) { loginErr(t('login_google_off')); return; }
    if (!gsiReady) { setupGoogle(S.auth.google); loginErr(t('err_net')); return; }
    /* обычно сюда не доходит: нажатие ловит официальная кнопка поверх */
    google.accounts.id.prompt();
  });
  $('#bApple').addEventListener('click', appleSignIn);
  $('#bDev').addEventListener('click', async () => {
    const r = await api('auth/dev', { method: 'POST', body: { name: 'Александр', lang: S.ui } });
    afterLogin(r);
  });
  $('#loginLang').addEventListener('click', (e) => {
    const a = e.target.closest('a[data-ui]');
    if (!a) return;
    setUi(a.dataset.ui, true);
    showLogin($('#lerr').textContent ? '' : '');
    if (gsiReady && S.auth.google) { gsiReady = false; setupGoogle(S.auth.google); }
  });
}

function setUi(code, alsoAnswer) {
  if (!UI_LANGS.includes(code)) return;
  S.ui = code; ls.set('qy_ui', code);
  if (alsoAnswer) { S.lang = code; ls.set('qy_lang', code); }
  applyI18n();
}

/* ================= разделы ================= */
const SECTIONS = [
  { k: 'chat', icon: 'chat' },
  { k: 'beyond', icon: 'infinity', cls: 'beyond' },
  { k: 'images', icon: 'image', c: '#A98BFF' },
  { k: 'video', icon: 'film', c: '#A98BFF' },
  { k: 'music', icon: 'music', c: '#FF8FA3' },
  { k: 'games', icon: 'game', c: '#55D98C' },
  { k: 'voice', icon: 'wave', c: '#FF8FA3' },
  { k: 'calls', icon: 'phone', c: '#7AB0FF' },
  { k: 'docs', icon: 'file', c: '#7AB0FF' },
  { k: 'research', icon: 'globe', c: '#7AB0FF' },
  { k: 'agents', icon: 'agent', c: '#55D98C' },
];
const SEC = Object.fromEntries(SECTIONS.map((s) => [s.k, s]));
const AGENTS = [
  { k: 'accountant', icon: 'table', c: '#F4B843' },
  { k: 'lawyer', icon: 'shield', c: '#7AB0FF' },
  { k: 'buyer', icon: 'chart', c: '#55D98C' },
  { k: 'smm', icon: 'camera', c: '#FF8FA3' },
  { k: 'translator', icon: 'translate', c: '#A98BFF' },
  { k: 'coder', icon: 'code', c: '#7AB0FF' },
];
const AG = Object.fromEntries(AGENTS.map((a) => [a.k, a]));

/* ================= оболочка ================= */
let shellReady = false;
function showApp() {
  $('#login').hidden = true;
  $('#splash').hidden = true;
  $('#app').hidden = false;
  if (!shellReady) { initShell(); shellReady = true; }
  renderShell();
  loadChats();
  route();
}

function renderShell() {
  applyI18n($('#app'));
  renderNav();
  renderUser();
  renderModelBtn();
  renderTools();
  $('#kNew').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';
  $('#fileIn').accept = (S.upload.ext || []).map((e) => '.' + e).join(',') + ',image/*';
}

function renderNav() {
  const cur = S.chat ? (S.chat.mode || 'chat') : S.section;
  $('#nav').innerHTML = SECTIONS.map((s) => `<a data-k="${s.k}" class="${s.cls || ''}${s.k === cur ? ' on' : ''}" href="#/${s.k === 'chat' ? '' : 's/' + s.k}">${ic(s.icon)}${esc(t('nav_' + s.k))}${s.k === 'beyond' ? '<span class="new">MAX</span>' : ''}</a>`).join('');
}

function renderUser() {
  const u = S.me || {};
  const name = u.name || u.email || 'Qyran';
  const ava = $('#uAva');
  ava.innerHTML = '';
  if (u.avatar && /^https:\/\//.test(u.avatar)) {
    const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = u.avatar;
    img.onerror = () => { ava.textContent = name.trim().charAt(0).toUpperCase(); };
    ava.appendChild(img);
  } else ava.textContent = name.trim().charAt(0).toUpperCase();
  $('#uName').textContent = name;
  $('#uPlan').textContent = t('plan_' + (u.plan || 'free'));
}

function tierLabel(tier) { return tier === 'beyond' ? t('tag_beyond') : tier === 'fast' ? t('tag_fast') : t('tag_smart'); }
function curTier() { return (S.chat && S.chat.mode === 'beyond') || (!S.chat && S.section === 'beyond') ? 'beyond' : S.model; }
function renderModelBtn() {
  const tier = curTier();
  const tag = `<span class="tag${tier === 'beyond' ? ' mx' : ''}">${esc(tierLabel(tier))}</span>`;
  $('#bModel').innerHTML = `Qyran${tier === 'beyond' ? '' : ' 1'} ${tag}${ic('down', 's16')}`;
  const tm = $('#ttlM');
  if (S.chat) tm.innerHTML = `<b>${esc(S.chat.title || '')}</b><span>${esc(tierLabel(tier))}${ic('down', 's16')}</span>`;
  else tm.innerHTML = `<button class="model">Qyran${tier === 'beyond' ? '' : ' 1'} ${tag}${ic('down', 's16')}</button>`;
  $('#ttl').textContent = S.chat ? S.chat.title || '' : '';
  $('#bDots').hidden = !S.chat;
}

function sectionNow() { return S.chat ? (S.chat.mode || 'chat') : S.section; }
function agentNow() { return S.chat ? (S.chat.agent || '') : S.agent; }

function renderTools() {
  const sec = sectionNow();
  const b = $('#bSec');
  const empty = !S.chat && !S.messages.length;
  if (sec !== 'chat' && sec !== 'agents' || agentNow()) {
    const ag = agentNow();
    const label = ag ? t('ag_' + ag) : t('nav_' + sec);
    const iconN = ag ? AG[ag].icon : SEC[sec].icon;
    b.className = 'tool sec' + (sec === 'beyond' ? ' bey' : '');
    b.innerHTML = ic(iconN, 's16') + `<span class="tl">${esc(label)}</span>` + (empty ? ic('x', 's16', 'x') : '');
    b.hidden = false;
  } else b.hidden = true;
  $('#bDeep').classList.toggle('on', S.deep);
  $('#bDeep').hidden = sec === 'beyond' || curTier() === 'beyond';
  $('#bSearch').hidden = !S.features.search || sec === 'research';
  $('#bSearch').classList.toggle('on', S.search);
  $('#input').placeholder = placeholder();
  updateSendBtn();
}
function placeholder() {
  const sec = sectionNow();
  if (agentNow()) return t('ask_agent');
  if (sec === 'games') return S.messages.length ? t('ask_game_more') : t('ask_game');
  const map = { beyond: 'ask_beyond', docs: 'ask_doc', research: 'ask_research', voice: 'ask_voice', images: 'ask_images', video: 'ask_video', music: 'ask_music', calls: 'ask_calls' };
  if (map[sec]) return t(map[sec]);
  return S.messages.length ? t('ask_more') : t('ask');
}

/* ================= маршруты: #/  #/s/раздел  #/s/agents/роль  #/c/чат ================= */
let skipHash = '';
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
function route() {
  if (!S.me) return;
  const h = location.hash.replace(/^#\/?/, '');
  if (skipHash && location.hash === skipHash) { skipHash = ''; return; }
  closeLayer(); closeDrawer();
  const p = h.split('/').filter(Boolean);
  if (p[0] === 'c' && p[1]) { openChat(p[1]); return; }
  if (S.stream) stopStream();
  S.chat = null; S.chatId = null; S.messages = [];
  S.section = p[0] === 's' && SEC[p[1]] ? p[1] : 'chat';
  S.agent = S.section === 'agents' && AG[p[2]] ? p[2] : '';
  closeGame(true);
  renderChat();
}

/* ================= история чатов ================= */
async function loadChats(q = S.chatQuery) {
  const r = await api('chats' + (q ? '?q=' + encodeURIComponent(q) : ''));
  if (!r.ok) return;
  if (q !== S.chatQuery) return;
  S.chats = r.chats || [];
  renderHist();
}
function renderHist() {
  const box = $('#hist');
  const list = S.chats;
  if (!list.length) { box.innerHTML = `<div class="empty">${esc(S.chatQuery ? t('nothing_found') : t('no_chats'))}</div>`; return; }
  const now = new Date(); const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 1000;
  const groups = [['today', d0], ['yesterday', d0 - 86400], ['week', d0 - 7 * 86400], ['month', d0 - 30 * 86400], ['older', -Infinity]];
  let html = '', g = -1;
  for (const c of list) {
    if (!S.chatQuery) {
      let gi = groups.findIndex(([, from]) => c.updated >= from);
      if (gi !== g) { g = gi; html += `<div class="sb-h">${esc(t(groups[gi][0]))}</div>`; }
    }
    const sec = SEC[c.mode] && c.mode !== 'chat' ? `<i class="ic i-${c.agent && AG[c.agent] ? AG[c.agent].icon : SEC[c.mode].icon} s16" style="color:var(--dim);margin-right:8px;vertical-align:-3px"></i>` : '';
    html += `<div class="hi${c.id === S.chatId ? ' on' : ''}" data-id="${esc(c.id)}"><a href="#/c/${esc(c.id)}" title="${esc(c.title)}">${sec}${esc(c.title)}</a><button class="hx" data-chatmenu="${esc(c.id)}">${ic('dots', 's16')}</button></div>`;
  }
  box.innerHTML = html;
}
function upsertChat(c) {
  const i = S.chats.findIndex((x) => x.id === c.id);
  if (i >= 0) S.chats.splice(i, 1);
  S.chats.unshift(Object.assign({ mode: 'chat', agent: '', updated: Date.now() / 1000 }, i >= 0 ? S.chats[i] : {}, c));
  if (!S.chatQuery) renderHist();
}

async function openChat(id) {
  if (S.stream && S.chatId === id) return;
  if (S.stream) stopStream();
  const r = await api('chats/' + encodeURIComponent(id));
  if (!r.ok) { toast(errText(r.error), true); go('#/'); return; }
  S.chat = r.chat; S.chatId = r.chat.id; S.messages = r.messages || [];
  S.section = r.chat.mode || 'chat'; S.agent = r.chat.agent || '';
  closeGame(true);
  renderChat();
  renderHist();
  /* игры: на компьютере сразу открыть последнюю игру справа */
  if (S.chat.mode === 'games' && !isPhone()) {
    for (let i = S.messages.length - 1; i >= 0; i--) {
      const g = S.messages[i].role === 'assistant' && findGame(S.messages[i].content);
      if (g) { openGame(g, false); break; }
    }
  }
}

/* ================= главная раздела (пустой чат) ================= */
function greet() {
  const h = new Date().getHours();
  return h < 5 ? t('greet_night') : h < 12 ? t('greet_morning') : h < 18 ? t('greet_day') : t('greet_evening');
}
function firstName() { return ((S.me && S.me.name) || '').trim().split(/\s+/)[0] || ''; }
/* поле ввода живёт то в приветствии, то внизу — прежде чем перерисовать приветствие, возвращаем его вниз */
let COMPOSER = null;
function parkComposer() {
  COMPOSER = COMPOSER || $('#composer');
  const w = $('#dockWrap');
  if (COMPOSER.parentElement !== w) w.insertBefore(COMPOSER, w.firstChild);
}
function renderHero() {
  parkComposer();
  const hero = $('#hero');
  if (S.chat || S.messages.length) { hero.innerHTML = ''; placeComposer(); return; }
  const sec = S.section, ag = S.agent;
  let h = '';
  if (sec === 'chat') {
    const nm = firstName();
    h = `<section class="hero"><div class="mark">${LOGO}</div><h1>${esc(greet())}${nm ? ', ' + esc(nm) : ''}.<br>${t('hero_q')}</h1><p>${esc(t('hero_p'))}</p></section>
      <div class="hslot" id="hslot"></div>
      <div class="chips">${[['games', 'game', '#55D98C', 'chip_game'], ['docs', 'file', '#7AB0FF', 'chip_doc'], ['beyond', 'infinity', '#C58BFF', 'chip_beyond'], ['research', 'globe', '#7AB0FF', 'chip_research'], ['agents', 'agent', '#55D98C', 'chip_agents'], ['voice', 'wave', '#FF8FA3', 'chip_voice']]
        .map(([k, i, c, l]) => `<a class="chip" style="--c:${c}" href="#/s/${k}">${ic(i, 's16')}${esc(t(l))}</a>`).join('')}</div>
      <div class="cards">${[['deep', 'brain', '', 'card_deep'], ['beyond', 'infinity', '#C58BFF', 'card_beyond'], ['games', 'game', '#55D98C', 'card_games'], ['docs', 'file', '#7AB0FF', 'card_docs'], ['voice', 'wave', '#FF8FA3', 'card_voice'], ['agents', 'agent', '#A98BFF', 'card_agents']]
        .map(([k, i, c, l], n) => `<div class="card${n > 3 ? ' hide-m' : ''}" data-card="${k}"${c ? ` style="--c:${c}"` : ''}><div class="ci">${ic(i)}</div><b>${esc(t(l))}</b><span>${esc(t(l + '_d'))}</span></div>`).join('')}</div>`;
  } else if (sec === 'agents' && !ag) {
    h = `<section class="hero"><div class="mark sec" style="--c:#55D98C">${ic('agent')}</div><h1>${esc(t('h_agents'))}</h1><p>${esc(t('p_agents'))}</p></section>
      <div class="agents">${AGENTS.map((a) => `<a class="card" style="--c:${a.c}" href="#/s/agents/${a.k}"><div class="ci">${ic(a.icon)}</div><b>${esc(t('ag_' + a.k))}</b><span>${esc(t('ag_' + a.k + '_d'))}</span><span class="go">${esc(t('ag_start'))}${ic('right', 's16')}</span></a>`).join('')}</div>`;
  } else if (ag) {
    const a = AG[ag];
    h = `<section class="hero"><div class="mark sec" style="--c:${a.c}">${ic(a.icon)}</div><h1>${esc(t('ag_' + ag))}</h1><p>${esc(t('ag_' + ag + '_d'))}</p></section>
      <div class="hslot" id="hslot"></div>${examples(t('ex_agent'), a.icon, a.c)}`;
  } else {
    const s = SEC[sec];
    const mark = sec === 'beyond' ? `<div class="mark bey">${ic('infinity')}</div>` : `<div class="mark sec" style="--c:${s.c || 'var(--gold)'}">${ic(s.icon)}</div>`;
    h = `<section class="hero">${mark}<h1>${sec === 'beyond' ? t('h_beyond') : esc(t('h_' + sec))}</h1><p>${esc(t('p_' + sec))}</p></section>`;
    if (sec === 'voice') h += `<div class="orb${S.voice.on ? ' live' : ''}" id="orb">${ic(S.voice.on ? 'wave' : 'mic')}</div><div class="orb-t" id="orbT">${esc(S.voice.on ? t('voice_live') : t('voice_tap'))}</div>`;
    h += `<div class="hslot" id="hslot"></div>`;
    if (sec === 'docs') h += `<div class="drop" id="drop">${ic('file', 's24')}<b>${esc(t('drop_t'))}</b><span>${esc(t('drop_s', { n: S.upload.max_mb }))}</span></div>`;
    h += examples(t('ex_' + sec), s.icon, s.c);
  }
  hero.innerHTML = h;
  placeComposer();
}
function examples(list, iconN, c) {
  if (!Array.isArray(list)) return '';
  return `<div class="examples">${list.map((x) => `<a data-ex="${esc(x)}" style="--c:${c || 'var(--gold)'}">${ic(iconN, 's18')}<span>${esc(x)}</span></a>`).join('')}</div>`;
}
/* На компьютере в пустом чате поле ввода стоит под приветствием (как в макете), в переписке — внизу */
function placeComposer() {
  parkComposer();
  const comp = COMPOSER;
  const slot = $('#hslot');
  const hideComposer = !S.chat && S.section === 'agents' && !S.agent;
  $('#dock').hidden = hideComposer;
  if (slot && !isPhone()) { if (comp.parentElement !== slot) slot.appendChild(comp); $('#dock').classList.add('empty'); }
  else { const w = $('#dockWrap'); if (comp.parentElement !== w) w.insertBefore(comp, w.firstChild); $('#dock').classList.remove('empty'); }
  $('#dock .note').hidden = !!(slot && !isPhone());
}

/* ================= лента ================= */
function renderChat() {
  renderNav(); renderModelBtn(); renderTools(); renderHero();
  const th = $('#thread');
  th.innerHTML = '';
  for (let i = 0; i < S.messages.length; i++) th.appendChild(msgEl(S.messages[i], i === S.messages.length - 1));
  $('#scroll').scrollTop = S.messages.length ? $('#scroll').scrollHeight : 0;
  if (!isPhone() && !S.stream) setTimeout(() => { if (document.activeElement !== $('#input')) $('#input').focus({ preventScroll: true }); }, 0);
}

function userEl(m) {
  const d = document.createElement('div');
  d.className = 'u';
  const files = m.files || [];
  if (files.length) {
    const att = document.createElement('div');
    att.className = 'att';
    for (const f of files) {
      if (f.kind === 'image') {
        const img = new Image(); img.alt = f.name; img.loading = 'lazy';
        img.src = f.preview || '/api/files/' + encodeURIComponent(f.id);
        att.appendChild(img);
      } else {
        const s = document.createElement('span');
        s.className = 'af';
        s.innerHTML = `<i class="dot">${ic(/xlsx|csv|tsv/.test(f.name) ? 'table' : 'file', 's16')}</i><span></span>`;
        s.lastChild.textContent = f.name;
        att.appendChild(s);
      }
    }
    d.appendChild(att);
  }
  d.appendChild(document.createTextNode(m.content || ''));
  return d;
}

function msgEl(m, isLast) {
  if (m.role === 'user') return userEl(m);
  const d = document.createElement('div');
  d.className = 'a';
  d.dataset.mid = m.id || '';
  d.innerHTML = `<div class="am">${LOGO}</div><div class="body"><div class="meta-row" hidden></div><div class="wsteps" hidden></div><div class="stage" hidden></div><div class="md"></div><div class="srcs" hidden></div><div class="acts" hidden></div></div>`;
  fillAnswer(d, m, false);
  setActs(d, m, isLast);
  return d;
}

function fillAnswer(d, m, streaming) {
  const meta = m.meta || {};
  const md = $('.md', d);
  const games = [], codes = [];
  md.innerHTML = renderMd(m.content || '', { streaming, games, codes, gameCards: true });
  d._games = games; d._codes = codes;
  if (streaming) md.insertAdjacentHTML('beforeend', '<span class="caret"></span>');
  /* «Думал N с · K вариантов проверено» */
  const mr = $('.meta-row', d);
  renderSteps(d, meta.steps, streaming && !m.content);
  if (!streaming && (meta.drafts || (meta.think_s && !meta.steps))) {
    const s = meta.think_s || meta.secs;
    let h = '';
    if (meta.drafts) h = `<span class="think bey">${ic('infinity', 's16')}${esc(t('thought_beyond', { s: secs(s) }))} · ${esc(t('checked_n', { n: meta.drafts, variants: plural(meta.drafts, t('variants')) }))}</span>`;
    else h = `<span class="think">${ic('brain', 's16')}${esc(t('thought', { s: secs(s) }))}</span>`;
    mr.innerHTML = h; mr.hidden = false;
  } else if (!streaming) mr.hidden = true;
  const src = $('.srcs', d);
  const list = Array.isArray(meta.sources) ? meta.sources : [];
  if (list.length && !streaming) {
    src.innerHTML = list.map((s, i) => {
      let host = ''; try { host = new URL(s.url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
      return `<a class="src" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer nofollow" title="${esc(s.title)}"><i>${i + 1}</i>${esc(host)}</a>`;
    }).join('');
    src.hidden = false;
  } else src.hidden = true;
  if (m.error) { d.classList.add('err'); }
}

/* шаги работы: план, поиск, запуск кода, проверка себя */
function renderSteps(d, items, live) {
  const box = $('.wsteps', d);
  if (!items || !items.length) { box.hidden = true; return; }
  const li = items.map((x) => `<li class="${x.s === 'ok' ? 'ok' : 'run'}">${x.s === 'ok' ? ic('check', 's16') : '<span class="spin"></span>'}<span><b>${esc(x.t)}</b>${x.d ? `<small>${esc(x.d)}</small>` : ''}</span></li>`).join('');
  box.innerHTML = live ? `<ol>${li}</ol>` : `<details><summary>${ic('brain', 's16')}${esc(t('steps_done', { n: items.length }))}${ic('down', 's16')}</summary><ol>${li}</ol></details>`;
  box.hidden = false;
}

function setActs(d, m, isLast) {
  const a = $('.acts', d);
  const meta = m.meta || {};
  d.classList.toggle('waitq', !!meta.wait);
  if (!m.content || meta.wait) { a.hidden = true; return; }
  const rate = meta.rating || 0;
  const time = m.created ? new Date(m.created * 1000).toLocaleTimeString(S.ui === 'en' ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
  a.innerHTML = `<button class="ibtn" data-act="copy" title="${esc(t('copy'))}">${ic('copy')}</button>
    <button class="ibtn" data-act="speak" title="${esc(t('speak'))}">${ic('speaker')}</button>
    <button class="ibtn${rate > 0 ? ' on' : ''}" data-act="like" title="${esc(t('like'))}">${ic('like')}</button>
    <button class="ibtn${rate < 0 ? ' on' : ''}" data-act="dislike" title="${esc(t('dislike'))}">${ic('dislike')}</button>
    ${isLast ? `<button class="ibtn" data-act="regen" title="${esc(t('regen'))}">${ic('refresh')}</button>` : ''}
    <span class="sp"></span><span class="time">Qyran${meta.tier === 'beyond' ? '' : ' 1'} · ${esc(meta.quick ? t('quick_ans') : tierLabel(meta.tier || 'smart'))}${time ? ' · ' + time : ''}</span>`;
  a.hidden = false;
  d._msg = m;
}

/* ================= поле ввода ================= */
function autosize() {
  const ta = $('#input');
  ta.style.height = 'auto';
  ta.style.height = Math.min(ta.scrollHeight, isPhone() ? 160 : 240) + 'px';
  updateSendBtn();
}
function updateSendBtn() {
  const b = $('#bSend');
  const has = $('#input').value.trim() !== '' || S.files.some((f) => f.file);
  if (S.stream) { b.className = 'send stop'; b.innerHTML = ic('stop', 's18'); b.title = t('stop'); return; }
  if (S.voice.on) { b.className = 'voice live'; b.innerHTML = ic('wave', 's18'); b.title = t('voice_stop'); return; }
  if (has) { b.className = 'send'; b.innerHTML = ic('send', 's18'); b.title = ''; }
  else { b.className = 'voice'; b.innerHTML = ic('wave', 's18'); b.title = t('nav_voice'); }
}

/* ---------- файлы ---------- */
const IMG_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
function addFiles(list) {
  for (const file of Array.from(list || [])) {
    if (S.files.length >= (S.upload.max_files || 6)) { toast(t('err_files_max', { n: S.upload.max_files || 6 }), true); break; }
    let ext = (file.name.split('.').pop() || '').toLowerCase();
    let name = file.name;
    if (!file.name.includes('.') && /^image\//.test(file.type)) { ext = file.type.split('/')[1].replace('jpeg', 'jpg'); name = 'image.' + ext; }
    if (!(S.upload.ext || []).includes(ext)) { toast(t('err_format') + ': ' + name, true); continue; }
    if (file.size > (S.upload.max_mb || 20) * 1048576) { toast(t('err_too_big', { n: S.upload.max_mb || 20 }), true); continue; }
    const f = { key: rnd(6), name, ext, size: file.size, isImg: IMG_EXT.includes(ext), status: 'up', progress: 0, file: null, preview: '' };
    if (f.isImg) f.preview = URL.createObjectURL(file);
    S.files.push(f);
    upload(f, file, name);
  }
  renderAttach();
}
function upload(f, file, name) {
  const fd = new FormData();
  fd.append('file', file, name);
  const x = new XMLHttpRequest();
  x.open('POST', '/api/upload');
  x.setRequestHeader('X-Qyran', '1');
  x.upload.onprogress = (e) => { if (e.lengthComputable) { f.progress = e.loaded / e.total; const bar = $(`.fchip[data-key="${f.key}"] .bar i`); if (bar) bar.style.width = Math.round(f.progress * 100) + '%'; } };
  x.onload = () => {
    let j = null; try { j = JSON.parse(x.responseText); } catch (e) { /* */ }
    if (j && j.ok) { f.file = j.file; f.status = 'ok'; }
    else { f.status = 'bad'; toast((j && j.error ? errText(j.error) : t('err_upload')) + ': ' + f.name, true); }
    renderAttach(); updateSendBtn();
  };
  x.onerror = () => { f.status = 'bad'; toast(t('err_upload') + ': ' + f.name, true); renderAttach(); };
  x.send(fd);
}
function renderAttach() {
  const box = $('#attach');
  box.innerHTML = S.files.map((f) => {
    const kind = f.isImg ? '' : /xlsx|csv|tsv/.test(f.ext) ? ' xls' : ' doc';
    const fi = f.isImg ? `<span class="fi"><img src="${esc(f.preview)}" alt=""></span>` : `<span class="fi${kind}">${ic(kind === ' xls' ? 'table' : 'file', 's18')}</span>`;
    const sub = f.status === 'up' ? t('reading') : f.status === 'bad' ? t('err_upload') : (f.file && f.file.pages ? t('pages', { n: f.file.pages }) + ' · ' : '') + bytes(f.size);
    return `<div class="fchip${f.status === 'bad' ? ' bad' : ''}" data-key="${f.key}">${fi}<span class="ft"><b>${esc(f.name)}</b><span>${esc(sub)}</span></span><button class="rm" data-rm="${f.key}">${ic('x', 's16')}</button>${f.status === 'up' ? `<span class="bar"><i style="width:${Math.round(f.progress * 100)}%"></i></span>` : ''}</div>`;
  }).join('');
  updateSendBtn();
}

/* ================= отправка и поток ответа ================= */
function answerLang() {
  const l = LBY[S.lang] || LBY[S.ui] || LANGS[0];
  return { code: l[0], name: l[4] + (l[2] && l[2] !== l[4] ? ' (' + l[2] + ')' : ''), speech: l[6] || l[0] };
}

async function send(text, opt = {}) {
  if (S.stream) return;
  text = (text ?? $('#input').value).trim();
  if (S.files.some((f) => f.status === 'up')) { toast(t('wait_upload')); return; }
  const files = S.files.filter((f) => f.file).map((f) => Object.assign({}, f.file, { preview: f.preview }));
  if (!opt.regenerate && !text && !files.length) return;
  const sec = sectionNow();
  const lang = answerLang();
  const body = {
    chat_id: S.chatId || '', message: text, files: files.map((f) => f.id), model: curTier(), mode: sec, agent: agentNow(),
    lang: lang.code, lang_name: lang.name, auto_lang: !!S.autoLang, deep: !!S.deep, search: !!S.search, regenerate: !!opt.regenerate,
  };
  if (!opt.regenerate) {
    $('#input').value = ''; S.files = []; renderAttach(); autosize();
    const um = { role: 'user', content: text, files, created: Date.now() / 1000 };
    S.messages.push(um);
    if ($('#hero').innerHTML) { parkComposer(); $('#hero').innerHTML = ''; placeComposer(); }
    $$('#thread [data-act="regen"]').forEach((b) => b.remove());
    $('#thread').appendChild(userEl(um));
  } else {
    const last = S.messages[S.messages.length - 1];
    if (last && last.role === 'assistant') { S.messages.pop(); $('#thread').lastElementChild?.remove(); }
  }
  const am = { role: 'assistant', content: '', meta: { tier: body.model, mode: sec } };
  const el = msgEl(am, true);
  $('.acts', el).hidden = true;
  $('#thread').appendChild(el);
  const st = { ctrl: new AbortController(), el, msg: am, t0: Date.now(), stage: '', timer: 0, raf: 0, gotDelta: false, beyond: body.model === 'beyond' };
  S.stream = st;
  showWaiting(st, sec);
  renderTools(); renderModelBtn();
  scrollDown(true);
  let res;
  try {
    res = await fetch('/api/chat', { method: 'POST', credentials: 'same-origin', signal: st.ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'X-Qyran': '1', Accept: 'text/event-stream' }, body: JSON.stringify(body) });
  } catch (e) {
    return finishStream(st, e.name === 'AbortError' ? 'stopped' : t('err_net'));
  }
  const ct = res.headers.get('Content-Type') || '';
  if (!ct.includes('text/event-stream')) {
    let j = {}; try { j = await res.json(); } catch (e) { /* */ }
    if (res.status === 401) { finishStream(st, t('login_err')); showLogin(); return; }
    if (j.limits) { S.limits = j.limits; }
    return finishStream(st, errText(j.error || 'server'));
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        let ev = 'message', data = '';
        for (const line of block.split('\n')) {
          if (line.startsWith('event:')) ev = line.slice(6).trim();
          else if (line.startsWith('data:')) data += line.slice(5).trim();
        }
        if (!data) continue;
        let d; try { d = JSON.parse(data); } catch (e) { continue; }
        onEvent(st, ev, d);
      }
    }
  } catch (e) {
    if (e.name !== 'AbortError') return finishStream(st, t('err_net'));
    return finishStream(st, 'stopped');
  }
  if (S.stream === st) finishStream(st, st.done ? '' : st.msg.content ? '' : t('err_server'));
}

function showWaiting(st, sec) {
  const stage = $('.stage', st.el);
  const label = sec === 'research' ? t('researching') : sec === 'games' ? t('making_game') : t('thinking');
  stage.innerHTML = `<span class="spin"></span><span class="sl">${esc(label)}</span><span class="tm" style="color:var(--dim)"></span>`;
  stage.hidden = false;
  st.timer = setInterval(() => {
    const s = (Date.now() - st.t0) / 1000;
    if (s > 2) $('.tm', stage).textContent = '· ' + secs(s);
  }, 1000);
}

function onEvent(st, ev, d) {
  if (S.stream !== st) return;
  if (ev === 'meta') {
    const isNew = !S.chatId;
    S.chatId = d.chat_id;
    if (!S.chat) S.chat = { id: d.chat_id, title: d.title, mode: d.mode, agent: d.agent, model: d.tier };
    upsertChat({ id: d.chat_id, title: d.title, mode: d.mode, agent: d.agent, updated: Date.now() / 1000 });
    if (isNew) { skipHash = '#/c/' + d.chat_id; location.hash = skipHash; }
    renderModelBtn(); renderTools(); renderNav(); renderHist();
  } else if (ev === 'stage') {
    const stage = $('.stage', st.el);
    const n = d.n || 0;
    const txt = d.step === 'drafts' ? t('drafts_stage', { n, variants: plural(n, t('variants')) }) : d.step === 'judge' ? t('judge_stage') : '';
    if (txt) $('.sl', stage).textContent = txt;
    if (d.step === 'text') $('.sl', stage).textContent = d.text || t('thinking');
    if (d.step === 'steps') { st.msg.meta.steps = d.items; renderSteps(st.el, d.items, true); const c = d.items.filter((x) => x.s === 'run').pop(); if (c) { $('.sl', stage).textContent = c.t + '…'; stage.hidden = false; } scrollDown(); }
  } else if (ev === 'reset') {
    /* проверка нашла ошибку: прежний текст заменяем исправленным */
    st.msg.content = ''; st.gotDelta = false; $('.stage', st.el).hidden = false; fillAnswer(st.el, st.msg, true);
  } else if (ev === 'delta') {
    if (!st.gotDelta) { st.gotDelta = true; $('.stage', st.el).hidden = true; }
    st.msg.content += d.t || '';
    if (!st.raf) st.raf = requestAnimationFrame(() => { st.raf = 0; if (S.stream === st) { fillAnswer(st.el, st.msg, true); scrollDown(); } });
  } else if (ev === 'error') {
    st.errorText = d.message || t('err_server');
  } else if (ev === 'done') {
    st.done = true;
    st.msg.id = d.message_id; st.el.dataset.mid = d.message_id; st.msg.meta = d.meta || st.msg.meta; st.msg.created = Date.now() / 1000;
    if (d.limits) S.limits = d.limits;
    if (S.chat && d.title) S.chat.title = d.title;
  }
}

function finishStream(st, err) {
  if (S.stream !== st) return;
  clearInterval(st.timer);
  if (st.raf) cancelAnimationFrame(st.raf);
  S.stream = null;
  const el = st.el;
  $('.stage', el).hidden = true;
  if (err === 'stopped') { st.msg.meta = Object.assign({}, st.msg.meta, { stopped: true }); err = st.msg.content ? '' : t('stopped'); }
  if (st.errorText && !st.msg.content) err = st.errorText;
  if (err && !st.msg.content) {
    st.msg.error = true;
    el.classList.add('err');
    $('.md', el).innerHTML = `<p>${esc(err)}</p>`;
    const a = $('.acts', el);
    a.innerHTML = `<button class="btn" data-act="regen">${ic('refresh', 's16')}${esc(t('regen'))}</button>`;
    a.hidden = false;
    el._msg = st.msg;
  } else {
    fillAnswer(el, st.msg, false);
    S.messages.push(st.msg);
    setActs(el, st.msg, true);
    if (st.msg.meta && st.msg.meta.stopped) toast(t('stopped'));
    const g = findGame(st.msg.content);
    if (g) openGame(g, true);
    if (S.voice.on) speak(st.msg.content, () => { if (S.voice.on) voiceListen(); });
  }
  if (S.chat && S.chat.mode === 'beyond' || st.beyond) { /* остаток «За гранью ума» виден в меню модели */ }
  renderTools(); renderModelBtn(); renderHist();
  scrollDown();
}

/* модель докачалась: ответ на отложенный вопрос появляется на его месте */
window.addEventListener('qy-live', (e) => {
  const d = e.detail;
  if (S.chatId !== d.chat) return;
  const el = $(`#thread .a[data-mid="${d.id}"]`), m = S.messages.find((x) => String(x.id) === String(d.id));
  if (!el || !m) return;
  el.classList.remove('waitq');
  const stage = $('.stage', el), last = S.messages[S.messages.length - 1] === m && !S.stream;
  if (d.stage && !d.text) {
    if (d.stage.step === 'steps') renderSteps(el, d.stage.items, true);
    const run = d.stage.step === 'steps' ? (d.stage.items.filter((x) => x.s === 'run').pop() || {}).t : d.stage.text;
    stage.innerHTML = `<span class="spin"></span><span class="sl">${esc(run || t('thinking'))}</span>`;
    stage.hidden = false; $('.md', el).innerHTML = '';
    return;
  }
  if (!d.text && !d.done) return;
  stage.hidden = true;
  m.content = d.text;
  if (d.done) { m.meta = d.meta; m.created = d.created; }
  fillAnswer(el, m, !d.done);
  if (d.done) { setActs(el, m, last); const g = last && findGame(m.content); if (g) openGame(g, true); }
  if (last) scrollDown();
});

function stopStream() {
  const st = S.stream;
  if (!st) return;
  st.ctrl.abort();
  finishStream(st, 'stopped');
}

function scrollDown(force) {
  const sc = $('#scroll');
  const near = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 160;
  if (force || near) sc.scrollTop = sc.scrollHeight;
}

/* ================= markdown ================= */
function safeUrl(u) {
  u = String(u || '').trim();
  return /^(https?:\/\/|mailto:)/i.test(u) ? u : '';
}
/* формулы LaTeX от модели — обычным текстом: «$1220 \times 2$» → «1220 × 2» */
function plainMath(x) {
  const f = (m) => m.replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}/g, '$1').replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1 / $2').replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
    .replace(/\\(times|cdot|approx|leq?|geq?|neq?|pm|div|to|rightarrow|Rightarrow|quad|,|;|%|\$)/g, (a, k) => ({ times: '×', cdot: '·', approx: '≈', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', pm: '±', div: '÷', to: '→', rightarrow: '→', Rightarrow: '⇒', quad: ' ', '%': '%', $: '$' }[k] || ' ')).replace(/\\left|\\right/g, '').replace(/\^2\b/g, '²').replace(/\^3\b/g, '³');
  return x.replace(/\$\$\s*(.+?)\s*\$\$/g, (a, m) => f(m)).replace(/\\[([]\s*(.+?)\s*\\[)\]]/g, (a, m) => f(m)).replace(/\$([^\s$][^$\n]{0,240}?)\$/g, (a, m) => (/[\\=^×]/.test(m) ? f(m) : a));
}
function inline(src) {
  const codes = [];
  let s = String(src).replace(/`([^`\n]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = plainMath(s);
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (m, alt, u) => { const url = safeUrl(u.replace(/&amp;/g, '&')); return url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${alt || url}</a>` : alt; });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (m, txt, u) => { const url = safeUrl(u.replace(/&amp;/g, '&')); return url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${txt}</a>` : txt; });
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?'"])/g, (m, p, u) => `${p}<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u}</a>`);
  s = s.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+?)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>').replace(/(^|[^_\w])_([^_\s][^_]*?)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+?)~~/g, '<del>$1</del>');
  s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${esc(codes[+i])}</code>`);
  return s;
}

const KW = {
  js: 'const let var function return if else for while do switch case break continue new class extends import export from default async await try catch finally throw typeof instanceof in of this null undefined true false yield delete void static get set',
  py: 'def return if elif else for while in not and or is None True False class import from as with try except finally raise lambda pass break continue global nonlocal yield async await print self',
  php: 'function return if else elseif foreach for while as echo new class public private protected static const array null true false try catch throw use namespace require include match fn',
  sql: 'select from where and or not insert into values update set delete create table index join left right inner outer on group by order limit having as distinct primary key null is in like count sum avg min max',
  sh: 'if then else fi for do done while case esac function in echo export cd sudo apt npm pip git curl',
  css: '',
};
KW.ts = KW.js; KW.javascript = KW.js; KW.typescript = KW.js; KW.jsx = KW.js; KW.python = KW.py; KW.bash = KW.sh; KW.shell = KW.sh; KW.zsh = KW.sh;
KW.java = KW.js + ' int long double float boolean void char byte short public private protected final abstract interface implements package';
KW.c = 'int long double float char void return if else for while do switch case break continue struct typedef const static unsigned signed sizeof include define';
KW.cpp = KW.c + ' class public private protected template typename namespace using new delete auto std'; KW.go = 'func return if else for range package import var const type struct map chan go defer select case switch nil true false';
KW.rust = 'fn let mut return if else for while loop match impl struct enum trait use pub mod crate self Self true false Some None Ok Err';
function highlight(code, lang) {
  lang = (lang || '').toLowerCase();
  if (lang === 'html' || lang === 'xml' || lang === 'svg' || lang === 'htm') {
    return esc(code).replace(/(&lt;\/?)([a-zA-Z][\w-]*)/g, '$1<span class="tk-k">$2</span>').replace(/([\w-]+)=(&quot;[^&]*?&quot;)/g, '<span class="tk-f">$1</span>=<span class="tk-s">$2</span>').replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="tk-c">$1</span>');
  }
  const kw = KW[lang];
  if (kw === undefined && lang !== 'json') return esc(code);
  const words = new Set((kw || 'true false null').split(' '));
  const hashComment = ['py', 'python', 'sh', 'bash', 'shell', 'zsh', 'yaml', 'yml', 'rb', 'ruby'].includes(lang);
  const re = hashComment
    ? /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)/g
    : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|--[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)/g;
  let out = '', last = 0, m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    const [tok, com, str, num, fn, word] = m;
    if (com !== undefined && !(lang !== 'sql' && com.startsWith('--'))) out += `<span class="tk-c">${esc(tok)}</span>`;
    else if (com !== undefined) out += esc(tok);
    else if (str !== undefined) out += `<span class="tk-s">${esc(tok)}</span>`;
    else if (num !== undefined) out += `<span class="tk-n">${esc(tok)}</span>`;
    else if (fn !== undefined) out += words.has(fn) || words.has(fn.toLowerCase()) ? `<span class="tk-k">${esc(tok)}</span>` : `<span class="tk-f">${esc(tok)}</span>`;
    else if (word !== undefined) out += words.has(word) || (lang === 'sql' && words.has(word.toLowerCase())) ? `<span class="tk-k">${esc(tok)}</span>` : esc(tok);
    else out += esc(tok);
    last = m.index + tok.length;
  }
  return out + esc(code.slice(last));
}

function isGameHtml(code, lang) {
  const c = code.slice(0, 600).toLowerCase();
  return (lang === 'html' || lang === 'htm' || lang === '') && code.length > 300 && (c.includes('<!doctype html') || c.includes('<html'));
}
function gameTitle(html) {
  const m = /<title[^>]*>([^<]{1,80})<\/title>/i.exec(html);
  return m ? m[1].trim() : t('game');
}
function findGame(text) {
  const re = /(^|\n)(```|~~~)[ \t]*([\w+-]*)[^\n]*\n([\s\S]*?)\n\2[ \t]*(?=\n|$)/g;
  let m, found = null;
  while ((m = re.exec(text || ''))) { if (isGameHtml(m[4], m[3].toLowerCase())) found = m[4]; }
  return found ? { html: found, title: gameTitle(found), lines: found.split('\n').length } : null;
}

function renderTable(rows) {
  const split = (r) => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  const head = split(rows[0]);
  const al = split(rows[1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-+:$/.test(c) ? 'right' : ''));
  const body = rows.slice(2).map(split);
  const td = (c, i, tag) => `<${tag}${al[i] ? ` style="text-align:${al[i]}"` : ''}>${inline(c)}</${tag}>`;
  return `<div class="tw"><table class="tbl"><thead><tr>${head.map((c, i) => td(c, i, 'th')).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${head.map((_, i) => td(r[i] || '', i, 'td')).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function renderMd(text, ctx = {}) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const codes = ctx.codes || [], games = ctx.games || [];
  const isBlockStart = (l, next) => /^(```|~~~)/.test(l) || /^#{1,6}\s/.test(l) || /^\s*([-*+]|\d+[.)])\s+/.test(l) || /^>\s?/.test(l) || /^(\*\s*){3,}$|^(-\s*){3,}$|^(_\s*){3,}$/.test(l.trim()) || (/^\s*\|.*\|\s*$/.test(l) && next !== undefined && /^\s*\|?\s*:?-{2,}/.test(next));
  while (i < lines.length) {
    const l = lines[i];
    const fm = /^(\s*)(```|~~~)[ \t]*([\w+#.-]*)/.exec(l);
    if (fm) {
      const fence = fm[2], lang = (fm[3] || '').toLowerCase();
      const buf = [];
      i++;
      let closed = false;
      while (i < lines.length) {
        if (lines[i].trim().startsWith(fence) && lines[i].trim().replace(/[`~]/g, '') === '') { closed = true; i++; break; }
        buf.push(lines[i]); i++;
      }
      const code = buf.join('\n');
      const lead = code.slice(0, 600).toLowerCase();
      const gameLike = ctx.gameCards && (lang === 'html' || lang === 'htm' || (lang === '' && lead.startsWith('<!doctype')));
      if (gameLike && (!closed && ctx.streaming)) {
        out.push(`<div class="gcard writing"><div class="gi"><span class="spin"></span></div><div class="gt"><b>${esc(t(sectionNow() === 'games' ? 'game_writing' : 'page_writing'))}</b><span>${esc(t('lines', { n: buf.length }))}</span></div></div>`);
        continue;
      }
      if (gameLike && isGameHtml(code, lang)) {
        games.push(code);
        const n = games.length - 1;
        out.push(`<div class="gcard"><div class="gi">${ic(sectionNow() === 'games' ? 'game' : 'code', 's24')}</div><div class="gt"><b>${esc(gameTitle(code))}</b><span>${esc(t('lines', { n: buf.length }))}</span></div><button class="btn btn-gold" data-game="${n}">${ic('play', 's16')}${esc(t(sectionNow() === 'games' ? 'play' : 'open_page'))}</button><button class="ibtn" data-gamedl="${n}" title="${esc(t('download'))}">${ic('download')}</button></div>`);
        continue;
      }
      codes.push(code);
      out.push(`<div class="code"><div class="ch"><span>${esc(lang || 'code')}</span><button data-copycode="${codes.length - 1}">${ic('copy', 's16')}<span>${esc(t('copy'))}</span></button></div><pre><code>${highlight(code, lang)}</code></pre></div>`);
      continue;
    }
    if (/^\s*$/.test(l)) { i++; continue; }
    const hm = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l);
    if (hm) { const n = Math.min(6, Math.max(3, hm[1].length + 1)); out.push(`<h${n}>${inline(hm[2])}</h${n}>`); i++; continue; }
    if (/^(\*\s*){3,}$|^(-\s*){3,}$|^(_\s*){3,}$/.test(l.trim())) { out.push('<hr>'); i++; continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|?\s*$/.test(lines[i]) && lines[i].includes('|')) { rows.push(lines[i]); i++; }
      out.push(renderTable(rows));
      continue;
    }
    if (/^>\s?/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
      out.push(`<blockquote>${renderMd(buf.join('\n'), { codes, games })}</blockquote>`);
      continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) { const r = renderList(lines, i, codes, games); out.push(r.html); i = r.i; continue; }
    const buf = [l];
    i++;
    while (i < lines.length && !/^\s*$/.test(lines[i]) && !isBlockStart(lines[i], lines[i + 1])) { buf.push(lines[i]); i++; }
    out.push(`<p>${buf.map(inline).join('<br>')}</p>`);
  }
  return out.join('');
}
function renderList(lines, i, codes, games) {
  const ind = (s) => s.match(/^\s*/)[0].replace(/\t/g, '    ').length;
  const base = ind(lines[i]);
  const ordered = /^\s*\d+[.)]\s+/.test(lines[i]);
  const startN = ordered ? parseInt(lines[i], 10) : 1;
  const items = [];
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*$/.test(l)) {
      const nx = lines[i + 1];
      if (nx !== undefined && (ind(nx) > base || (ind(nx) === base && /^\s*([-*+]|\d+[.)])\s+/.test(nx)))) { i++; continue; }
      break;
    }
    const m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l);
    if (m && ind(l) === base) {
      const task = /^\[([ xX])\]\s+/.exec(m[3]);
      items.push({ text: [task ? m[3].slice(task[0].length) : m[3]], task: task ? task[1] !== ' ' : null });
      i++; continue;
    }
    if (ind(l) > base && items.length) { items[items.length - 1].text.push(l.slice(Math.min(ind(l), base + 2))); i++; continue; }
    if (!m && items.length && !/^(```|~~~|#{1,6}\s|>)/.test(l.trim())) { items[items.length - 1].text.push(l.trim()); i++; continue; }
    break;
  }
  const tag = ordered ? 'ol' : 'ul';
  const html = `<${tag}${ordered && startN !== 1 ? ` start="${startN}"` : ''}>${items.map((it) => {
    const [first, ...rest] = it.text;
    const box = it.task === null ? '' : `<span style="color:${it.task ? 'var(--green)' : 'var(--dim)'}">${it.task ? '&#10003;' : '&#9675;'}</span> `;
    return `<li>${box}${inline(first)}${rest.length ? renderMd(rest.join('\n'), { codes, games }) : ''}</li>`;
  }).join('')}</${tag}>`;
  return { html, i };
}
function plainText(md) {
  return String(md || '').replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]+)`/g, '$1').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '').replace(/[*_~>#|]/g, ' ').replace(/^\s*[-+]\s+/gm, '').replace(/\s+/g, ' ').trim();
}

/* ================= игры: песочница справа (на телефоне — во весь экран) ================= */
function openGame(g, fresh) {
  const isG = sectionNow() === 'games';
  const wt = $('#wsTabs [data-tab="play"] span'); if (wt) wt.textContent = t(isG ? 'ws_game' : 'ws_page');
  const wf = $('#bFull span'); if (wf) wf.textContent = t(isG ? 'fullscreen' : 'full_page');
  S.game = g;
  S.wsTab = 'play';
  $('#bodyEl').classList.add('has-ws');
  $('#ws').classList.toggle('show', isPhone());
  $('#wsTitle').textContent = (g.title || 'game') + '.html';
  $('#wsLines').textContent = g.lines;
  $('#codeView').textContent = g.html;
  setWsTab('play');
  loadGame();
  if (fresh && isPhone()) document.body.style.overflow = 'hidden';
}
function closeGame(full) {
  const ws = $('#ws');
  ws.classList.remove('show');
  document.body.style.overflow = '';
  if (full || !isPhone()) {
    $('#bodyEl').classList.remove('has-ws');
    $('#gameFrame').removeAttribute('src');
    S.game = null;
    $('#frame').classList.remove('theater');
  }
}
function loadGame() {
  const f = $('#gameFrame');
  f.src = 'play.html?' + Date.now();
}
addEventListener('message', (e) => {
  const f = $('#gameFrame');
  if (!f || e.source !== f.contentWindow || !e.data || e.data.type !== 'qyran-play-ready' || !S.game) return;
  f.contentWindow.postMessage({ type: 'qyran-game', html: S.game.html }, '*');
});
function setWsTab(tab) {
  S.wsTab = tab;
  $$('#wsTabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  $('#gameFrame').hidden = tab !== 'play';
  $('#codeView').hidden = tab !== 'code';
}
function downloadGame(g) {
  if (!g) return;
  const html = g.html.replace(/(["'(])\/vendor\//g, `$1${location.origin}/vendor/`);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = (g.title || 'game').replace(/[\\/:*?"<>|]+/g, '').slice(0, 60).trim() + '.html';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function fullGame() {
  const f = $('#gameFrame');
  if (S.wsTab !== 'play') setWsTab('play');
  const req = f.requestFullscreen || f.webkitRequestFullscreen;
  if (req && document.fullscreenEnabled !== false) {
    try { const p = req.call(f); if (p && p.catch) p.catch(() => $('#frame').classList.add('theater')); return; } catch (e) { /* ниже — запасной вариант */ }
  }
  $('#frame').classList.add('theater');
}

/* ================= голос ================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function pickVoice(locale) {
  const vs = speechSynthesis.getVoices();
  const lc = locale.toLowerCase(), short = lc.split('-')[0];
  return vs.find((v) => v.lang.toLowerCase() === lc) || vs.find((v) => v.lang.toLowerCase().startsWith(short)) || null;
}
function speak(text, onEnd) {
  if (!('speechSynthesis' in window)) { onEnd && onEnd(); return; }
  speechSynthesis.cancel();
  const plain = plainText(text).slice(0, 4000);
  if (!plain) { onEnd && onEnd(); return; }
  const loc = answerLang().speech;
  const parts = plain.match(/[^.!?。！？]+[.!?。！？]*\s*/g) || [plain];
  let k = 0;
  const next = () => {
    if (k >= parts.length) { onEnd && onEnd(); return; }
    const u = new SpeechSynthesisUtterance(parts[k++]);
    u.lang = loc; const v = pickVoice(loc); if (v) u.voice = v;
    u.rate = 1.02; u.onend = next; u.onerror = () => onEnd && onEnd();
    speechSynthesis.speak(u);
  };
  setVoiceUi('speaking');
  next();
}
function recognizer() {
  const r = new SR();
  r.lang = answerLang().speech;
  r.interimResults = true;
  r.maxAlternatives = 1;
  return r;
}
/* диктовка в поле ввода */
function dictate() {
  if (!SR) { toast(t('no_sr'), true); return; }
  if (S.voice.dictating) { S.voice.rec && S.voice.rec.stop(); return; }
  const r = recognizer();
  r.continuous = true;
  const base = $('#input').value ? $('#input').value.replace(/\s*$/, ' ') : '';
  let fin = '';
  r.onresult = (e) => {
    let inter = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) fin += e.results[i][0].transcript; else inter += e.results[i][0].transcript;
    }
    $('#input').value = base + fin + inter; autosize();
  };
  r.onerror = (e) => { if (e.error === 'not-allowed') toast(t('mic_denied'), true); };
  r.onend = () => { S.voice.dictating = false; S.voice.rec = null; $('#bMic').classList.remove('rec'); $('#listen').hidden = true; };
  S.voice.rec = r; S.voice.dictating = true;
  $('#bMic').classList.add('rec'); $('#listen').hidden = false;
  try { r.start(); } catch (e) { r.onend(); }
}
/* разговор голосом: слушаю → отправляю → читаю ответ вслух → снова слушаю */
function voiceStart() {
  if (!SR) { toast(t('no_sr'), true); return; }
  if (S.voice.dictating && S.voice.rec) S.voice.rec.stop();
  S.voice.on = true;
  voiceListen();
}
function voiceStop() {
  S.voice.on = false;
  try { S.voice.rec && S.voice.rec.abort(); } catch (e) { /* */ }
  S.voice.rec = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  setVoiceUi('off');
}
function voiceListen() {
  if (!S.voice.on || S.stream) return;
  const r = recognizer();
  r.continuous = false;
  let said = '';
  r.onresult = (e) => {
    let s = '';
    for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
    said = s; $('#input').value = s; autosize();
  };
  r.onerror = (e) => { if (e.error === 'not-allowed') { toast(t('mic_denied'), true); voiceStop(); } };
  r.onend = () => {
    S.voice.rec = null;
    if (!S.voice.on) return;
    if (said.trim()) { setVoiceUi('thinking'); send(said); }
    else voiceStop();
  };
  S.voice.rec = r;
  setVoiceUi('listen');
  try { r.start(); } catch (e) { voiceStop(); }
}
function setVoiceUi(state) {
  $('#listen').hidden = state !== 'listen';
  const orb = $('#orb'), ot = $('#orbT');
  if (orb) { orb.classList.toggle('live', state !== 'off'); orb.innerHTML = ic(state === 'off' ? 'mic' : 'wave'); }
  if (ot) ot.textContent = state === 'off' ? t('voice_tap') : state === 'speaking' ? t('voice_speaking') : state === 'thinking' ? t('thinking') : t('voice_live');
  updateSendBtn();
}

/* ================= всплывающие окна ================= */
function closeLayer() { $('#layer').innerHTML = ''; $$('.globe,.globe-m,.model').forEach((b) => b.classList.remove('open')); }
function layer(html, { anchor, align = 'left', sheet = true, cls = '', modal = false, under = false, width = 0 } = {}) {
  closeLayer();
  const L = $('#layer');
  L.innerHTML = `<div class="ov${modal ? '' : ' clear'}${isPhone() && !modal ? '' : ''}"></div><div class="${modal ? 'modal' : 'pop'} ${cls}${!modal && sheet && isPhone() ? ' sheet' : ''}">${!modal && isPhone() && sheet ? '<div class="grab"></div>' : ''}${html}</div>`;
  const ov = L.firstChild, box = L.lastChild;
  if (isPhone() && !modal) ov.classList.remove('clear');
  if (width && !(isPhone() && sheet)) box.style.width = width + 'px';
  ov.addEventListener('click', closeLayer);
  if (!modal && anchor && !(isPhone() && sheet)) {
    const r = anchor.getBoundingClientRect();
    const w = box.offsetWidth, h = box.offsetHeight;
    let x = align === 'right' ? r.right - w : r.left;
    x = Math.max(8, Math.min(x, innerWidth - w - 8));
    let y = under ? r.top - h - 8 : r.bottom + 8;
    if (!under && y + h > innerHeight - 8) y = Math.max(8, innerHeight - h - 8);
    if (under && y < 8) y = 8;
    box.style.left = x + 'px'; box.style.top = y + 'px';
  }
  $$('[data-close]', box).forEach((b) => b.addEventListener('click', closeLayer));
  return box;
}
function sheetHead(title) { return `<div class="ph-h"><span>${esc(title)}</span><button class="x" data-close>${ic('x', 's18')}</button></div>`; }

/* ---------- модель ---------- */
function modelMenu(anchor) {
  const lim = S.limits || {};
  const bl = lim.beyond || { left: 0, limit: 0 };
  const lockedBeyond = sectionNow() === 'beyond';
  const opt = (k, iconN, c) => `<button class="mo${k === 'beyond' ? ' beyond' : ''}${curTier() === k ? ' on' : ''}" data-tier="${k}" style="--c:${c}"><span class="t">${ic(iconN)}</span><span class="tx"><b>${esc(t('m_' + k))}${k === 'beyond' ? '<span class="bd max">MAX</span>' : ''}</b><span>${esc(t('m_' + k + '_d'))}</span>${k === 'beyond' ? `<span class="lim"><i><b style="width:${bl.limit ? Math.round(bl.left / bl.limit * 100) : 0}%"></b></i>${esc(t('left_today', { l: bl.left, t: bl.limit }))}</span>` : ''}</span>${curTier() === k ? `<span class="ok">${ic('check', 's16')}</span>` : ''}</button>`;
  let h = sheetHead(t('model')) + opt('fast', 'bolt', '#7AB0FF') + opt('smart', 'brain', '#F4B843') + opt('beyond', 'infinity', '#C58BFF');
  if (S.features.search) h += `<hr><div class="opt" data-ws>${ic('globe')}<div class="tx"><b>${esc(t('web_search'))}</b><span>${esc(t('web_search_d'))}</span></div><span class="toggle${S.search ? ' on' : ''}"></span></div>`;
  const big = window.QY_BIG && window.QY_BIG.can() ? window.QY_BIG : null;
  if (big) h += `<div class="opt" data-big>${ic('download')}<div class="tx"><b>${esc(t('big_model'))}</b><span>${esc(t('big_model_d', { mb: big.size() }))}</span></div><span class="toggle${big.on() ? ' on' : ''}"></span></div>`;
  const box = layer(h, { anchor, cls: 'mm', width: 400 });
  anchor.classList.add('open');
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-big]')) { closeLayer(); big.set(!big.on()); return; }
    const w = e.target.closest('[data-ws]');
    if (w) { S.search = !S.search; $('.toggle', w).classList.toggle('on', S.search); renderTools(); return; }
    const b = e.target.closest('[data-tier]');
    if (!b) return;
    S.model = b.dataset.tier;
    ls.set('qy_model', S.model);
    closeLayer();
    /* в разделе «За гранью ума» выбрали обычную модель — переходим в обычный чат */
    if (lockedBeyond && S.model !== 'beyond' && !S.chat) { go('#/'); return; }
    renderModelBtn(); renderTools();
  });
}

/* ---------- язык ---------- */
function langMenu(anchor) {
  const h = `<div class="lp-h"><div><b>${esc(t('language'))}</b><span>${esc(t('lang_sub'))}</span></div><button class="ibtn" data-close>${ic('x', 's18')}</button></div>
    <label class="lp-search">${ic('search', 's18')}<input id="lpQ" type="search" autocomplete="off" placeholder="${esc(t('lang_search', { n: LANGS.length }))}"></label>
    <div class="lp-list" id="lpList"></div>
    <div class="lp-f" id="lpAuto"><div><b>${esc(t('lang_auto'))}</b><span>${esc(t('lang_auto_sub'))}</span></div><span class="toggle${S.autoLang ? ' on' : ''}"></span></div>`;
  const box = layer(h, { anchor, align: 'right', cls: 'lang-pop', width: 420 });
  anchor.classList.add('open');
  const list = $('#lpList', box);
  const row = (l) => `<button class="lg${l[0] === S.lang ? ' on' : ''}" data-lang="${esc(l[0])}"><span class="cc">${esc(l[1])}</span><div><b>${esc(l[2])}</b><span>${esc(S.ui === 'en' ? l[4] : S.ui === 'kk' ? l[5] : l[3])}</span></div>${l[0] === S.lang ? `<span class="ok">${ic('check', 's18')}</span>` : UI_LANGS.includes(l[0]) ? `<span class="ui">${esc(t('ui_lang'))}</span>` : ''}</button>`;
  const draw = (q) => {
    q = q.trim().toLowerCase();
    if (!q) {
      const rec = [S.lang, ...S.recent].filter((c, i, a) => LBY[c] && a.indexOf(c) === i).slice(0, 5);
      list.innerHTML = `<div class="lp-sec">${esc(t('lang_recent'))}</div>${rec.map((c) => row(LBY[c])).join('')}<div class="lp-sec">${esc(t('lang_all'))}</div>${LANGS.map(row).join('')}`;
      return;
    }
    const hits = LANGS.filter((l) => [l[0], l[1], l[2], l[3], l[4], l[5]].some((x) => String(x).toLowerCase().includes(q)));
    list.innerHTML = `<div class="lp-sec">${esc(t('lang_found', { n: hits.length }))}</div>${hits.map(row).join('') || `<div class="lp-sec" style="text-transform:none">${esc(t('nothing_found'))}</div>`}`;
  };
  draw('');
  const q = $('#lpQ', box);
  q.addEventListener('input', () => draw(q.value));
  if (!isPhone()) setTimeout(() => q.focus(), 30);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (b) { pickLang(b.dataset.lang); return; }
    if (e.target.closest('#lpAuto')) { S.autoLang = !S.autoLang; ls.set('qy_auto_lang', S.autoLang); $('#lpAuto .toggle').classList.toggle('on', S.autoLang); }
  });
}
function pickLang(code) {
  if (!LBY[code]) return;
  S.lang = code; ls.set('qy_lang', code);
  S.recent = [code, ...S.recent.filter((c) => c !== code)].slice(0, 6); ls.set('qy_recent', S.recent);
  if (UI_LANGS.includes(code) && code !== S.ui) { setUi(code, false); renderShell(); renderHist(); renderChat(); }
  api('settings', { method: 'POST', body: { lang: code } });
  closeLayer();
  toast(t('language') + ': ' + LBY[code][2]);
}

/* ---------- пользователь, тарифы ---------- */
function userMenu(anchor) {
  const u = S.me || {}, lim = S.limits || {};
  const bar = (k, label) => { const x = lim[k] || { left: 0, limit: 0, used: 0 }; return `<div>${esc(label)}<span>${x.used} / ${x.limit}</span><i><b style="width:${x.limit ? Math.min(100, Math.round(x.used / x.limit * 100)) : 0}%"></b></i></div>`; };
  const h = `<div class="uh"><span class="ava">${$('#uAva').innerHTML}</span><div><b>${esc(u.name || '')}</b><span>${esc(u.email || t('plan_' + (u.plan || 'free')))}</span></div></div>
    <div class="lims">${bar('messages', t('limits_msgs'))}${bar('beyond', t('limits_beyond'))}</div><hr>
    <button class="mi" data-u="plans">${ic('star')}${esc(t('plans'))}</button>
    <button class="mi" data-u="lang">${ic('globe')}${esc(t('language'))}<span style="margin-left:auto;color:var(--dim);font-size:13px">${esc(LBY[S.lang] ? LBY[S.lang][2] : '')}</span></button>
    <hr><button class="mi danger" data-u="logout">${ic('logout')}${esc(t('logout'))}</button>`;
  const box = layer(h, { anchor, under: true, cls: 'umenu', width: 300 });
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-u]');
    if (!b) return;
    if (b.dataset.u === 'plans') plansModal();
    if (b.dataset.u === 'lang') langMenu(isPhone() ? $('#bGlobeM') : $('#bGlobe'));
    if (b.dataset.u === 'logout') { await api('logout', { method: 'POST', body: {} }); location.hash = ''; location.reload(); }
  });
}
function plansModal() {
  const cur = (S.me && S.me.plan) || 'free';
  const plans = S.plans || {};
  const card = (k) => { const p = plans[k] || {}; return `<div class="plan${k === cur ? ' cur' : ''}"><b>${esc(t('plan_' + k))}</b><div class="pl"><span>${ic('check', 's16')}${esc(t('per_day_msgs', { n: p.messages_per_day ?? '—' }))}</span><span>${ic('check', 's16')}${esc(t('per_day_beyond', { n: p.beyond_per_day ?? '—' }))}</span></div><span class="badge${k === cur ? ' gold' : ''}">${esc(k === cur ? t('current') : t('soon'))}</span></div>`; };
  layer(`<h3>${esc(t('plans_title'))}</h3><p>${esc(t('plans_sub'))}</p><div class="grid">${['free', 'pro', 'ultra'].map(card).join('')}</div><div class="row"><button class="btn" data-close>${esc(t('close'))}</button></div>`, { modal: true, cls: 'plans' });
}

/* ---------- чат: переименовать, удалить ---------- */
function chatMenu(anchor, id) {
  const box = layer(`<button class="mi" data-c="rename">${ic('pen')}${esc(t('rename'))}</button><button class="mi danger" data-c="delete">${ic('trash')}${esc(t('delete'))}</button>`, { anchor, align: 'right', sheet: true, cls: 'cmenu', width: 220 });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    const c = S.chats.find((x) => x.id === id) || (S.chat && S.chat.id === id ? S.chat : { id, title: '' });
    if (b.dataset.c === 'rename') renameModal(c); else deleteModal(c);
  });
}
function renameModal(c) {
  const box = layer(`<h3>${esc(t('rename_title'))}</h3><input id="rnIn" maxlength="120"><div class="row"><button class="btn" data-close>${esc(t('cancel'))}</button><button class="btn btn-gold" id="rnOk">${esc(t('save'))}</button></div>`, { modal: true });
  const inp = $('#rnIn', box); inp.value = c.title || ''; setTimeout(() => { inp.focus(); inp.select(); }, 20);
  const ok = async () => {
    const title = inp.value.trim(); if (!title) return;
    const r = await api('chats/' + encodeURIComponent(c.id), { method: 'PATCH', body: { title } });
    if (!r.ok) { toast(errText(r.error), true); return; }
    const x = S.chats.find((y) => y.id === c.id); if (x) x.title = title;
    if (S.chat && S.chat.id === c.id) S.chat.title = title;
    closeLayer(); renderHist(); renderModelBtn();
  };
  $('#rnOk', box).addEventListener('click', ok);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
}
function deleteModal(c) {
  const box = layer(`<h3>${esc(t('delete_q'))}</h3><p>${esc(t('delete_p', { t: c.title || '' }))}</p><div class="row"><button class="btn" data-close>${esc(t('cancel'))}</button><button class="btn btn-red" id="dlOk">${ic('trash', 's16')}${esc(t('delete'))}</button></div>`, { modal: true });
  $('#dlOk', box).addEventListener('click', async () => {
    const r = await api('chats/' + encodeURIComponent(c.id), { method: 'DELETE' });
    if (!r.ok) { toast(errText(r.error), true); return; }
    S.chats = S.chats.filter((x) => x.id !== c.id);
    closeLayer(); renderHist();
    if (S.chatId === c.id) go('#/');
  });
}

/* ---------- меню на телефоне ---------- */
function openDrawer() { $('#app').classList.add('drawer'); }
function closeDrawer() { $('#app').classList.remove('drawer'); }

/* ================= события ================= */
function copyText(s) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(s).then(() => toast(t('copied')), () => fallbackCopy(s));
  fallbackCopy(s);
}
function fallbackCopy(s) {
  const ta = document.createElement('textarea'); ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast(t('copied')); } catch (e) { /* */ }
  ta.remove();
}

function initShell() {
  const input = $('#input');
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && finePointer()) { e.preventDefault(); send(); }
  });
  input.addEventListener('paste', (e) => {
    const fs = Array.from(e.clipboardData && e.clipboardData.files || []);
    if (fs.length) { e.preventDefault(); addFiles(fs); }
  });
  $('#bSend').addEventListener('click', () => {
    if (S.stream) { stopStream(); return; }
    if (S.voice.on) { voiceStop(); return; }
    if (input.value.trim() || S.files.length) send();
    else voiceStart();
  });
  $('#bFile').addEventListener('click', () => $('#fileIn').click());
  $('#fileIn').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
  $('#bMic').addEventListener('click', dictate);
  $('#bDeep').addEventListener('click', () => { S.deep = !S.deep; renderTools(); });
  $('#bSearch').addEventListener('click', () => { S.search = !S.search; renderTools(); });
  $('#bSec').addEventListener('click', (e) => { if (e.target.closest('.x')) go('#/'); });
  $('#attach').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rm]'); if (!b) return;
    S.files = S.files.filter((f) => f.key !== b.dataset.rm); renderAttach();
  });

  /* перетаскивание файлов на окно */
  let dragN = 0;
  addEventListener('dragenter', (e) => { if (!S.me || !Array.from(e.dataTransfer.types || []).includes('Files')) return; dragN++; if (!$('.dropall')) document.body.insertAdjacentHTML('beforeend', `<div class="dropall"><div>${ic('file', 's24')}${esc(t('drop_here'))}</div></div>`); });
  addEventListener('dragleave', () => { dragN = Math.max(0, dragN - 1); if (!dragN) $('.dropall')?.remove(); });
  addEventListener('dragover', (e) => { if (S.me) e.preventDefault(); });
  addEventListener('drop', (e) => { if (!S.me) return; e.preventDefault(); dragN = 0; $('.dropall')?.remove(); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

  $('#bModel').addEventListener('click', (e) => modelMenu(e.currentTarget));
  $('#ttlM').addEventListener('click', (e) => modelMenu(e.currentTarget));
  $('#bGlobe').addEventListener('click', (e) => langMenu(e.currentTarget));
  $('#bGlobeM').addEventListener('click', (e) => langMenu(e.currentTarget));
  $('#bPlans').addEventListener('click', plansModal);
  $('#bUser').addEventListener('click', (e) => userMenu(e.currentTarget));
  $('#bDots').addEventListener('click', (e) => S.chat && chatMenu(e.currentTarget, S.chat.id));
  $('#bMenu').addEventListener('click', openDrawer);
  $('#scrim').addEventListener('click', closeDrawer);
  $('#bNewM').addEventListener('click', () => go('#/'));
  $('#bNew').addEventListener('click', (e) => { e.preventDefault(); go('#/'); });
  $('#bCollapse').addEventListener('click', () => $('#app').classList.add('collapsed'));
  $('#bOpenSb').addEventListener('click', () => $('#app').classList.remove('collapsed'));

  let qTimer = 0;
  $('#qChats').addEventListener('input', (e) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { S.chatQuery = e.target.value.trim(); loadChats(S.chatQuery); }, 250);
  });
  $('#hist').addEventListener('click', (e) => {
    const m = e.target.closest('[data-chatmenu]');
    if (m) { e.preventDefault(); chatMenu(m, m.dataset.chatmenu); return; }
    if (e.target.closest('a')) closeDrawer();
  });
  $('#nav').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); } closeDrawer(); });

  /* главная: карточки, примеры, перетаскивание, голос */
  $('#hero').addEventListener('click', (e) => {
    const ex = e.target.closest('[data-ex]');
    if (ex) { send(ex.dataset.ex); return; }
    const card = e.target.closest('[data-card]');
    if (card) { if (card.dataset.card === 'deep') { S.deep = true; renderTools(); input.focus(); } else go('#/s/' + card.dataset.card); return; }
    if (e.target.closest('#drop')) { $('#fileIn').click(); return; }
    if (e.target.closest('#orb')) { if (S.voice.on) voiceStop(); else voiceStart(); }
  });

  /* действия в ленте */
  $('#thread').addEventListener('click', (e) => {
    const cc = e.target.closest('[data-copycode]');
    const a = e.target.closest('.a');
    if (cc && a) { copyText(a._codes[+cc.dataset.copycode] || ''); return; }
    const gp = e.target.closest('[data-game]');
    if (gp && a) { const html = a._games[+gp.dataset.game]; openGame({ html, title: gameTitle(html), lines: html.split('\n').length }, true); return; }
    const gd = e.target.closest('[data-gamedl]');
    if (gd && a) { const html = a._games[+gd.dataset.gamedl]; downloadGame({ html, title: gameTitle(html) }); return; }
    const b = e.target.closest('[data-act]');
    if (!b || !a) return;
    const m = a._msg || {};
    const act = b.dataset.act;
    if (act === 'copy') copyText(m.content || '');
    if (act === 'speak') { if (speechSynthesis.speaking) { speechSynthesis.cancel(); setVoiceUi('off'); } else speak(m.content, () => setVoiceUi(S.voice.on ? 'listen' : 'off')); }
    if (act === 'regen') send('', { regenerate: true });
    if ((act === 'like' || act === 'dislike') && m.id) {
      const v = act === 'like' ? 1 : -1;
      const nv = (m.meta && m.meta.rating) === v ? 0 : v;
      m.meta = Object.assign({}, m.meta, { rating: nv });
      $$('[data-act="like"],[data-act="dislike"]', a).forEach((x) => x.classList.remove('on'));
      if (nv) b.classList.add('on');
      api('messages/' + m.id + '/rate', { method: 'POST', body: { value: nv } });
    }
  });

  /* игры */
  $('#wsTabs').addEventListener('click', (e) => { const a = e.target.closest('[data-tab]'); if (a) setWsTab(a.dataset.tab); });
  $('#bReload').addEventListener('click', () => { if (S.game) { setWsTab('play'); loadGame(); } });
  $('#bDl').addEventListener('click', () => downloadGame(S.game));
  $('#bDl2').addEventListener('click', () => downloadGame(S.game));
  $('#bFull').addEventListener('click', fullGame);
  $('#bThx').addEventListener('click', () => $('#frame').classList.remove('theater'));
  $('#bWsClose').addEventListener('click', () => closeGame(false));

  addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); go('#/'); input.focus(); }
    if (e.key === 'Escape') { if ($('#layer').innerHTML) closeLayer(); else if ($('#frame').classList.contains('theater')) $('#frame').classList.remove('theater'); else if (S.stream) stopStream(); }
  });
  addEventListener('hashchange', route);
  let wasPhone = isPhone();
  addEventListener('resize', () => {
    if (isPhone() !== wasPhone) { wasPhone = isPhone(); closeLayer(); placeComposer(); if (S.game && !wasPhone) $('#ws').classList.remove('show'); }
  });
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};
}

initLogin();
boot();
})();
