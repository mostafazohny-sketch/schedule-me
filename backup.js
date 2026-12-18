'use strict';
/*
 * Backup: the whole schedule saved as a small file the user keeps (or sends to Drive / WhatsApp),
 * and restored from it. A weekly reminder on the home screen when the last backup is old.
 * Loaded before app.js: only functions here; app.js calls initBackup() once it has run.
 */

const BACKUP_APP = 'gadwelny';
const BACKUP_REMIND_DAYS = 7;
const DAY_MS = 86400000;

function meta() {
  if (!state.meta) state.meta = { firstUse: Date.now(), lastBackup: null, backupSnooze: 0 };
  return state.meta;
}

const daysSince = (ts) => Math.floor((Date.now() - ts) / DAY_MS);
function whenText(ts) {
  const n = daysSince(ts);
  return n <= 0 ? t('today') : n === 1 ? t('yesterday') : t('daysAgo', { n });
}

/** The file contents: everything except today's day-flow progress. */
function backupBlob() {
  const { flows, ...data } = state;
  const body = { app: BACKUP_APP, version: 1, savedAt: Date.now(), data };
  return new Blob([JSON.stringify(body, null, 1)], { type: 'application/json' });
}

/** On phones: the share sheet (Drive, WhatsApp, Files…). Elsewhere: a normal download. */
async function saveBackup() {
  const name = `schedule-me-${dateKey(new Date())}.json`;
  const blob = backupBlob();
  const file = new File([blob], name, { type: 'application/json' });
  let saved = false;
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: t('backupShareTitle') }); saved = true; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  if (!saved) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  meta().lastBackup = Date.now();
  saveState();
  toast(t('backupSaved'));
  render();
}

/** Reads a backup file, asks before replacing the current schedule, then restores it. */
async function restoreBackup(file) {
  let body;
  try { body = JSON.parse(await file.text()); } catch (e) { body = null; }
  const d = body && body.app === BACKUP_APP && body.data;
  if (!d || !d.settings || !Array.isArray(d.activities)) { toast(t('backupBad')); return; }
  const date = new Date(body.savedAt || Date.now());
  if (!confirm(t('backupConfirm', { date: `${dayName(date.getDay())} ${shortDate(date)}`, n: d.activities.length }))) return;
  discardDraft();                       // unsaved Settings edits belong to the schedule being replaced
  state = mergeDefaults(d);
  meta().lastBackup = body.savedAt || Date.now();
  saveState();
  applyLangAndTheme();
  currentView = 'home';
  render();
  toast(t('backupRestored'));
}

function backupCard() {
  const m = meta();
  return `<div class="card"><h3>${h('backupTitle')}</h3>
    <p class="muted small">${h('backupHint')}</p>
    <p class="small">${m.lastBackup ? h('backupLast', { when: whenText(m.lastBackup) }) : h('backupNever')}</p>
    <div class="btn-row">
      <button class="primary" data-backup="save">${h('backupSave')}</button>
      <button data-backup="restore">${h('backupRestore')}</button>
    </div>
    <input type="file" id="backup-file" accept="application/json,.json" hidden></div>`;
}

/** Home reminder: when there is a schedule and the last backup is a week old (or never, after 3 days of use). */
function backupReminder() {
  const m = meta();
  if (!state.activities.length || Date.now() < m.backupSnooze) return '';
  let text;
  if (m.lastBackup) {
    if (daysSince(m.lastBackup) < BACKUP_REMIND_DAYS) return '';
    text = t('backupRemindOld', { when: whenText(m.lastBackup) });
  } else {
    if (daysSince(m.firstUse) < 3) return '';
    text = t('backupRemindNever');
  }
  return `<div class="card"><p>💾 ${esc(text)}</p>
    <div class="btn-row"><button class="primary" data-backup="save">${h('backupNow')}</button>
    <button data-backup="later">${h('later')}</button></div></div>`;
}

function bindBackup(el) {
  el.querySelectorAll('[data-backup]').forEach((b) => b.onclick = () => {
    const what = b.dataset.backup;
    if (what === 'save') saveBackup();
    if (what === 'later') { meta().backupSnooze = Date.now() + BACKUP_REMIND_DAYS * DAY_MS; saveState(); render(); }
    if (what === 'restore') $('#backup-file', el).click();
  });
  const input = $('#backup-file', el);
  if (input) input.onchange = () => { if (input.files[0]) restoreBackup(input.files[0]); input.value = ''; };
}

function initBackup() {
  if (!state.meta) { meta(); saveState(); }
  // Ask the browser not to clear the app's data on its own when the phone runs low on space.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
