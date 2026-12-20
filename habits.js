'use strict';
/*
 * Daily habits (optional): Quran before bed, a prayer, morning adhkar, water…
 * Each has its own reminder, apart from the schedule: at a set time, a few minutes after waking,
 * or a few minutes before bedtime (bedtime = 8 hours before tomorrow's alarm, else 11 PM).
 * Done ticks are kept per day for the streak.
 * Loaded before app.js: only functions here.
 */

const HABIT_PRESETS = [
  { key: 'quran', icon: '📖', when: 'bed', offset: 30 },
  { key: 'adhkarAm', icon: '🤲', when: 'wake', offset: 15 },
  { key: 'fajr', icon: '🕌', when: 'prayer', prayer: 'fajr', offset: 0 },
  { key: 'adhkarPm', icon: '🌙', when: 'prayer', prayer: 'asr', offset: 15 },
  { key: 'dhikr', icon: '📿', when: 'time', time: '13:00' },
  { key: 'duha', icon: '🕌', when: 'prayer', prayer: 'sunrise', offset: 20 },
  { key: 'qiyam', icon: '🕌', when: 'bed', offset: 15 },
  { key: 'water', icon: '💧', when: 'time', time: '11:00' },
  { key: 'walk', icon: '🚶', when: 'time', time: '18:00' },
  { key: 'read', icon: '📚', when: 'bed', offset: 45 },
];
const DEFAULT_BED_MIN = 23 * 60;
const HABIT_WINDOW_MIN = 120;   /* the reminder stays due this long after its time */

const habitDone = (id, key = dateKey(new Date())) => ((state.habitLog || {})[key] || []).includes(id);
const habitsOn = (d) => (state.habits || []).filter((x) => x.days.includes(d.getDay()));

/** Bedtime for the night of date d: 8 hours before the next morning's alarm. */
function bedtimeOf(d) {
  const p = planFor(addDays(d, 1));
  return p ? p.wake + 1440 - 8 * 60 : DEFAULT_BED_MIN;
}

/** Minutes from the day's midnight when the habit is due on date d (null: a prayer habit with no home location). */
function habitMinute(x, d) {
  if (x.when === 'time') return toMin(x.time);
  if (x.when === 'prayer') { const pt = prayerTimes(d); return pt ? pt[x.prayer] + x.offset : null; }
  if (x.when === 'bed') return bedtimeOf(d) - x.offset;
  const p = planFor(d);
  const woke = (state.flows && state.flows[dateKey(d)] || { done: {} }).done.woke;
  const wake = woke != null ? (woke - midnightOf(d)) / MS_MIN : p ? p.wake : 8 * 60;
  return wake + x.offset;
}

function habitWhenText(x) {
  if (x.when === 'time') return fmt(toMin(x.time));
  if (x.when === 'prayer') {
    const prayer = t('pr_' + x.prayer);
    const text = x.offset ? t('habitAfterPrayer', { prayer, n: x.offset }) : t('habitAtPrayer', { prayer });
    const m = habitMinute(x, new Date());
    return m == null ? `${text} (${t('prayerNeedHomeShort')})` : `${text} (${fmt(m)})`;
  }
  return t(x.when === 'bed' ? 'habitBeforeBed' : 'habitAfterWake', { n: x.offset });
}

function streakOf(id) {
  let n = 0;
  for (let d = new Date(); ; d = addDays(d, -1)) {
    const x = state.habits.find((hb) => hb.id === id);
    if (!x) return 0;
    if (!x.days.includes(d.getDay())) { if (n > 400) return n; continue; }
    if (habitDone(id, dateKey(d))) n++;
    else if (dateKey(d) !== dateKey(new Date())) return n;
    if (n > 400) return n;
  }
}

/** Ticks (or unticks) a habit for today. from a notification: only ticks. */
function markHabit(id, onlyTick = false) {
  if (!state.habitLog) state.habitLog = {};
  const key = dateKey(new Date());
  const list = state.habitLog[key] || (state.habitLog[key] = []);
  const i = list.indexOf(id);
  if (i >= 0) { if (onlyTick) return; list.splice(i, 1); }
  else {
    list.push(id);
    const n = streakOf(id);
    toast(n > 1 ? t('habitStreak', { n }) : t('habitDoneToast'));
  }
  const keys = Object.keys(state.habitLog).sort();
  while (keys.length > 60) delete state.habitLog[keys.shift()];
  saveState();
  render();
}

/** Home card: today's habits with a tick button each. */
function habitsCard() {
  const today = new Date();
  const at = (x) => habitMinute(x, today) ?? 9999;
  const list = habitsOn(today).sort((a, b) => at(a) - at(b));
  if (!list.length) return '';
  const rows = list.map((x) => {
    const done = habitDone(x.id);
    const n = streakOf(x.id);
    return `<div class="list-item habit ${done ? 'done' : ''}">
      <button class="tick" data-habit-tick="${esc(x.id)}" aria-pressed="${done}" aria-label="${h('habitDone')}">${done ? '✅' : '⬜'}</button>
      <div class="grow"><div>${esc(x.icon)} ${esc(x.title)}</div>
        <div class="muted small">${esc(habitWhenText(x))}${n > 1 ? ` · 🔥 ${h('habitDays', { n })}` : ''}</div></div>
    </div>`;
  }).join('');
  return `<h2>${h('habitsToday')}</h2><div class="card">${rows}</div>`;
}

/** Habits tab section: the habit list, to add or edit. */
function habitsSection() {
  const list = state.habits || [];
  const rows = list.map((x) => `<div class="list-item" data-habit-edit="${esc(x.id)}" role="button" tabindex="0">
      <span class="emoji" aria-hidden="true">${esc(x.icon)}</span>
      <div class="grow"><div>${esc(x.title)}</div>
        <div class="muted small">${esc(habitWhenText(x))} · ${esc(daysText(x.days))}</div></div></div>`).join('');
  const hint = `<p class="small">${h('habitsHint')}</p><p class="muted small">${h('habitsHint2')}</p>`;
  const prayers = list.some((x) => x.when === 'prayer') && prayerLine()
    ? `<p class="muted small">🕌 ${h('prayerToday')}: ${esc(prayerLine())}<br>${esc(prayerPlaceText())}</p>` : '';
  return `<h2>${h('habitsTitle')}</h2><div class="card">
      ${rows ? `<details class="habit-about"><summary class="muted small">${h('habitsWhat')}</summary>${hint}</details>${rows}${prayers}` : hint}
      <button class="block" data-habit-add>${h('habitAdd')}</button></div>`;
}

function daysText(days) {
  if (days.length === 7) return t('everyDay');
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => days.includes(d)).map((d) => dayName(d)).join('، ');
}

function bindHabits(el) {
  el.querySelectorAll('[data-habit-tick]').forEach((b) => b.onclick = () => markHabit(b.dataset.habitTick));
  el.querySelectorAll('[data-habit-edit]').forEach((b) => b.onclick = () => openHabit(b.dataset.habitEdit));
  el.querySelectorAll('[data-habit-add]').forEach((b) => b.onclick = () => openHabit(null));
}

/* ---------- Add / edit ---------- */

function habitDialog() {
  let d = $('#habit-dialog');
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'habit-dialog';
  document.body.append(d);
  return d;
}

function openHabit(id, preset = {}) {
  const x = id ? state.habits.find((hb) => hb.id === id) : null;
  const v = x ? { ...x } : { icon: '✨', title: '', when: 'time', time: '21:00', offset: 30, days: [0, 1, 2, 3, 4, 5, 6], ...preset };
  const d = habitDialog();
  const presets = x ? '' : `<p class="muted small">${h('habitIdeas')}</p><div class="presets">${HABIT_PRESETS.map((p) =>
    `<button type="button" class="mini" data-preset="${p.key}">${p.icon} ${h('hp_' + p.key)}</button>`).join('')}</div>`;
  d.innerHTML = `<form method="dialog">
    <h2>${h(x ? 'habitEdit' : 'habitNew')}</h2>
    ${presets}
    <div class="habit-name">
      <label>${h('habitIcon')}<input name="icon" maxlength="4" value="${esc(v.icon)}"></label>
      <label>${h('habitName')}<input name="title" maxlength="60" value="${esc(v.title)}" placeholder="${h('hp_quran')}"></label>
    </div>
    <label>${h('habitWhen')}<select name="when">
      <option value="time">${h('habitAtTime')}</option><option value="prayer">${h('habitPrayer')}</option>
      <option value="wake">${h('habitWake')}</option><option value="bed">${h('habitBed')}</option></select></label>
    <label data-for="time">${h('habitTime')}<input type="time" name="time" value="${esc(v.time || '21:00')}"></label>
    <label data-for="prayer">${h('habitWhichPrayer')}<select name="prayer">${PRAYERS.map((k) =>
      `<option value="${k}">${h('pr_' + k)}</option>`).join('')}</select></label>
    <label data-for="offset"><span data-offset-label></span><input type="number" name="offset" min="0" max="240" step="5" value="${v.offset ?? 30}"></label>
    <p class="muted small" data-for="bed">${h('habitBedHint')}</p>
    <div data-for="prayer" class="prayer-box">
      <p class="small" data-prayer-line></p>
      <p class="muted small" data-prayer-where></p>
      <button type="button" class="mini" data-prayer-locate>${h('prayerLocate')}</button>
      <label>${h('prayerWhere')}<select name="where">
        <option value="current">${h('pw_current')}</option><option value="home">${h('pw_home')}</option></select></label>
      <label>${h('prayerMethod')}<select name="method">${['auto', 'egypt', 'uae', 'mwl', 'makkah'].map((k) =>
        `<option value="${k}">${h('pm_' + k)}</option>`).join('')}</select></label>
      <p class="muted small">${h('prayerNote')}</p>
    </div>
    <fieldset class="days"><legend>${h('daysLabel')}</legend>
      <div id="habit-days">${t('days').map((n, i) => `<label><input type="checkbox" name="day" value="${i}" ${v.days.includes(i) ? 'checked' : ''}> ${esc(n)}</label>`).join('')}</div>
    </fieldset>
    <p class="error" data-err hidden></p>
    <div class="actions">
      ${x ? `<button type="button" class="danger" data-del>${h('del')}</button>` : ''}
      <span class="spacer"></span>
      <button type="button" data-close>${h('cancel')}</button>
      <button type="submit" class="primary">${h('save')}</button>
    </div>
  </form>`;
  const f = $('form', d);
  f.when.value = v.when;
  f.prayer.value = v.prayer || 'fajr';
  f.method.value = state.settings.prayerMethod || 'auto';
  const sync = () => {
    const w = f.when.value;
    $('[data-for=time]', f).hidden = w !== 'time';
    $('[data-for=offset]', f).hidden = w === 'time';
    $('[data-for=bed]', f).hidden = w !== 'bed';
    f.querySelectorAll('[data-for=prayer]').forEach((e) => { e.hidden = w !== 'prayer'; });
    $('[data-offset-label]', f).textContent = t(w === 'prayer' ? 'prayerMinutes' : 'habitMinutes');
    if (w === 'prayer') {
      const place = prayerPlace();
      $('[data-prayer-line]', f).textContent = place
        ? `${t('prayerToday')} (${t('pm_' + prayerMethodFor(place.lat, place.lng))}): ${prayerLine()}`
        : t('prayerNeedHome');
      $('[data-prayer-where]', f).textContent = place ? prayerPlaceText() : '';
    }
  };
  f.when.onchange = sync;
  f.where.value = state.settings.prayerWhere || 'current';
  f.where.onchange = () => { state.settings.prayerWhere = f.where.value; saveState(); sync(); };
  f.method.onchange = () => { state.settings.prayerMethod = f.method.value; saveState(); sync(); };
  $('[data-prayer-locate]', f).onclick = (e) => {
    const b = e.currentTarget;
    b.textContent = t('locating');
    locate((c) => { rememberLoc(c.latitude, c.longitude); state.lastLoc.ts = Date.now(); saveState(); b.textContent = t('prayerLocate'); sync(); },
      (why) => { b.textContent = t('prayerLocate'); $('[data-prayer-where]', f).textContent = t(why); });
  };
  sync();
  f.querySelectorAll('[data-preset]').forEach((b) => b.onclick = () => {
    const p = HABIT_PRESETS.find((q) => q.key === b.dataset.preset);
    f.icon.value = p.icon;
    f.title.value = t('hp_' + p.key);
    f.when.value = p.when;
    if (p.prayer) f.prayer.value = p.prayer;
    if (p.time) f.time.value = p.time;
    if (p.offset != null) f.offset.value = p.offset;
    sync();
  });
  $('[data-close]', f).onclick = () => d.close();
  const del = $('[data-del]', f);
  if (del) del.onclick = () => {
    if (!confirm(t('habitDelQ', { title: x.title }))) return;
    state.habits = state.habits.filter((hb) => hb.id !== x.id);
    saveState(); d.close(); render();
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    const days = [...f.querySelectorAll('[name=day]:checked')].map((c) => +c.value);
    const err = $('[data-err]', f);
    const bad = !f.title.value.trim() ? 'habitNoName' : !days.length ? 'habitNoDays' : '';
    if (bad) { err.textContent = t(bad); err.hidden = false; return; }
    const item = {
      id: x ? x.id : 'h' + Date.now().toString(36),
      icon: f.icon.value.trim() || '✨', title: f.title.value.trim(), when: f.when.value,
      time: f.time.value || '21:00', prayer: f.prayer.value, offset: Math.max(0, Math.min(240, +f.offset.value || 0)), days,
    };
    if (!item.title) return;
    if (!state.habits) state.habits = [];
    if (x) state.habits[state.habits.findIndex((hb) => hb.id === x.id)] = item; else state.habits.push(item);
    saveState(); d.close(); render();
  };
  d.showModal();
}

/* ---------- Reminders ---------- */

function tickHabits() {
  const today = new Date();
  const n = (Date.now() - midnightOf(today)) / MS_MIN;
  const sent = flowState(dateKey(today)).sent;
  if ((state.habits || []).some((x) => x.when === 'prayer')) refreshPrayerLoc();
  for (const x of habitsOn(today)) {
    if (habitDone(x.id)) continue;
    const at = habitMinute(x, today);
    if (at == null) continue;
    if (n >= at && n < at + HABIT_WINDOW_MIN) {
      nudge(sent, 'habit-' + x.id, t('habitT', { icon: x.icon, title: x.title }), t('habitB', { title: x.title }),
        { stage: 'habit:' + x.id, actionTitle: '✅ ' + t('habitDone'), tag: 'habit-' + x.id });
    }
  }
}
