'use strict';
/*
 * Trips: how long each trip really took (from "left" to "arrived"), the public-transport routes the user
 * saves, the fare they tell us (only if they want to), and a rough fuel cost for car trips.
 * Everything stays on the phone. The shape (state.trips, state.routes) is plain and flat, so it can be
 * uploaded later if accounts are added.
 * Loaded before app.js: only functions and constants here.
 */

const TRIP_KEEP = 200;                 /* trips kept in the log */
const TRIP_WINDOW = 10;                /* the typical time uses this many latest trips per place and way of going */
const FARE_ASK_MS = 18 * 3600000;      /* the fare question stays on the home screen this long after the trip */
const ROAD_FACTOR = 1.3;               /* straight-line distance x this = rough road distance */

/** A place's key: its pin to about 100 m, else its name. */
function placeKey(place) {
  if (place && place.lat != null && place.lng != null) return `${place.lat.toFixed(3)},${place.lng.toFixed(3)}`;
  return `n:${String((place && place.label) || '').trim().toLowerCase()}`;
}

const median = (list) => {
  const a = [...list].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};
/** 21.4 -> 21.4, 123.6 -> 124: fewer digits as the number grows. */
const money = (n) => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10);
const arrowChar = () => (state.settings.lang === 'ar' ? '←' : '→');

/* ---------- The trip log ---------- */

function tripsFor(key, mode, routeId) {
  return state.trips
    .filter((x) => x.key === key && x.mode === mode && (routeId === undefined || x.routeId === routeId))
    .slice(-TRIP_WINDOW);
}

/** The typical (median) real time and fare for a place and way of going, or null. A median shrugs off one forgotten tap. */
function tripStats(key, mode, routeId) {
  const list = tripsFor(key, mode, routeId);
  if (!list.length) return null;
  const costs = list.map((x) => x.cost).filter((c) => c != null);
  return { n: list.length, min: Math.round(median(list.map((x) => x.min))), cost: costs.length ? money(median(costs)) : null };
}

/** Called when "arrived" is confirmed: records how long the trip really took. */
function logTrip(c) {
  if (c.f.logged) return;
  c.f.logged = true;
  const left = c.f.done.left, arrived = c.f.done.arrived;
  if (left == null || arrived == null) return;
  const min = Math.round((arrived - left) / MS_MIN);
  if (min < 3 || min > 240) return;    /* a skipped stage or a forgotten tap is not a real trip time */
  const key = placeKey(c.p.place);
  const rec = { ts: arrived, key, dest: c.p.place.label, mode: c.p.mode, min, cost: null, routeId: null };
  if (c.p.mode === 'transit') {
    const r = currentRoute(key);
    rec.routeId = r ? r.id : null;
    state.fareAsk = { ts: arrived };
  }
  state.trips.push(rec);
  if (state.trips.length > TRIP_KEEP) state.trips.splice(0, state.trips.length - TRIP_KEEP);
}

/* ---------- Saved routes ---------- */

const legsSig = (legs) => legs.map((l) => `${l.mode}>${l.from}>${l.to}`).join('|');
const routesFor = (key) => state.routes.filter((r) => r.key === key);
const routeTotals = (legs) => legs.reduce((t0, l) => ({ min: t0.min + num(l.min), cost: t0.cost + num(l.cost) }), { min: 0, cost: 0 });

/** The saved route that matches the steps on screen, or null. */
function currentRoute(key) {
  if (!state.legs.length) return null;
  const sig = legsSig(state.legs);
  return state.routes.find((r) => r.key === key && legsSig(r.legs) === sig) || null;
}
function saveRoute(place) {
  state.routes.push({ id: 'r' + Date.now().toString(36), key: placeKey(place), dest: place.label, legs: structuredClone(state.legs), saved: Date.now() });
  if (state.routes.length > 30) state.routes.shift();
}
function useRoute(id) {
  const r = state.routes.find((x) => x.id === id);
  if (r) state.legs = structuredClone(r.legs);
}
function deleteRoute(id) { state.routes = state.routes.filter((r) => r.id !== id); }

/* ---------- The fare question (optional) ---------- */

const fareTrip = () => (state.fareAsk && state.settings.askFare !== false && Date.now() - state.fareAsk.ts < FARE_ASK_MS
  ? state.trips.find((x) => x.ts === state.fareAsk.ts) || null : null);

function fareCard() {
  const trip = fareTrip();
  if (!trip) return '';
  const planned = trip.routeId ? routeTotals((state.routes.find((r) => r.id === trip.routeId) || { legs: [] }).legs).cost : 0;
  return `<div class="card"><h3>🚌 ${h('fareAskTitle')}</h3>
    <p class="muted small">${h('fareAskBody', { dest: trip.dest })}</p>
    <label>${h('fareAskLabel')}<input type="number" inputmode="decimal" step="any" min="0" data-fare-input${planned ? ` placeholder="${planned}"` : ''}></label>
    <div class="btn-row"><button class="primary" data-fare-save>${h('fareSave')}</button><button data-fare-skip>${h('fareSkip')}</button></div>
    <button type="button" class="link small" data-fare-never>${h('fareNever')}</button></div>`;
}

function bindFare(el) {
  const trip = fareTrip();
  if (!trip) return;
  const close = () => { state.fareAsk = null; saveState(); render(); };
  const save = el.querySelector('[data-fare-save]');
  if (save) save.onclick = () => {
    const v = el.querySelector('[data-fare-input]').value;
    if (v === '' || num(v, -1) < 0) { close(); return; }
    trip.cost = num(v);
    toast(t('fareThanks'));
    close();
  };
  const skip = el.querySelector('[data-fare-skip]');
  if (skip) skip.onclick = close;
  const never = el.querySelector('[data-fare-never]');
  if (never) never.onclick = () => { state.settings.askFare = false; close(); };
}

/* ---------- Fuel cost for car trips ---------- */

/** {km, manual}: the distance the user typed for this place, else straight line x ROAD_FACTOR, else null. */
function tripKm(from, place) {
  const typed = state.placeKm[placeKey(place)];
  if (typed != null) return { km: typed, manual: true };
  if (from.lat != null && place.lat != null) return { km: Math.round(distanceM(from, place) * ROAD_FACTOR / 100) / 10, manual: false };
  return null;
}

/** {km, liters, cost} for one way, or null until we know the distance, the price and the consumption. */
function fuelCost(from, place) {
  const s = state.settings;
  const d = tripKm(from, place);
  if (!d || !(s.fuelPrice > 0) || !(s.fuelPer100 > 0) || !(d.km > 0)) return null;
  const liters = d.km * s.fuelPer100 / 100;
  return { km: d.km, liters, cost: liters * s.fuelPrice };
}

/** A rough price for a way of going, or null if there is nothing to base it on. */
function modeCost(mode, p) {
  if (mode === 'car') { const f = fuelCost(homePlace(), p.place); return f ? money(f.cost) : null; }
  if (mode === 'ride') { const b = evaluateRides(p.date, p.deadline).best; return b ? money(b.price) : null; }
  if (mode === 'transit') {
    if (state.legs.length) { const c = routeTotals(state.legs).cost; return c > 0 ? money(c) : null; }
    const st = tripStats(placeKey(p.place), 'transit');
    return st && st.cost != null ? st.cost : null;
  }
  return null;
}

/* ---------- Pieces of the Commute tab ---------- */

/** "Really about 52 min from 4 trips", and a button to plan with it. mode: car | transit. */
function tripStatsHtml(key, mode, plannedMin) {
  const st = tripStats(key, mode);
  if (!st) return `<p class="muted small">${h('tripNone')}</p>`;
  const learned = state.learned[`${key}|${mode}`];
  let html = `<div class="card"><p>⏱️ ${h('tripStats', { min: st.min, n: st.n })}${st.cost != null ? h('tripStatsCost', { cost: st.cost }) : ''}</p>`;
  if (learned != null) {
    html += `<p class="muted small">${h('tripLearned', { min: learned })}</p><button class="block" data-unlearn="${mode}">${h('tripUnlearn')}</button>`;
  } else if (Math.abs(st.min - plannedMin) >= 3) {
    html += `<p class="muted small">${h('tripPlanned', { min: plannedMin })}</p><button class="primary block" data-learn="${mode}" data-min="${st.min}">${h('tripLearn', { min: st.min })}</button>`;
  }
  return html + '</div>';
}

function carExtras(p) {
  const key = placeKey(p.place);
  const s = state.settings;
  const home = homePlace();
  const d = tripKm(home, p.place);
  const f = fuelCost(home, p.place);
  let result;
  if (f) result = h('fuelResult', { km: money(f.km), l: money(f.liters), cost: money(f.cost), cost2: money(f.cost * 2) });
  else if (!d) result = h('fuelNoDist');
  else result = h('fuelNoPrice');
  return tripStatsHtml(key, 'car', p.travel.total) + `<div class="card stack"><h3>${h('fuelTitle')}</h3>
    <div class="row2">
      <label>${h('fuelKm')}<input type="number" inputmode="decimal" step="any" min="0" data-km value="${state.placeKm[key] ?? ''}" placeholder="${d && !d.manual ? d.km : ''}"></label>
      <label>${h('fuelPrice')}${decInput('fuelPrice', s.fuelPrice || '')}</label>
    </div>
    <label>${h('fuelPer100')}${decInput('fuelPer100', s.fuelPer100)}</label>
    <p class="${f ? '' : 'muted '}small">${result}</p>
    <p class="muted small">${h('fuelNote')}</p></div>`;
}

function transitExtras(p) {
  const key = placeKey(p.place);
  const cur = currentRoute(key);
  let html = '';
  const saved = routesFor(key);
  if (saved.length) {
    // "Fastest" is only claimed when two or more routes each have at least two real trips to compare.
    const timed = saved.map((r) => ({ r, st: tripStats(key, 'transit', r.id) })).filter((x) => x.st && x.st.n >= 2);
    const fastest = timed.length >= 2 ? timed.reduce((a, b) => (b.st.min < a.st.min ? b : a)).r.id : null;
    html += `<h2>${h('routesTitle', { dest: p.place.label })}</h2><div class="card">`;
    html += saved.map((r) => {
      const tot = routeTotals(r.legs);
      const st = tripStats(key, 'transit', r.id);
      const isCur = cur && cur.id === r.id;
      return `<div class="leg between"><div><strong>${esc(r.legs.map((l) => legName(l.mode)).join(' ' + arrowChar() + ' '))}</strong>
          ${isCur ? `<span class="pill ok">${h('routeInUse')}</span>` : ''}${fastest === r.id ? ` <span class="pill ok">${h('routeFastest')}</span>` : ''}
          <div class="muted small">${h('legLine', { min: tot.min, cost: tot.cost })}${st ? ' · ' + h('routeActual', { min: st.min, n: st.n }) : ''}</div></div>
        <div class="btn-row">${isCur ? '' : `<button class="mini" data-use-route="${esc(r.id)}">${h('routeUse')}</button>`}
          <button class="danger" data-del-route="${esc(r.id)}" aria-label="${h('routeDel')}">✕</button></div></div>`;
    }).join('');
    html += '</div>';
  }
  if (state.legs.length && !cur) html += `<button class="block" data-save-route>${h('routeSaveBtn', { dest: p.place.label })}</button>`;
  html += tripStatsHtml(key, 'transit', p.travel.total);
  if (!saved.length) html += `<p class="muted small">${h('routesHint')}</p>`;
  return html;
}

function bindTripExtras(el, p) {
  const key = placeKey(p.place);
  const done = (msg) => { saveState(); if (msg) toast(msg); render(); };
  el.querySelectorAll('[data-learn]').forEach((b) => b.onclick = () => { state.learned[`${key}|${b.dataset.learn}`] = num(b.dataset.min); done(); });
  el.querySelectorAll('[data-unlearn]').forEach((b) => b.onclick = () => { delete state.learned[`${key}|${b.dataset.unlearn}`]; done(); });
  const sv = el.querySelector('[data-save-route]');
  if (sv) sv.onclick = () => { saveRoute(p.place); done(t('routeSaved')); };
  el.querySelectorAll('[data-use-route]').forEach((b) => b.onclick = () => { useRoute(b.dataset.useRoute); done(); });
  el.querySelectorAll('[data-del-route]').forEach((b) => b.onclick = () => { deleteRoute(b.dataset.delRoute); done(); });
  const km = el.querySelector('[data-km]');
  if (km) km.onchange = () => {
    if (km.value === '') delete state.placeKm[key]; else state.placeKm[key] = Math.max(0, num(km.value));
    done();
  };
}
