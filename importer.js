'use strict';
/*
 * Import a schedule from an Excel (.xlsx), Word (.docx) or CSV file filled in from our template.
 * Everything runs on the phone: the file is never sent anywhere, and no library is needed
 * (.xlsx and .docx are zip files of XML; the browser unzips them).
 * Also makes the two templates to download.
 * Loaded before app.js: only functions here.
 */

/* Template columns, in order. */
const IMPORT_COLS = ['title', 'type', 'days', 'start', 'end', 'place', 'link'];

/* ---------- ZIP: read (stored or deflated) and write (stored) ---------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** {name: string} → a zip Blob (no compression: the templates are tiny). */
function makeZip(files, mime) {
  const enc = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameB = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true);
    head.setUint16(12, 0x21, true); head.setUint32(14, crc, true);
    head.setUint32(18, data.length, true); head.setUint32(22, data.length, true); head.setUint16(26, nameB.length, true);
    parts.push(head, nameB, data);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
    cd.setUint16(14, 0x21, true); cd.setUint32(16, crc, true);
    cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true); cd.setUint16(28, nameB.length, true);
    cd.setUint32(42, offset, true);
    central.push(cd, nameB);
    offset += 30 + nameB.length + data.length;
  }
  const cdSize = central.reduce((n, p) => n + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Object.keys(files).length, true); end.setUint16(10, Object.keys(files).length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: mime });
}

/** ArrayBuffer of a zip → {name: Uint8Array}. Only reads the parts it is asked for. */
async function readZip(buf, wanted) {
  const v = new DataView(buf);
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('notzip');
  const count = v.getUint16(e + 10, true);
  let p = v.getUint32(e + 16, true);
  const dec = new TextDecoder();
  const out = {};
  for (let i = 0; i < count; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('notzip');
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nLen = v.getUint16(p + 28, true), xLen = v.getUint16(p + 30, true), cLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nLen));
    p += 46 + nLen + xLen + cLen;
    if (!wanted(name)) continue;
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const raw = new Uint8Array(buf, start, size);
    if (method === 0) out[name] = raw;
    else if (method === 8) {
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out[name] = new Uint8Array(await new Response(stream).arrayBuffer());
    }
  }
  return out;
}

const xmlDoc = (bytes) => new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml');
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* Elements by local name, whatever the namespace prefix. */
const byTag = (node, tag) => [...node.getElementsByTagNameNS('*', tag)];

/* ---------- Reading the three file kinds into rows of cells ---------- */

/** .xlsx → rows (first sheet). Numbers stay numbers (Excel keeps times as fractions of a day). */
async function rowsFromXlsx(buf) {
  const z = await readZip(buf, (n) => n === 'xl/workbook.xml' || n === 'xl/_rels/workbook.xml.rels'
    || n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/[^/]+\.xml$/.test(n));
  let sheetPath = 'xl/worksheets/sheet1.xml';
  if (z['xl/workbook.xml'] && z['xl/_rels/workbook.xml.rels']) {
    const first = byTag(xmlDoc(z['xl/workbook.xml']), 'sheet')[0];
    const rid = first && (first.getAttribute('r:id') || [...first.attributes].find((a) => a.localName === 'id')?.value);
    const rel = byTag(xmlDoc(z['xl/_rels/workbook.xml.rels']), 'Relationship').find((r) => r.getAttribute('Id') === rid);
    if (rel) {
      const target = rel.getAttribute('Target').replace(/^\//, '');
      sheetPath = target.startsWith('xl/') ? target : 'xl/' + target;
    }
  }
  if (!z[sheetPath]) sheetPath = Object.keys(z).find((n) => n.startsWith('xl/worksheets/'));
  if (!sheetPath) throw new Error('empty');
  const shared = z['xl/sharedStrings.xml']
    ? byTag(xmlDoc(z['xl/sharedStrings.xml']), 'si').map((si) => byTag(si, 't').map((x) => x.textContent).join('')) : [];
  const rows = [];
  for (const r of byTag(xmlDoc(z[sheetPath]), 'row')) {
    const row = [];
    let next = 0;
    for (const c of byTag(r, 'c')) {
      const ref = c.getAttribute('r');
      let col = next;
      if (ref) { col = 0; for (const ch of ref.replace(/\d+/g, '')) col = col * 26 + (ch.charCodeAt(0) - 64); col -= 1; }
      next = col + 1;
      const type = c.getAttribute('t');
      const vEl = byTag(c, 'v')[0];
      let val = '';
      if (type === 's') val = shared[Number(vEl?.textContent)] ?? '';
      else if (type === 'inlineStr') val = byTag(c, 't').map((x) => x.textContent).join('');
      else if (type === 'str' || type === 'b' || type === 'e') val = vEl?.textContent ?? '';
      else if (vEl) val = Number(vEl.textContent);
      row[col] = val;
    }
    rows.push(Array.from(row, (x) => x ?? ''));
  }
  return rows;
}

/** .docx → rows of the first table that has text. */
async function rowsFromDocx(buf) {
  const z = await readZip(buf, (n) => n === 'word/document.xml');
  if (!z['word/document.xml']) throw new Error('empty');
  const doc = xmlDoc(z['word/document.xml']);
  for (const tbl of byTag(doc, 'tbl')) {
    const rows = byTag(tbl, 'tr').map((tr) =>
      byTag(tr, 'tc').map((tc) => byTag(tc, 'p').map((p) => byTag(p, 't').map((x) => x.textContent).join('')).join(' ').trim()));
    if (rows.some((r) => r.some(Boolean))) return rows;
  }
  throw new Error('notable');
}

/** .csv (comma, semicolon or tab; quotes allowed) → rows. */
function rowsFromCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/)[0];
  const sep = [',', ';', '\t', '،'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/* ---------- Understanding the cells ---------- */

const normText = (s) => foldArabic(String(s ?? '')).toLowerCase().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s+/g, ' ').trim();

/** Which column holds what, from the header row; null if the row isn't a header. */
function headerMap(row) {
  const keys = {
    title: /^(النشاط|اسم النشاط|الاسم|المهمه|activity|name|task|title)/,
    type: /^(النوع|نوع|type|kind)/,
    days: /^(الايام|ايام|اليوم|days?)/,
    start: /^(من|يبدا|البدايه|بدايه|الميعاد|start|from|begins?)/,
    end: /^(لحد|الي|الى|حتي|ينتهي|النهايه|نهايه|end|to|until|finish)/,
    place: /^(المكان|مكان|place|location|where)/,
    link: /^(الرابط|رابط|اللينك|لينك|link|url|zoom)/,
  };
  const map = {};
  row.forEach((cell, i) => {
    const s = normText(cell);
    for (const [k, re] of Object.entries(keys)) if (map[k] == null && re.test(s)) { map[k] = i; break; }
  });
  return map.title != null && (map.days != null || map.start != null) ? map : null;
}

/* Day words (spelling folded): stems for Sunday … Saturday. Longer forms first. */
const DAY_STEMS = [
  ['احد', 'حد', 'sunday', 'sun'],
  ['اتنين', 'اثنين', 'monday', 'mon'],
  ['ثلاثاء', 'تلاتاء', 'ثلاث', 'تلات', 'tuesday', 'tues', 'tue'],
  ['اربعاء', 'اربع', 'wednesday', 'wed'],
  ['خميس', 'thursday', 'thurs', 'thu'],
  ['جمعه', 'friday', 'fri'],
  ['سبت', 'saturday', 'sat'],
];
const DAY_RE = new RegExp(`(^|[^\\p{L}])(وال|لل|ال|و|ل)?(${DAY_STEMS.flat().sort((a, b) => b.length - a.length).join('|')})(?=[^\\p{L}]|$)`, 'gu');
const ALL_DAYS_RE = /(كل يوم|كل الايام|يومي|يوميا|طول الاسبوع|every ?day|daily|^all$|all days)/;
const RANGE_GAP_RE = /(-|–|—|الي|لحد|حتي|\bto\b|through|till|until)/;

/** "الأحد - الخميس" / "السبت، الاتنين والأربع" / "Mon to Fri" / "كل يوم" → [0..6] day numbers, or null. */
function parseDays(text) {
  const s = normText(text);
  if (!s) return null;
  if (ALL_DAYS_RE.test(s)) return [0, 1, 2, 3, 4, 5, 6];
  const found = [];
  for (const m of s.matchAll(DAY_RE)) {
    const day = DAY_STEMS.findIndex((stems) => stems.includes(m[3]));
    const startAt = m.index + m[1].length;
    found.push({ day, prefix: m[2] || '', startAt, endAt: m.index + m[0].length });
  }
  if (!found.length) return null;
  const days = new Set();
  found.forEach((f, i) => {
    const prev = found[i - 1];
    const gap = prev ? s.slice(prev.endAt, f.startAt) : '';
    const isRange = prev && (RANGE_GAP_RE.test(gap) || f.prefix === 'لل' || f.prefix === 'ل');
    if (isRange) for (let d = prev.day; d !== f.day; d = (d + 1) % 7) days.add(d);
    days.add(f.day);
  });
  return [...days].sort((a, b) => a - b);
}

/** A time cell → "HH:MM", or null. Takes Excel fractions, 9, 9:30, 9.30, 9 ص, 5 م, 5pm, 17:00. */
function parseTime(v) {
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (v >= 0 && v < 1) { const m = Math.round(v * 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
    if (v >= 1 && v <= 24 && Number.isInteger(v)) return `${String(v % 24).padStart(2, '0')}:00`;
    if (v > 1) return parseTime(v - Math.floor(v)); // a date with a time
    return null;
  }
  const s = normText(v);
  const m = s.match(/(\d{1,2})(?:\s*[:.٫]\s*(\d{2}))?\s*(صباحا|صباح|ص|مساء|مساءا|م|am|a\.m\.?|pm|p\.m\.?|الصبح|الضهر|العصر|بالليل|ليلا)?/);
  if (!m) return null;
  let hh = Number(m[1]);
  const mm = Number(m[2] || 0);
  const mark = m[3] || '';
  if (hh > 24 || mm > 59) return null;
  const pm = /^(مساء|مساءا|م|pm|p\.m|العصر|بالليل|ليلا)/.test(mark);
  const noon = mark === 'الضهر';
  const am = /^(صباحا|صباح|ص|am|a\.m|الصبح)/.test(mark);
  if ((pm && hh < 12) || (noon && hh < 6)) hh += 12;
  if (am && hh === 12) hh = 0;
  return `${String(hh % 24).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** "تمرين" / "Gym" / "اجتماع أونلاين" → an activity type key. */
function parseType(text) {
  const s = normText(text);
  if (!s) return 'other';
  const words = {
    online: ['اونلاين', 'اجتماع', 'سيشن', 'ميتينج', 'زووم', 'online', 'meeting', 'session', 'zoom', 'teams', 'call'],
    work: ['شغل', 'عمل', 'وظيفه', 'مكتب', 'دوام', 'work', 'job', 'office', 'shift'],
    school: ['مدرسه', 'جامعه', 'كليه', 'دراسه', 'درس', 'محاضره', 'school', 'class', 'university', 'college', 'lesson', 'lecture'],
    gym: ['تمرين', 'جيم', 'رياضه', 'نادي', 'جري', 'gym', 'sport', 'workout', 'training', 'club'],
    outing: ['خروجه', 'فسحه', 'اصحاب', 'outing', 'hangout', 'friends'],
    errand: ['مشوار', 'مشاوير', 'طلبات', 'errand', 'shopping'],
  };
  for (const k of Object.keys(TYPE_ICON)) if (normText(t('type_' + k)) === s) return k;
  for (const [k, list] of Object.entries(words)) if (list.some((w) => s.includes(w))) return k;
  return 'other';
}

const isExample = (title) => /\(?\s*(مثال|example)\s*\)?/i.test(String(title));

/** Rows of cells → [{ok, row, a (activity) | why (i18n key), example, dup}] */
function rowsToActivities(rows) {
  rows = rows.filter((r) => r.some((c) => String(c).trim() !== ''));
  if (!rows.length) return [];
  let map = null, startAt = 0;
  for (let i = 0; i < Math.min(rows.length, 5); i++) { map = headerMap(rows[i]); if (map) { startAt = i + 1; break; } }
  if (!map) map = Object.fromEntries(IMPORT_COLS.map((k, i) => [k, i]));
  const cell = (r, k) => (map[k] == null ? '' : r[map[k]] ?? '');
  return rows.slice(startAt).map((r, i) => {
    const row = startAt + i + 1;
    const title = String(cell(r, 'title')).replace(/\(?\s*(مثال|example)\s*\)?/gi, '').trim();
    if (!title) return { ok: false, row, why: 'impNoTitle', raw: r.filter(Boolean).join(' · ') };
    const days = parseDays(cell(r, 'days'));
    if (!days) return { ok: false, row, why: 'impNoDays', raw: title };
    const start = parseTime(cell(r, 'start'));
    if (!start) return { ok: false, row, why: 'impNoTime', raw: title };
    const end = parseTime(cell(r, 'end')) || '';
    const type = parseType(cell(r, 'type'));
    const placeText = String(cell(r, 'place')).trim();
    const pn = normText(placeText);
    let place = type === 'work' ? 'work' : type === 'online' ? 'home' : 'other';
    let placeLabel = '';
    if (/^(البيت|بيت|المنزل|home|house)$/.test(pn)) place = 'home';
    else if (/^(الشغل|شغل|العمل|المكتب|work|office)$/.test(pn)) place = 'work';
    else if (placeText && !/مكان الشغل|^work \(/.test(pn)) { place = 'other'; placeLabel = placeText; }
    const link = String(cell(r, 'link')).trim();
    const a = {
      id: crypto.randomUUID(), title, type, start, end, times: null, days, place, placeLabel,
      mode: type === 'online' ? 'none' : 'default', wake: false, link: safeLink(link) ? link : '', placeLat: null, placeLng: null,
    };
    const dup = state.activities.some((x) => normText(x.title) === normText(title) && x.start === start && x.days.join() === days.join());
    return { ok: true, row, a, example: isExample(cell(r, 'title')), dup };
  });
}

/** A picked file → rows, or throws Error with an i18n key as message. */
async function readScheduleFile(file) {
  const name = file.name.toLowerCase();
  if (/\.(xls|doc)$/.test(name)) throw new Error('impOldFormat');
  if (/\.(pdf|png|jpe?g|heic|webp)$/.test(name)) throw new Error('impNotYet');
  try {
    if (name.endsWith('.csv') || file.type === 'text/csv') return rowsFromCsv(await file.text());
    const buf = await file.arrayBuffer();
    if (name.endsWith('.docx')) return await rowsFromDocx(buf);
    if (name.endsWith('.xlsx') || name.endsWith('.xlsm')) return await rowsFromXlsx(buf);
    try { return await rowsFromXlsx(buf); } catch (e) { return await rowsFromDocx(buf); }
  } catch (e) {
    throw new Error(e.message === 'notable' ? 'impNoTable' : 'impBadFile');
  }
}

/* ---------- The templates ---------- */

function templateRows() {
  const head = IMPORT_COLS.map((k) => t('col_' + k));
  return [head,
    [t('ex1Title'), t('type_work'), t('ex1Days'), '09:00', '17:00', t('placeWork'), ''],
    [t('ex2Title'), t('type_gym'), t('ex2Days'), '19:00', '20:30', t('ex2Place'), ''],
    [t('ex3Title'), t('type_online'), t('ex3Days'), '20:00', '21:00', '', 'https://zoom.us/j/123456789'],
  ];
}

function xlsxTemplate() {
  const rtl = state.settings.lang === 'ar';
  const colLetter = (i) => String.fromCharCode(65 + i);
  const cellXml = (v, r, c, s) => `<c r="${colLetter(c)}${r}" t="inlineStr"${s ? ` s="${s}"` : ''}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
  const rows = templateRows();
  const sheetRows = rows.map((row, i) => `<row r="${i + 1}">${row.map((v, c) => cellXml(v, i + 1, c, i === 0 ? 1 : 2)).join('')}</row>`).join('');
  const types = Object.keys(TYPE_ICON).map((k) => t('type_' + k).replace(/[",]/g, ' ')).join(',');
  const sheet1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"${rtl ? ' rightToLeft="1"' : ''}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols><col min="1" max="1" width="24" customWidth="1" style="2"/><col min="2" max="2" width="18" customWidth="1" style="2"/><col min="3" max="3" width="24" customWidth="1" style="2"/><col min="4" max="5" width="10" customWidth="1" style="2"/><col min="6" max="6" width="22" customWidth="1" style="2"/><col min="7" max="7" width="32" customWidth="1" style="2"/></cols>
<sheetData>${sheetRows}</sheetData>
<dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="B2:B300"><formula1>"${xmlEsc(types)}"</formula1></dataValidation></dataValidations></worksheet>`;
  const help = t('impHelpLines').split('\n');
  const sheet2 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"${rtl ? ' rightToLeft="1"' : ''}/></sheetViews><cols><col min="1" max="1" width="110" customWidth="1"/></cols>
<sheetData>${help.map((line, i) => `<row r="${i + 1}">${cellXml(line, i + 1, 0, i === 0 ? 3 : 0)}</row>`).join('')}</sheetData></worksheet>`;
  const NS = 'http://schemas.openxmlformats.org';
  return makeZip({
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets><sheet name="${xmlEsc(t('sheetSchedule'))}" sheetId="1" r:id="rId1"/><sheet name="${xmlEsc(t('sheetHelp'))}" sheetId="2" r:id="rId2"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="3"><font><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': sheet1,
    'xl/worksheets/sheet2.xml': sheet2,
  }, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

function docxTemplate() {
  const rtl = state.settings.lang === 'ar';
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const run = (text, { bold, color, size } = {}) => `<w:r><w:rPr>${bold ? '<w:b/><w:bCs/>' : ''}${color ? `<w:color w:val="${color}"/>` : ''}${size ? `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>` : ''}${rtl ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>`;
  const para = (text, opt) => `<w:p><w:pPr>${rtl ? '<w:bidi/>' : ''}</w:pPr>${text ? run(text, opt) : ''}</w:p>`;
  const rows = templateRows();
  for (let i = 0; i < 10; i++) rows.push(IMPORT_COLS.map(() => ''));
  const cell = (text, head) => `<w:tc><w:tcPr>${head ? '<w:shd w:val="clear" w:color="auto" w:fill="1E3A8A"/>' : ''}</w:tcPr>${para(text, head ? { bold: true, color: 'FFFFFF' } : {})}</w:tc>`;
  const border = (side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="9CA3AF"/>`;
  const table = `<w:tbl><w:tblPr>${rtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(border).join('')}</w:tblBorders></w:tblPr>
${rows.map((r, i) => `<w:tr>${r.map((c) => cell(c, i === 0)).join('')}</w:tr>`).join('')}</w:tbl>`;
  const help = t('impHelpLines').split('\n');
  const body = para(help[0], { bold: true, color: '1E3A8A', size: 32 }) + help.slice(1).map((l) => para(l)).join('') + para('') + table + para('');
  const NS = 'http://schemas.openxmlformats.org';
  return makeZip({
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W}"><w:body>${body}<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900" w:header="0" w:footer="0" w:gutter="0"/>${rtl ? '<w:bidi/>' : ''}</w:sectPr></w:body></w:document>`,
  }, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

/** Saves a template: share sheet on phones (so it can go to Drive or WhatsApp), a download otherwise. */
async function saveTemplate(kind) {
  const blob = kind === 'docx' ? docxTemplate() : xlsxTemplate();
  const name = `${t('templateFile')}.${kind}`;
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /android|iphone|ipad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- The import dialog ---------- */

function importDialog() {
  let d = $('#import-dialog');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'import-dialog';
    d.setAttribute('aria-labelledby', 'import-title');
    document.body.append(d);
  }
  return d;
}

function openImport() {
  const d = importDialog();
  d.innerHTML = `<h2 id="import-title">${h('impTitle')}</h2>
    <p class="small">${h('impIntro')}</p>
    <p class="muted small">${h('impStep1')}</p>
    <div class="btn-row"><button type="button" data-tpl="xlsx">📊 ${h('impTplXlsx')}</button><button type="button" data-tpl="docx">📝 ${h('impTplDocx')}</button></div>
    <p class="muted small" style="margin-top:12px">${h('impStep2')}</p>
    <label class="btn primary block file-btn">📂 ${h('impPick')}<input type="file" id="import-file" accept=".xlsx,.xlsm,.docx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/csv" hidden></label>
    <p class="error" id="import-error" hidden></p>
    <p class="muted small" style="margin-top:10px">🔒 ${h('impPrivate')}</p>
    <p class="muted small">✨ ${h('impSoon')}</p>
    <div class="actions"><span class="spacer"></span><button type="button" data-close>${h('cancel')}</button></div>`;
  d.querySelectorAll('[data-tpl]').forEach((b) => b.onclick = () => saveTemplate(b.dataset.tpl));
  d.querySelector('[data-close]').onclick = () => d.close();
  $('#import-file', d).onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const err = $('#import-error', d);
    err.hidden = true;
    try {
      const found = rowsToActivities(await readScheduleFile(file));
      if (!found.length) throw new Error('impEmpty');
      showImportReview(found);
    } catch (ex) {
      err.textContent = t(I18N.ar[ex.message] ? ex.message : 'impBadFile');
      err.hidden = false;
    }
  };
  if (!d.open) d.showModal();
}

function showImportReview(found) {
  const d = importDialog();
  const ok = found.filter((f) => f.ok);
  const timeText = (a) => (a.end ? `${fmt(toMin(a.start))} – ${fmt(toMin(a.end))}` : fmt(toMin(a.start)));
  const daysShort = (days) => (days.length === 7 ? t('everyDay') : days.map((x) => dayName(x)).join('، '));
  d.innerHTML = `<h2 id="import-title">${h('impReview', { n: ok.length })}</h2>
    <p class="muted small">${h('impReviewHint')}</p>
    <div class="import-list">${found.map((f, i) => f.ok ? `
      <label class="import-row"><input type="checkbox" data-i="${i}" ${f.example || f.dup ? '' : 'checked'}>
        <span><strong>${TYPE_ICON[f.a.type]} ${esc(f.a.title)}</strong><br>
        <span class="muted small">${esc(daysShort(f.a.days))} · ${esc(timeText(f.a))}${f.a.placeLabel ? ' · ' + esc(f.a.placeLabel) : ''}</span>
        ${f.example ? `<br><span class="muted small">${h('impExample')}</span>` : ''}${f.dup ? `<br><span class="muted small">${h('impDup')}</span>` : ''}</span></label>`
    : `<div class="import-row bad"><span>⚠️</span><span><strong>${h('impRow', { n: f.row })}${f.raw ? ': ' + esc(f.raw) : ''}</strong><br><span class="small">${h(f.why)}</span></span></div>`).join('')}</div>
    <div class="actions"><button type="button" data-back>${h('impBack')}</button><span class="spacer"></span>
      <button type="button" data-close>${h('cancel')}</button><button type="button" class="primary" data-add></button></div>`;
  const addBtn = d.querySelector('[data-add]');
  const count = () => d.querySelectorAll('input[data-i]:checked').length;
  const sync = () => { const n = count(); addBtn.textContent = t('impAdd', { n }); addBtn.disabled = !n; };
  d.querySelectorAll('input[data-i]').forEach((c) => c.onchange = sync);
  sync();
  d.querySelector('[data-back]').onclick = openImport;
  d.querySelector('[data-close]').onclick = () => d.close();
  addBtn.onclick = () => {
    const picked = [...d.querySelectorAll('input[data-i]:checked')].map((c) => found[Number(c.dataset.i)].a);
    if (!state.activities.some((x) => x.wake)) {
      const anchor = picked.find((a) => a.type === 'work' || a.type === 'school') || picked.find((a) => a.type !== 'online');
      if (anchor) anchor.wake = true;
    }
    state.activities.push(...picked);
    saveState();
    d.close();
    render();
    toast(t('impDone', { n: picked.length }));
  };
}
