'use strict';
/*
 * The + button: one line in everyday words ("جيم الساعة 8 بالليل كل حد وتلات", "gym 8pm sun tue"),
 * read on the phone into a title, time, days and length, shown as chips to check, then opened in the
 * activity (or habit) form already filled in, to review and save. Also quick picks by type, and the file import.
 * Loaded before app.js: only functions here.
 */

const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
const DAY_WORDS = [
  [0, ['حد', 'احد', 'أحد', 'sun', 'sunday', 'sundays']],
  [1, ['اتنين', 'اثنين', 'إثنين', 'mon', 'monday', 'mondays']],
  [2, ['تلات', 'ثلاث', 'ثلاثاء', 'تلاتاء', 'tue', 'tues', 'tuesday', 'tuesdays']],
  [3, ['اربع', 'أربع', 'اربعاء', 'أربعاء', 'wed', 'wednesday', 'wednesdays']],
  [4, ['خميس', 'thu', 'thur', 'thurs', 'thursday', 'thursdays']],
  [5, ['جمعة', 'جمعه', 'fri', 'friday', 'fridays']],
  [6, ['سبت', 'sat', 'saturday', 'saturdays']],
];
const TYPE_WORDS = [
  ['online', /(اجتماع|ميتنج|ميتينج|اونلاين|أونلاين|زووم|meeting|zoom|teams|online|call)/i],
  ['work', /(شغل|الشغل|مكتب|work|office|shift)/i],
  ['school', /(درس|مدرسة|المدرسة|جامعة|الجامعة|كلية|الكلية|سنتر|محاضرة|class|school|uni|lecture|course)/i],
  ['gym', /(جيم|الجيم|رياضة|تمرين|نادي|النادي|كورة|سباحة|gym|workout|football|swim|training)/i],
  ['outing', /(خروجة|كافيه|قهوة|عشا|غدا|فطار|سينما|cafe|coffee|dinner|lunch|movie|outing)/i],
  ['errand', /(مشوار|سوبر|ماركت|بنك|دكتور|صيدلية|errand|bank|doctor|market|shopping)/i],
];
const NIGHT_RE = /(بالليل|بليل|مساء|مساءا|مساءً|بعد الضهر|بعد الظهر|العصر|المغرب|pm|p\.m\.|evening|night|tonight)/i;
const NOON_RE = /(الضهر|الظهر|noon|afternoon)/i;
const MORN_RE = /(الصبح|صباحا|صباحًا|الفجر|am|a\.m\.|morning)/i;
const pad2 = (n) => String(n).padStart(2, '0');
const hhmm = (m) => `${pad2(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${pad2(((m % 1440) + 1440) % 1440 % 60)}`;

/** Reads one line. Returns {title, type, start, end, days, link, found: {time, days, dur, type}}. */
function parseQuick(raw) {
  let s = String(raw || '').replace(/[٠-٩]/g, (c) => AR_DIGITS[c]).replace(/\s+/g, ' ').trim();
  const found = {};
  let rest = ` ${s} `;
  const cut = (re) => { rest = rest.replace(re, ' '); };

  const linkM = s.match(/https:\/\/\S+/i);
  const link = linkM ? linkM[0] : '';
  if (link) { cut(linkM[0]); s = s.replace(linkM[0], ' '); }

  // Period words first (they decide AM/PM).
  const night = NIGHT_RE.test(s), noon = NOON_RE.test(s), morn = MORN_RE.test(s);
  const toMinutes = (hStr, mStr, extra) => {
    let hr = Number(hStr), mi = Number(mStr || 0) + extra;
    if (hr > 24 || mi >= 60 + 30) return null;
    if (night && hr < 12) hr += 12;
    else if (noon && hr < 6) hr += 12;
    else if (!morn && !night && hr >= 1 && hr <= 6) hr += 12;     // "الساعة 3" with no word: afternoon is likelier
    if (morn && hr === 12) hr = 0;
    return hr * 60 + mi;
  };
  const fraction = (txt) => (/^\s*و\s*نص|^\s*ونص|^\s*and a half/i.test(txt) ? 30 : /^\s*و\s*ربع|^\s*وربع|^\s*and a quarter/i.test(txt) ? 15
    : /^\s*و\s*(تلت|ثلث)/.test(txt) ? 20 : /^\s*(إلا|الا)\s*ربع/.test(txt) ? -15 : 0);

  let start = null, end = null;
  // A range: "من 9 لـ 5", "from 9 to 5", "9-5", "9:30 - 17:00"
  const range = s.match(/(?:من|from)?\s*(?<!\d)(\d{1,2})(?!\d)(?:[:.](\d{2}))?\s*(?:لـ|ل|لحد|الى|إلى|to|till|until|-|–)\s*(\d{1,2})(?!\d)(?:[:.](\d{2}))?(?!\s*(?:دقيقة|دقايق|min))/i);
  if (range && (Number(range[1]) <= 24 && Number(range[3]) <= 24) && (range[0].includes('-') || /من|from|لـ|لحد|to|till|until|الى|إلى/i.test(range[0]))) {
    start = toMinutes(range[1], range[2], 0);
    let e = Number(range[3]) * 60 + Number(range[4] || 0);
    if (start != null) { while (e <= start - 12 * 60) e += 12 * 60; if (e <= start) e += 12 * 60; end = e; }
    cut(range[0]);
  } else {
    const tm = s.match(/(?:الساعة|الساعه|at|@)?\s*(?<!\d)(\d{1,2})(?![\d:.]?\d{3})(?!\d)(?:[:.](\d{2}))?(?!\s*(?:دقيقة|دقايق|دقيقه|min|mins|minutes|ساعة|ساعات|hour|hours|h\b))/i);
    if (tm) {
      const after = s.slice(tm.index + tm[0].length);
      start = toMinutes(tm[1], tm[2], fraction(after));
      cut(tm[0]);
      if (fraction(after)) cut(/(?:و\s*نص|ونص|و\s*ربع|وربع|و\s*تلت|و\s*ثلث|(?:إلا|الا)\s*ربع|and a half|and a quarter)/i);
    }
  }
  if (start != null) found.time = true;

  // Length: "لمدة ساعة", "ساعتين", "نص ساعة", "45 دقيقة", "for 2 hours", "90 min"
  let dur = null;
  const durRe = [
    [/(?:لمدة\s*)?(\d+)\s*(?:دقيقة|دقايق|دقيقه|min|mins|minutes)/i, (m) => Number(m[1])],
    [/(?:لمدة\s*)?نص\s*ساعة/i, () => 30],
    [/(?:لمدة\s*)?ساعة\s*ونص/i, () => 90],
    [/(?:لمدة\s*)?ساعتين/i, () => 120],
    [/لمدة\s*(\d+)\s*(?:ساعة|ساعات)/i, (m) => Number(m[1]) * 60],
    [/لمدة\s*ساعة/i, () => 60],
    [/for\s*(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/i, (m) => Math.round(Number(m[1]) * 60)],
    [/for an hour/i, () => 60],
  ];
  for (const [re, f] of durRe) { const m = rest.match(re); if (m) { dur = f(m); cut(re); break; } }
  if (dur && start != null && end == null) end = start + dur;
  if (dur) found.dur = dur;

  // Days
  let days = null;
  if (/(كل يوم|يوميا|يوميًا|كل الأيام|every ?day|daily)/i.test(s)) { days = [0, 1, 2, 3, 4, 5, 6]; cut(/(كل يوم|يوميا|يوميًا|كل الأيام|every ?day|daily)/ig); }
  else if (/(أيام الشغل|ايام الشغل|weekdays)/i.test(s)) { days = DAY_PRESETS.sunThu.slice(); cut(/(أيام الشغل|ايام الشغل|weekdays)/ig); }
  else {
    const picked = new Set();
    rest = rest.split(' ').filter((w) => {
      const bare = w.toLowerCase().replace(/[،,.]/g, '').replace(/^و(?=ال|[^ا])/, '').replace(/^ال/, '').replace(/^يوم/, '');
      const hit = DAY_WORDS.find(([, list]) => list.includes(bare));
      if (hit) { picked.add(hit[0]); return false; }
      if (/^(بكرة|بكره|tomorrow)$/i.test(bare)) { picked.add(addDays(new Date(), 1).getDay()); return false; }
      if (/^(النهارده|النهاردة|انهارده|today)$/i.test(w)) { picked.add(new Date().getDay()); return false; }
      return true;
    }).join(' ');
    if (picked.size) days = [...picked].sort();
  }
  if (days) found.days = true;

  // Type
  let type = 'other';
  for (const [k, re] of TYPE_WORDS) if (re.test(s)) { type = k; break; }
  if (link && type === 'other') type = 'online';
  if (type !== 'other') found.type = true;

  // Title: what is left, without the filler words.
  cut(NIGHT_RE); cut(NOON_RE); cut(MORN_RE);
  cut(/(^|\s)(كل|يوم|أيام|ايام|الساعة|الساعه|لمدة|و|من|في|on|at|every|the|a|and|for|ص|م)(?=\s|$)/gi);
  cut(/(^|\s)(كل|يوم|أيام|ايام|و|في|on|every|and)(?=\s|$)/gi);
  let title = rest.replace(/\s+/g, ' ').trim();
  if (!title) title = type === 'other' ? '' : t('type_' + type);
  return { title, type, start: start != null ? hhmm(start) : null, end: end != null ? hhmm(end) : null, days, link, dur, found };
}

/* ---------- The sheet ---------- */

let qaMode = 'act';   /* 'act' = an appointment, 'habit' = a daily habit */

function quickDialog() {
  let d = $('#quick-dialog');
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'quick-dialog';
  d.className = 'sheet';
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });     // tap outside closes
  document.body.append(d);
  return d;
}

function quickChips(r) {
  if (!r.title && !r.found.time && !r.found.days) return `<p class="muted small">${h(qaMode === 'act' ? 'qaExample' : 'qaExampleHabit')}</p>`;
  const chip = (txt, cls = '') => `<span class="qa-chip ${cls}">${esc(txt)}</span>`;
  const out = [];
  if (r.title) out.push(chip(`${qaMode === 'act' ? (TYPE_ICON[r.type] || '📌') : '✨'} ${r.title}`, 'main'));
  out.push(r.start ? chip(fmt(toMin(r.start)) + (r.end && qaMode === 'act' ? ` - ${fmt(toMin(r.end))}` : '')) : chip(t('qaNoTime'), 'miss'));
  if (r.days) out.push(chip(typeof daysText === 'function' ? daysText(r.days) : r.days.map((x) => dayName(x)).join('، ')));
  else if (qaMode === 'act') out.push(chip(t('qaDefaultDays'), 'soft'));
  return `<p class="muted small">${h('qaUnderstood')}</p><div class="qa-chips">${out.join('')}</div>`;
}

function openQuickAdd(mode = 'act') {
  qaMode = mode;
  const d = quickDialog();
  const draw = (text = '') => {
    const r = parseQuick(text);
    d.innerHTML = `<form method="dialog" class="qa">
      <span class="sheet-handle" aria-hidden="true"></span>
      <h2>${h('qaTitle')}</h2>
      <div class="seg" role="radiogroup">
        <button type="button" role="radio" aria-checked="${qaMode === 'act'}" class="${qaMode === 'act' ? 'on' : ''}" data-qa-mode="act">${h('qaAct')}</button>
        <button type="button" role="radio" aria-checked="${qaMode === 'habit'}" class="${qaMode === 'habit' ? 'on' : ''}" data-qa-mode="habit">${h('qaHabit')}</button>
      </div>
      <label>${h('qaLabel')}<input name="q" autocomplete="off" enterkeyhint="next" value="${esc(text)}" placeholder="${h(qaMode === 'act' ? 'qaPh' : 'qaPhHabit')}"></label>
      <div class="qa-preview" aria-live="polite">${quickChips(r)}</div>
      ${qaMode === 'act' ? `<p class="muted small">${h('qaOrPick')}</p>
      <div class="presets">${Object.keys(TYPE_ICON).map((k) => `<button type="button" class="mini tone-${TYPE_TONE[k]}" data-qa-type="${k}">${TYPE_ICON[k]} ${h('type_' + k)}</button>`).join('')}</div>` : ''}
      <button type="submit" class="primary block big-btn">${h('qaNext')}</button>
      ${qaMode === 'act' ? `<button type="button" class="link block" data-qa-import>📥 ${h('impOpen')}</button>` : ''}
    </form>`;
    const inp = d.querySelector('[name=q]');
    inp.oninput = () => { d.querySelector('.qa-preview').innerHTML = quickChips(parseQuick(inp.value)); };
    d.querySelectorAll('[data-qa-mode]').forEach((b) => b.onclick = () => { qaMode = b.dataset.qaMode; draw(inp.value); d.querySelector('[name=q]').focus(); });
    d.querySelectorAll('[data-qa-type]').forEach((b) => b.onclick = () => { d.close(); openActivity(null, quickPreset({ type: b.dataset.qaType, found: {} })); });
    const imp = d.querySelector('[data-qa-import]');
    if (imp) imp.onclick = () => { d.close(); openImport(); };
    d.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const res = parseQuick(inp.value);
      d.close();
      if (qaMode === 'habit') {
        openHabit(null, { ...(res.title ? { title: res.title } : {}), ...(res.start ? { when: 'time', time: res.start } : {}), ...(res.days ? { days: res.days } : {}) });
      } else openActivity(null, quickPreset(res));
    };
  };
  draw();
  d.showModal();
  setTimeout(() => { const i = d.querySelector('[name=q]'); if (i) i.focus(); }, 50);
}

/** What the activity form opens with, from a read line (anything not read keeps the form's own default). */
function quickPreset(r) {
  const type = r.type || 'other';
  const p = { type, place: type === 'online' ? 'home' : type === 'work' ? 'work' : 'other' };
  if (type === 'online') p.mode = 'none';
  if (r.title) p.title = r.title;
  if (r.link) p.link = r.link;
  if (r.days) p.days = r.days;
  if (r.start) {
    p.start = r.start;
    p.end = r.end || hhmm(toMin(r.start) + (type === 'work' ? 8 * 60 : 60));
  } else if (type !== 'work') { p.start = '18:00'; p.end = '19:00'; }
  return p;
}
