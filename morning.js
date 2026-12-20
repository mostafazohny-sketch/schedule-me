'use strict';
/*
 * Day flow, for the day's first activity:
 *   night:   slept (bedtime nudges 8 h and 6 h before the alarm)
 *   morning: woke → ready → left → rode (ride and transit only) → arrived
 * The user confirms each stage (button, notification or app-icon shortcut); the app counts down,
 * nudges, re-nudges if they don't get up, and projects the arrival time from where they really are.
 * Also: reminders for online meetings, with a button that opens the meeting link.
 * Loaded before app.js: only functions here; app.js calls initMorning() once it has run.
 */

const MS_MIN = 60000;
const NIGHT_FROM_H = 9;      /* night card shows from 9 h before the alarm */
const SLEEP_GOOD_H = 8;
const SLEEP_LOW_H = 6;
const SLEEP_LATE_H = 4.5;    /* still up this close to the alarm: the "determined to stay up?" nudge */
const REWAKE_MIN = [5, 10, 15];

const midnightOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function stagesFor(p) {
  const s = ['woke', 'ready'];
  if (p.mode === 'none' || p.travel.total === 0) return s;
  s.push('left');
  if (!OWN_MODES.includes(p.mode)) s.push('rode');     // only rides and public transport have a boarding step
  s.push('arrived');
  return s;
}
const waitPart = (p) => (p.travel.parts.find(([k]) => k === 'wait') || [0, 0])[1];

/** Progress per day (keyed by the day of the activity): done = {stage: timestamp}, sent = nudges shown. */
function flowState(key) {
  if (!state.flows) state.flows = {};
  if (!state.flows[key]) {
    state.flows[key] = { done: {}, sent: [] };
    const keys = Object.keys(state.flows).sort();
    while (keys.length > 3) delete state.flows[keys.shift()];
  }
  return state.flows[key];
}

/** The flow showing now: tonight's (for tomorrow's alarm) or this morning's. */
function activeFlow() {
  const now = Date.now();
  for (const off of [0, 1]) {
    const p = planFor(addDays(new Date(), off));
    if (!p) continue;
    const base = midnightOf(p.date);
    const at = (m) => base + m * MS_MIN;
    const key = dateKey(p.date);
    const f = flowState(key);
    const stages = stagesFor(p);
    const last = stages[stages.length - 1];
    if (now < at(p.wake) - NIGHT_FROM_H * 60 * MS_MIN) continue;
    if (f.done[last] != null) { if (now > f.done[last] + 30 * MS_MIN) continue; }
    else if (f.done.woke == null && now > at(p.start) + 60 * MS_MIN) continue;
    else if (now > at(p.start) + 4 * 60 * MS_MIN) continue;
    const night = f.done.woke == null && now < at(p.wake) - 60 * MS_MIN;
    const stage = night ? (f.done.slept == null ? 'slept' : null) : (stages.find((s) => f.done[s] == null) || null);
    return { p, f, key, at, stages, night, stage, now, n: (now - base) / MS_MIN, rel: (ts) => (ts - base) / MS_MIN };
  }
  return null;
}

/** Arrival estimate (minutes from the day's midnight) from the stages done so far. */
function projection(c) {
  const { p, f, n, rel } = c;
  const R = (s) => (f.done[s] != null ? rel(f.done[s]) : null);
  const travel = p.travel.total;
  const wait = waitPart(p);
  let arrive;
  if (R('arrived') != null) arrive = R('arrived');
  else if (R('rode') != null) arrive = Math.max(n, R('rode') + travel - wait);
  else if (R('left') != null) arrive = OWN_MODES.includes(p.mode) ? Math.max(n, R('left') + travel) : Math.max(n, R('left') + wait) + travel - wait;
  else if (R('ready') != null) arrive = Math.max(n, R('ready')) + travel;
  else if (R('woke') != null) arrive = Math.max(n, R('woke') + state.settings.prepMin) + travel;
  else arrive = Math.max(n, p.wake) + state.settings.prepMin + travel;
  return { arrive, late: arrive - p.start };
}

function etaLine(pr) {
  if (pr.late > 0) return { cls: 'bad', text: t('mLate', { n: Math.round(pr.late), time: fmt(pr.arrive) }) };
  if (pr.late > -state.settings.bufferMin) return { cls: 'warn', text: t('mTight', { time: fmt(pr.arrive) }) };
  return { cls: 'ok', text: t('mOnTime', { time: fmt(pr.arrive) }) };
}

function durText(min) {
  const m = Math.max(0, Math.round(min));
  const hrs = Math.floor(m / 60), mins = m % 60;
  if (state.settings.lang !== 'ar') return [hrs ? `${hrs} h` : '', mins || !hrs ? `${mins} min` : ''].filter(Boolean).join(' ');
  // Arabic counting: ساعة، ساعتين، 3 ساعات ... 10 ساعات، 11 ساعة (same pattern for minutes)
  const unit = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`);
  return [hrs ? unit(hrs, 'ساعة', 'ساعتين', 'ساعات', 'ساعة') : '', mins || !hrs ? unit(mins, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة') : ''].filter(Boolean).join(' و');
}

const clock = (c, ts) => fmt(c.rel(ts));

/* ---------- Sensing: has the user left home, or arrived? ---------- */

const LEFT_HOME_M = 300;     /* farther than this from home = they have left */
const ARRIVED_M = 250;       /* closer than this to the place = they have arrived */
const CITY_KMH = 30;         /* rough speed when the destination isn't pinned */

/** Straight-line distance in meters. */
function distanceM(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

let lastFix = null;          /* {lat, lng, ts} */
let fixPending = false;
let geoPerm = null;          /* 'granted' | 'prompt' | 'denied', once known */

/** Reads the position at most once a minute, only if the user already allowed location (never asks here). */
async function senseLocation() {
  if (fixPending || !navigator.geolocation || (lastFix && Date.now() - lastFix.ts < 60000)) return;
  try {
    if (navigator.permissions) {
      const p = await navigator.permissions.query({ name: 'geolocation' });
      geoPerm = p.state;
      if (p.state !== 'granted') return;
    }
  } catch (e) { return; }
  fixPending = true;
  navigator.geolocation.getCurrentPosition((pos) => {
    fixPending = false;
    lastFix = { lat: pos.coords.latitude, lng: pos.coords.longitude, ts: Date.now() };
    rememberLoc(lastFix.lat, lastFix.lng);
    tick();
    if (currentView === 'home' && !dlg.open) render();
  }, () => { fixPending = false; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}

/**
 * What the position says the user forgot to confirm:
 * {stage: 'arrived'} near the place, or {stage: 'left' | 'rode', ago, km} away from home,
 * where ago = rough minutes since they left, from how far along the way they are.
 */
function autoHint(c) {
  if (!c || c.night || !c.stage || !lastFix || Date.now() - lastFix.ts > 5 * 60000) return null;
  const { p, f, stages } = c;
  const home = state.settings.home;
  const dest = p.place;
  const idx = (s) => stages.indexOf(s);
  const cur = idx(c.stage);
  if (dest.lat != null && stages.includes('arrived') && distanceM(lastFix, dest) < ARRIVED_M) return { stage: 'arrived', ago: 0 };
  if (home.lat == null || !stages.includes('left')) return null;
  const dHome = distanceM(lastFix, home);
  if (dHome < LEFT_HOME_M) return null;
  const stage = stages.includes('rode') ? 'rode' : 'left';
  if (cur > idx(stage)) return null;
  const road = Math.max(5, p.travel.total - waitPart(p));
  let ago = dest.lat != null
    ? road * Math.min(1, dHome / (dHome + distanceM(lastFix, dest)))
    : (dHome / 1000 / CITY_KMH) * 60;
  if (f.done.woke != null) ago = Math.min(ago, (Date.now() - f.done.woke) / MS_MIN);
  ago = Math.max(0, Math.round(ago / 5) * 5);
  return { stage, ago, km: (dHome / 1000).toFixed(1) };
}

function hintBox(c, hint) {
  if (hint.stage === 'arrived') {
    return `<div class="hint"><strong>${h('autoArrT', { place: c.p.place.label })}</strong>
      <button class="primary block" data-auto="arrived" data-ago="0">${h('autoArrYes')}</button></div>`;
  }
  const choices = [...new Set([0, 5, 10, 15, 20, 30, hint.ago])].sort((a, b) => a - b)
    .map((n) => `<button class="mini ${n === hint.ago ? 'on' : ''}" data-auto="${hint.stage}" data-ago="${n}">${n ? h('autoAgo', { n }) : h('autoNow')}</button>`).join('');
  return `<div class="hint"><strong>${h('autoLeftT')}</strong>
    <p class="small">${h('autoLeftB', { km: hint.km })}</p>
    <button class="primary block" data-auto="${hint.stage}" data-ago="${hint.ago}">${hint.ago ? h('autoYes', { n: hint.ago }) : h('autoYesNow')}</button>
    <p class="muted small" style="margin-top:8px">${h('autoOther')}</p><div class="presets">${choices}</div></div>`;
}

/** Offers to watch for leaving and arriving when location isn't allowed yet (asks only on this tap). */
function senseOffer(c) {
  if (c.night || !c.stage || state.settings.home.lat == null || geoPerm !== 'prompt') return '';
  return `<button class="link" id="m-sense">${h('senseOn')}</button>`;
}

/* ---------- Cards ---------- */

function notifyControls() {
  if (typeof nnOn === 'function' && nnOn()) return nnControls();      // Android app: native notifications (native-notify.js)
  if (!('Notification' in window)) return '';
  if (Notification.permission === 'default') return `<button class="block" id="m-notify">🔔 ${h('mEnableNotif')}</button>`;
  if (Notification.permission === 'denied') return `<p class="muted small">${h('mNotifDenied')}</p>`;
  return '';
}

function nightCard(c) {
  const { p, f, at, now } = c;
  const wakeAt = at(p.wake);
  if (f.done.slept != null) {
    return `<div class="card morning night">
      <h3>${h('nSleptT')}</h3>
      <p>${h('nSleptB', { t1: clock(c, f.done.slept), t2: fmt(p.wake), sleep: durText((wakeAt - f.done.slept) / MS_MIN) })}</p>
      <button class="link" data-morning-undo="slept">↩ ${h('mUndo')}</button></div>`;
  }
  const left = (wakeAt - now) / MS_MIN;
  const tone = left > SLEEP_GOOD_H * 60 ? ['ok', 'nEarly'] : left > SLEEP_LOW_H * 60 ? ['warn', 'nGoSleep'] : ['bad', 'nLateSleep'];
  const alarm = isAndroid
    ? `<div class="btn-row"><a class="btn" data-alarm="${esc(fmt(p.wake))}" data-min="${Math.round(p.wake)}" data-msg="${esc(t('alarmMsg', { title: p.anchor.title }))}" href="${esc(alarmLink(p.wake, t('alarmMsg', { title: p.anchor.title })))}">⏰ ${h('setAlarm')}</a>
       <a class="btn" data-alarm="${esc(fmt(p.wake + REWAKE_MIN[0]))}" data-min="${Math.round(p.wake + REWAKE_MIN[0])}" data-msg="${esc(t('alarmMsg', { title: p.anchor.title }))}" href="${esc(alarmLink(p.wake + REWAKE_MIN[0], t('alarmMsg', { title: p.anchor.title })))}">${h('backupAlarm')}</a></div>` : '';
  return `<div class="card morning night">
      <h3>${h('nTitle')}</h3>
      <p>${h('nBody', { time: fmt(p.wake), sleep: durText(left) })}</p>
      <p class="pill ${tone[0]}">${h(tone[1])}</p>
      <button class="primary block big-btn" data-morning="slept">😴 ${h('mBtn_slept')}</button>
      ${alarm}
      ${notifyControls()}
    </div>`;
}

/** "12 min" or "1 h 5 min". */
const cdText = (min) => { const m = Math.max(0, Math.round(Math.abs(min))); return m < 60 ? t('cdMins', { n: m }) : m % 60 ? t('cdHM', { h: Math.floor(m / 60), m: m % 60 }) : t('cdH', { h: m / 60 }); };

/**
 * A countdown for the stage you are on: to the alarm, to leaving, or to arriving. The home screen redraws
 * every minute, so it counts down by itself. Past the time, it says how long ago it was.
 */
function countdownLine(c) {
  const { p, n, stage } = c;
  if (stage === 'woke') { const d = p.wake - n; return d >= 0 ? t('cdWake', { t: cdText(d) }) : t('cdWakeLate', { t: cdText(d) }); }
  if (stage === 'ready' || stage === 'left') { const d = p.leave - n; return d >= 0 ? t('cdLeave', { t: cdText(d), time: fmt(p.leave) }) : t('cdLeaveLate', { t: cdText(d) }); }
  if (stage === 'rode' || stage === 'arrived') {
    const pr = projection(c), d = pr.arrive - n;
    return d >= 1 ? t('cdArrive', { t: cdText(d), time: fmt(pr.arrive) }) : t('cdArriveOver');
  }
  return '';
}

/**
 * Android only: a button that starts a Clock-app timer for the time left to leave (before you set off) or to arrive
 * (on the way). The timer counts down on the lock screen with the phone locked, which a web page can't do itself.
 * The seconds are worked out when you tap, so the timer is exact.
 */
function timerButton(c) {
  if (!isAndroid || !c.stage) return '';
  const toLeave = ['woke', 'ready', 'left'].includes(c.stage);
  const target = toLeave ? c.at(c.p.leave) : c.at(projection(c).arrive);
  if (target - Date.now() < 60000) return '';
  return `<button class="block" data-timer="${toLeave ? 'leave' : 'arrive'}" data-ts="${Math.round(target)}">⏱️ ${h(toLeave ? 'timerLeave' : 'timerArrive')}</button>`;
}

function morningCard() {
  const c = activeFlow();
  if (!c) return '';
  if (c.night) return nightCard(c);
  const { p, f, n, stage, stages } = c;
  const d = f.done;
  const prep = state.settings.prepMin;
  let title, body = '';
  if (stage === 'woke' && n > p.wake + 2) { title = t('autoWokeT'); body = t('mShouldWake', { time: fmt(p.wake) }); }
  else if (stage === 'woke') { title = t('mWokeQ', { g: greetWord() }); body = n < p.wake ? t('mAlarmAt', { time: fmt(p.wake) }) : t('mShouldWake', { time: fmt(p.wake) }); }
  else if (stage === 'ready') {
    title = t('mPrepping');
    const end = c.rel(d.woke) + prep;
    const left = Math.round(end - n);
    body = left > 0 ? t('mPrepLeft', { n: left, time: fmt(end) }) : t('mPrepOver', { n: -left });
  }
  else if (stage === 'left') { title = t('mGo'); body = t('mGoBody', { place: p.place.label }); }
  else if (stage === 'rode') { title = t('mBoard'); body = t('mBoardBody'); }
  else if (stage === 'arrived') { title = t('mOnWay'); body = t('mOnWayBody'); }
  else { title = t('mDone'); body = t('mDoneBody', { time: clock(c, d[stages[stages.length - 1]]) }); }

  const eta = stage ? etaLine(projection(c)) : null;
  const steps = stages.map((s, i) => `<li class="${d[s] != null ? 'on' : ''} ${s === stage ? 'cur' : ''}">
      <span>${d[s] != null ? '✓' : i + 1}</span>${h('mStep_' + s)}${d[s] != null ? `<small>${esc(clock(c, d[s]))}</small>` : ''}</li>`).join('');
  const lastDone = [...stages].reverse().find((s) => d[s] != null);

  const hint = autoHint(c);
  return `<div class="card morning">
      <ol class="steps">${steps}</ol>
      ${hint ? hintBox(c, hint) : ''}
      <h3>${esc(title)}</h3>
      <p>${esc(body)}</p>
      ${stage && countdownLine(c) ? `<p class="countdown">⏳ ${esc(countdownLine(c))}</p>` : ''}
      ${eta ? `<p class="pill ${eta.cls}">${esc(eta.text)}</p>` : ''}
      ${stage ? `<button class="primary block big-btn" data-morning="${stage}">✅ ${h('mBtn_' + stage)}</button>` : ''}
      ${timerButton(c)}
      ${['woke', 'ready', 'left'].includes(stage) && (p.mode === 'car' || p.mode === 'ride') ? `<a class="btn block" target="_blank" rel="noopener" href="${esc(mapsLink(homePlace(), p.place, 'driving'))}">${h('checkTraffic')}</a>` : ''}
      ${stage === 'left' && p.mode === 'ride' ? `<button class="block" data-go="trip">${h('mOrderRide')}</button>` : ''}
      ${stage ? notifyControls() : ''}
      ${senseOffer(c)}
      ${lastDone ? `<button class="link" data-morning-undo="${lastDone}">↩ ${h('mUndo')}</button>` : ''}
    </div>`;
}

/* ---------- Online meetings ---------- */

const safeLink = (u) => (/^https:\/\//i.test(u || '') ? u : '');

/** Today's activities that have a meeting link, with their start as a timestamp. */
function meetingsToday() {
  const today = new Date();
  const base = midnightOf(today);
  return activitiesOn(today).filter((a) => safeLink(a.link))
    .map((a) => ({ a, startAt: base + toMin(timesOn(a, today.getDay()).start) * MS_MIN }));
}

/** A card for a meeting from the reminder time until 15 minutes after it starts. */
function meetingCard() {
  const now = Date.now();
  const before = state.settings.meetRemindMin * MS_MIN;
  return meetingsToday().filter(({ startAt }) => now >= startAt - before && now <= startAt + 15 * MS_MIN)
    .map(({ a, startAt }) => `<div class="card morning">
      <h3>${h('meetCard', { title: a.title, time: fmt(toMin(timesOn(a, new Date().getDay()).start)) })}</h3>
      <p class="muted">${now < startAt ? h('meetIn', { n: Math.ceil((startAt - now) / MS_MIN) }) : h('meetStarted')}</p>
      <a class="btn primary block big-btn" href="${esc(safeLink(a.link))}" target="_blank" rel="noopener">${h('joinTitle', { title: a.title })}</a></div>`).join('');
}

/* ---------- Actions ---------- */

function bindMorning(el) {
  el.querySelectorAll('[data-morning]').forEach((b) => b.onclick = () => confirmStage(b.dataset.morning));
  el.querySelectorAll('[data-note-close]').forEach((b) => b.onclick = () => { if (state.lastNote) state.lastNote.dismissed = true; saveState(); render(); });
  el.querySelectorAll('[data-timer]').forEach((b) => b.onclick = () => {
    const sec = (Number(b.dataset.ts) - Date.now()) / 1000;
    if (sec < 30) { toast(t('timerPassed')); render(); return; }
    const c = activeFlow();
    const place = c ? c.p.place.label : '';
    const msg = t(b.dataset.timer === 'leave' ? 'timerMsgLeave' : 'timerMsgArrive', { place });
    if (nativeClock()) { nativeTimer(sec, msg).then((ok) => { if (!ok) toast(t('timerFail')); }); return; }
    window.location.href = timerLink(sec, msg);
  });
  el.querySelectorAll('[data-auto]').forEach((b) => b.onclick = () => confirmStage(b.dataset.auto, undefined, +b.dataset.ago));
  const sb = $('#m-sense', el);
  if (sb) sb.onclick = () => locate((pos) => {
    lastFix = { lat: pos.latitude, lng: pos.longitude, ts: Date.now() };
    rememberLoc(lastFix.lat, lastFix.lng);
    geoPerm = 'granted';
    toast(t('senseDone'));
    render();
  }, (key) => toast(t(key)));
  el.querySelectorAll('[data-morning-undo]').forEach((b) => b.onclick = () => {
    const c = activeFlow();
    if (c) { delete c.f.done[b.dataset.morningUndo]; saveState(); render(); }
  });
  if (typeof bindNativeNotify === 'function') bindNativeNotify(el);
  const nb = $('#m-notify', el);
  if (nb) nb.onclick = async () => { await Notification.requestPermission(); render(); tick(); };
}

/**
 * Marks a stage done now. key: the day it belongs to (from a notification); none = the flow showing now.
 * Earlier morning stages the user skipped are marked too. "rode" on a car trip counts as "left".
 * ago: it really happened that many minutes ago (the user forgot to tap), so the countdown starts from then.
 */
function confirmStage(stage, key, ago = 0) {
  if (String(stage).startsWith('habit:')) { markHabit(stage.slice(6), true); clearHabitNote(stage.slice(6)); return; }
  const c = activeFlow();
  if (!c || (key && key !== c.key)) return;
  const prev = Math.max(0, ...Object.values(c.f.done).filter((v) => v != null));
  const now = Math.max(prev, Date.now() - Math.max(0, +ago || 0) * MS_MIN);
  if (stage === 'slept') { c.f.done.slept = now; }
  else {
    if (stage === 'rode' && !c.stages.includes('rode')) stage = 'left';
    if (!c.stages.includes(stage)) return;
    for (const s of c.stages) {
      if (c.f.done[s] == null) c.f.done[s] = now;
      if (s === stage) break;
    }
  }
  if (stage === 'arrived') logTrip(c);          // remember how long this trip really took
  saveState();
  if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(40);
  clearNotifications();
  if (typeof nnClearShown === 'function') nnClearShown();
  if (stage === 'woke') toast(t('tPrepStart', { g: greetWord(), n: state.settings.prepMin, time: fmt(c.n + state.settings.prepMin) }));
  if (stage === 'slept') toast(t('tSlept', { time: fmt(c.p.wake) }));
  if (stage === 'arrived') toast(t(projection(c).late > 2 ? 'arrLate' : 'arrOnTime'));
  currentView = 'home';
  render();
  tick();
}

/* ---------- Notifications ---------- */

let toastTimer = null;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 15000);
  el.onclick = () => { el.hidden = true; };          // tap it to dismiss
}

/* The latest nudge also stays on the home screen until you close it, so a message you missed isn't lost. */
const NOTE_KEEP_MS = 3 * 3600000;
function noteCard() {
  const n = state.lastNote;
  if (!n || n.dismissed || Date.now() - n.ts > NOTE_KEEP_MS) return '';
  const mins = Math.round((Date.now() - n.ts) / MS_MIN);
  return `<div class="card note"><div class="between"><strong>${esc(n.title)}</strong>
      <button class="danger" data-note-close aria-label="${h('noteClose')}">✕</button></div>
    ${n.body ? `<p>${esc(n.body)}</p>` : ''}
    <p class="muted small">${mins < 2 ? h('locJustNow') : mins < 60 ? h('locMinAgo', { n: mins }) : h('locHAgo', { n: Math.round(mins / 60) })}</p></div>`;
}

async function swReg() {
  if (!('serviceWorker' in navigator)) return null;
  try { return await navigator.serviceWorker.getRegistration(); } catch (e) { return null; }
}

async function clearHabitNote(id) {
  const reg = await swReg();
  if (reg && reg.getNotifications) (await reg.getNotifications({ tag: 'habit-' + id })).forEach((x) => x.close());
}

async function clearNotifications() {
  const reg = await swReg();
  if (reg && reg.getNotifications) (await reg.getNotifications()).filter((x) => (x.tag || '').startsWith('morning')).forEach((x) => x.close());
}

/**
 * Shows one nudge, once per key: a phone notification if allowed, and a banner in the app.
 * opt.stage: tapping it (or its ✅ button) confirms that stage. opt.url: tapping it opens that link.
 */
async function nudge(sent, key, title, body, opt = {}) {
  if (sent.includes(key)) return;
  sent.push(key);
  const jobPart = jobPartFor(key);
  const extra = jobPart ? jobLine(jobPart) : '';
  if (extra) body = body ? `${body} ${extra}` : extra;
  state.lastNote = { title, body: body || '', ts: Date.now(), dismissed: false };
  saveState();
  if (currentView === 'home' && !dlg.open) render();
  if (document.visibilityState === 'visible') toast(body ? `${title} ${body}` : title);
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options = {
    // One tag per nudge, so a newer one doesn't replace an older one you haven't seen yet.
    body, tag: opt.tag || (opt.url ? `meet-${key}` : `morning-${key}`), renotify: true, icon: 'icon-192.png', badge: 'icon-192.png',
    vibrate: opt.loud ? [600, 200, 600, 200, 600] : [300, 120, 300], requireInteraction: true, silent: false,
    data: { stage: opt.stage || '', key: opt.key || '', url: opt.url || '', ago: opt.ago || 0 },
  };
  const reg = await swReg();
  if (reg) {
    const actions = opt.stage ? [{ action: opt.stage, title: opt.actionTitle || `✅ ${t('mBtn_' + opt.stage)}` }]
      : opt.url ? [{ action: 'join', title: t('joinMeeting') }] : [];
    reg.showNotification(title, { ...options, actions });
  } else {
    try { new Notification(title, options); } catch (e) { /* Android needs the service worker */ }
  }
}

/** Runs every few seconds: sends the nudge that fits where the user is. */
function tick() {
  const c = activeFlow();
  if (c && c.stage) {
    const { p, f, at, now, n, stage, key } = c;
    const d = f.done;
    const s = f.sent;
    const wakeAt = at(p.wake);
    if (stage === 'slept') {
      const v = { time: fmt(p.wake), sleep: durText((wakeAt - now) / MS_MIN) };
      // Tonight is a day off and tomorrow is back to the routine: the end-of-break wording.
      const breakEnds = key !== dateKey(new Date()) && !planFor(new Date());
      if (now >= wakeAt - SLEEP_LATE_H * 3600000) nudge(s, 'bed5', t('bed5T'), t('bed5B', v), { stage, key });
      else if (now >= wakeAt - SLEEP_LOW_H * 3600000) nudge(s, 'bed6', t('bed6T'), t('bed6B', v), { stage, key });
      else if (now >= wakeAt - SLEEP_GOOD_H * 3600000) {
        if (breakEnds) nudge(s, 'bed8', t('vacEndT'), t('vacEndB', v), { stage, key });
        else nudge(s, 'bed8', t('bed8T'), t('bed8B', v), { stage, key });
      }
    }
    if (stage === 'woke' && now >= wakeAt && !autoHint(c)) {
      const late = REWAKE_MIN.filter((m) => now >= wakeAt + m * MS_MIN).pop();
      if (late) nudge(s, 'rewake' + late, t('rewakeT'), t('rewakeB', { n: late }), { stage, key, loud: true });
      else nudge(s, 'wake', t('nWakeT', { g: greetWord() }), t('nWakeB', { time: fmt(p.leave) }), { stage, key, loud: true });
    }
    const prepEnd = d.woke != null ? c.rel(d.woke) + state.settings.prepMin : null;
    if (stage === 'ready' && n >= prepEnd - 5 && n < prepEnd) nudge(s, 'prep5', t('nPrep5T'), t('nPrep5B', { time: fmt(prepEnd) }));
    if (stage === 'ready' && n >= prepEnd) nudge(s, 'ready', t('nReadyT'), t('nReadyB'), { stage, key });
    if (stage === 'left' && now >= d.ready + 5 * MS_MIN) nudge(s, 'left', t('nLeftT'), t('nLeftB'), { stage, key });
    if (stage === 'rode' && now >= d.left + (waitPart(p) + 2) * MS_MIN) nudge(s, 'rode', t('nRodeT'), t('nRodeB'), { stage, key });
    if (stage === 'arrived' && n >= projection(c).arrive) nudge(s, 'arrived', t('nArrT'), t('nArrB'), { stage, key });
    if (!c.night) {
      senseLocation();
      const hint = autoHint(c);
      if (hint && hint.stage === 'arrived') nudge(s, 'auto-arrived', t('autoArrT', { place: p.place.label }), t('autoArrN'), { stage: 'arrived', key });
      else if (hint) nudge(s, 'auto-' + hint.stage, t('autoLeftT'), hint.ago ? t('autoLeftN', { n: hint.ago }) : t('autoLeftNNow'), { stage: hint.stage, key, ago: hint.ago });
      const pr = projection(c);
      if (pr.late > 0) nudge(s, 'late-' + stage, t('nLateT', { n: Math.round(pr.late) }), t('nLateB', { time: fmt(pr.arrive) }));
    }
  }

  // A day off (no alarm today, but there is a routine on other days): a cheerful word in the morning, once.
  const today = new Date();
  const hr = today.getHours();
  if (!planFor(today) && hr >= 6 && hr < 13 && document.visibilityState === 'visible'
      && state.activities.some((a) => a.wake || (a.mode && a.mode !== 'none'))) {
    nudge(flowState(dateKey(today)).sent, 'vacation', t('vacT'), t('vacB'));
  }

  tickHabits();

  // Online meetings: a reminder before, and another when it starts.
  const now = Date.now();
  const before = state.settings.meetRemindMin * MS_MIN;
  const ms = flowState(dateKey(new Date())).sent;
  for (const { a, startAt } of meetingsToday()) {
    const url = safeLink(a.link);
    if (now >= startAt && now < startAt + 10 * MS_MIN) nudge(ms, `meet-${a.id}-now`, t('meetNowT', { title: a.title }), t('meetNowB'), { url });
    else if (now >= startAt - before && now < startAt) {
      nudge(ms, `meet-${a.id}-pre`, t('meetSoonT', { title: a.title, n: Math.ceil((startAt - now) / MS_MIN) }), t('meetSoonB'), { url });
    }
  }
}

/**
 * After tapping an alarm button, the Clock app should open and this page goes to the background.
 * If we are still on screen 1.8 s later, nothing opened: say so, and show the time to set by hand.
 */
let alarmLeft = false;
function watchAlarmButtons() {
  document.addEventListener('visibilitychange', () => { if (document.hidden) alarmLeft = true; });
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-alarm]');
    if (!a) return;
    if (nativeClock()) {                       // inside the Android app: set the real alarm directly
      e.preventDefault();
      nativeAlarm(Number(a.dataset.min), a.dataset.msg || '').then((ok) => { if (!ok) toast(t('alarmFallback', { time: a.dataset.alarm })); });
      return;
    }
    alarmLeft = false;
    setTimeout(() => { if (!alarmLeft && !document.hidden) toast(t('alarmFallback', { time: a.dataset.alarm })); }, 1800);
  });
}

function initMorning() {
  watchAlarmButtons();
  // Tapping a notification's ✅ (or the notification) confirms its stage.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.confirm) confirmStage(e.data.confirm, e.data.key, e.data.ago);
    });
  }
  // Opened from a notification with no app window, or from an app-icon shortcut (?confirm=woke).
  const q = new URLSearchParams(location.search);
  if (q.get('confirm')) {
    confirmStage(q.get('confirm'), q.get('d') || undefined, q.get('ago') || 0);
    history.replaceState(null, '', location.pathname);
  }
  tick();
  setInterval(() => {
    tick();
    const busy = dlg.open || $('#map-dialog').open || ($('#habit-dialog') && $('#habit-dialog').open) || ($('#import-dialog') && $('#import-dialog').open);
    if (currentView === 'home' && !busy && (activeFlow() || meetingsToday().length)) render();
  }, 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { tick(); if (currentView === 'home') render(); }
  });
}
