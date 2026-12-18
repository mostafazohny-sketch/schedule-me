'use strict';
/*
 * Prayer times, worked out on the phone (no internet, no cost) from where the user is now,
 * so they follow you when you travel; the home location when the current one isn't known.
 * The standard astronomical method: the sun's position for the day, then the time the sun
 * reaches each angle (Fajr and Isha angles depend on the calculation method; Asr = shadow length 1, Shafi'i).
 * Loaded before app.js: only functions here.
 */

const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PRAYER_METHODS = {
  egypt: { fajr: 19.5, isha: 17.5 },          // Egyptian General Authority of Survey
  uae: { fajr: 18.2, isha: 18.2 },            // UAE General Authority of Islamic Affairs
  mwl: { fajr: 18, isha: 17 },                // Muslim World League
  makkah: { fajr: 18.5, ishaMin: 90 },        // Umm al-Qura: Isha 90 minutes after Maghrib
};

const DEG = Math.PI / 180;
const sinD = (d) => Math.sin(d * DEG), cosD = (d) => Math.cos(d * DEG), tanD = (d) => Math.tan(d * DEG);
const asinD = (x) => Math.asin(x) / DEG, acosD = (x) => Math.acos(x) / DEG, atan2D = (y, x) => Math.atan2(y, x) / DEG;
const fixAngle = (a) => a - 360 * Math.floor(a / 360);
const fixHour = (a) => a - 24 * Math.floor(a / 24);

/** Declination and equation of time for a Julian date. */
function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * sinD(g) + 0.020 * sinD(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = atan2D(cosD(e) * sinD(L), cosD(L)) / 15;
  return { decl: asinD(sinD(e) * sinD(L)), eqt: q / 15 - fixHour(RA) };
}

function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

/** The method for a location: UAE inside the Emirates, Egypt otherwise (unless the user picked one). */
function prayerMethodFor(lat, lng) {
  const m = state.settings.prayerMethod;
  if (m && m !== 'auto' && PRAYER_METHODS[m]) return m;
  return lat > 22.5 && lat < 26.5 && lng > 51 && lng < 56.5 ? 'uae' : 'egypt';
}

/* ---------- Where: the current location (so it follows you when you travel), else home ---------- */

const LOC_FRESH_MS = 24 * 3600000;     /* a last-known location older than this falls back to home */
const LOC_REFRESH_MS = 30 * 60000;     /* refresh the location at most this often */

/** Keeps the last known location (saved only when it moved over 1 km or is 30 min old). */
function rememberLoc(lat, lng) {
  const L = state.lastLoc;
  const moved = !L || distanceM(L, { lat, lng }) > 1000;
  if (moved || Date.now() - L.ts > LOC_REFRESH_MS) {
    state.lastLoc = { lat, lng, ts: Date.now() };
    saveState();
  }
}

/** {lat, lng, src: 'current' | 'home', ts} the prayer times are worked out for, or null. */
function prayerPlace() {
  const L = state.lastLoc;
  const home = state.settings.home;
  const useCurrent = state.settings.prayerWhere !== 'home';
  if (useCurrent && L && Date.now() - L.ts < LOC_FRESH_MS) return { ...L, src: 'current' };
  if (home.lat != null) return { lat: home.lat, lng: home.lng, src: 'home' };
  if (L) return { ...L, src: 'current' };
  return null;
}

let locPending = false;
/** When the app is open: refresh the location quietly, only if the user already allowed it (never asks). */
async function refreshPrayerLoc() {
  if (locPending || state.settings.prayerWhere === 'home' || !navigator.geolocation) return;
  if (state.lastLoc && Date.now() - state.lastLoc.ts < LOC_REFRESH_MS) return;
  try {
    if (!navigator.permissions || (await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted') return;
  } catch (e) { return; }
  locPending = true;
  navigator.geolocation.getCurrentPosition((pos) => {
    locPending = false;
    rememberLoc(pos.coords.latitude, pos.coords.longitude);
  }, () => { locPending = false; }, { enableHighAccuracy: false, timeout: 20000, maximumAge: LOC_REFRESH_MS });
}

/** "حسب مكانك الحالي (من 5 دقايق)" / "حسب مكان البيت". */
function prayerPlaceText() {
  const p = prayerPlace();
  if (!p) return t('prayerNeedHome');
  if (p.src === 'home') return t('prayerByHome');
  const min = Math.round((Date.now() - p.ts) / MS_MIN);
  return t('prayerByCurrent', { when: min < 2 ? t('locJustNow') : min < 60 ? t('locMinAgo', { n: min }) : t('locHAgo', { n: Math.round(min / 60) }) });
}

/**
 * Times for date d, in minutes from that day's midnight (phone time), for (lat, lng)
 * or, if not given, the place above. Returns null when no place is known.
 */
function prayerTimes(d, lat, lng) {
  if (lat == null || lng == null) {
    const p = prayerPlace();
    if (!p) return null;
    ({ lat, lng } = p);
  }
  const method = PRAYER_METHODS[prayerMethodFor(lat, lng)];
  const jd = julian(d.getFullYear(), d.getMonth() + 1, d.getDate()) - lng / (15 * 24);
  const midDay = (t) => fixHour(12 - sunPosition(jd + t).eqt);
  const sunAngleTime = (angle, t, before) => {
    const { decl } = sunPosition(jd + t);
    const T = acosD((-sinD(angle) - sinD(decl) * sinD(lat)) / (cosD(decl) * cosD(lat))) / 15;
    return midDay(t) + (before ? -T : T);
  };
  const asrTime = (factor, t) => {
    const { decl } = sunPosition(jd + t);
    const angle = -Math.atan(1 / (factor + tanD(Math.abs(lat - decl)))) / DEG;
    return sunAngleTime(angle, t);
  };
  // Two passes: the first from rough guesses, the second from the first's results.
  let h = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
  for (let i = 0; i < 2; i++) {
    const p = (k) => h[k] / 24;
    h = {
      fajr: sunAngleTime(method.fajr, p('fajr'), true),
      sunrise: sunAngleTime(0.833, p('sunrise'), true),
      dhuhr: midDay(p('dhuhr')),
      asr: asrTime(1, p('asr')),
      maghrib: sunAngleTime(0.833, p('maghrib')),
      isha: method.isha ? sunAngleTime(method.isha, p('isha')) : 0,
    };
    if (method.ishaMin) h.isha = h.maghrib + method.ishaMin / 60;
  }
  const tz = -new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTimezoneOffset() / 60;
  const out = {};
  for (const k of PRAYERS) {
    if (!Number.isFinite(h[k])) return null;
    out[k] = Math.round((h[k] + tz - lng / 15) * 60);
  }
  return out;
}

/** "الفجر 5:13 · الشروق 6:44 · …" for today, or '' without a home location. */
function prayerLine(d = new Date()) {
  const pt = prayerTimes(d);
  if (!pt) return '';
  return PRAYERS.map((k) => `${t('pr_' + k)} ${fmt(pt[k])}`).join(' · ');
}
