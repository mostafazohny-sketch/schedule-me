'use strict';
/*
 * Phone notifications inside the Android app.
 * The web version shows its nudges from tick() while the page is open, using the browser's Notification API.
 * Android's WebView has no Notification API, so inside the app nothing appeared. Here the same nudges
 * (bedtime, wake-up and re-wake, getting ready, leaving, boarding, arriving, online meetings, habits) are
 * booked ahead of time with the LocalNotifications plugin, so they arrive even with the app closed.
 * The bookings are redone after every change (a confirmed stage, an edited schedule) and when the app opens.
 * In a normal browser this file does nothing: nativePlugin() returns null there.
 * Loaded after profile.js (nativePlugin, jobLine) and before app.js; app.js and morning.js call into it.
 */

Object.assign(I18N.ar, {
  notifChannel: 'تنبيهات جدولني',
  mExactAlarm: '⏰ خلّي التنبيهات تيجي في ميعادها بالظبط',
  mExactHint: 'من غير الإذن ده، أندرويد ممكن يأخر تنبيه الصحيان كام دقيقة.',
});
Object.assign(I18N.en, {
  notifChannel: 'Schedule Me nudges',
  mExactAlarm: '⏰ Let nudges arrive exactly on time',
  mExactHint: 'Without this permission, Android may delay the wake-up nudge by a few minutes.',
});

const NN_CHANNEL = 'gadwelny-nudges';
const NN_FIRST_ID = 1000;            /* our ids: 1000-1499 for the day flow, 1500-1999 for meetings and habits */
const NN_OTHER_ID = 1500;            /* (the "set up your day" invites use 9001-9021) */
const NN_LAST_ID = 1999;
const NN_DAYS = 7;                   /* book this many days ahead, so nudges keep coming if the app isn't opened */
const NN_MAX = 150;                  /* per range; Android allows about 500 alarms per app, so stay well under */
const NN_STAGES = ['slept', 'woke', 'ready', 'left', 'rode', 'arrived'];

let nnReady = null;                  /* promise: channel, buttons and tap handler set up once */
let nnLang = '';
let nnSignature = '';
let nnTimer = null;
let nnPerm = null;                   /* 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale', once known */
let nnExact = null;                  /* 'granted' | 'denied', or null where it doesn't apply */

const nnPlugin = () => (typeof nativePlugin === 'function' ? nativePlugin('LocalNotifications') : null);
const nnOn = () => !!nnPlugin();

/** "Good morning/evening" for the time the nudge will arrive, not for now. */
const nnGreet = (ts) => { const hr = new Date(ts).getHours(); return t(hr >= 4 && hr < 12 ? 'gMorning' : 'gEvening'); };

/** The buttons on the notifications, in the app's language. Registered again when the language changes. */
async function nnRegisterButtons(ln) {
  if (nnLang === state.settings.lang) return;
  nnLang = state.settings.lang;
  const types = NN_STAGES.map((s) => ({ id: 'st-' + s, actions: [{ id: 'done', title: `✅ ${t('mBtn_' + s)}` }] }));
  types.push({ id: 'habit', actions: [{ id: 'done', title: `✅ ${t('habitDone')}` }] });
  types.push({ id: 'meet', actions: [{ id: 'join', title: t('joinMeeting') }] });
  try { await ln.registerActionTypes({ types }); } catch (e) { nnLang = ''; }
}

/** One-time setup: a loud channel for the nudges, and what a tap or a button does. */
function nnSetup(ln) {
  if (nnReady) return nnReady;
  nnReady = (async () => {
    try {
      await ln.createChannel({ id: NN_CHANNEL, name: t('notifChannel'), importance: 5, visibility: 1, vibration: true, lights: true });
    } catch (e) { /* older Android: no channels */ }
    // Same as the web version: tapping the notification, or its ✅ button, confirms the stage.
    // A meeting reminder opens the meeting link. The plugin keeps this event until the app is up to read it.
    try {
      await ln.addListener('localNotificationActionPerformed', (ev) => {
        const x = (ev && ev.notification && ev.notification.extra) || {};
        if (x.url) { if (safeLink(x.url)) window.open(x.url, '_blank'); return; }
        if (x.stage) confirmStage(x.stage, x.key || undefined, +x.ago || 0);
      });
    } catch (e) { /* no listener: taps just open the app */ }
  })();
  return nnReady;
}

/** Reads the notification and exact-alarm permissions, for the buttons on the home screen. */
async function nnReadPermissions() {
  const ln = nnPlugin();
  if (!ln) return;
  try { nnPerm = (await ln.checkPermissions()).display; } catch (e) { nnPerm = null; }
  try { nnExact = ln.checkExactNotificationSetting ? (await ln.checkExactNotificationSetting()).exact_alarm : null; } catch (e) { nnExact = null; }
}

/** Asks for the notification permission (Android 13+), then books the nudges. */
async function nnAskPermission() {
  const ln = nnPlugin();
  if (!ln) return;
  try { nnPerm = (await ln.requestPermissions()).display; } catch (e) { /* refused */ }
  nnSignature = '';
  await syncNudgesNow();
  if (typeof syncInvites === 'function') { inviteSignature = ''; syncInvites(); }
  render();
}

/** Opens Android's "Alarms & reminders" setting for the app, so the wake-up nudge isn't delayed. */
async function nnAskExact() {
  const ln = nnPlugin();
  if (!ln || !ln.changeExactNotificationSetting) return;
  try { nnExact = (await ln.changeExactNotificationSetting()).exact_alarm; } catch (e) { /* closed */ }
  nnSignature = '';
  await syncNudgesNow();
  render();
}

/** The notification and exact-timing buttons inside the app (the web version uses notifyControls in morning.js). */
function nnControls() {
  if (!nnOn()) return '';
  if (nnPerm === 'prompt' || nnPerm === 'prompt-with-rationale') return `<button class="block" data-nn="perm">🔔 ${h('mEnableNotif')}</button>`;
  if (nnPerm === 'denied') return `<p class="muted small">${h('mNotifDenied')}</p>`;
  if (nnPerm === 'granted' && nnExact === 'denied') {
    return `<button class="block" data-nn="exact">${h('mExactAlarm')}</button><p class="muted small">${h('mExactHint')}</p>`;
  }
  return '';
}
function bindNativeNotify(el) {
  el.querySelectorAll('[data-nn]').forEach((b) => b.onclick = () => (b.dataset.nn === 'exact' ? nnAskExact() : nnAskPermission()));
}

/* ---------- What to book ---------- */

/** The same text the in-app nudge would show, with the job line added to wake-up and bedtime nudges. */
function nnText(key, title, body, ts) {
  const part = typeof jobPartFor === 'function' ? jobPartFor(key) : '';
  const extra = part ? jobLine(part, new Date(ts)) : '';
  return { title, body: extra ? (body ? `${body} ${extra}` : extra) : body };
}

/** Every nudge due in the next NN_DAYS days, as {id, ts, title, body, stage, key, url, type}, soonest first. */
function nudgesAhead() {
  const out = [];
  const now = Date.now();
  const until = now + NN_DAYS * 24 * 3600000;
  const add = (ts, key, title, body, opt = {}) => {
    if (ts <= now + 5000 || ts > until) return;
    out.push({ ts: Math.round(ts), ...nnText(key, title, body, ts), ...opt });
  };
  const today = new Date();

  // The day flow: one per day that has an alarm. Its bedtime nudges fall on the evening before.
  for (let off = 0; off <= NN_DAYS; off++) {
    const p = planFor(addDays(today, off));
    if (!p) continue;
    const key = dateKey(p.date);
    const f = (state.flows && state.flows[key]) || { done: {} };
    const d = f.done || {};
    const base = midnightOf(p.date);
    const at = (m) => base + m * MS_MIN;
    const stages = stagesFor(p);
    const wakeAt = at(p.wake);
    const last = stages[stages.length - 1];
    if (d[last] != null) continue;                                    // that day's trip is already done

    if (d.slept == null && d.woke == null) {
      const v = { time: fmt(p.wake) };
      const sleepFor = (ts) => durText((wakeAt - ts) / MS_MIN);
      const breakEnds = !planFor(addDays(p.date, -1));               // the night after a day off
      const t8 = wakeAt - SLEEP_GOOD_H * 3600000, t6 = wakeAt - SLEEP_LOW_H * 3600000, t5 = wakeAt - SLEEP_LATE_H * 3600000;
      add(t8, 'bed8', t(breakEnds ? 'vacEndT' : 'bed8T'), t(breakEnds ? 'vacEndB' : 'bed8B', { ...v, sleep: sleepFor(t8) }), { stage: 'slept', key });
      add(t6, 'bed6', t('bed6T'), t('bed6B', { ...v, sleep: sleepFor(t6) }), { stage: 'slept', key });
      add(t5, 'bed5', t('bed5T'), t('bed5B', { ...v, sleep: sleepFor(t5) }), { stage: 'slept', key });
    }
    if (d.woke == null) {
      add(wakeAt, 'wake', t('nWakeT', { g: nnGreet(wakeAt) }), t('nWakeB', { time: fmt(p.leave) }), { stage: 'woke', key });
      for (const m of REWAKE_MIN) add(wakeAt + m * MS_MIN, 'rewake' + m, t('rewakeT'), t('rewakeB', { n: m }), { stage: 'woke', key });
    } else if (d.ready == null) {
      const prepEnd = (d.woke - base) / MS_MIN + state.settings.prepMin;
      add(at(prepEnd - 5), 'prep5', t('nPrep5T'), t('nPrep5B', { time: fmt(prepEnd) }));
      add(at(prepEnd), 'ready', t('nReadyT'), t('nReadyB'), { stage: 'ready', key });
    }
    // Time to leave: at the planned leaving time (5 minutes after "ready" if that was tapped later).
    if (stages.includes('left') && d.left == null) {
      const leaveAt = d.ready != null ? Math.max(at(p.leave), d.ready + 5 * MS_MIN) : at(p.leave);
      add(leaveAt, 'left', t('nLeftT'), t('nLeftB'), { stage: 'left', key });
    }
    if (stages.includes('rode') && d.left != null && d.rode == null) {
      add(d.left + (waitPart(p) + 2) * MS_MIN, 'rode', t('nRodeT'), t('nRodeB'), { stage: 'rode', key });
    }
    if (stages.includes('arrived') && d.left != null) {
      const c = { p, f: { done: d }, n: (now - base) / MS_MIN, rel: (ts) => (ts - base) / MS_MIN };
      add(at(projection(c).arrive), 'arrived', t('nArrT'), t('nArrB'), { stage: 'arrived', key });
    }
  }

  // Online meetings: a reminder before, and another when it starts.
  for (let off = 0; off < NN_DAYS; off++) {
    const day = addDays(today, off);
    const base = midnightOf(day);
    for (const a of activitiesOn(day)) {
      const url = safeLink(a.link);
      if (!url) continue;
      const startAt = base + toMin(timesOn(a, day.getDay()).start) * MS_MIN;
      const n = state.settings.meetRemindMin;
      if (n > 0) add(startAt - n * MS_MIN, 'meet-pre', t('meetSoonT', { title: a.title, n }), t('meetSoonB'), { url, type: 'meet' });
      add(startAt, 'meet-now', t('meetNowT', { title: a.title }), t('meetNowB'), { url, type: 'meet' });
    }
  }

  // Habits: each at its own time, unless already ticked today.
  // (A bedtime habit after midnight lands on the next morning here, as it should.)
  for (let off = 0; off < NN_DAYS; off++) {
    const day = addDays(today, off);
    const base = midnightOf(day);
    for (const x of (typeof habitsOn === 'function' ? habitsOn(day) : [])) {
      if (off === 0 && habitDone(x.id)) continue;
      const m = habitMinute(x, day);
      if (m == null) continue;
      add(base + m * MS_MIN, 'habit-' + x.id, t('habitT', { icon: x.icon, title: x.title }), t('habitB', { title: x.title }),
        { stage: 'habit:' + x.id, type: 'habit' });
    }
  }

  out.sort((a, b) => a.ts - b.ts);
  // Ids: the day flow from 1000, meetings and habits from 1500, so the day flow's can be cleared on their own.
  let flowId = NN_FIRST_ID, otherId = NN_OTHER_ID;
  return out.map((x) => ({ ...x, id: x.type ? otherId++ : flowId++ }))
    .filter((x) => (x.type ? x.id <= NN_LAST_ID && x.id < NN_OTHER_ID + NN_MAX : x.id < NN_FIRST_ID + NN_MAX));
}

/* ---------- Booking ---------- */

/** Books the nudges now (after the one-time setup). Skips the work when nothing changed.
 * Calls run one after another, so two at once can't both book the same list. */
let nnChain = Promise.resolve();
function syncNudgesNow() {
  nnChain = nnChain.then(nnBook, nnBook);
  return nnChain;
}
async function nnBook() {
  const ln = nnPlugin();
  if (!ln) return;
  clearTimeout(nnTimer);
  await nnSetup(ln);
  await nnRegisterButtons(ln);
  if (nnPerm == null) await nnReadPermissions();
  if (nnPerm !== 'granted') return;
  const list = nudgesAhead();
  const signature = list.map((x) => `${x.ts}|${x.title}|${x.body}`).join('\n') + `|${state.settings.lang}`;
  if (signature === nnSignature) return;
  try {
    // Take off what we booked before (only our own ids), then book the new list.
    const pending = (await ln.getPending()).notifications || [];
    const ours = pending.filter((x) => x.id >= NN_FIRST_ID && x.id <= NN_LAST_ID).map((x) => ({ id: x.id }));
    if (ours.length) await ln.cancel({ notifications: ours });
    if (list.length) {
      await ln.schedule({
        notifications: list.map((x) => ({
          id: x.id,
          title: x.title,
          body: x.body || '',
          largeBody: x.body || '',
          channelId: NN_CHANNEL,
          schedule: { at: new Date(x.ts), allowWhileIdle: true },
          actionTypeId: x.type === 'meet' ? 'meet' : x.type === 'habit' ? 'habit' : x.stage ? 'st-' + x.stage : undefined,
          autoCancel: true,
          extra: { stage: x.stage || '', key: x.key || '', url: x.url || '', ago: 0 },
        })),
      });
    }
    nnSignature = signature;
  } catch (e) {
    nnSignature = '';                  // try again on the next change
  }
}

/** Called after every save: books again a moment later, so a burst of saves books once. */
function syncNudges() {
  if (!nnOn()) return;
  clearTimeout(nnTimer);
  nnTimer = setTimeout(syncNudgesNow, 1500);
}

/** Once the app has started: read the permissions, book, and book again whenever the app comes back to the front. */
async function initNativeNotify() {
  if (!nnOn()) return;
  await nnReadPermissions();
  await syncNudgesNow();
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    await nnReadPermissions();         // the user may have changed them in Android's settings
    nnSignature = '';
    await syncNudgesNow();
    if (currentView === 'home') render();
  });
  // While the app stays open, roll the 7-day window forward.
  setInterval(() => { nnSignature = ''; syncNudgesNow(); }, 30 * MS_MIN);
  if (currentView === 'home') render();
}

/** A tapped notification already confirmed its stage; drop the other ones still showing for that morning. */
async function nnClearShown() {
  const ln = nnPlugin();
  if (!ln || !ln.getDeliveredNotifications) return;
  try {
    const shown = (await ln.getDeliveredNotifications()).notifications || [];
    const ours = shown.filter((x) => x.id >= NN_FIRST_ID && x.id < NN_OTHER_ID).map((x) => ({ id: x.id }));
    if (ours.length) await ln.removeDeliveredNotifications({ notifications: ours });
  } catch (e) { /* nothing to clear */ }
}
