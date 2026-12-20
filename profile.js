'use strict';
/*
 * Who the user is: nickname and (optional) job, the first-run welcome, job-flavoured messages,
 * and the daily "come and set up your day" reminders for someone who hasn't added anything yet.
 * Everything stays on the phone.
 */

Object.assign(I18N.ar, {
  nickLabel: 'نندهلك بإيه؟', nickPh: 'اسم الدلع (اختياري)', nickIdeas: 'اقتراحات:',
  jobLabel: 'بتشتغل إيه؟ (اختياري)', job_: 'اختار…', job_none: 'أفضّل ما أقولش',
  job_doctor_m: 'دكتور', job_doctor_f: 'دكتورة', job_student_m: 'طالب', job_student_f: 'طالبة',
  job_engineer_m: 'مهندس', job_engineer_f: 'مهندسة', job_teacher_m: 'مدرس', job_teacher_f: 'مدرسة',
  job_police: 'ظابط', job_judge: 'قاضي', job_other: 'حاجة تانية',
  obTitle: 'أهلًا بيك في جدولني 👋', obBody: 'قبل ما نبدأ، عرّفنا بيك. الاسم بس هو اللي لازم.',
  obName: 'اسمك', obGo: 'يلا بينا', obNeedName: 'اكتبلنا اسمك الأول 🙂',
  firstTitle: 'ضيف أول ميعاد ليك', firstLater: 'بعدين',
  reminderTitle: 'جدولني',
});
Object.assign(I18N.en, {
  nickLabel: 'What should we call you?', nickPh: 'Nickname (optional)', nickIdeas: 'Ideas:',
  jobLabel: 'What do you do? (optional)', job_: 'Choose…', job_none: 'Prefer not to say',
  job_doctor_m: 'Doctor (he)', job_doctor_f: 'Doctor (she)', job_student_m: 'Student (he)', job_student_f: 'Student (she)',
  job_engineer_m: 'Engineer (he)', job_engineer_f: 'Engineer (she)', job_teacher_m: 'Teacher (he)', job_teacher_f: 'Teacher (she)',
  job_police: 'Police officer', job_judge: 'Judge', job_other: 'Something else',
  obTitle: 'Welcome to Schedule Me 👋', obBody: 'Before we start, tell us who you are. Only the name is required.',
  obName: 'Your name', obGo: "Let's go", obNeedName: 'Tell us your name first 🙂',
  firstTitle: 'Add your first appointment', firstLater: 'Later',
  reminderTitle: 'Schedule Me',
});

const JOBS = ['', 'none', 'doctor_m', 'doctor_f', 'student_m', 'student_f', 'engineer_m', 'engineer_f', 'teacher_m', 'teacher_f', 'police', 'judge', 'other'];

/* ---------- Name and nickname ---------- */

const callName = () => state.settings.nickname || state.settings.name;

const NICKNAMES = {
  'مصطفي': ['درش', 'ديشة', 'أبو سطيف'], 'محمد': ['ميدو', 'حمادة', 'أبو حميد'], 'احمد': ['حمادة', 'ميدو', 'أبو حميد'],
  'محمود': ['حودة', 'أبو حنفي'], 'ابراهيم': ['هيما', 'أبو خليل'], 'علي': ['علوة', 'أبو علوة'], 'عمر': ['عمورة', 'أبو حفص'],
  'خالد': ['خلودة', 'أبو الخلد'], 'حسن': ['أبو علي', 'حسونة'], 'حسين': ['أبو علي', 'سحس'], 'عبدالله': ['عبود', 'أبو العبد'],
  'يوسف': ['جو', 'أبو حجاج'], 'كريم': ['كيمو', 'كركر'], 'طارق': ['طروق', 'أبو الطوارق'], 'اسلام': ['سلومة', 'إيسو'],
  'مني': ['منمن', 'منوشة'], 'منه': ['منون', 'منمن'], 'منه الله': ['منون', 'منمن'], 'منةالله': ['منون', 'منمن'],
  'فاطمه': ['بطة', 'فطوم'], 'مريم': ['مريومة', 'ميمي'], 'ساره': ['سرسورة', 'سوسو'], 'ياسمين': ['ياسو', 'مينو'],
  'نور': ['نونا', 'نوارة'], 'هدي': ['دودي', 'هدهد'], 'ايمان': ['إيمي', 'مونة'], 'دعاء': ['دودو', 'دعدوع'],
  'اسماء': ['سمسمة', 'أسومة'], 'رنا': ['رنوش', 'رنرن'], 'ندي': ['ندوش', 'نودي'],
};
const foldAr = (s) => String(s).trim().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
const NICK_INDEX = Object.fromEntries(Object.entries(NICKNAMES).map(([k, v]) => [foldAr(k), v]));

/** Nicknames for a known name (full name first, then the first word); none for names we don't know. */
function nickIdeas(name) {
  const n = foldAr(name || '');
  return NICK_INDEX[n] || NICK_INDEX[n.split(' ')[0]] || [];
}
const nickChips = (name, current) => {
  const ideas = nickIdeas(name);
  return ideas.length ? `<p class="muted small">${h('nickIdeas')}</p><div class="btn-row nick-chips">${ideas.map((n) =>
    `<button type="button" class="chip ${n === current ? 'on' : ''}" data-nick="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '';
};
const jobSelect = (attr, current) => `<select ${attr}>${JOBS.map((j) =>
  `<option value="${j}" ${current === j ? 'selected' : ''}>${h('job_' + j)}</option>`).join('')}</select>`;

/* ---------- Job-flavoured lines ---------- */

const JOB_LINES = {
  ar: {
    doctor_m: { am: ['يا دكتور، العيانين مستنيينك 🩺', 'صحصح يا دكتور، النهارده العيادة مليانة.', 'يا دكتور، أول كشف النهارده هو القهوة ☕', 'يلا يا دكتور، في ناس شفاها على إيدك النهارده.'], pm: ['يا دكتور، ورانا عيانين بكرة الصبح 😴', 'يا دكتور، النوم روشتة وإنت أدرى.', 'نام يا دكتور، مفيش نبطشية على الموبايل 📵', 'يا دكتور، اللي بتنصح بيه الناس: نوم بدري.'] },
    doctor_f: { am: ['يا دكتورة، العيانين مستنيينك 🩺', 'صحصحي يا دكتورة، النهارده العيادة مليانة.', 'يا دكتورة، أول كشف النهارده هو القهوة ☕', 'يلا يا دكتورة، في ناس شفاها على إيدك النهارده.'], pm: ['يا دكتورة، ورانا عيانين بكرة الصبح 😴', 'يا دكتورة، النوم روشتة وإنتي أدرى.', 'يا دكتورة، الموبايل مش نبطشية، نامي 📵', 'يا دكتورة، اللي بتنصحي بيه الناس: نوم بدري.'] },
    student_m: { am: ['يا بطل، النهارده فيه اجتهاد 📚', 'صباح العلم يا باشا، شد حيلك.', 'بدري النهارده، والنتيجة هتفرّحك 🎓', 'يلا يا أستاذ المستقبل، أول حصة مش هتستنى.'], pm: ['نام بدري، بكرة فيه مذاكرة واجتهاد 📚', 'المخ بيحفظ وإنت نايم، يعني النوم مذاكرة 😄', 'اقفل الموبايل يا بطل، الامتحان مش بيهزر.', 'بكرة صحيان بدري، جهّز شنطتك 🎒'] },
    student_f: { am: ['يا بطلة، النهارده فيه اجتهاد 📚', 'صباح العلم يا آنسة، شدي حيلك.', 'بدري النهارده، والنتيجة هتفرّحك 🎓', 'يلا يا أستاذة المستقبل، أول حصة مش هتستنى.'], pm: ['نامي بدري، بكرة فيه مذاكرة واجتهاد 📚', 'المخ بيحفظ وإنتي نايمة، يعني النوم مذاكرة 😄', 'اقفلي الموبايل يا بطلة، الامتحان مش بيهزر.', 'بكرة صحيان بدري، جهّزي شنطتك 🎒'] },
    engineer_m: { am: ['يا هندسة، الموقع مستنيك 👷', 'صباح المشاريع يا بشمهندس.', 'يلا يا هندسة، الخرسانة مش هتصب نفسها.', 'النهارده نسلّم في الميعاد يا بشمهندس 📐'], pm: ['يا هندسة، اعمل صيانة لنفسك ونام 🔧', 'الديدلاين محتاج دماغ فايقة، نام يا بشمهندس.', 'اقفل اللاب يا هندسة، الباج هيستنى للصبح.', 'بطاريتك قربت تخلص، على الشاحن يا بشمهندس 🔋'] },
    engineer_f: { am: ['يا هندسة، الشغل مستنيكي 👷‍♀️', 'صباح المشاريع يا بشمهندسة.', 'يلا يا هندسة، التسليم مش هيسلّم نفسه.', 'النهارده نخلّص في الميعاد يا بشمهندسة 📐'], pm: ['يا بشمهندسة، اعملي صيانة لنفسك ونامي 🔧', 'الديدلاين محتاج دماغ فايقة، نامي يا هندسة.', 'اقفلي اللاب، الباج هيستنى للصبح.', 'بطاريتك قربت تخلص، على الشاحن 🔋'] },
    teacher_m: { am: ['يا أستاذ، الفصل مستنيك 🍎', 'صباح العلم يا مستر.', 'يلا يا أستاذ، لو اتأخرت هيعملوها حفلة 😄', 'النهارده حصة حلوة إن شاء الله.'], pm: ['نام يا أستاذ، بكرة محتاج صوتك وأعصابك 😅', 'كفاية تصحيح النهارده، نام يا مستر.', 'يا أستاذ، اللي بينام في الحصة إنت بتزعقله، نام في ميعادك.', 'طابور الصبح مش هيستنى، تصبح على خير.'] },
    teacher_f: { am: ['يا ميس، الفصل مستنيكي 🍎', 'صباح العلم يا أستاذة.', 'يلا يا ميس، لو اتأخرتي هيعملوها حفلة 😄', 'النهارده حصة حلوة إن شاء الله.'], pm: ['نامي يا ميس، بكرة محتاجة صوتك وأعصابك 😅', 'كفاية تصحيح النهارده، نامي يا أستاذة.', 'يا ميس، الهدوء بيبدأ من نوم بدري.', 'طابور الصبح مش هيستنى، تصبحي على خير.'] },
    police: { am: ['يلا يا باشا، الأمن مستنيك 👮', 'يوم أسود على البلطجية النهارده 😎', 'صباح الانضباط يا فندم.', 'يا باشا، البلد صاحية ومستنياك.'], pm: ['نام يا باشا، البلطجية نفسهم ناموا 😄', 'يا فندم، الراحة أمر النهارده.', 'بكرة محتاجينك فايق يا باشا 👮', 'اقفل المحضر ونام يا فندم.'] },
    judge: { am: ['صباح العدل، العدالة مستنياك ⚖️', 'يلا يا ريس، الجلسة هتبدأ.', 'النهارده في حقوق راجعة لأصحابها ⚖️', 'صباح الخير يا سعادة المستشار.'], pm: ['حكمت المحكمة: نوم فورًا ⚖️', 'العدالة محتاجة دماغ رايقة، تصبح على خير.', 'القضية مؤجلة للصبح، والنوم من غير استئناف 😄', 'رُفعت الجلسة، على السرير يا سعادة المستشار.'] },
  },
  en: {
    doctor_m: { am: ['Doctor, your patients are waiting 🩺', 'First prescription of the day: coffee ☕'], pm: ['Doctor, patients in the morning. Sleep 😴', 'Doctor’s orders: an early night.'] },
    student_m: { am: ['Big learning day ahead 📚', 'Up early, results later 🎓'], pm: ['Sleep is revision too 😄', 'Bag packed? Early start tomorrow 🎒'] },
    engineer_m: { am: ['The project is waiting 👷', 'Ship it on time today 📐'], pm: ['Close the laptop, the bug can wait.', 'Battery low: plug yourself in 🔋'] },
    teacher_m: { am: ['Your class is waiting 🍎', 'Don’t be late, they’ll throw a party 😄'], pm: ['Enough marking. Sleep.', 'Tomorrow needs your voice and patience 😅'] },
    police: { am: ['The city is waiting, officer 👮', 'A bad day to be a troublemaker 😎'], pm: ['Even the troublemakers are asleep 😄', 'Off duty. Sleep, officer.'] },
    judge: { am: ['Justice is waiting ⚖️', 'Court is about to sit, your honour.'], pm: ['The court rules: bed, now ⚖️', 'Case adjourned until morning, no appeal 😄'] },
  },
};
for (const l of ['en']) for (const j of ['doctor', 'student', 'engineer', 'teacher']) JOB_LINES[l][j + '_f'] = JOB_LINES[l][j + '_m'];

const weekNo = (d) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000 + 3) / 7);
/** Picks by date: changes every day, and each week starts at a different place in the list. */
const byDate = (list, d = new Date()) => list[(weekNo(d) * 3 + d.getDay()) % list.length];

/** A line for the user's job, morning ('am') or night ('pm'); empty when no job was given. */
function jobLine(part, date) {
  const dict = JOB_LINES[state.settings.lang] || JOB_LINES.ar;
  const lines = dict[state.settings.job];
  return lines ? byDate(lines[part], date) : '';
}
/** Which nudges get a job line added. */
const jobPartFor = (key) => (/^(wake|rewake)/.test(key) ? 'am' : /^bed/.test(key) ? 'pm' : '');

function jobCard() {
  const hr = new Date().getHours();
  const line = jobLine(hr >= 4 && hr < 17 ? 'am' : 'pm');
  return line && state.activities.length ? `<div class="card job-line"><p>${esc(line)}</p></div>` : '';
}

/* ---------- Come and set up your day ---------- */

const INVITES = {
  ar: [
    '{name}، يلا نساعدك تنظم جدولك 🗓️', 'للدرجة دي حياتك منظمة ومش محتاج حد؟ 😄', 'شكلك عندك أسرار كتير… طب قولنا ميعاد واحد بس 🤫',
    'طب جربني، ولو ملقتنيش مفيد متستخدمنيش 😌', 'المنبه بتاعي قاعد فاضي وزهقان ⏰', '{name}، ضيف ميعاد واحد وسيب الباقي عليا.',
    'أنا لسه معرفش يومك بيبدأ إمتى 🥲', 'دقيقة واحدة وهقولك تصحى إمتى، جرّب كده ⏱️', 'وحشتني! ولا إنت ناوي تفتكر مواعيدك لوحدك؟ 😏',
    'قبل ما تقول "نسيت"… سجّلها هنا ✍️', 'أنا هنا، وجدولك لسه صفحة بيضا 📄', 'يلا يا {name}، أول ميعاد وهتاخد عليا 😉',
  ],
  en: [
    '{name}, let us help you plan your day 🗓️', 'Is your life so organised you need nobody? 😄', 'You must have secrets… just tell me one appointment 🤫',
    'Try me. If I’m no use, don’t use me 😌', 'My alarm is sitting idle and bored ⏰', '{name}, add one thing and leave the rest to me.',
    'I still don’t know when your day starts 🥲', 'One minute, and I’ll tell you when to wake up ⏱️', 'Planning to remember it all yourself? 😏',
    'Before you say “I forgot”… write it here ✍️', 'I’m here, and your schedule is still a blank page 📄', 'Come on {name}, one appointment and you’ll get used to me 😉',
  ],
};
function inviteText(date = new Date()) {
  const list = INVITES[state.settings.lang] || INVITES.ar;
  const name = callName();
  const line = byDate(list, date);
  return name ? line.replace('{name}', name) : line.replace(/(يلا يا \{name\}، |\{name\}، |Come on \{name\}, |\{name\}, )/, '');
}

/** A native plugin of the Android app, or null in a browser. */
function nativePlugin(id) {
  const c = window.Capacitor;
  if (!c || !c.isNativePlatform || !c.isNativePlatform()) return null;
  return (c.Plugins && c.Plugins[id]) || (c.registerPlugin ? c.registerPlugin(id) : null);
}

const INVITE_IDS = Array.from({ length: 21 }, (_, i) => 9001 + i);
let inviteSignature = '';

/**
 * In the Android app: while nothing is scheduled by the user, book one reminder a day at 11:00 for the
 * next three weeks, so they arrive with the app closed. Cancelled as soon as there is an activity.
 */
async function syncInvites() {
  const ln = nativePlugin('LocalNotifications');
  if (!ln) return;
  const wanted = !state.activities.length;
  const signature = wanted ? `${dateKey(new Date())}|${state.settings.lang}|${callName()}` : 'none';
  if (signature === inviteSignature) return;
  inviteSignature = signature;
  try {
    await ln.cancel({ notifications: INVITE_IDS.map((id) => ({ id })) });
    if (!wanted || (await ln.checkPermissions()).display !== 'granted') { if (wanted) inviteSignature = ''; return; }
    await ln.schedule({
      notifications: INVITE_IDS.map((id, i) => {
        const at = addDays(new Date(), i + 1);
        at.setHours(11, 0, 0, 0);
        return { id, title: t('reminderTitle'), body: inviteText(at), schedule: { at, allowWhileIdle: true } };
      }),
    });
  } catch (e) { inviteSignature = ''; }
}

async function askNotifications() {
  const ln = nativePlugin('LocalNotifications');
  if (!ln) return;
  try {
    const p = await ln.checkPermissions();
    if (p.display === 'prompt' || p.display === 'prompt-with-rationale') await ln.requestPermissions();
  } catch (e) { /* refused */ }
  inviteSignature = '';
  syncInvites();
  if (typeof nnAskPermission === 'function') { nnPerm = null; syncNudgesNow().then(() => render()); }
}

/* ---------- First run ---------- */

function showWelcome() {
  if (callName()) return;
  const d = document.createElement('dialog');
  d.id = 'welcome-dialog';
  document.body.appendChild(d);
  const draft = { name: '', nickname: '', job: '' };
  const draw = () => {
    d.innerHTML = `<form method="dialog" class="stack">
      <div class="between"><h3>${h('obTitle')}</h3><button type="button" class="chip" data-ob-lang>${h('switchLang')}</button></div>
      <p class="muted">${h('obBody')}</p>
      <label>${h('obName')}<input data-ob="name" value="${esc(draft.name)}" autocomplete="given-name"></label>
      <label>${h('nickLabel')}<input data-ob="nickname" value="${esc(draft.nickname)}" placeholder="${h('nickPh')}"></label>
      <div data-ob-chips>${nickChips(draft.name, draft.nickname)}</div>
      <label>${h('jobLabel')}${jobSelect('data-ob="job"', draft.job)}</label>
      <p class="error" data-ob-error hidden>${h('obNeedName')}</p>
      <button type="submit" class="primary block">${h('obGo')}</button></form>`;
    const chips = d.querySelector('[data-ob-chips]');
    const bindChips = () => chips.querySelectorAll('[data-nick]').forEach((b) => b.onclick = () => {
      draft.nickname = b.dataset.nick;
      d.querySelector('[data-ob="nickname"]').value = draft.nickname;
      chips.innerHTML = nickChips(draft.name, draft.nickname); bindChips();
    });
    bindChips();
    d.querySelectorAll('[data-ob]').forEach((inp) => inp.oninput = inp.onchange = () => {
      draft[inp.dataset.ob] = inp.value;
      if (inp.dataset.ob === 'name') { chips.innerHTML = nickChips(draft.name, draft.nickname); bindChips(); }
    });
    d.querySelector('[data-ob-lang]').onclick = () => { setLang(state.settings.lang === 'ar' ? 'en' : 'ar'); draw(); };
    d.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      if (!draft.name.trim()) { d.querySelector('[data-ob-error]').hidden = false; return; }
      Object.assign(state.settings, { name: draft.name.trim(), nickname: draft.nickname.trim(), job: draft.job });
      saveState();
      d.close(); d.remove();
      render();
      askNotifications();
      // The tour first, on the real screens; then, with an empty schedule, the + sheet to add the first thing.
      startTour(() => { if (!state.activities.length) openQuickAdd(); });
    };
  };
  d.addEventListener('cancel', (e) => e.preventDefault());      // the name is required
  draw();
  d.showModal();
}
