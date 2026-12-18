'use strict';

/* ============ Data ============ */

const STORE_KEY = 'gadwelny.v1';
const TYPE_ICON = { work: '💼', online: '💻', school: '🎒', gym: '🏋️', outing: '☕', errand: '🛍️', other: '📌' };
const MODE_ICON = { car: '🚘', ride: '📱', transit: '🚇', none: '🏠' };
const LEG_MODES = ['microbus', 'metro', 'bus', 'monorail', 'tuktuk', 'walk'];
const DAY_PRESETS = {           /* 0 = Sunday … 6 = Saturday */
  all: [0, 1, 2, 3, 4, 5, 6],
  sunThu: [0, 1, 2, 3, 4],       /* off Friday and Saturday */
  satThu: [6, 0, 1, 2, 3, 4],    /* off Friday only */
  monFri: [1, 2, 3, 4, 5],       /* off Saturday and Sunday */
};
const SHIFTS = { morning: ['09:00', '17:00'], evening: ['16:00', '00:00'], night: ['23:00', '07:00'] };
/* Accent colors the user can pick: [accent, accent background] for light and for dark. */
const ACCENTS = {
  navy:   { light: ['#1e40af', '#e6ebfb'], dark: ['#8aa6ff', '#18233f'] },
  pink:   { light: ['#be185d', '#fce7f3'], dark: ['#f9a8d4', '#3b1428'] },
  purple: { light: ['#6d28d9', '#ede9fe'], dark: ['#c4b5fd', '#2a1d4a'] },
  green:  { light: ['#047857', '#d1fae5'], dark: ['#6ee7b7', '#0f2a20'] },
  orange: { light: ['#c2410c', '#ffedd5'], dark: ['#fdba74', '#3a1f0e'] },
  teal:   { light: ['#0f766e', '#ccfbf1'], dark: ['#5eead4', '#0f2b2a'] },
  maroon: { light: ['#9f1239', '#ffe4e6'], dark: ['#fda4af', '#3a1420'] },
};
/* Schedule tab icon: a blank calendar. The 📅 emoji shows a fixed date (17) on many phones. */
const CALENDAR_ICON = `<svg class="cal" viewBox="0 0 24 24" width="22" height="22">
  <rect x="2.5" y="4" width="19" height="17.5" rx="3" fill="#fff" stroke="#1e3a8a" stroke-width="1.6"/>
  <path d="M2.5 7a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3v2.5h-19z" fill="#1e3a8a"/>
  <path d="M7.5 2.5v3M16.5 2.5v3" stroke="#1e3a8a" stroke-width="1.8" stroke-linecap="round"/>
  <g fill="#93c5fd"><rect x="6" y="12" width="3" height="2.6" rx=".6"/><rect x="10.5" y="12" width="3" height="2.6" rx=".6"/><rect x="15" y="12" width="3" height="2.6" rx=".6"/>
  <rect x="6" y="16.3" width="3" height="2.6" rx=".6"/><rect x="10.5" y="16.3" width="3" height="2.6" rx=".6" fill="#f59e0b"/><rect x="15" y="16.3" width="3" height="2.6" rx=".6"/></g></svg>`;
const THEME_ORDER = ['auto', 'light', 'dark'];
const THEME_ICON = { auto: '📱', light: '☀️', dark: '🌙' };
const RIDE_APPS = [
  { id: 'uber', pkg: 'com.ubercab', web: 'https://m.uber.com/' },
  { id: 'careem', pkg: 'com.careem.acma', web: 'https://www.careem.com/' },
  { id: 'indrive', pkg: 'sinet.startup.inDriver', web: 'https://indrive.com/' },
];

/* Currencies: [Arabic short, English short]. 'auto' picks one from the home location or the phone's time zone. */
const CURRENCIES = {
  EGP: ['ج', 'EGP'], AED: ['د.إ', 'AED'], SAR: ['ر.س', 'SAR'], KWD: ['د.ك', 'KWD'],
  QAR: ['ر.ق', 'QAR'], BHD: ['د.ب', 'BHD'], OMR: ['ر.ع', 'OMR'], USD: ['$', 'USD'],
};
const ZONE_CURRENCY = { 'Asia/Dubai': 'AED', 'Asia/Riyadh': 'SAR', 'Asia/Kuwait': 'KWD', 'Asia/Qatar': 'QAR', 'Asia/Bahrain': 'BHD', 'Asia/Muscat': 'OMR', 'Africa/Cairo': 'EGP' };

/** The currency in use: the one picked in settings, else guessed from home, else from the time zone. */
function currencyCode() {
  const c = state.settings.currency;
  if (c && c !== 'auto' && CURRENCIES[c]) return c;
  const { lat, lng } = state.settings.home;
  if (lat != null) {
    if (lat > 22 && lat < 26.5 && lng > 51.5 && lng < 56.5) return 'AED';
    if (lat > 22 && lat < 32 && lng > 24.5 && lng < 37) return 'EGP';
    if (lat > 16 && lat < 32.5 && lng > 34.5 && lng < 50.5) return 'SAR';
  }
  try { return ZONE_CURRENCY[Intl.DateTimeFormat().resolvedOptions().timeZone] || 'EGP'; } catch (e) { return 'EGP'; }
}
const currencySymbol = () => CURRENCIES[currencyCode()][state.settings.lang === 'en' ? 1 : 0];

const DEFAULT_STATE = {
  settings: {
    lang: 'ar',
    theme: 'auto',
    accent: 'navy',
    accentChosen: false,
    name: '',
    prepMin: 45,
    bufferMin: 10,
    meetRemindMin: 10,
    prayerMethod: 'auto',
    prayerWhere: 'current',
    mode: 'ride',
    maxPrice: 120,
    currency: 'auto',
    home: { label: '', lat: null, lng: null },
    work: { label: '', lat: null, lng: null },
    carMin: 50,
    parkMin: 10,
    rideMin: 45,
    rideWait: 8,
    transitMin: 75,
  },
  activities: [],
  habits: [],
  habitLog: {},
  legs: [],
  rides: { date: '', entries: {} },
  override: { date: '', mode: '' },
};

let memoryFallback = null;
function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return mergeDefaults(JSON.parse(raw));
  } catch (e) { /* storage blocked */ }
  return memoryFallback || structuredClone(DEFAULT_STATE);
}
function mergeDefaults(s) {
  const d = structuredClone(DEFAULT_STATE);
  const ss = s.settings || {};
  return {
    ...d, ...s,
    settings: { ...d.settings, ...ss, home: { ...d.settings.home, ...(ss.home || {}) }, work: { ...d.settings.work, ...(ss.work || {}) } },
    rides: s.rides || d.rides,
    override: s.override || d.override,
  };
}
function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { memoryFallback = state; }
}

let state = loadState();
let currentView = 'home';

/* ============ Language and theme ============ */

function t(key, vars) {
  const dict = I18N[state.settings.lang] || I18N.ar;
  let s = dict[key] ?? I18N.ar[key] ?? key;
  const moods = typeof MOODS !== 'undefined' && (MOODS[state.settings.lang] || MOODS.ar);
  if (moods && Array.isArray(moods[key])) {
    s = pickMood(moods[key], key, vars);
    vars = { name: state.settings.name, ...vars };
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  if (s.includes('{cur}')) s = s.replace(/\{cur\}/g, currencySymbol());
  return s;
}
/** Translated text, escaped for HTML. */
const h = (key, vars) => esc(t(key, vars));
const dayName = (i) => t('days')[i];

function applyLangAndTheme() {
  const root = document.documentElement;
  const lang = state.settings.lang;
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('appName');
  const theme = state.settings.theme;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme; else delete root.dataset.theme;
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const [accent, accentBg] = (ACCENTS[state.settings.accent] || ACCENTS.navy)[dark ? 'dark' : 'light'];
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-bg', accentBg);
  document.querySelector('meta[name=theme-color]').content = dark ? '#1b1e24' : accent;

  const lb = $('#lang-btn');
  lb.textContent = t('switchLang');
  lb.setAttribute('aria-label', t('switchLangLabel'));
  const tb = $('#theme-btn');
  tb.textContent = THEME_ICON[theme];
  tb.setAttribute('aria-label', `${t('themeLabel')}: ${t('theme' + theme[0].toUpperCase() + theme.slice(1))}`);
  tb.title = tb.getAttribute('aria-label');

  $('#tabs').innerHTML = [['home', '⏰'], ['schedule', CALENDAR_ICON], ['trip', '🚗'], ['settings', '⚙️']]
    .map(([v, ico]) => `<button data-view="${v}"><span class="ico" aria-hidden="true">${ico}</span>${h('nav_' + v)}</button>`).join('');
  buildActivityForm();
}

function setLang(lang) { state.settings.lang = lang; saveState(); applyLangAndTheme(); render(); }
function setTheme(theme) { state.settings.theme = theme; saveState(); applyLangAndTheme(); render(); }
function setAccent(accent) { state.settings.accent = accent; state.settings.accentChosen = true; saveState(); applyLangAndTheme(); render(); }

/** Row of color dots; the chosen one is ringed. */
function accentPicker() {
  const cur = state.settings.accent;
  return `<div class="swatches" role="radiogroup" aria-label="${h('color')}">${Object.keys(ACCENTS).map((k) =>
    `<button class="swatch ${k === cur ? 'on' : ''}" role="radio" aria-checked="${k === cur}" data-accent="${k}"
      style="--sw:${ACCENTS[k].light[0]}" aria-label="${h('color_' + k)}" title="${h('color_' + k)}"></button>`).join('')}</div>`;
}
function bindAccentPicker(el) {
  el.querySelectorAll('[data-accent]').forEach((b) => b.onclick = () => setAccent(b.dataset.accent));
}

/* ============ Time helpers ============ */

const toMin = (hhmm) => { const [hh, mm] = hhmm.split(':').map(Number); return hh * 60 + mm; };
const wrap = (min) => ((Math.round(min) % 1440) + 1440) % 1440;
function fmt(min) {
  const m = wrap(min);
  let hr = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  const suffix = hr < 12 ? t('am') : t('pm');
  hr = hr % 12 || 12;
  return `${hr}:${mm} ${suffix}`;
}
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const shortDate = (d) => d.toLocaleDateString(state.settings.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long' });
/** "Good morning" from 4 AM to noon, "Good evening" the rest of the day. */
const greetWord = () => { const hr = new Date().getHours(); return t(hr >= 4 && hr < 12 ? 'gMorning' : 'gEvening'); };
const num = (v, fallback = 0) => { const n = Number(v); return Number.isFinite(n) && v !== '' ? n : fallback; };

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ============ Planning logic ============ */

/** Start/end of an activity on a given weekday: its own times for that day if set, else the shared times. */
const timesOn = (a, dow) => (a.times && a.times[dow]) || { start: a.start, end: a.end };

function activitiesOn(date) {
  const dow = date.getDay();
  return state.activities.filter((a) => a.days.includes(dow))
    .sort((a, b) => toMin(timesOn(a, dow).start) - toMin(timesOn(b, dow).start));
}

function modeFor(activity, date) {
  if (state.override.date === dateKey(date) && state.override.mode) return state.override.mode;
  return activity.mode === 'default' ? state.settings.mode : activity.mode;
}

const homePlace = () => ({ ...state.settings.home, label: state.settings.home.label || t('homeDefault') });
const workPlace = () => ({ ...state.settings.work, label: state.settings.work.label || t('workDefault') });

function placeOf(activity) {
  if (activity.place === 'work') return workPlace();
  if (activity.place === 'home') return homePlace();
  return { label: activity.placeLabel || activity.title, lat: activity.placeLat ?? null, lng: activity.placeLng ?? null };
}

function anchorOn(date) {
  const acts = activitiesOn(date);
  return acts.find((a) => a.wake) || acts.find((a) => a.mode !== 'none') || null;
}

function ridesFor(date) {
  return state.rides.date === dateKey(date) ? state.rides.entries : {};
}

function transitTotals() {
  return state.legs.reduce((tot, l) => ({ min: tot.min + num(l.min), cost: tot.cost + num(l.cost) }), { min: 0, cost: 0 });
}

function travelFor(mode, date, deadline) {
  const s = state.settings;
  if (mode === 'car') return { total: s.carMin + s.parkMin, parts: [['road', s.carMin], ['park', s.parkMin]] };
  if (mode === 'ride') {
    const best = evaluateRides(date, deadline).best;
    if (best) return { total: best.wait + best.trip, parts: [['wait', best.wait], ['road', best.trip]] };
    return { total: s.rideWait + s.rideMin, parts: [['wait', s.rideWait], ['road', s.rideMin]] };
  }
  if (mode === 'transit') {
    const total = state.legs.length ? transitTotals().min : s.transitMin;
    return { total, parts: [['transit', total]] };
  }
  return { total: 0, parts: [] };
}

function planFor(date) {
  const anchor = anchorOn(date);
  if (!anchor) return null;
  const s = state.settings;
  const mode = modeFor(anchor, date);
  const start = toMin(timesOn(anchor, date.getDay()).start);
  const deadline = start - s.bufferMin;
  const travel = travelFor(mode, date, deadline);
  const leave = deadline - travel.total;
  const wake = leave - s.prepMin;
  return { date, anchor, mode, start, deadline, travel, leave, wake, place: placeOf(anchor) };
}

/** Plan to show: today if it's not time to leave yet, else the next day with an anchor. */
function upcomingPlan() {
  const today = new Date();
  const p = planFor(today);
  if (p && p.leave > nowMin()) return { plan: p, offset: 0 };
  for (let i = 1; i <= 7; i++) {
    const q = planFor(addDays(today, i));
    if (q) return { plan: q, offset: i };
  }
  return null;
}

function dayLabel(offset, date) {
  if (offset === 0) return t('today');
  if (offset === 1) return t('tomorrow');
  return t('onDay', { day: dayName(date.getDay()) });
}

/**
 * Rule: cheapest app that is within the max price and still gets you there on time.
 * "On time" = you can still book it before (deadline - pickup wait - trip).
 */
function evaluateRides(date, deadline) {
  const entries = ridesFor(date);
  const isToday = dateKey(date) === dateKey(new Date());
  const now = nowMin();
  const max = state.settings.maxPrice;
  const rows = RIDE_APPS.map((app) => {
    const name = t('app_' + app.id);
    const e = entries[app.id];
    if (!e || e.price === '' || e.price == null) return { app, name, empty: true };
    const price = num(e.price), wait = num(e.wait, state.settings.rideWait), trip = num(e.trip, state.settings.rideMin);
    const latest = deadline - wait - trip;
    const slack = isToday ? latest - now : Infinity;
    let status = 'ok', note = t('requestBefore', { time: fmt(latest) });
    if (price > max) { status = 'bad'; note = t('overMax', { max }); }
    else if (slack < 0) { status = 'bad'; note = t('late'); }
    else if (slack < 5) { status = 'warn'; note = t('tight'); }
    return { app, name, price, wait, trip, latest, status, note };
  });
  const filled = rows.filter((r) => !r.empty);
  const candidates = filled.filter((r) => r.status !== 'bad')
    .sort((a, b) => a.price - b.price || (a.wait + a.trip) - (b.wait + b.trip));
  const best = candidates[0] || null;
  let why = '';
  if (best) {
    const cheapest = filled.slice().sort((a, b) => a.price - b.price)[0];
    why = cheapest === best
      ? t('whyCheapest', { app: best.name })
      : t('whyOther', { cheap: cheapest.name, note: cheapest.note, best: best.name });
  } else if (filled.length) {
    why = filled.some((r) => r.price <= max) ? t('allLate') : t('allOver', { max });
  }
  return { rows, best, why };
}

/* ============ Deep links ============ */

const isAndroid = /Android/i.test(navigator.userAgent);
const coords = (p) => (p.lat != null && p.lng != null ? `${p.lat},${p.lng}` : '');

function rideLink(app, dest) {
  if (app.id === 'uber') {
    const q = new URLSearchParams({ action: 'setPickup', pickup: 'my_location' });
    if (dest.lat != null) {
      q.set('dropoff[latitude]', dest.lat);
      q.set('dropoff[longitude]', dest.lng);
    }
    q.set('dropoff[nickname]', dest.label || '');
    return `https://m.uber.com/ul/?${q.toString()}`;
  }
  if (isAndroid) {
    const store = encodeURIComponent(`https://play.google.com/store/apps/details?id=${app.pkg}`);
    return `intent://#Intent;package=${app.pkg};S.browser_fallback_url=${store};end`;
  }
  return app.web;
}

function mapsLink(from, to, travelmode) {
  const q = new URLSearchParams({ api: '1', travelmode });
  q.set('origin', coords(from) || from.label || '');
  q.set('destination', coords(to) || to.label || '');
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

function alarmLink(min, label) {
  const m = wrap(min);
  return `intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=${Math.floor(m / 60)};i.android.intent.extra.alarm.MINUTES=${m % 60};S.android.intent.extra.alarm.MESSAGE=${encodeURIComponent(label)};B.android.intent.extra.alarm.SKIP_UI=false;end`;
}

/* ============ Views ============ */

function $(sel, root = document) { return root.querySelector(sel); }

function render() {
  const s = state.settings;
  const hr = new Date().getHours();
  $('#greeting').textContent = s.name ? t(hr >= 4 && hr < 12 ? 'greetMorning' : 'greet', { g: greetWord(), name: s.name }) : t('appName');
  const d = new Date();
  $('#today-label').textContent = `${dayName(d.getDay())} ${shortDate(d)}`;
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.view === currentView));
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== `view-${currentView}`; });
  ({ home: renderHome, schedule: renderSchedule, trip: renderTrip, settings: renderSettings })[currentView]();
}

function go(view) { currentView = view; render(); window.scrollTo(0, 0); }

function renderHome() {
  const el = $('#view-home');
  const s = state.settings;
  const up = upcomingPlan();
  let html = morningCard() + meetingCard();

  if (!s.accentChosen) {
    html += `<div class="card"><h3>${h('pickColor')}</h3>
      <p class="muted small">${h('pickColorHint')}</p>${accentPicker()}</div>`;
  }

  if (!s.name || s.home.lat == null) {
    html += `<div class="card"><h3>${h('welcomeTitle')}</h3>
      <p class="muted">${h('welcomeBody')}</p>
      <button class="block" data-go="settings">${h('openSettings')}</button></div>`;
  }

  if (!up) {
    html += `<div class="card empty"><h3>${h('emptyTitle')}</h3>
      <p class="muted">${h('emptyBody')}</p>
      <div class="btn-row"><button class="primary" id="quick-work">${h('quickWork')}</button></div>
      <button class="block" data-go="schedule">${h('addOther')}</button></div>`;
  } else {
    const p = up.plan;
    const breakdown = [['prep', s.prepMin], ...p.travel.parts, ['buffer', s.bufferMin]]
      .map(([k, n]) => t('partLine', { name: t('part_' + k), n })).join(' · ');
    html += `<div class="card accent">
        <div class="between"><strong>⏰ ${h('alarmFor', { day: dayLabel(up.offset, p.date) })}</strong><span class="big">${fmt(p.wake)}</span></div>
        <p class="muted small">${h(isAndroid ? 'alarmHintAndroid' : 'alarmHintOther')}</p>
        ${isAndroid ? `<a class="btn primary block" href="${esc(alarmLink(p.wake, t('alarmMsg', { title: p.anchor.title })))}">${h('setAlarm')}</a>` : ''}
      </div>
      <div class="card stack">
        <p class="muted">${h('toArrive', { place: p.place.label, time: fmt(p.start) })}</p>
        <div class="between"><h3>${h('leaveAt', { time: fmt(p.leave) })}</h3><span class="pill ok">${MODE_ICON[p.mode]} ${h('mode_' + p.mode)}</span></div>
        <p class="muted small">${esc(breakdown)}</p>
        ${p.mode !== 'none' ? `<button class="primary block" data-go="trip">${h('planTrip')}</button>` : ''}
      </div>`;
  }

  html += backupReminder();
  const now = new Date();
  const today = activitiesOn(now);
  html += `<h2>${h('todaySchedule')}</h2><div class="card">`;
  html += today.length ? today.map((a) => activityRow(a, now.getDay())).join('') : `<p class="muted">${h('nothingToday')}</p>`;
  html += '</div>';
  html += habitsCard();
  el.innerHTML = html;

  bindAccentPicker(el);
  bindMorning(el);
  bindBackup(el);
  bindHabits(el);
  const qw = $('#quick-work', el);
  if (qw) qw.onclick = () => openActivity(null);
}

function activityRow(a, dow) {
  const mode = a.mode === 'default' ? state.settings.mode : a.mode;
  const tm = timesOn(a, dow);
  return `<div class="list-item" data-edit="${esc(a.id)}" role="button" tabindex="0">
    <span class="emoji" aria-hidden="true">${TYPE_ICON[a.type] || '📌'}</span>
    <div class="grow"><div>${esc(a.title)}${a.wake ? ` <span class="pill ok">${h('alarmAnchor')}</span>` : ''}</div>
      <div class="muted small">${esc(placeOf(a).label)} · ${MODE_ICON[mode]} ${h('mode_' + mode)}</div></div>
    <span class="muted small nowrap">${fmt(toMin(tm.start))}${tm.end ? ' - ' + fmt(toMin(tm.end)) : ''}</span>
    ${safeLink(a.link) ? `<a class="btn mini join" href="${esc(safeLink(a.link))}" target="_blank" rel="noopener">${h('join')}</a>` : ''}
  </div>`;
}

function renderSchedule() {
  const el = $('#view-schedule');
  let html = `<button class="primary block" id="add-activity">${h('addActivity')}</button>
    <button class="block" id="import-activities">📥 ${h('impOpen')}</button>`;
  for (let i = 0; i < 7; i++) {
    const d = addDays(new Date(), i);
    const acts = activitiesOn(d);
    const title = i === 0 ? t('today') : i === 1 ? t('tomorrow') : dayName(d.getDay());
    const date = shortDate(d);
    const sub = i < 2 ? `${dayName(d.getDay())} ${date}` : date;
    html += `<h2 class="cap">${esc(title)} <span class="muted small">${esc(sub)}</span></h2>`;
    html += `<div class="card">${acts.length ? acts.map((a) => activityRow(a, d.getDay())).join('') : `<p class="muted">${h('freeDay')}</p>`}</div>`;
  }
  html += habitsSection();
  el.innerHTML = html;
  $('#add-activity', el).onclick = () => openActivity(null);
  $('#import-activities', el).onclick = openImport;
  bindHabits(el);
}

function renderTrip() {
  const el = $('#view-trip');
  const up = upcomingPlan();
  if (!up) {
    el.innerHTML = `<div class="card empty"><h3>${h('noTrip')}</h3><p class="muted">${h('noTripBody')}</p>
      <button class="block" data-go="schedule">${h('openSchedule')}</button></div>`;
    return;
  }
  const p = up.plan;
  let html = `<h2>${h('howGo', { day: dayLabel(up.offset, p.date) })}</h2>
    <p class="muted">${esc(homePlace().label)} ${state.settings.lang === 'ar' ? '←' : '→'} ${esc(p.place.label)} · ${h('mustArrive', { time: fmt(p.deadline) })}</p>
    <div class="modes" style="margin-top:10px">`;
  for (const m of ['car', 'ride', 'transit']) {
    const tr = travelFor(m, p.date, p.deadline);
    html += `<button class="mode ${p.mode === m ? 'selected' : ''}" data-mode="${m}" aria-pressed="${p.mode === m}">
      <span class="emoji" aria-hidden="true">${MODE_ICON[m]}</span>
      <span class="grow"><strong>${h('mode_' + m)}</strong><br><span class="muted small">${h('modeAbout', { n: tr.total, time: fmt(p.deadline - tr.total) })}</span></span>
      ${p.mode === m ? '✓' : ''}</button>`;
  }
  html += '</div>';

  if (p.mode === 'car') html += carPanel(p);
  if (p.mode === 'ride') html += ridePanel(p);
  if (p.mode === 'transit') html += transitPanel(p);
  el.innerHTML = html;

  el.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => {
    state.override = { date: dateKey(p.date), mode: b.dataset.mode };
    saveState(); render();
  });
  bindTripInputs(el, p);
}

const numInput = (setting, value) => `<input type="number" inputmode="numeric" min="0" data-setting="${setting}" value="${esc(value)}">`;

function carPanel(p) {
  const s = state.settings;
  return `<h2>${h('carTitle')}</h2><div class="card stack">
    <h3>${h('leaveAt', { time: fmt(p.leave) })}</h3>
    <div class="row2">
      <label>${h('roadTakes')}${numInput('carMin', s.carMin)}</label>
      <label>${h('parking')}${numInput('parkMin', s.parkMin)}</label>
    </div>
    <a class="btn block" target="_blank" rel="noopener" href="${esc(mapsLink(homePlace(), p.place, 'driving'))}">${h('checkTraffic')}</a>
    <p class="muted small">${h('carHint')}</p>
  </div>`;
}

function ridePanel(p) {
  const s = state.settings;
  const ev = evaluateRides(p.date, p.deadline);
  const entries = ridesFor(p.date);
  let html = `<h2>${h('compare')}</h2>
    <div class="card"><div class="between"><span>${h('maxPrice')}</span>
      <label style="margin:0;width:120px">${numInput('maxPrice', s.maxPrice)}</label></div>
      <p class="muted small" style="margin-top:6px">${h('compareHint')}</p></div>`;
  if (ev.best) html += `<div class="card ok"><strong>${h('book', { app: ev.best.name })}</strong><p class="small">${esc(ev.why)}</p></div>`;
  else if (ev.why) html += `<div class="card"><p>${esc(ev.why)}</p></div>`;

  for (const r of ev.rows) {
    const e = entries[r.app.id] || {};
    const isBest = ev.best && ev.best.app.id === r.app.id;
    const field = (f, label, ph) => `<label>${h(label)}<input type="number" inputmode="numeric" min="0" data-ride="${r.app.id}" data-field="${f}" value="${esc(e[f] ?? '')}"${ph != null ? ` placeholder="${ph}"` : ''}></label>`;
    html += `<div class="card ride ${isBest ? 'best' : ''}">
      <div class="between"><h3>${esc(r.name)}</h3>
        ${r.empty ? `<span class="muted small">${h('noPrice')}</span>` : `<span class="pill ${r.status}">${isBest ? h('bestPick') : esc(r.note)}</span>`}</div>
      ${!r.empty ? `<p class="muted small">${h('rideLine', { price: r.price, wait: r.wait, trip: r.trip })}${r.status === 'bad' ? '' : ' · ' + esc(r.note)}</p>` : ''}
      <div class="row3">
        ${field('price', 'priceField')}
        ${field('wait', 'pickupField', s.rideWait)}
        ${field('trip', 'tripField', s.rideMin)}
      </div>
      <a class="btn block" target="_blank" rel="noopener" href="${esc(rideLink(r.app, p.place))}">${h('openApp', { app: r.name })}</a>
    </div>`;
  }
  html += `<p class="muted small">${h(p.place.lat == null ? 'rideNoteNoLoc' : 'rideNote')}</p>`;
  return html;
}

const legName = (mode) => (LEG_MODES.includes(mode) ? t('leg_' + mode) : mode);

function transitPanel(p) {
  const s = state.settings;
  const tot = transitTotals();
  const arrow = s.lang === 'ar' ? '←' : '→';
  let html = `<h2>${h('transitTitle')}</h2><div class="card">`;
  if (!state.legs.length) html += `<p class="muted">${h('transitEmpty', { n: s.transitMin })}</p>`;
  state.legs.forEach((l, i) => {
    html += `<div class="leg between"><div><strong>${esc(legName(l.mode))}</strong> ${esc(l.from)} ${arrow} ${esc(l.to)}
      <div class="muted small">${h('legLine', { min: num(l.min), cost: num(l.cost) })}</div></div>
      <button class="danger" data-del-leg="${i}" aria-label="${h('deleteStep')}">✕</button></div>`;
  });
  if (state.legs.length) html += `<div class="between" style="margin-top:8px"><strong>${h('total')}</strong><strong>${h('legLine', { min: tot.min, cost: tot.cost })}</strong></div>`;
  html += `</div>
    <div class="card"><h3>${h('addStep')}</h3>
      <div class="row2">
        <label>${h('legMode')}<select id="leg-mode">${LEG_MODES.map((m) => `<option value="${m}">${h('leg_' + m)}</option>`).join('')}</select></label>
        <label>${h('legMin')}<input id="leg-min" type="number" inputmode="numeric" min="0"></label>
      </div>
      <div class="row2">
        <label>${h('from')}<input id="leg-from" placeholder="${h('fromPh')}"></label>
        <label>${h('to')}<input id="leg-to" placeholder="${h('toPh')}"></label>
      </div>
      <label>${h('fare')}<input id="leg-cost" type="number" inputmode="numeric" min="0"></label>
      <p id="leg-error" class="error" hidden></p>
      <button class="primary block" id="add-leg">${h('addStepBtn')}</button>
    </div>
    <a class="btn block" target="_blank" rel="noopener" href="${esc(mapsLink(homePlace(), p.place, 'transit'))}">${h('fasterRoute')}</a>`;
  return html;
}

function bindTripInputs(el, p) {
  el.querySelectorAll('[data-setting]').forEach((inp) => inp.onchange = () => {
    state.settings[inp.dataset.setting] = num(inp.value, state.settings[inp.dataset.setting]);
    saveState(); render();
  });
  el.querySelectorAll('[data-ride]').forEach((inp) => inp.onchange = () => {
    const key = dateKey(p.date);
    if (state.rides.date !== key) state.rides = { date: key, entries: {} };
    const e = state.rides.entries[inp.dataset.ride] || (state.rides.entries[inp.dataset.ride] = {});
    e[inp.dataset.field] = inp.value === '' ? '' : num(inp.value);
    saveState(); render();
  });
  el.querySelectorAll('[data-del-leg]').forEach((b) => b.onclick = () => {
    state.legs.splice(Number(b.dataset.delLeg), 1); saveState(); render();
  });
  const add = $('#add-leg', el);
  if (add) {
    const err = $('#leg-error', el);
    ['#leg-min', '#leg-from', '#leg-to'].forEach((id) => $(id, el).oninput = () => { err.hidden = true; });
    add.onclick = () => {
      const leg = { mode: $('#leg-mode', el).value, from: $('#leg-from', el).value.trim(), to: $('#leg-to', el).value.trim(),
        min: $('#leg-min', el).value, cost: $('#leg-cost', el).value };
      if (!leg.from || !leg.to || leg.min === '' || num(leg.min) <= 0) {
        err.textContent = t('legError'); err.hidden = false; return;
      }
      leg.min = num(leg.min); leg.cost = num(leg.cost);
      state.legs.push(leg); saveState(); render();
    };
  }
}

function renderSettings() {
  const s = state.settings;
  const loc = (key) => `<div class="card"><h3>${h(key + 'Card')}</h3>
      <label>${h('placeName')}<input data-loc="${key}" value="${esc(s[key].label)}" placeholder="${h(key + 'Default')}"></label>
      <p class="muted small" style="margin-top:6px">${s[key].lat != null ? h('pinned', { c: `${s[key].lat.toFixed(4)}, ${s[key].lng.toFixed(4)}` }) : h('notPinned')}</p>
      <div class="btn-row">
        <button class="primary" data-map="${key}">${h('pickOnMap')}</button>
        <button data-locate="${key}">${h('imThere')}</button>
      </div>
      <p class="error" data-loc-error="${key}" hidden></p></div>`;
  const seg = (name, options, current) => `<div class="seg" role="radiogroup">${options.map(([v, label]) =>
    `<button role="radio" aria-checked="${v === current}" class="${v === current ? 'on' : ''}" data-${name}="${v}">${label}</button>`).join('')}</div>`;

  $('#view-settings').innerHTML = `
    <div class="card"><h3>${h('appearance')}</h3>
      <p class="muted small">${h('language')}</p>
      ${seg('lang', [['ar', 'العربية'], ['en', 'English']], s.lang)}
      <p class="muted small" style="margin-top:10px">${h('theme')}</p>
      ${seg('theme', THEME_ORDER.map((v) => [v, `${THEME_ICON[v]} ${h('theme' + v[0].toUpperCase() + v.slice(1))}`]), s.theme)}
      <p class="muted small" style="margin-top:10px">${h('color')} · ${h('color_' + s.accent)}</p>
      ${accentPicker()}
    </div>
    <div class="card"><label style="margin-top:0">${h('yourName')}<input data-setting-text="name" value="${esc(s.name)}" placeholder="${h('namePh')}"></label></div>
    ${loc('home')}
    ${loc('work')}
    <div class="card"><h3>${h('yourTime')}</h3>
      <div class="row2">
        <label>${h('prepMin')}${numInput('prepMin', s.prepMin)}</label>
        <label>${h('bufferMin')}${numInput('bufferMin', s.bufferMin)}</label>
      </div>
      <label>${h('meetRemindMin')}${numInput('meetRemindMin', s.meetRemindMin)}</label></div>
    <div class="card"><h3>${h('commute')}</h3>
      <label>${h('usualMode')}
        <select data-setting-text="mode">${['car', 'ride', 'transit'].map((m) => `<option value="${m}" ${s.mode === m ? 'selected' : ''}>${h('mode_' + m)}</option>`).join('')}</select></label>
      <label>${h('currency')}<select data-setting-text="currency">
        <option value="auto" ${s.currency === 'auto' ? 'selected' : ''}>${h('curAuto', { c: h('cur_' + currencyCode()) })}</option>
        ${Object.keys(CURRENCIES).map((c) => `<option value="${c}" ${s.currency === c ? 'selected' : ''}>${h('cur_' + c)}</option>`).join('')}
      </select></label>
      <label>${h('maxPriceSetting')}${numInput('maxPrice', s.maxPrice)}</label>
      <div class="row2">
        ${['carMin', 'parkMin', 'rideMin', 'rideWait', 'transitMin'].map((k) => `<label>${h(k)}${numInput(k, s[k])}</label>`).join('')}
      </div></div>
    ${backupCard()}
    <p class="muted small" style="text-align:center;margin:10px 0">${h('privacy')}</p>`;

  const el = $('#view-settings');
  el.querySelectorAll('[data-lang]').forEach((b) => b.onclick = () => setLang(b.dataset.lang));
  el.querySelectorAll('[data-theme]').forEach((b) => b.onclick = () => setTheme(b.dataset.theme));
  bindAccentPicker(el);
  bindBackup(el);
  el.querySelectorAll('[data-setting]').forEach((inp) => inp.onchange = () => {
    state.settings[inp.dataset.setting] = num(inp.value, state.settings[inp.dataset.setting]); saveState();
  });
  el.querySelectorAll('[data-setting-text]').forEach((inp) => inp.onchange = () => {
    state.settings[inp.dataset.settingText] = inp.value.trim(); saveState(); render();
  });
  el.querySelectorAll('[data-loc]').forEach((inp) => inp.onchange = () => {
    state.settings[inp.dataset.loc].label = inp.value.trim(); saveState();
  });
  el.querySelectorAll('[data-map]').forEach((b) => b.onclick = () => {
    const place = state.settings[b.dataset.map];
    openMapPicker(place, (r) => {
      place.lat = r.lat; place.lng = r.lng;
      if (!place.label && r.label) place.label = r.label;
      saveState(); render();
    });
  });
  el.querySelectorAll('[data-locate]').forEach((b) => b.onclick = () => {
    const key = b.dataset.locate;
    const err = el.querySelector(`[data-loc-error="${key}"]`);
    err.hidden = true;
    b.textContent = t('locating');
    locate((c) => {
      state.settings[key].lat = c.latitude; state.settings[key].lng = c.longitude;
      rememberLoc(c.latitude, c.longitude);
      saveState(); render();
    }, (why) => { err.textContent = t(why); err.hidden = false; b.textContent = t('retryLoc'); });
  });
}

/* ============ Activity dialog ============ */

const dlg = $('#activity-dialog');
const form = $('#activity-form');
let editingId = null;

function buildActivityForm() {
  if (dlg.open) return;
  const opts = (list, prefix) => list.map((v) => `<option value="${v}">${h(prefix + v)}</option>`).join('');
  form.innerHTML = `
    <h2 id="activity-dialog-title"></h2>
    <label>${h('actName')}<input name="title" placeholder="${h('actNamePh')}"></label>
    <label>${h('type')}<select name="type">${opts(Object.keys(TYPE_ICON), 'type_')}</select></label>
    <label id="link-wrap" hidden>${h('meetLink')}<input name="link" type="url" inputmode="url" dir="ltr" placeholder="${h('meetLinkPh')}">
      <span class="muted small">${h('meetLinkHint')}</span></label>
    <fieldset class="days"><legend>${h('daysLabel')}</legend>
      <div class="presets">${Object.keys(DAY_PRESETS).map((k) => `<button type="button" class="mini" data-days="${k}">${h('preset_' + k)}</button>`).join('')}</div>
      <div id="days-picker">${t('days').map((n, i) => `<label><input type="checkbox" name="day" value="${i}"> ${esc(n)}</label>`).join('')}</div>
    </fieldset>
    <fieldset class="days"><legend>${h('hoursLabel')}</legend>
      <div class="presets">${Object.keys(SHIFTS).map((k) => `<button type="button" class="mini" data-shift="${k}">${h('shift_' + k)}</button>`).join('')}</div>
      <div class="row2" id="same-times">
        <label>${h('fromTime')}<input name="start" type="time" value="09:00"></label>
        <label>${h('untilTime')}<input name="end" type="time" value="17:00"></label>
      </div>
      <label class="check"><input type="checkbox" name="perDay"> ${h('perDay')}</label>
      <div id="per-day" hidden></div>
    </fieldset>
    <label>${h('place')}<select name="place">
      <option value="work">${h('placeWork')}</option><option value="home">${h('placeHome')}</option><option value="other">${h('placeOther')}</option>
    </select></label>
    <div id="place-label-wrap" hidden>
      <label>${h('placeLabel')}<input name="placeLabel"></label>
      <p class="muted small" id="place-pin-status" style="margin-top:6px"></p>
      <div class="btn-row">
        <button type="button" class="primary" id="place-map">${h('pickOnMap')}</button>
        <button type="button" id="place-pin">${h('imThere')}</button>
      </div>
    </div>
    <label>${h('howGoAct')}<select name="mode">
      <option value="default">${h('modeDefault')}</option>${opts(['car', 'ride', 'transit', 'none'], 'mode_')}
    </select></label>
    <label class="check"><input type="checkbox" name="wake"> ${h('wakeAnchor')}</label>
    <p id="activity-error" class="error" hidden></p>
    <div class="actions">
      <button type="button" id="activity-delete" class="danger" hidden>${h('del')}</button>
      <span class="spacer"></span>
      <button type="button" id="activity-cancel">${h('cancel')}</button>
      <button type="submit" class="primary">${h('save')}</button>
    </div>`;
  form.place.onchange = () => { placeTouched = true; syncPlace(); };
  form.type.onchange = () => {
    const online = form.type.value === 'online';
    if (!placeTouched) form.place.value = online ? 'home' : form.type.value === 'work' ? 'work' : 'other';
    if (online && form.mode.value === 'default') form.mode.value = 'none';
    syncPlace();
  };
  $('#place-map').onclick = () => openMapPicker(draftPin, (r) => {
    draftPin = { lat: r.lat, lng: r.lng };
    if (!form.placeLabel.value.trim() && r.label) form.placeLabel.value = r.label;
    syncPlace();
  });
  $('#place-pin').onclick = () => {
    const status = $('#place-pin-status');
    status.textContent = t('locating');
    locate((c) => { draftPin = { lat: c.latitude, lng: c.longitude }; syncPlace(); }, (why) => { status.textContent = t(why); });
  };
  $('#activity-cancel').onclick = () => dlg.close();
  $('#activity-delete').onclick = () => {
    state.activities = state.activities.filter((x) => x.id !== editingId);
    saveState(); dlg.close(); render();
  };
}

/* Times typed per day while the form is open, kept when days are ticked on and off. */
let draftTimes = {};
/* Place: follows the activity type until the user picks a place by hand. */
let placeTouched = false;
let draftPin = null;

function syncPlace() {
  $('#link-wrap').hidden = form.type.value !== 'online' && !form.link.value;
  const other = form.place.value === 'other';
  $('#place-label-wrap').hidden = !other;
  if (!other) return;
  form.placeLabel.placeholder = t('ph_' + form.type.value);
  $('#place-pin-status').textContent = draftPin ? t('placePinned') : t('placeNotPinned');
}
const checkedDays = () => [...form.querySelectorAll('[name=day]:checked')].map((c) => Number(c.value));

function captureDraft() {
  form.querySelectorAll('[data-pd-start]').forEach((inp) => {
    const d = inp.dataset.pdStart;
    draftTimes[d] = { start: inp.value, end: form.querySelector(`[data-pd-end="${d}"]`).value };
  });
}

function renderPerDay() {
  const perDay = form.perDay.checked;
  $('#same-times').hidden = perDay;
  const box = $('#per-day');
  box.hidden = !perDay;
  if (!perDay) return;
  captureDraft();
  const days = checkedDays();
  box.innerHTML = days.length
    ? days.map((d) => {
      const tm = draftTimes[d] || { start: form.start.value, end: form.end.value };
      return `<div class="day-time"><span>${esc(dayName(d))}</span>
        <input type="time" data-pd-start="${d}" value="${esc(tm.start)}" aria-label="${h('fromTime')} ${esc(dayName(d))}">
        <input type="time" data-pd-end="${d}" value="${esc(tm.end)}" aria-label="${h('untilTime')} ${esc(dayName(d))}"></div>`;
    }).join('')
    : `<p class="muted small">${h('errDays')}</p>`;
}

function openActivity(id, preset = {}) {
  editingId = id;
  const a = state.activities.find((x) => x.id === id) || {
    title: '', type: 'work', start: '09:00', end: '17:00', days: [0, 1, 2, 3, 4], place: 'work', placeLabel: '', mode: 'default',
    wake: !state.activities.some((x) => x.wake), times: null, ...preset,
  };
  $('#activity-dialog-title').textContent = t(id ? 'editActivity' : 'newActivity');
  form.title.value = a.title; form.type.value = a.type; form.start.value = a.start; form.end.value = a.end || '';
  form.link.value = a.link || '';
  form.place.value = a.place; form.placeLabel.value = a.placeLabel || ''; form.mode.value = a.mode; form.wake.checked = !!a.wake;
  form.querySelectorAll('[name=day]').forEach((c) => { c.checked = a.days.includes(Number(c.value)); });
  draftTimes = a.times ? structuredClone(a.times) : {};
  $('#per-day').innerHTML = '';
  form.perDay.checked = !!a.times;
  renderPerDay();
  placeTouched = !!id;
  draftPin = a.placeLat != null ? { lat: a.placeLat, lng: a.placeLng } : null;
  syncPlace();
  $('#activity-delete').hidden = !id;
  $('#activity-error').hidden = true;
  dlg.showModal();
}

form.addEventListener('input', () => { $('#activity-error').hidden = true; });
form.addEventListener('change', (e) => {
  if (e.target.name === 'day' || e.target.name === 'perDay') renderPerDay();
});
form.addEventListener('click', (e) => {
  const dp = e.target.closest('[data-days]');
  if (dp) {
    const days = DAY_PRESETS[dp.dataset.days];
    form.querySelectorAll('[name=day]').forEach((c) => { c.checked = days.includes(Number(c.value)); });
    renderPerDay();
    return;
  }
  const sp = e.target.closest('[data-shift]');
  if (sp) {
    const [start, end] = SHIFTS[sp.dataset.shift];
    form.start.value = start; form.end.value = end;
    form.querySelectorAll('[data-pd-start]').forEach((i) => { i.value = start; });
    form.querySelectorAll('[data-pd-end]').forEach((i) => { i.value = end; });
    captureDraft();
  }
});

form.addEventListener('submit', (ev) => {
  const days = checkedDays();
  const err = $('#activity-error');
  const fail = (key) => { ev.preventDefault(); err.textContent = t(key); err.hidden = false; };
  if (!form.title.value.trim()) return fail('errTitle');
  if (!days.length) return fail('errDays');
  let start = form.start.value, end = form.end.value, times = null;
  if (form.perDay.checked) {
    captureDraft();
    times = {};
    for (const d of days) {
      const tm = draftTimes[d];
      if (!tm || !tm.start) return fail('errTime');
      times[d] = { start: tm.start, end: tm.end };
    }
    ({ start, end } = times[days[0]]);
  } else if (!start) return fail('errTime');
  const link = form.link.value.trim();
  if (link && !safeLink(link)) return fail('errLink');
  const a = {
    link,
    id: editingId || crypto.randomUUID(), title: form.title.value.trim(), type: form.type.value,
    start, end, times, days, place: form.place.value,
    placeLabel: form.placeLabel.value.trim(), mode: form.mode.value, wake: form.wake.checked,
    placeLat: form.place.value === 'other' && draftPin ? draftPin.lat : null,
    placeLng: form.place.value === 'other' && draftPin ? draftPin.lng : null,
  };
  if (a.wake) state.activities.forEach((x) => { if (x.id !== a.id) x.wake = false; });
  const i = state.activities.findIndex((x) => x.id === a.id);
  if (i >= 0) state.activities[i] = a; else state.activities.push(a);
  saveState(); render();
});

/* ============ Wiring ============ */

$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-view]');
  if (b) go(b.dataset.view);
});
$('#lang-btn').onclick = () => setLang(state.settings.lang === 'ar' ? 'en' : 'ar');
$('#theme-btn').onclick = () => setTheme(THEME_ORDER[(THEME_ORDER.indexOf(state.settings.theme) + 1) % THEME_ORDER.length]);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyLangAndTheme());

document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]');
  if (g) { go(g.dataset.go); return; }
  if (e.target.closest('a')) return;
  const row = e.target.closest('[data-edit]');
  if (row) openActivity(row.dataset.edit);
});
document.addEventListener('keydown', (e) => {
  const row = e.target.closest && e.target.closest('[data-edit]');
  if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openActivity(row.dataset.edit); }
});

applyLangAndTheme();
render();
setInterval(() => { if (currentView === 'home' && !dlg.open) render(); }, 60000);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
initBackup();
initMorning();
