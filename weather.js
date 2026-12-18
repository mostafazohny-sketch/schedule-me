'use strict';
/*
 * Weather: today's conditions and the forecast for the hours that matter (waking up, leaving, coming back),
 * with a light-hearted tip. Data: Open-Meteo.com (free, no key). Only an approximate location (2 decimals,
 * about 1 km) is sent, and the answer is kept for an hour. Advice only: it never moves the alarm.
 * Loaded after moods.js and before app.js.
 */

const WX_TTL = 60 * 60000;          /* a forecast is good for an hour */
const WX_RETRY = 5 * 60000;         /* after a failed request, wait this long before trying again */
const WX_STORE = 'gadwelny.wx';
let wx = null;                      /* {key, ts, offset, current, hourly} */
let wxBusy = false, wxFailedAt = 0;
try { wx = JSON.parse(localStorage.getItem(WX_STORE)); } catch (e) { wx = null; }

/* Light-hearted tips: one is picked per day by t(), like the other moods. */
Object.assign(MOODS.ar, {
  wxRain: ['☔ هتمطر. خد شمسية، والمشوار هياخد وقت أطول', '🌧️ الدنيا هتشتي، خد شمسية وسيب وقت زيادة', '☔ المطر جاي، والشوارع هتبقى بحر. انزل بدري شوية'],
  wxStorm: ['⛈️ رعد وبرق. لو تقدر تأجل خروجتك، أجّلها', '⛈️ جو عاصف، خليك حذر في الطريق'],
  wxRainLight: ['☔ مطر وانت ماشي أو على عجلة أو سكوتر؟ خد شمسية أو غيّر طريقة مشوارك النهارده', '🌧️ الأرض هتبقى زحلقة. بالراحة على العجلة والسكوتر، أو روح بمواصلة النهارده'],
  wxFog: ['🌫️ شبورة. افتح النور واهدّى في السواقة', '🌫️ مفيش رؤية تقريبًا. سوق براحتك وسيب وقت زيادة'],
  wxHot: ['🥵 الجو نار. اشرب مية وخد نظارتك', '☀️ الشمس مولعة النهارده، اشرب مية كتير', '🔥 الحر ده مش هزار. خفف هدومك وخد زجاجة مية'],
  wxCold: ['🥶 الجو ساقع. البس تقيل', '🧥 برد النهارده. متنساش الجاكت', '🥶 البس طبقتين ومتتأخرش في السرير'],
  wxHumid: ['💦 رطوبة عالية، هتحس إن الجو أحر من درجته', '💦 الجو لزق النهارده. هدومك القطن أحسن'],
  wxWind: ['💨 رياح قوية. حاسب على الطرحة والكاب', '🌬️ الدنيا هوا، ماسك حاجتك كويس'],
  wxNice: ['😎 الجو تحفة. يوم حلو يتعاش', '🌤️ جو جميل النهارده، استمتع بيه', '😍 طقس يستاهل تقعد فيه'],
});
Object.assign(MOODS.en, {
  wxRain: ['☔ Rain is coming. Take an umbrella and leave a little earlier', '🌧️ It\'s going to pour. Umbrella, and extra time for the trip', '☔ The streets will be rivers. Leave a bit early'],
  wxStorm: ['⛈️ Thunder and lightning. Postpone if you can', '⛈️ Stormy weather, take care on the road'],
  wxRainLight: ['☔ Rain, and you\'re on foot, a bike or a scooter? Take an umbrella, or switch how you go today', '🌧️ The ground will be slippery. Easy on the bike or scooter, or take public transport today'],
  wxFog: ['🌫️ Fog. Lights on, and take it easy', '🌫️ Visibility is poor. Drive slowly and leave extra time'],
  wxHot: ['🥵 It\'s scorching. Drink water and take sunglasses', '☀️ The sun is on full power today. Hydrate', '🔥 This heat is no joke. Dress light and carry a water bottle'],
  wxCold: ['🥶 Chilly out there. Wear something warm', '🧥 Cold today. Don\'t forget your jacket', '🥶 Layer up'],
  wxHumid: ['💦 High humidity, so it will feel hotter than it is', '💦 Sticky day. Cotton is your friend'],
  wxWind: ['💨 Strong wind. Hold on to your hat', '🌬️ Windy. Keep your things close'],
  wxNice: ['😎 Lovely weather. Enjoy the day', '🌤️ A beautiful day, make the most of it', '😍 Weather worth sitting in'],
});

const wxOn = () => state.settings.weather !== false;

/** Where to get the weather for: the same place as the prayer times, else the work place. */
function wxPlace() {
  const p = prayerPlace();
  if (p) return { lat: p.lat, lng: p.lng };
  const w = state.settings.work;
  return w && w.lat != null ? { lat: w.lat, lng: w.lng } : null;
}
const wxRound = (n) => Math.round(n * 100) / 100;
const wxKey = (p) => `${wxRound(p.lat)},${wxRound(p.lng)}`;

/** True when we have a forecast for about here that is still fresh. */
function wxFresh() {
  const p = wxPlace();
  return !!(wx && p && wx.key === wxKey(p) && Date.now() - wx.ts < WX_TTL);
}

/** Fetches the forecast if there isn't a fresh one, then calls done(). Never throws; offline just means no card. */
async function wxLoad(done) {
  if (!wxOn() || wxBusy || wxFresh() || Date.now() - wxFailedAt < WX_RETRY) return;
  const p = wxPlace();
  if (!p || !navigator.onLine) return;
  wxBusy = true;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + wxRound(p.lat) + '&longitude=' + wxRound(p.lng)
      + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,visibility'
      + '&hourly=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,weather_code,visibility,wind_speed_10m'
      + '&timezone=auto&forecast_days=2';
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('weather ' + r.status);
    const j = await r.json();
    if (!j.hourly || !j.hourly.time) throw new Error('weather shape');
    wx = { key: wxKey(p), ts: Date.now(), offset: j.utc_offset_seconds || 0, current: j.current || null, hourly: j.hourly };
    try { localStorage.setItem(WX_STORE, JSON.stringify(wx)); } catch (e) { /* storage full: the memory copy still works */ }
  } catch (e) {
    wxFailedAt = Date.now();
  } finally {
    clearTimeout(timer);
    wxBusy = false;
  }
  if (done) done();
}
/** Asks for a fresh forecast in the background and redraws the screen you are on when it lands. */
const wxEnsure = () => wxLoad(() => { if ((currentView === 'home' || currentView === 'trip') && !dlg.open) render(); });

/** The conditions in the hour containing the time ts (ms), or null if the forecast doesn't reach it. */
function wxAt(ts) {
  if (!wx || !wx.hourly) return null;
  const H = wx.hourly;
  // Open-Meteo times are local to the forecast place: turn them into real instants with its UTC offset.
  for (let i = 0; i < H.time.length; i++) {
    const start = Date.parse(H.time[i] + ':00Z') - wx.offset * 1000;
    if (ts >= start && ts < start + 3600000) {
      return { ts, code: H.weather_code[i], temp: H.temperature_2m[i], feels: H.apparent_temperature[i], hum: H.relative_humidity_2m[i],
        rain: H.precipitation_probability[i] || 0, vis: H.visibility[i], wind: H.wind_speed_10m[i] };
    }
  }
  return null;
}
/** Now: the live reading if we have it, else the current hour. */
function wxNow() {
  const c = wx && wx.current;
  if (c) return { ts: Date.now(), code: c.weather_code, temp: c.temperature_2m, feels: c.apparent_temperature, hum: c.relative_humidity_2m, rain: (wxAt(Date.now()) || {}).rain || 0, vis: c.visibility, wind: c.wind_speed_10m };
  return wxAt(Date.now());
}

/* WMO weather codes -> an icon and a text key */
function wxKind(w) {
  const c = w.code;
  if (c >= 95) return ['⛈️', 'wxStormName'];
  if (c === 45 || c === 48) return ['🌫️', 'wxFogName'];
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['❄️', 'wxSnowName'];
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return ['🌧️', 'wxRainName'];
  if (c === 0) { const hr = new Date(w.ts || Date.now()).getHours(); return [hr >= 18 || hr < 5 ? '🌙' : '☀️', 'wxClearName']; }
  if (c === 1) return ['🌤️', 'wxMostlyClearName'];
  if (c === 2) return ['⛅', 'wxPartlyName'];
  return ['☁️', 'wxCloudyName'];
}

/** The most important tip for these conditions. */
function wxTip(w) {
  const c = w.code;
  if (c >= 95) return 'wxStorm';
  if (w.rain >= 60 || (c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'wxRain';
  if (c === 45 || c === 48 || (w.vis != null && w.vis < 1000)) return 'wxFog';
  if (w.feels >= 38) return 'wxHot';
  if (w.feels <= 10) return 'wxCold';
  if (w.hum >= 80 && w.temp >= 28) return 'wxHumid';
  if (w.wind >= 35) return 'wxWind';
  return 'wxNice';
}
/** Which way the day's conditions are "bad": used to give the tip for the worst of the moments. */
const wxScore = (w) => ({ wxStorm: 7, wxRain: 6, wxFog: 5, wxHot: 4, wxCold: 3, wxHumid: 2, wxWind: 1, wxNice: 0 })[wxTip(w)];

/** A temperature in the user's unit: 13.3 -> "13°C" or "56°F". Readings are Celsius. */
const tempText = (c) => (state.settings.tempUnit === 'f' ? `${Math.round(c * 9 / 5 + 32)}°F` : `${Math.round(c)}°C`);

const wxLine = (w) => { const [icon, name] = wxKind(w); return `${icon} ${t(name)} · ${tempText(w.temp)}${w.feels != null && Math.abs(w.feels - w.temp) >= 3 ? ' ' + t('wxFeels', { n: tempText(w.feels) }) : ''} · ${t('wxHum', { n: Math.round(w.hum) })}`; };

/** The moments of the plan we show the weather for: {label key, ts}. */
function wxMoments(p) {
  const at = (min) => new Date(p.date.getFullYear(), p.date.getMonth(), p.date.getDate(), 0, min).getTime();
  const out = [{ k: 'wxAtWake', ts: at(p.wake) }, { k: 'wxAtLeave', ts: at(p.leave) }];
  const e = p.anchor && timesOn(p.anchor, p.date.getDay());
  if (e && e.end) {
    let end = toMin(e.end);
    if (end <= toMin(e.start)) end += 1440;
    out.push({ k: 'wxAtBack', ts: at(end) });
  }
  return out;
}

/** Home screen card: the weather now, at the moments of the next trip, and one tip. */
function weatherCard() {
  if (!wxOn()) return '';
  if (!wxFresh()) wxEnsure();
  const now = wxNow();
  if (!now || !wx) return '';
  const up = upcomingPlan();
  const p = up && up.plan;
  let rows = '', worst = now;
  if (p) {
    for (const m of wxMoments(p)) {
      if (m.ts < Date.now() - 3600000) continue;           // already behind us
      const w = wxAt(m.ts);
      if (!w) continue;
      rows += `<li><span class="muted small">${h(m.k)}</span> ${esc(wxLine(w))}</li>`;
      if (wxScore(w) > wxScore(worst)) worst = w;
    }
  }
  return `<div class="card"><h3>${h('wxTitle')}</h3>
    <p>${esc(wxLine(now))}</p>${rows ? `<ul class="wx-rows">${rows}</ul>` : ''}
    <p>${h(wxTip(worst))}</p>
    <p class="muted small">${h('wxSource')}</p></div>`;
}

/** One line on the Commute tab: the weather when you leave. */
function weatherTripLine(p) {
  if (!wxOn()) return '';
  if (!wxFresh()) wxEnsure();
  const ts = new Date(p.date.getFullYear(), p.date.getMonth(), p.date.getDate(), 0, p.leave).getTime();
  const w = wxAt(ts);
  if (!w) return '';
  // On foot, by bike or by scooter, rain is a bigger deal than it is for a car.
  const tip = LIGHT_MODES.includes(p.mode) && ['wxRain', 'wxStorm'].includes(wxTip(w)) ? 'wxRainLight' : wxTip(w);
  return `<p class="small" style="margin-top:8px">${h('wxAtLeave')} ${esc(wxLine(w))}<br>${h(tip)}</p>`;
}
