'use strict';

/* ============ Data ============ */

const STORE_KEY = 'gadwelny.v1';
const TYPE_ICON = { work: '💼', online: '💻', school: '🎒', gym: '🏋️', outing: '☕', errand: '🛍️', other: '📌' };
const MODE_ICON = { car: '🚘', ride: '📱', transit: '🚇', walk: '🚶', bike: '🚲', scooter: '🛴', none: '🏠' };
const ALL_MODES = ['car', 'ride', 'transit', 'walk', 'bike', 'scooter'];
const OWN_MODES = ['car', 'walk', 'bike', 'scooter'];     /* no waiting and no boarding: you just go */
const LIGHT_MODES = ['walk', 'bike', 'scooter'];          /* out in the weather, no fuel or fare */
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
/* Bottom bar: line icons (one color each, so the open tab shows by color and its pill). 'add' is the + button, not a tab. */
const TABS = ['home', 'habits', 'add', 'trip', 'settings'];
const svgIco = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TAB_ICON = {
  home: svgIco('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  habits: svgIco('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
  add: svgIco('<path d="M12 5v14M5 12h14"/>'),
  trip: svgIco('<path d="M5 15V11l2-5h10l2 5v4"/><path d="M3 15h18v3H3z"/><path d="M7 18v2M17 18v2"/>'),
  settings: svgIco('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>'),
};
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
  const c = renderingSettings ? draftGet('currency') : state.settings.currency;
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
    nickname: '',
    nickAsked: false,
    job: '',           /* optional; only changes the wording of messages */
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
    walkMin: 25,
    bikeMin: 15,
    scooterMin: 12,
    tempUnit: 'c',       /* c = Celsius, f = Fahrenheit */
    fuelPrice: 0,        /* per litre, in the currency in use; 0 = not set yet */
    fuelPer100: 8,        /* litres per 100 km */
    askFare: true,        /* ask for the fare after a public-transport trip */
    weather: true,
    showPrayers: true,    /* prayer times as thin lines on the Today timeline */
    tourDone: false,      /* the first-run tour was seen (or skipped) */
  },
  activities: [],
  habits: [],
  habitLog: {},
  legs: [],
  routes: [],             /* saved public-transport routes: {id, key, dest, legs, saved} */
  trips: [],              /* real trips: {ts, key, dest, mode, min, cost, routeId} */
  learned: {},            /* "placeKey|mode" -> minutes the user chose to plan with */
  placeKm: {},            /* placeKey -> km typed by the user, for the fuel estimate */
  lastNote: null,         /* the latest nudge: {title, body, ts, dismissed}, kept on the home screen */
  fareAsk: null,          /* {ts} of the trip whose fare we may ask about */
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
  if (typeof syncInvites === 'function' && typeof state !== 'undefined') syncInvites();
  if (typeof syncNudges === 'function' && typeof state !== 'undefined') syncNudges();     // Android app: book the phone notifications again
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
    vars = { name: callName(), ...vars };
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

  $('#tabs').setAttribute('aria-label', t('navLabel'));
  $('#tabs').innerHTML = TABS.map((v) => v === 'add'
    ? `<div class="tab-add-wrap"><button class="tab-add" data-action="add" aria-label="${h('qaTitle')}">${TAB_ICON.add}</button></div>`
    : `<button data-view="${v}"><span class="ico" aria-hidden="true">${TAB_ICON[v]}</span><span class="lbl">${h('nav_' + v)}</span></button>`).join('');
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

function travelFor(mode, date, deadline, place) {
  const s = state.settings;
  // The user can choose to plan a place with the time their real trips took (car and public transport).
  const learned = place && mode !== 'ride' ? state.learned[`${placeKey(place)}|${mode}`] : null;
  if (learned != null) return { total: learned, parts: [[mode === 'transit' ? 'transit' : 'road', learned]] };
  if (LIGHT_MODES.includes(mode)) { const m = s[mode + 'Min']; return { total: m, parts: [['road', m]] }; }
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
  const place = placeOf(anchor);
  const travel = travelFor(mode, date, deadline, place);
  const leave = deadline - travel.total;
  const wake = leave - s.prepMin;
  return { date, anchor, mode, start, deadline, travel, leave, wake, place };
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

/** Opens the phone's Clock app with a running timer: it counts down on the lock screen, even with the phone locked. */
function timerLink(seconds, label) {
  const s = Math.min(86400, Math.max(1, Math.round(seconds)));
  return `intent:#Intent;action=android.intent.action.SET_TIMER;i.android.intent.extra.alarm.LENGTH=${s};S.android.intent.extra.alarm.MESSAGE=${encodeURIComponent(label)};B.android.intent.extra.alarm.SKIP_UI=false;end`;
}

/** The Android app's own clock plugin (null in a normal browser, where the links above are used instead). */
function nativeClock() {
  const c = window.Capacitor;
  return (c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.NativeClock) || null;
}

/** Sets a real alarm through the app. Returns true if the Clock app took it. */
async function nativeAlarm(min, label) {
  const m = wrap(min);
  try { await nativeClock().setAlarm({ hour: Math.floor(m / 60), minutes: m % 60, message: label }); return true; } catch (e) { return false; }
}

async function nativeTimer(seconds, label) {
  const s = Math.min(86400, Math.max(1, Math.round(seconds)));
  try { await nativeClock().setTimer({ seconds: s, message: label }); return true; } catch (e) { return false; }
}

function alarmLink(min, label) {
  const m = wrap(min);
  return `intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=${Math.floor(m / 60)};i.android.intent.extra.alarm.MINUTES=${m % 60};S.android.intent.extra.alarm.MESSAGE=${encodeURIComponent(label)};B.android.intent.extra.alarm.SKIP_UI=false;end`;
}

/* ============ Views ============ */

function $(sel, root = document) { return root.querySelector(sel); }

/** Once, for people who gave their name before nicknames existed. */
function nickCard() {
  const s = state.settings;
  if (s.nickname || s.nickAsked || !nickIdeas(s.name).length) return '';
  return `<div class="card"><h3>${h('nickLabel')}</h3>${nickChips(s.name, '')}<button class="link small" data-nick-skip>${esc(s.name)} ✔</button></div>`;
}

function render() {
  const s = state.settings;
  const hr = new Date().getHours();
  const d = new Date();
  const hello = callName() ? t(hr >= 4 && hr < 12 ? 'greetMorning' : 'greet', { g: greetWord(), name: callName() }) : t('appName');
  $('#greeting').textContent = `${hello} · ${dayName(d.getDay())} ${shortDate(d)}`;
  $('#page-title').textContent = t('title_' + currentView);
  document.querySelectorAll('.tabs button[data-view]').forEach((b) => {
    const on = b.dataset.view === currentView;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== `view-${currentView}`; });
  ({ home: renderHome, habits: renderHabits, trip: renderTrip, settings: renderSettings })[currentView]();
  if (typeof tourOpen === 'function' && tourOpen()) placeTour();
}

function go(view) {
  // Leaving Settings with edits that were never saved: ask first.
  if (currentView === 'settings' && view !== 'settings' && settingsDirty()) { askUnsaved(() => go(view)); return; }
  currentView = view; render(); window.scrollTo(0, 0);
}

function renderHome() {
  const el = $('#view-home');
  const s = state.settings;
  const d = addDays(new Date(), selDay);
  const isToday = selDay === 0;
  let html = weekStrip();
  if (isToday) {
    html += noteCard() + meetingCard() + nextCard();
    // Small one-off cards (each shows only when it applies).
    if (!s.name || s.home.lat == null) {
      html += `<div class="card notice"><div class="grow"><strong>${h('welcomeTitle')}</strong><p class="muted small">${h('welcomeBody')}</p></div>
        <button class="mini" data-go="settings">${h('openSettings')}</button></div>`;
    }
    html += jobCard() + nickCard() + fareCard() + backupReminder();
    html += `<h2>${h('tlTitleToday')}</h2>`;
  } else {
    html += `<h2 class="cap">${esc(selDay === 1 ? t('tomorrow') : dayName(d.getDay()))} <span class="muted small">${esc(shortDate(d))}</span></h2>${dayPlanLine(d)}`;
  }
  html += timeline(d, isToday);
  if (isToday) html += weatherCard();
  el.innerHTML = html;

  bindWeek(el);
  bindMorning(el);
  bindFare(el);
  bindBackup(el);
  el.querySelectorAll('[data-nick]').forEach((b) => b.onclick = () => { s.nickname = b.dataset.nick; saveState(); render(); });
  const skip = $('[data-nick-skip]', el);
  if (skip) skip.onclick = () => { s.nickAsked = true; saveState(); render(); };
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

/** Habits tab: today's ticks, then the list to add or edit. */
function renderHabits() {
  const el = $('#view-habits');
  el.innerHTML = habitsCard() + habitsSection();
  bindHabits(el);
}

function renderTrip() {
  const el = $('#view-trip');
  const up = upcomingPlan();
  if (!up) {
    el.innerHTML = `<div class="card empty"><h3>${h('noTrip')}</h3><p class="muted">${h('noTripBody')}</p>
      <button class="block" data-quick-add>${h('firstAdd')}</button></div>`;
    return;
  }
  const p = up.plan;
  let html = `<h2>${h('howGo', { day: dayLabel(up.offset, p.date) })}</h2>
    <p class="muted">${esc(homePlace().label)} ${state.settings.lang === 'ar' ? '←' : '→'} ${esc(p.place.label)} · ${h('mustArrive', { time: fmt(p.deadline) })}</p>
    ${weatherTripLine(p)}
    <div class="modes" style="margin-top:10px">`;
  for (const m of ALL_MODES) {
    const tr = travelFor(m, p.date, p.deadline, p.place);
    const cost = modeCost(m, p);
    html += `<button class="mode ${p.mode === m ? 'selected' : ''}" data-mode="${m}" aria-pressed="${p.mode === m}">
      <span class="emoji" aria-hidden="true">${MODE_ICON[m]}</span>
      <span class="grow"><strong>${h('mode_' + m)}</strong><br><span class="muted small">${h('modeAbout', { n: tr.total, time: fmt(p.deadline - tr.total) })}${cost != null ? ' · ' + h('approxCost', { c: cost }) : ''}</span></span>
      ${p.mode === m ? '✓' : ''}</button>`;
  }
  html += '</div>';

  if (p.mode === 'car') html += carPanel(p) + carExtras(p);
  if (p.mode === 'ride') html += ridePanel(p);
  if (p.mode === 'transit') html += transitPanel(p) + transitExtras(p);
  if (LIGHT_MODES.includes(p.mode)) html += lightPanel(p);
  el.innerHTML = html;

  el.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => {
    state.override = { date: dateKey(p.date), mode: b.dataset.mode };
    saveState(); render();
  });
  bindTripInputs(el, p);
  bindTripExtras(el, p);
}

const numInput = (setting, value) => `<input type="number" inputmode="numeric" min="0" data-setting="${setting}" value="${esc(value)}">`;
const decInput = (setting, value) => `<input type="number" inputmode="decimal" step="any" min="0" data-setting="${setting}" value="${esc(value)}">`;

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

const LIGHT_KMH = { walk: 5, bike: 15, scooter: 20 };
const LIGHT_MAPS = { walk: 'walking', bike: 'bicycling', scooter: 'driving' };

/** Walking, cycling or scooter: how long it takes (yours to set, with a hint from the distance), and your real trips. */
function lightPanel(p) {
  const m = p.mode, s = state.settings;
  const d = tripKm(homePlace(), p.place);
  const hint = d ? Math.round(d.km / LIGHT_KMH[m] * 60) : null;
  return `<h2>${h('light_' + m)}</h2><div class="card stack">
      <h3>${h('leaveAt', { time: fmt(p.leave) })}</h3>
      <label>${h('lightTakes')}${numInput(m + 'Min', s[m + 'Min'])}</label>
      ${hint ? `<p class="muted small">${h('lightHint', { km: Math.round(d.km * 10) / 10, kmh: LIGHT_KMH[m], min: hint })}</p>` : `<p class="muted small">${h('lightNoDist')}</p>`}
      <a class="btn block" target="_blank" rel="noopener" href="${esc(mapsLink(homePlace(), p.place, LIGHT_MAPS[m]))}">${h('lightMap')}</a>
    </div>` + tripStatsHtml(placeKey(p.place), m, p.travel.total);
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

// Which commute settings matter for which way of going.
const MODE_OF_SETTING = { carMin: 'car', parkMin: 'car', rideMin: 'ride', rideWait: 'ride', transitMin: 'transit', walkMin: 'walk', bikeMin: 'bike', scooterMin: 'scooter' };
let settingsShowAll = false;

// The ways of going the user actually uses: their usual one, plus any an activity picks for itself.
// Everything else stays hidden unless they ask to see it, so a car driver isn't shown ride-app fields.
function commuteModesShown() {
  if (settingsShowAll) return new Set(ALL_MODES);
  const usual = draftGet('mode');
  const used = new Set([usual]);
  state.activities.forEach((a) => used.add(a.mode === 'default' ? usual : a.mode));
  used.delete('none');
  return used;
}

/* ---------- Settings draft ----------
 * Edits to the text and number fields in Settings wait in settingsDraft until the user taps Save.
 * Language, theme, colour, pinning a place on the map and "I'm there" still apply at once, so a
 * save never overwrites them. Keys are setting names, or 'home.label' / 'work.label'. */
let settingsDraft = {};
let renderingSettings = false;
const settingsDirty = () => Object.keys(settingsDraft).length > 0;
const savedSetting = (key) => key.split('.').reduce((o, k) => o[k], state.settings);
const draftGet = (key) => (key in settingsDraft ? settingsDraft[key] : savedSetting(key));

function setPath(settings, key, value) {
  const [a, b] = key.split('.');
  if (b) settings[a][b] = value; else settings[a] = value;
}
function draftSet(key, value) {
  const wasDirty = settingsDirty();
  if (value === savedSetting(key)) delete settingsDraft[key]; else settingsDraft[key] = value;
  if (settingsDirty() && !wasDirty) armGuard();
  if (!settingsDirty() && wasDirty) disarmGuard();
  updateSaveBar();
}
/** The settings as the screen should show them: saved values with the unsaved edits on top. */
function effectiveSettings() {
  const s = { ...state.settings, home: { ...state.settings.home }, work: { ...state.settings.work } };
  for (const [key, v] of Object.entries(settingsDraft)) setPath(s, key, v);
  return s;
}
function applyDraft() {
  for (const [key, v] of Object.entries(settingsDraft)) setPath(state.settings, key, v);
  settingsDraft = {};
  disarmGuard();
  saveState();
}
function discardDraft() { settingsDraft = {}; disarmGuard(); }

function updateSaveBar() {
  const bar = $('#view-settings [data-save-bar]');
  if (!bar) return;
  const dirty = settingsDirty();
  bar.dataset.dirty = dirty;
  bar.querySelector('[data-save-status]').textContent = t(dirty ? 'unsavedStatus' : 'savedStatus');
  bar.querySelector('[data-save-settings]').disabled = !dirty;
}

/* While there are unsaved edits, the phone's Back button asks first instead of leaving the app.
 * That needs one extra history entry, added when the first edit is made and removed when it ends. */
let guardOn = false, ignorePop = false;
function armGuard() {
  if (guardOn) return;
  try { history.pushState({ unsaved: 1 }, ''); guardOn = true; } catch (e) { /* no history access */ }
}
function disarmGuard() {
  if (!guardOn) return;
  guardOn = false; ignorePop = true;
  history.back();
}
addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; return; }
  if (!guardOn) return;
  guardOn = false;                       // Back just used up the guard entry
  if (!settingsDirty()) return;
  askUnsaved(() => { currentView = 'home'; render(); window.scrollTo(0, 0); }, armGuard);
});
addEventListener('beforeunload', (e) => { if (settingsDirty()) { e.preventDefault(); e.returnValue = ''; } });

/** Asks: save, drop the edits, or stay. proceed() runs after save/drop; onStay() if they stay. */
function askUnsaved(proceed, onStay) {
  let d = $('#unsaved-dialog');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'unsaved-dialog';
    d.setAttribute('aria-labelledby', 'unsaved-title');
    document.body.append(d);
  }
  d.innerHTML = `<h2 id="unsaved-title">${h('unsavedTitle')}</h2>
    <p class="muted">${h('unsavedBody')}</p>
    <div class="stack">
      <button type="button" class="primary block" data-u="save">💾 ${h('unsavedSave')}</button>
      <button type="button" class="block" data-u="discard">${h('unsavedDiscard')}</button>
      <button type="button" class="block" data-u="stay">${h('unsavedStay')}</button></div>`;
  d.oncancel = () => { if (onStay) onStay(); };           // Esc counts as "stay"
  d.querySelectorAll('[data-u]').forEach((b) => b.onclick = () => {
    const how = b.dataset.u;
    d.close();
    if (how === 'save') { applyDraft(); toast(t('settingsSaved')); proceed(); }
    else if (how === 'discard') { discardDraft(); proceed(); }
    else if (onStay) onStay();
  });
  d.showModal();
}

/* Settings groups: which ones are open (kept while the app runs, so a redraw doesn't close them). */
const openGroups = new Set();
let groupsTouched = false;
const GROUP_ICON = {
  appearance: svgIco('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/>'),
  profile: svgIco('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
  places: svgIco('<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
  time: svgIco('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  commute: TAB_ICON.trip,
};

function renderSettings() {
  renderingSettings = true;
  const s = effectiveSettings();
  const modesShown = commuteModesShown();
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

  const grp = (key, body) => `<details class="group" data-group="${key}" ${openGroups.has(key) ? 'open' : ''}>
      <summary><span class="grp-ico" aria-hidden="true">${GROUP_ICON[key]}</span><span class="grow"><strong>${h('grp_' + key)}</strong>
      <span class="muted small">${h('grpSub_' + key)}</span></span></summary><div class="grp-body">${body}</div></details>`;
  if (!openGroups.size && state.settings.home.lat == null && !groupsTouched) openGroups.add('places');

  $('#view-settings').innerHTML = `
    ${grp('appearance', `<div class="card">
      <p class="muted small">${h('language')}</p>
      ${seg('lang', [['ar', 'العربية'], ['en', 'English']], s.lang)}
      <p class="muted small" style="margin-top:10px">${h('theme')}</p>
      ${seg('theme', THEME_ORDER.map((v) => [v, `${THEME_ICON[v]} ${h('theme' + v[0].toUpperCase() + v.slice(1))}`]), s.theme)}
      <p class="muted small" style="margin-top:10px">${h('color')} · ${h('color_' + s.accent)}</p>
      ${accentPicker()}
    </div>`)}
    ${grp('profile', `<div class="card"><label style="margin-top:0">${h('yourName')}<input data-setting-text="name" value="${esc(s.name)}" placeholder="${h('namePh')}"></label>
      <label>${h('nickLabel')}<input data-setting-text="nickname" value="${esc(s.nickname)}" placeholder="${h('nickPh')}"></label>
      ${nickChips(s.name, s.nickname)}
      <label>${h('jobLabel')}${jobSelect('data-setting-text="job"', s.job)}</label></div>`)}
    ${grp('places', loc('home') + loc('work'))}
    ${grp('time', `<div class="card">
      <div class="row2">
        <label>${h('prepMin')}${numInput('prepMin', s.prepMin)}</label>
        <label>${h('bufferMin')}${numInput('bufferMin', s.bufferMin)}</label>
      </div>
      <label>${h('meetRemindMin')}${numInput('meetRemindMin', s.meetRemindMin)}</label>
      <label class="check"><input type="checkbox" data-setting-bool="showPrayers" ${s.showPrayers !== false ? 'checked' : ''}> ${h('showPrayersSetting')}</label></div>`)}
    ${grp('commute', `<div class="card">
      <label>${h('usualMode')}
        <select data-setting-text="mode">${ALL_MODES.map((m) => `<option value="${m}" ${s.mode === m ? 'selected' : ''}>${h('mode_' + m)}</option>`).join('')}</select></label>
      ${(modesShown.has('ride') || modesShown.has('transit')) ? `<label>${h('currency')}<select data-setting-text="currency">
        <option value="auto" ${s.currency === 'auto' ? 'selected' : ''}>${h('curAuto', { c: h('cur_' + currencyCode()) })}</option>
        ${Object.keys(CURRENCIES).map((c) => `<option value="${c}" ${s.currency === c ? 'selected' : ''}>${h('cur_' + c)}</option>`).join('')}
      </select></label>` : ''}
      ${modesShown.has('ride') ? `<label>${h('maxPriceSetting')}${numInput('maxPrice', s.maxPrice)}</label>` : ''}
      <div class="row2">
        ${['carMin', 'parkMin', 'rideMin', 'rideWait', 'transitMin', 'walkMin', 'bikeMin', 'scooterMin'].filter((k) => modesShown.has(MODE_OF_SETTING[k])).map((k) => `<label>${h(k)}${numInput(k, s[k])}</label>`).join('')}
      </div>
      ${modesShown.has('car') ? `<div class="row2">
        <label>${h('fuelPrice')}${decInput('fuelPrice', s.fuelPrice || '')}</label>
        <label>${h('fuelPer100')}${decInput('fuelPer100', s.fuelPer100)}</label></div>` : ''}
      ${modesShown.has('transit') ? `<label class="check"><input type="checkbox" data-setting-bool="askFare" ${s.askFare ? 'checked' : ''}> ${h('askFareSetting')}</label>` : ''}
      <label class="check"><input type="checkbox" data-setting-bool="weather" ${s.weather !== false ? 'checked' : ''}> ${h('weatherSetting')}</label>
      <label>${h('tempUnitLabel')}<select data-setting-text="tempUnit">
        <option value="c" ${s.tempUnit !== 'f' ? 'selected' : ''}>${h('tempC')}</option><option value="f" ${s.tempUnit === 'f' ? 'selected' : ''}>${h('tempF')}</option></select></label>
      <button type="button" class="link small" data-more-modes>${h(settingsShowAll ? 'fewerModes' : 'moreModes')}</button></div>`)}
    <div class="card save-bar" data-save-bar data-dirty="${settingsDirty()}">
      <p class="small" data-save-status>${h(settingsDirty() ? 'unsavedStatus' : 'savedStatus')}</p>
      <button type="button" class="primary block" data-save-settings ${settingsDirty() ? '' : 'disabled'}>💾 ${h('saveSettings')}</button>
    </div>
    ${backupCard()}
    <div class="card notice"><div class="grow"><strong>${h('tourAgainT')}</strong><p class="muted small">${h('tourAgainB')}</p></div>
      <button class="mini" data-tour-again>${h('tourAgainBtn')}</button></div>
    <p class="muted small" style="text-align:center;margin:10px 0">${h('privacy')}</p>`;
  renderingSettings = false;

  const el = $('#view-settings');
  el.querySelectorAll('details[data-group]').forEach((g) => g.ontoggle = () => {
    groupsTouched = true;
    if (g.open) openGroups.add(g.dataset.group); else openGroups.delete(g.dataset.group);
  });
  el.querySelectorAll('[data-lang]').forEach((b) => b.onclick = () => setLang(b.dataset.lang));
  el.querySelectorAll('[data-theme]').forEach((b) => b.onclick = () => setTheme(b.dataset.theme));
  el.querySelectorAll('[data-nick]').forEach((b) => b.onclick = () => { draftSet('nickname', b.dataset.nick); render(); });
  bindAccentPicker(el);
  bindBackup(el);
  // Number and text fields only fill the draft (on every keystroke); the Save button writes it.
  el.querySelectorAll('[data-setting]').forEach((inp) => {
    const key = inp.dataset.setting;
    inp.oninput = () => draftSet(key, num(inp.value, savedSetting(key)));
    inp.onchange = () => { if (inp.value === '') inp.value = draftGet(key); };
  });
  const more = el.querySelector('[data-more-modes]');
  if (more) more.onclick = () => { settingsShowAll = !settingsShowAll; render(); };
  el.querySelectorAll('[data-setting-text]').forEach((inp) => {
    const key = inp.dataset.settingText;
    if (inp.tagName === 'SELECT') inp.onchange = () => { draftSet(key, inp.value); render(); };   // re-draw: other fields depend on it
    else inp.oninput = () => draftSet(key, inp.value.trim());
  });
  el.querySelectorAll('[data-setting-bool]').forEach((inp) => inp.onchange = () => draftSet(inp.dataset.settingBool, inp.checked));
  el.querySelectorAll('[data-loc]').forEach((inp) => inp.oninput = () => draftSet(inp.dataset.loc + '.label', inp.value.trim()));
  el.querySelector('[data-save-settings]').onclick = () => { applyDraft(); toast(t('settingsSaved')); render(); };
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
      <option value="default">${h('modeDefault')}</option>${opts([...ALL_MODES, 'none'], 'mode_')}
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
  if (e.target.closest('[data-action="add"]')) { openQuickAdd(); return; }
  const b = e.target.closest('button[data-view]');
  if (b) { if (b.dataset.view === 'home') selDay = 0; go(b.dataset.view); }
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyLangAndTheme());

document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]');
  if (g) { go(g.dataset.go); return; }
  if (e.target.closest('[data-quick-add]')) { openQuickAdd(); return; }
  if (e.target.closest('[data-tour-again]')) { startTour(); return; }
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
setInterval(() => { if (currentView === 'home' && !dlg.open && !tourOpen()) render(); }, 60000);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
initBackup();
initMorning();
// Android app: ask for notifications (until answered; Android itself stops asking after two refusals), then book them.
if (callName()) { askNotifications(); if (!state.settings.tourDone) setTimeout(() => startTour(), 700); } else showWelcome();
syncInvites();
initNativeNotify();
