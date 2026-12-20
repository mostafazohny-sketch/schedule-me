'use strict';
/*
 * The Today tab: a strip of the next 7 days, the "next step" card, and the chosen day as one timeline
 * (wake-up, leaving, the day's activities and prayer times, in time order). On today, what is over fades,
 * what is happening now is marked, and a "now" line sits between the two. Free gaps of an hour or more are written out.
 * Loaded before app.js: only functions here.
 */

let selDay = 0;   /* 0 = today … 6, the day picked in the strip (not saved) */

const TYPE_TONE = { work: 'blue', online: 'purple', school: 'pink', gym: 'teal', outing: 'orange', errand: 'amber', other: 'gray' };
const TL_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const FREE_GAP_MIN = 60;

function weekStrip() {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(new Date(), i);
    const busy = activitiesOn(d).length > 0;
    const on = i === selDay;
    days.push(`<button class="wk-day ${on ? 'on' : ''}" data-day="${i}" aria-pressed="${on}"
        aria-label="${esc(i === 0 ? t('today') : i === 1 ? t('tomorrow') : dayName(d.getDay()))} ${esc(shortDate(d))}">
      <span class="wk-name">${esc(i === 0 ? t('todayShort') : t('daysShort')[d.getDay()])}</span>
      <span class="wk-num">${d.getDate()}</span>
      <span class="wk-dot ${busy ? 'busy' : ''}"></span></button>`);
  }
  return `<div class="week" id="week-strip" role="group" aria-label="${h('weekLabel')}">${days.join('')}</div>`;
}

function bindWeek(el) {
  el.querySelectorAll('[data-day]').forEach((b) => b.onclick = () => { selDay = Number(b.dataset.day); render(); });
}

/** A ring that fills from `from` to `to` (minutes), with the time left written inside. */
function ring(from, to, n, cls = '') {
  const C = 2 * Math.PI * 25;
  const frac = to > from ? Math.min(1, Math.max(0, (n - from) / (to - from))) : 1;
  const left = to - n;
  const txt = left <= 0 ? '0' : left < 60 ? t('ringMin', { n: Math.ceil(left) }) : t('ringH', { n: Math.round(left / 60) });
  return `<span class="ring ${cls}" aria-hidden="true"><svg viewBox="0 0 60 60" width="60" height="60">
      <circle cx="30" cy="30" r="25" class="ring-bg"></circle>
      <circle cx="30" cy="30" r="25" class="ring-fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - frac)).toFixed(1)}" transform="rotate(-90 30 30)"></circle>
    </svg><b>${esc(txt)}</b></span>`;
}

/**
 * The card at the top of Today: the morning flow card when a flow is running (morning.js),
 * else the next thing to do: set the alarm (until wake-up), or leave (until leaving time).
 */
function nextCard() {
  const flow = morningCard();
  if (flow) return `<div id="next-card">${flow}</div>`;
  const up = upcomingPlan();
  if (!up) {
    return `<div class="card next-card empty-next" id="next-card">
      <p class="next-label">${h('nextLabel')}</p>
      <h3>${h('emptyTitle')}</h3>
      <p>${h(state.activities.length ? 'emptyBody' : 'firstAddBody')}</p>
      <button class="primary block big-btn" data-quick-add>${h('firstAdd')}</button></div>`;
  }
  const p = up.plan;
  const n = up.offset === 0 ? nowMin() : nowMin() - up.offset * 1440;
  const label = t('alarmMsg', { title: p.anchor.title });
  const toWake = up.offset > 0 || n < p.wake;
  const sub = `${t('toArrive', { place: p.place.label, time: fmt(p.start) })}${p.mode !== 'none' ? ` · ${MODE_ICON[p.mode]} ${t('mode_' + p.mode)}` : ''}`;
  const body = toWake
    ? `${ring(p.wake - 12 * 60, p.wake, n)}
       <div class="grow"><p class="next-label">${h('alarmFor', { day: dayLabel(up.offset, p.date) })}</p>
       <h3>${h('nextWake', { time: fmt(p.wake) })}</h3><p class="small">${esc(sub)}</p></div>`
    : `${ring(p.wake, p.leave, n)}
       <div class="grow"><p class="next-label">${h('nextLabel')}</p>
       <h3>${h('leaveAt', { time: fmt(p.leave) })}</h3><p class="small">${esc(sub)}</p></div>`;
  const btn = toWake
    ? (isAndroid ? `<a class="btn block next-btn" data-alarm="${esc(fmt(p.wake))}" data-min="${Math.round(p.wake)}" data-msg="${esc(label)}" href="${esc(alarmLink(p.wake, label))}">${h('setAlarm')}</a>` : `<p class="small">${h('alarmHintOther')}</p>`)
    : (p.mode !== 'none' ? `<button class="block next-btn" data-go="trip">${h('planTrip')}</button>` : '');
  return `<div class="card next-card" id="next-card"><div class="next-row">${body}</div>${btn}</div>`;
}

/** Everything on date d, in time order. */
function timelineItems(d) {
  const items = [];
  const p = planFor(d);
  const dow = d.getDay();
  if (p) {
    items.push({ m: p.wake, kind: 'stage', stage: 'woke', icon: '⏰', title: t('tlWake'), sub: t('tlPrep', { n: state.settings.prepMin }), tone: 'slate' });
    if (p.mode !== 'none' && p.travel.total > 0) {
      items.push({ m: p.leave, end: p.leave + p.travel.total, kind: 'stage', stage: 'left', icon: MODE_ICON[p.mode], tone: 'amber',
        title: t('tlLeave', { place: p.place.label }), sub: `${t('mode_' + p.mode)} · ${durText(p.travel.total)}` });
    }
  }
  for (const a of activitiesOn(d)) {
    const tm = timesOn(a, dow);
    const s = toMin(tm.start);
    let e = tm.end ? toMin(tm.end) : s;
    if (e < s) e += 1440;
    const place = a.type === 'online' ? '' : placeOf(a).label;
    items.push({ m: s, end: e, kind: 'act', a, icon: TYPE_ICON[a.type] || '📌', tone: TYPE_TONE[a.type] || 'gray', title: a.title,
      sub: [tm.end ? `${fmt(s)} - ${fmt(toMin(tm.end))}` : '', place].filter(Boolean).join(' · ') });
  }
  if (state.settings.showPrayers !== false && typeof prayerTimes === 'function') {
    const pt = prayerTimes(d);
    if (pt) for (const k of TL_PRAYERS) items.push({ m: pt[k], kind: 'prayer', title: t('pr_' + k) });
  }
  return items.sort((x, y) => x.m - y.m || (x.kind === 'prayer') - (y.kind === 'prayer'));
}

function timeline(d, isToday) {
  const items = timelineItems(d);
  if (!items.some((x) => x.kind !== 'prayer')) {
    return `<div class="card tl-empty" id="timeline"><p class="muted">${h(isToday ? 'nothingToday' : 'freeDay')}</p>
      <button class="block" data-quick-add>${h('firstAdd')}</button></div>`;
  }
  const n = nowMin();
  const done = isToday ? (flowState(dateKey(d)).done || {}) : {};
  let curMarked = false, nowDrawn = !isToday, lastEnd = null;
  const rows = [];
  for (const x of items) {
    const end = x.end ?? x.m;
    const past = isToday && (x.kind === 'stage' ? (done[x.stage] != null || n > end + 30) : end < n && (x.kind !== 'act' || end > x.m || x.m < n - 30));
    if (!nowDrawn && x.m > n) {          // the now line sits before the first thing that hasn't started yet
      rows.push(`<div class="tl-now" aria-label="${h('tlNow')}"><span>${esc(fmt(n))}</span></div>`);
      nowDrawn = true;
    }
    if (x.kind === 'act' && lastEnd != null && x.m - lastEnd >= FREE_GAP_MIN) {
      rows.push(`<div class="tl-free">${h('tlFree', { t: durText(x.m - lastEnd) })}</div>`);
    }
    if (x.kind === 'act') lastEnd = Math.max(lastEnd ?? 0, end);
    if (x.kind === 'prayer') {
      rows.push(`<div class="tl-item tl-prayer ${past ? 'past' : ''}"><span class="tl-time">${esc(fmt(x.m))}</span>
        <span class="tl-dot"><i></i></span><span class="tl-body">${esc(x.title)}</span></div>`);
      continue;
    }
    let badge = '';
    if (isToday && !past && !curMarked) {
      curMarked = true;
      badge = `<span class="tl-badge">${h(x.m <= n ? 'tlNowBadge' : 'tlNextBadge')}</span>`;
    }
    const link = x.kind === 'act' && safeLink(x.a.link) ? `<a class="btn mini join" href="${esc(safeLink(x.a.link))}" target="_blank" rel="noopener">${h('join')}</a>` : '';
    const edit = x.kind === 'act' ? ` data-edit="${esc(x.a.id)}" role="button" tabindex="0"` : '';
    rows.push(`<div class="tl-item tone-${x.tone} ${past ? 'past' : ''} ${badge ? 'cur' : ''}"${edit}>
      <span class="tl-time">${esc(fmt(x.m))}</span>
      <span class="tl-dot" aria-hidden="true">${x.icon}</span>
      <span class="tl-body"><span class="tl-title">${esc(x.title)}${x.kind === 'act' && x.a.wake ? ` <span class="pill ok">${h('alarmAnchor')}</span>` : ''}</span>
        ${x.sub ? `<span class="muted small">${esc(x.sub)}</span>` : ''}</span>
      ${badge}${link}</div>`);
  }
  if (!nowDrawn) rows.push(`<div class="tl-now"><span>${esc(fmt(n))}</span></div>`);
  return `<div class="card timeline" id="timeline">${rows.join('')}</div>`;
}

/** A line for a day other than today: its alarm and leaving time. */
function dayPlanLine(d) {
  const p = planFor(d);
  if (!p) return '';
  return `<p class="muted small day-plan">⏰ ${h('nextWake', { time: fmt(p.wake) })}${p.mode !== 'none' ? ` · ${h('leaveAt', { time: fmt(p.leave) })}` : ''}</p>`;
}
