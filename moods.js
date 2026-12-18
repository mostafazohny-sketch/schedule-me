'use strict';
/*
 * Light-hearted wordings for greetings and nudges. Each key has several; t() picks one per day
 * (so a card doesn't change wording while you look at it), and a different one on other days.
 * {name} is the user's name: wordings with it are skipped when no name is set.
 * A key here replaces the plain wording of the same key in i18n.js.
 */
const MOODS = {
  ar: {
    gMorning: ['صباح الخير', 'صباح الفل', 'أحلى صباح', 'صباح الورد', 'يا صباح الهنا', 'صباح الفل والياسمين'],
    gEvening: ['مساء الخير', 'مساء الفل', 'مساء الورد', 'يا مساء الهنا'],
    greetMorning: ['{g} يا {name}', 'أحلى صباح على أحلى {name} ☀️', 'صباح الفل يا {name}', 'صباح الورد يا {name} 🌸', 'يا صباح الهنا يا {name}'],
    greet: ['{g} يا {name}', 'مساء الفل يا {name}', 'مساء الورد يا {name} 🌙'],

    // Waking up
    nWakeT: ['⏰ {g}!', '⏰ أحلى صباح ده ولا إيه؟', '☀️ قوم يا بطل، الشمس سبقتك!', '⏰ يلا يا {name}، الدنيا صحيت!', '☀️ {g} يا {name}! يلا نبدأ'],
    nWakeB: ['دوس هنا أول ما تفتح عينك 👀 لازم تنزل الساعة {time}.', 'افتح عينك واحدة واحدة ودوس هنا. ميعاد النزول {time}.', 'يوم جديد ورزق جديد 💪 دوس هنا لما تصحى، والنزول الساعة {time}.'],
    rewakeT: ['😴 لسه نايم؟', '😒 قفلت المنبه ونمت تاني؟ شاطر!', '🛌 السرير مش هيروح الشغل مكانك', '😴 خمس دقايق كمان؟ كلنا عارفين إنها مش خمسة', '⏰ يا {name}! أنا هفضل وراك'],
    rewakeB: ['عدّى {n} دقايق على المنبه. قوم علشان متتأخرش، ودوس هنا لما تصحى.', 'بقالك {n} دقيقة بعد المنبه 🙈 قوم ودوس هنا.', '{n} دقيقة متأخر عن المنبه. اغسل وشك بمية ساقعة وتعالى دوس هنا 😅'],
    mWokeQ: ['{g}، صحيت؟', '{g}! فتحت عينك ولا لسه؟ 👀', '{g}، صحينا ولا إيه؟'],
    autoWokeT: ['صحيت وماتقوليش؟ 😄', 'شكلك صحيت ونسيت تقولي! 😄', 'إيه ده؟ صاحي ومش معبرني؟ 😏'],
    tPrepStart: ['{g}! قدامك {n} دقيقة تجهز. انزل الساعة {time}.', '{g} 💪 معاك {n} دقيقة تجهز، والنزول {time}.', 'يلا بينا! {n} دقيقة وتبقى جاهز، وننزل {time} 🚀'],

    // Getting ready and leaving
    nPrep5T: ['⏳ باقي 5 دقايق', '⏳ آخر 5 دقايق يا {name}!', '⏳ خمس دقايق ونبقى جاهزين، يلا يلا'],
    nReadyT: ['✅ جهزت؟', '👔 خلصت ولا لسه قدام المراية؟', '✨ جهزت يا قمر؟', '✅ جاهز يا {name}؟'],
    nReadyB: ['وقت التجهيز خلص. دوس هنا لما تبقى جاهز.', 'المراية مش هتهرب 😄 دوس هنا لما تجهز.'],
    nLeftT: ['🚪 نزلت؟', '🚪 الباب مستنيك يا {name}', '🏃 يلا ننزل قبل الزحمة ما تصحى', '🚪 إحنا لسه في البيت؟'],
    nLeftB: ['دوس هنا لما تتحرك من البيت.', 'دوس هنا أول ما تقفل الباب وراك.'],
    autoLeftT: ['نزلت وماقولتليش... وبعدييين بقى! 😤', 'كده تنزل من غير ما تقولي؟ 🙄', 'شكلك نزلت ونسيت تقولي! 🚶', 'خرجت وسبتني؟ ماشي ماشي 😒'],
    nRodeT: ['🚕 ركبت؟', '🚕 الكابتن وصل ولا لسه بيلف حوالين نفسه؟', '🚕 ركبنا يا {name}؟'],

    // Arriving and being late
    nArrT: ['📍 وصلت؟', '📍 وصلنا بالسلامة؟', '🎉 وصلت ولا الطريق لسه طويل؟'],
    nArrB: ['دوس هنا لما توصل.', 'دوس هنا أول ما توصل، ونطمن عليك 😊'],
    autoArrT: ['وصلت {place} وماقولتليش؟ 😏', 'شكلك وصلت {place}! 📍', 'حمد الله على السلامة، شكلك وصلت {place} 🎉'],
    nLateT: ['⚠️ هنتأخر حوالي {n} دقيقة', '😬 كده هنتأخر {n} دقيقة', '🏃 الحق! متأخرين {n} دقيقة', '😅 {n} دقيقة تأخير... محدش هياخد باله، صح؟'],
    arrOnTime: ['وصلت في ميعادك، أسطورة 👑', 'في الميعاد بالظبط، عاش يا {name} 💪', 'وصلت قبل ميعادك، إنت مين؟ 😎'],
    arrLate: ['وصلت متأخر شوية، بكرة نعوضها 😉', 'المهم إنك وصلت بالسلامة 🙏', 'حصل خير، بكرة ننزل بدري شوية 😅'],

    // Bedtime
    bed8T: ['😴 يلا ننام', '🌙 السرير بينادي عليك يا {name}', '😴 النوم سلطان', '🌙 خلّصنا اليوم، يلا ننام'],
    bed8B: ['المنبه الساعة {time}. لو نمت دلوقتي هتنام {sleep}، يلا علشان ننام نوم صحي.', 'لو نمت دلوقتي هتاخد {sleep} نوم، والمنبه {time}. صفقة حلوة صح؟ 😄'],
    bed6T: ['😟 كده احنا متأخرين', '🤨 انت ناوي تتعبنا بكرة؟', '😬 الساعة جريت يا {name}'],
    bed6B: ['فاضل {sleep} بس على المنبه ({time})، وهنتعب بكرة في يومنا. نام دلوقتي.', 'فاضل {sleep} على المنبه ({time}). بكرة هتصحى زي الزومبي 🧟 نام بقى.'],
    bed5T: ['🦉 انت مصمم تسهر بقى؟', '🦉 مش ناوي تنام خالص؟', '🦉 يا {name}، السهر ده مش هينفعنا'],
    bed5B: ['وأنا كمان بحب السهر 😅 بس خلينا ننام أحسن. فاضل {sleep} على المنبه ({time}).', 'أنا معاك للآخر، بس بكرة هتلومني 😂 نام، فاضل {sleep} على المنبه.'],
    tSlept: ['تصبح على خير 🌙 المنبه الساعة {time}.', 'نوم الهنا 🌙 أنا صاحي ومظبطلك المنبه {time}.', 'أحلام سعيدة يا {name} 🌙 المنبه {time}.'],
    nSleptT: ['تصبح على خير 🌙', 'نوم الهنا 🌙', 'أحلام سعيدة يا {name} 🌙'],

    // Daily habits
    habitT: ['{icon} {title}', '{icon} وقت {title}', '{icon} متنساش: {title}', '{icon} يا {name}، {title}'],
    habitB: ['دوس ✅ لما تخلص.', 'دقايق لنفسك 🤍 دوس ✅ لما تخلص.', 'يلا قبل ما اليوم يسرقنا 😄 دوس ✅ لما تخلص.', 'عادة صغيرة وأجرها كبير 🤍 دوس ✅ لما تخلص.'],
    habitDoneToast: ['عاش ✅', 'تمام، اتسجلت ✅', 'يا سلام عليك ✨'],
    habitStreak: ['عاش! {n} يوم ورا بعض 🔥', 'كده {n} يوم متواصل، استمر 💪', '{n} يوم ورا بعض! مين قدك 😎'],

    // Days off
    vacT: ['🏖️ إجازة سعيدة يا {name}!', '😎 النهارده إجازة!', '🌴 مفيش شغل النهارده!', '☕ صباح الإجازة أحلى صباح'],
    vacB: ['استمتع وافصل من هم الشغل خالص.', 'مفيش منبه ولا زحمة النهارده، دلّع نفسك 😌', 'اقفل دماغك من الشغل وعيش يومك.'],
    vacEndT: ['عارف إن الإجازة خلصت 🥲', 'الإجازة خلصت بسرعة كده ليه؟ 🥲', 'باي باي يا إجازة 👋'],
    vacEndB: ['وراجعين للهم، بس ده كله رزق. يلا ننام علشان نصحى نستقبل رزقنا 🤲 المنبه {time}.', 'بكرة يوم جديد ورزق جديد. نام دلوقتي وهتاخد {sleep} نوم، والمنبه {time}.'],
  },
  en: {
    gMorning: ['Good morning', 'Morning sunshine', 'Rise and shine', 'Top of the morning'],
    gEvening: ['Good evening', 'Lovely evening', 'Evening'],
    greetMorning: ['{g}, {name}', 'Best morning to the best {name} ☀️', 'Rise and shine, {name}', 'Morning, {name} 🌸'],
    greet: ['{g}, {name}', 'Lovely evening, {name} 🌙'],

    nWakeT: ['⏰ {g}!', '⏰ Best morning ever, right?', '☀️ Up you get, the sun beat you to it!', '⏰ Come on {name}, the world is awake!'],
    nWakeB: ['Tap here as soon as your eyes open 👀 You leave at {time}.', 'One eye at a time, then tap here. Leaving at {time}.', 'New day, new chances 💪 Tap here when you\'re up. Leaving at {time}.'],
    rewakeT: ['😴 Still asleep?', '😒 Snoozed and slept again? Nice!', '🛌 Your bed won\'t go to work for you', '😴 "Five more minutes"? We both know it\'s never five', '⏰ {name}! I\'m not giving up'],
    rewakeB: ['Your alarm was {n} min ago. Get up so you\'re not late, and tap here when you\'re up.', '{n} minutes past the alarm 🙈 Up you get, then tap here.', '{n} min late already. Cold water on the face and tap here 😅'],
    mWokeQ: ['{g}! Are you up?', '{g}! Eyes open yet? 👀', '{g}, are we up?'],
    autoWokeT: ['Up and didn\'t tell me? 😄', 'Looks like you\'re up and forgot to tell me! 😄', 'Awake and ignoring me? 😏'],
    tPrepStart: ['{g}! {n} min to get ready. Leave at {time}.', '{g} 💪 You have {n} min to get ready; leave at {time}.', 'Let\'s go! {n} min and you\'re ready, out the door at {time} 🚀'],

    nPrep5T: ['⏳ 5 minutes left', '⏳ Last 5 minutes, {name}!', '⏳ Five minutes to go, hurry hurry'],
    nReadyT: ['✅ Ready?', '👔 Done, or still at the mirror?', '✨ All set, {name}?'],
    nReadyB: ['Getting-ready time is up. Tap here when you\'re ready.', 'The mirror isn\'t going anywhere 😄 Tap here when you\'re ready.'],
    nLeftT: ['🚪 Left yet?', '🚪 The door is waiting, {name}', '🏃 Let\'s go before the traffic wakes up', '🚪 Still at home?'],
    nLeftB: ['Tap here once you\'ve left home.', 'Tap here as soon as the door closes behind you.'],
    autoLeftT: ['You left and didn\'t tell me... seriously?! 😤', 'Leaving without a word? 🙄', 'Looks like you left and forgot to tell me! 🚶', 'You left me behind? Fine, fine 😒'],
    nRodeT: ['🚕 On board?', '🚕 Is the driver here or still going in circles?', '🚕 Are we in, {name}?'],

    nArrT: ['📍 Arrived?', '📍 Made it safely?', '🎉 There yet, or still a long way?'],
    nArrB: ['Tap here when you get there.', 'Tap here once you\'re there, so we know you\'re safe 😊'],
    autoArrT: ['Reached {place} and didn\'t tell me? 😏', 'Looks like you reached {place}! 📍', 'Welcome! Looks like you made it to {place} 🎉'],
    nLateT: ['⚠️ About {n} min late', '😬 Looks like {n} min late', '🏃 Hurry! {n} min behind', '😅 {n} min late... nobody will notice, right?'],
    arrOnTime: ['Right on time, legend 👑', 'Exactly on time, well done {name} 💪', 'Early?! Who are you? 😎'],
    arrLate: ['A bit late, we\'ll make it up tomorrow 😉', 'What matters is you got there safe 🙏', 'No harm done, a bit earlier tomorrow 😅'],

    bed8T: ['😴 Let\'s sleep', '🌙 Your bed is calling, {name}', '😴 Sleep is king', '🌙 Day\'s done, time for bed'],
    bed8B: ['Alarm at {time}. Sleep now and you get {sleep}, for a healthy night.', 'Sleep now and you get {sleep}, alarm at {time}. Good deal, right? 😄'],
    bed6T: ['😟 We\'re late', '🤨 Planning to wreck tomorrow?', '😬 Time flew, {name}'],
    bed6B: ['Only {sleep} left until your alarm ({time}). We\'ll feel it tomorrow. Sleep now.', '{sleep} until the alarm ({time}). Tomorrow you\'ll be a zombie 🧟 Sleep now.'],
    bed5T: ['🦉 Determined to stay up, huh?', '🦉 Not sleeping at all?', '🦉 {name}, this late night won\'t help us'],
    bed5B: ['I love staying up too 😅 but let\'s sleep. {sleep} until your alarm ({time}).', 'I\'m with you all the way, but tomorrow you\'ll blame me 😂 Sleep: {sleep} until the alarm.'],
    tSlept: ['Good night 🌙 Alarm at {time}.', 'Sleep tight 🌙 I\'m awake and your alarm is set for {time}.', 'Sweet dreams, {name} 🌙 Alarm at {time}.'],
    nSleptT: ['Good night 🌙', 'Sleep tight 🌙', 'Sweet dreams, {name} 🌙'],

    habitT: ['{icon} {title}', '{icon} Time for: {title}', '{icon} Don\'t forget: {title}', '{icon} {name}, {title}'],
    habitB: ['Tap ✅ when done.', 'A few minutes for yourself 🤍 Tap ✅ when done.', 'Before the day runs away with us 😄 Tap ✅ when done.'],
    habitDoneToast: ['Well done ✅', 'Got it, ticked ✅', 'Look at you ✨'],
    habitStreak: ['Well done! {n} days in a row 🔥', '{n} days straight, keep going 💪', '{n} days in a row! Who\'s like you 😎'],

    vacT: ['🏖️ Happy day off, {name}!', '😎 It\'s your day off!', '🌴 No work today!', '☕ Day-off mornings are the best mornings'],
    vacB: ['Enjoy it and switch off from work completely.', 'No alarm, no traffic today. Treat yourself 😌', 'Leave work out of your head and enjoy your day.'],
    vacEndT: ['I know, the break is over 🥲', 'Why did the days off fly by? 🥲', 'Bye bye, days off 👋'],
    vacEndB: ['Back to the grind, but it\'s all a blessing. Let\'s sleep so we wake up ready for it 🤲 Alarm at {time}.', 'Tomorrow is a new day. Sleep now and you get {sleep}; alarm at {time}.'],
  },
};

/** Same pick all day for the same message and numbers; a different one on other days. */
function pickMood(list, key, vars) {
  const name = state.settings.name;
  const usable = name ? list : list.filter((s) => !s.includes('{name}'));
  const seed = `${dateKey(new Date())}|${key}|${vars ? Object.values(vars).join(',') : ''}`;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return usable[Math.abs(h) % usable.length];
}
