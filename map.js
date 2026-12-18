'use strict';
/*
 * Places: the phone's current position, and a map to pick any place without being there.
 * Map: Leaflet with OpenStreetMap tiles (free, no key). Search: OpenStreetMap's Nominatim.
 * Loaded after app.js; uses its t(), h(), esc() and $().
 */

const LEAFLET_CSS = { href: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', integrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=' };
const LEAFLET_JS = { src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=' };
const CAIRO = [30.0444, 31.2357];

/**
 * Current position. Tries precise GPS first, then a quicker rough fix.
 * fail(key) gets an i18n key that says what to do: geoDenied, geoOff, geoTimeout or noGeo.
 */
function locate(ok, fail) {
  if (!navigator.geolocation) return fail('noGeo');
  let done = false;
  const guard = setTimeout(() => finish(() => fail('geoTimeout')), 30000);
  function finish(fn) { if (done) return; done = true; clearTimeout(guard); fn(); }
  const got = (pos) => finish(() => ok(pos.coords));
  const why = (e) => (e.code === 1 ? 'geoDenied' : e.code === 3 ? 'geoTimeout' : 'geoOff');
  navigator.geolocation.getCurrentPosition(got, (e) => {
    if (e.code === 1) return finish(() => fail('geoDenied'));
    navigator.geolocation.getCurrentPosition(got, (e2) => finish(() => fail(why(e2))),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}

/** Coordinates from typed numbers or a full Google Maps link; null if there are none. */
function parseCoords(text) {
  let s = text;
  try { s = decodeURIComponent(text); } catch (e) { /* keep as typed */ }
  const m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
    || s.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/)
    || s.match(/[?&](?:q|query|ll|destination|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/)
    || s.match(/^\s*(-?\d{1,2}\.\d+)\s*[,،\s]\s*(-?\d{1,3}\.\d+)\s*$/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

let leafletLoading = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletLoading) return leafletLoading;
  leafletLoading = new Promise((resolve, reject) => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', crossOrigin: '', ...LEAFLET_CSS });
    const js = Object.assign(document.createElement('script'), { crossOrigin: '', ...LEAFLET_JS });
    js.onload = () => resolve();
    js.onerror = () => { leafletLoading = null; css.remove(); js.remove(); reject(new Error('leaflet')); };
    document.head.append(css, js);
  });
  return leafletLoading;
}

/**
 * Opens the map. start: {lat, lng} or null. onPick({lat, lng, label}) runs when the user confirms;
 * label is the searched place's name, or '' if they only moved the map.
 */
async function openMapPicker(start, onPick) {
  const d = $('#map-dialog');
  d.innerHTML = `
    <form class="map-search" id="map-search">
      <input id="map-q" type="search" enterkeyhint="search" placeholder="${h('mapSearchPh')}" aria-label="${h('mapSearchPh')}">
      <button class="primary" type="submit" aria-label="${h('mapSearchBtn')}">🔍</button>
    </form>
    <p id="map-msg" class="muted small" style="margin-top:6px">${h('mapHint')}</p>
    <ul id="map-results" class="map-results" hidden></ul>
    <div class="map-wrap"><div id="map" dir="ltr"></div><div class="map-pin" aria-hidden="true">📍</div></div>
    <div class="actions">
      <button type="button" id="map-me">${h('mapMe')}</button>
      <span class="spacer"></span>
      <button type="button" id="map-cancel">${h('cancel')}</button>
      <button type="button" class="primary" id="map-ok">${h('mapOk')}</button>
    </div>`;
  d.showModal();

  const msg = $('#map-msg');
  const say = (key, vars) => { msg.textContent = t(key, vars); };
  let map = null;
  let label = '';
  const close = () => { if (map) { map.remove(); map = null; } if (d.open) d.close(); };
  d.addEventListener('close', () => { if (map) { map.remove(); map = null; } }, { once: true });
  $('#map-cancel').onclick = close;

  try { await loadLeaflet(); } catch (e) { say('mapOffline'); return; }
  if (!d.open) return;

  const has = start && start.lat != null;
  const home = state.settings.home;
  const center = has ? [start.lat, start.lng] : home.lat != null ? [home.lat, home.lng] : CAIRO;
  map = L.map('map').setView(center, has ? 16 : 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  setTimeout(() => map && map.invalidateSize(), 60);
  map.on('dragstart', () => { label = ''; });

  const results = $('#map-results');
  $('#map-q').addEventListener('input', () => { results.hidden = true; });
  $('#map-search').onsubmit = async (e) => {
    e.preventDefault();
    const q = $('#map-q').value.trim();
    if (!q) { say('mapEmpty'); return; }
    const c = parseCoords(q);
    if (c) { map.setView([c.lat, c.lng], 17); label = ''; say('mapHint'); return; }
    if (/goo\.gl|maps\.app/i.test(q)) { say('mapShortLink'); return; }
    say('mapSearching');
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=eg,ae&accept-language=${state.settings.lang}&q=${encodeURIComponent(q)}`;
      const list = await (await fetch(url)).json();
      if (!list.length) { say('mapNoResults'); return; }
      results.innerHTML = list.map((r, i) => `<li><button type="button" data-i="${i}">${esc(r.display_name)}</button></li>`).join('');
      results.hidden = false;
      say('mapPickResult');
      results.querySelectorAll('button').forEach((b) => b.onclick = () => {
        const r = list[Number(b.dataset.i)];
        map.setView([Number(r.lat), Number(r.lon)], 17);
        label = r.name || String(r.display_name).split(',')[0];
        results.hidden = true;
        say('mapHint');
      });
    } catch (err) { say('mapOffline'); }
  };

  $('#map-me').onclick = () => {
    say('locating');
    locate((c) => { if (map) { map.setView([c.latitude, c.longitude], 17); label = ''; say('mapHint'); } }, (key) => say(key));
  };
  $('#map-ok').onclick = () => {
    const c = map.getCenter();
    close();
    onPick({ lat: c.lat, lng: c.lng, label });
  };
}
