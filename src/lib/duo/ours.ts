import { dateFormat, daysBetween, parseDay, type Day } from "../dates";
import { countWords } from "../i18n";
import type { Scene, Story } from "./stories";
import type { Couple, Lang, Member, Strip, Thing } from "./types";

/**
 * "Say it for me", told about the two of them. The stories are written with gaps; what fills them comes from what
 * Life already holds on the phones: their names, the wedding date, where the trip goes, their lists. It is written
 * down when a story begins and goes along with it, so both phones read the same one, also a year later.
 * Loaded with the game. Nothing here is about real people: the gaps are filled on the phone.
 *
 * A story is known by its id and a line goes out by its number, so neither ever changes.
 */
export type Facts = { him: string; her: string; /** Days to the wedding. */ days?: number; on?: Day; to?: string; home?: string; pack?: string; /** Jobs left on the wedding list. */ left?: number };
type Need = Exclude<keyof Facts, "him" | "her">;
type Ours = Story & { id: string; needs: readonly Need[] };

export const OURS: readonly Ours[] = [
  { id: "met", needs: [], title: ["How did you two meet?", "كيف التقيتما؟"], scenes: [
    { at: "table", with: "dish", what: ["Dinner with friends. \"So how did {him} and {her} meet?\"", "عشاء مع الأصدقاء، ويسأل أحدهم: «كيف التقى {him} و{her}؟»"], say: [
      ["star", "I'll tell it. The best part always gets left out.", "سأحكيها أنا، فأجمل جزء يُنسى دائمًا."], ["shy", "It's a long story. And a short one.", "قصة طويلة. وقصيرة أيضًا."], ["cool", "It all went to plan. My plan.", "سار كل شيء حسب الخطة. خطتي أنا."], ["look", "Which version would you like?", "أي نسخة من القصة تريدون؟"]] },
    { at: "table", with: "candles", what: ["Now there are two versions. Nothing in them matches.", "صارت للقصة نسختان، ولا شيء فيهما يتطابق."], say: [
      ["grumpy", "It was not raining.", "لم يكن المطر يهطل."], ["love", "I only remember a smile.", "لا أتذكر سوى ابتسامة."], ["silly", "And then a white horse came in.", "ثم دخل حصان أبيض."], ["shock", "I never said that!", "لم أقل هذا قط!"]] },
    { at: "table", with: "cards", what: ["The friends take a vote: who fell in love first?", "صوّت الأصدقاء: من وقع في الحب أولًا؟"], say: [
      ["shy", "No comment.", "لا تعليق."], ["wink", "Everybody knows the answer.", "الجميع يعرف الجواب."], ["strong", "I did. And I'd do it again.", "أنا. ولو عاد الزمن لما تغيّر شيء."], ["lol", "I demand a recount.", "أطالب بإعادة الفرز."]] },
    { at: "car", night: true, what: ["On the way home you tell it again, just for you two.", "في طريق العودة تحكيانها من جديد، لكما وحدكما."], say: [
      ["love", "That's the version I like best.", "هذه هي النسخة التي أحبها."], ["cool", "Let's at least agree on the rain.", "لنتفق على المطر على الأقل."], ["sleep", "Again tomorrow, please.", "لنحكها غدًا أيضًا."], ["star", "The best part is still to come.", "أجمل جزء لم يأتِ بعد."]] },
  ] },
  { id: "minis", needs: [], title: ["Two small guests", "ضيفان صغيران"], scenes: [
    { at: "kitchen", with: "minis", what: ["Two small round ones sit in the kitchen. One yellow, one blue.", "في المطبخ ضيفان صغيران مستديران، أحدهما أصفر والآخر أزرق."], say: [
      ["shock", "They look like us!", "إنهما يشبهاننا!"], ["look", "Did they climb out of the phone?", "هل خرجا من الهاتف؟"], ["love", "Can we keep them?", "هل يمكن أن يبقيا عندنا؟"], ["yum", "They've found the biscuits.", "لقد وجدا البسكويت."]] },
    { at: "living", with: "minis", what: ["They want everything written down. Every glass of water.", "يريدان تسجيل كل شيء، حتى كل كوب ماء."], say: [
      ["cool", "I drank eight. In a dream.", "شربت ثمانية أكواب. في المنام."], ["sleep", "Does sleep count as sport?", "هل يُحسب النوم رياضة؟"], ["grumpy", "Who asked them?", "ومن طلب رأيهما؟"], ["silly", "Write: one tea. A very big one.", "شاي واحد. كبير جدًا."]] },
    { at: "living", with: "minis", what: ["{him} and {her} argue over a film. The small ones copy it all.", "يختلف {him} و{her} على الفيلم، والصغيران يقلّدان كل حركة."], say: [
      ["lol", "That's exactly my voice!", "هذا صوتي تمامًا!"], ["shy", "Do I really do that with my hands?", "هل أحرّك يديّ هكذا حقًا؟"], ["wink", "Careful. They're learning.", "حذارِ، إنهما يتعلمان."], ["cool", "The small one agrees with me.", "الصغير يوافقني الرأي."]] },
    { at: "kitchen", night: true, with: "minis", what: ["Midnight. They're asleep in the fruit bowl, hand in hand.", "منتصف الليل. ناما في طبق الفاكهة، يدًا بيد."], say: [
      ["love", "It's clear who they learned that from.", "واضح ممن تعلّما ذلك."], ["sleep", "Shh. I'll carry the bowl.", "هدوءًا. سأحمل الطبق."], ["yum", "I only wanted an apple.", "كنت أريد تفاحة فقط."], ["star", "Tomorrow they learn to wash up.", "غدًا يتعلمان غسل الصحون."]] },
  ] },
  { id: "days", needs: ["days", "on"], title: ["{days} days to go", "قبل الزفاف بـ{days} يومًا"], scenes: [
    { at: "living", with: "calendar", note: ["{on}", "{on}"], what: ["{days} days to the wedding. {her} says that's plenty.", "بقي على الزفاف {days} يومًا. تقول {her} إن الوقت كثير."], say: [
      ["cool", "We only need three of them.", "تكفينا ثلاثة منها."], ["dizzy", "Is that with or without Fridays?", "مع أيام الجمعة أم من دونها؟"], ["shock", "I was counting in weeks!", "كنت أحسبها بالأسابيع!"], ["love", "That's too long. Why not today?", "هذا كثير. ولمَ لا يكون اليوم؟"]] },
    { at: "shop", with: "shoes", what: ["{him} needs one pair of shoes. This is the ninth shop.", "يحتاج {him} إلى حذاء واحد، وهذا هو المتجر التاسع."], say: [
      ["grumpy", "They're all black. What's to choose?", "كلها سوداء. ما الذي نختاره؟"], ["sleep", "I live in shop number six now.", "أسكن الآن في المتجر السادس."], ["please", "The first pair. Let's take the first pair.", "الأول. لنأخذ الحذاء الأول."], ["star", "These could dance by themselves.", "هذا الحذاء يرقص وحده."]] },
    { at: "house", with: "camel", what: ["A cousin has sent an idea for the wedding. It's a camel.", "أرسل أحد الأقارب فكرة للزفاف. إنها جمل."], say: [
      ["cool", "Put it down as a maybe.", "لنكتبه في خانة «ربما»."], ["look", "Does it have a suit?", "وهل عنده بدلة؟"], ["lol", "It can carry the presents.", "يمكنه أن يحمل الهدايا."], ["shock", "Why is it smiling at me?", "لماذا يبتسم لي؟"]] },
    { at: "park", night: true, with: "bench", what: ["Evening, one bench. Tomorrow there's one day less.", "مساء ومقعد واحد. وغدًا ينقص يوم."], say: [
      ["love", "I'd say yes on any of them.", "سأقول «نعم» في أي يوم منها."], ["dizzy", "What were we counting again?", "ماذا كنا نعدّ؟"], ["sleep", "Somebody wake me on the day.", "ليوقظني أحد يوم الزفاف."], ["strong", "We can do this. Even the shoes.", "نحن لها. حتى الحذاء."]] },
  ] },
  { id: "list", needs: ["left", "days"], title: ["{left} things left", "بقي {left} أمرًا"], scenes: [
    { at: "living", with: "list", note: ["{left}", "{left}"], what: ["The wedding list: {left} things left. And the pen is gone.", "قائمة الزفاف: بقي {left} أمرًا، واختفى القلم."], say: [
      ["cool", "Half of it is done. In my head.", "أنجزت نصفها. في رأسي."], ["strong", "One a day, from the day after tomorrow.", "أمر واحد كل يوم، بدءًا من بعد غد."], ["look", "What does number seven say?", "ماذا كُتب عند الرقم سبعة؟"], ["wink", "The pen was number one.", "القلم هو الأمر الأول."]] },
    { at: "car", with: "gift", what: ["You went out for one thing. You're coming back with four.", "خرجتما لشراء شيء واحد، وعدتما بأربعة."], say: [
      ["yum", "One of them is kebab. It was urgent.", "أحدها كباب. كان الأمر عاجلًا."], ["shy", "The lamp looked lonely.", "بدا المصباح وحيدًا."], ["dizzy", "So the list got longer?", "إذًا طالت القائمة؟"], ["cool", "That's called planning ahead.", "هذا اسمه بُعد نظر."]] },
    { at: "living", with: "list", note: ["{left}", "{left}"], what: ["{her} ticks something off. {him} cheers. Nobody knows what it was.", "تشطب {her} أمرًا، ويهتف {him}، ولا أحد يعرف ما هو."], say: [
      ["star", "Another one! Tick another one!", "أمر آخر! لنشطب أمرًا آخر!"], ["silly", "That was the shopping list.", "كانت هذه قائمة المشتريات."], ["cool", "Let the record show that I helped.", "للتاريخ: كانت لي يد في هذا."], ["love", "We're good at this.", "نحن فريق رائع."]] },
    { at: "hall", night: true, what: ["Late, at the door: \"We've forgotten something.\"", "عند الباب، في ساعة متأخرة: «نسينا شيئًا»."], say: [
      ["shock", "The list! Where is the list?", "القائمة! أين القائمة؟"], ["sleep", "It'll still be forgotten tomorrow.", "سيبقى منسيًا إلى الغد."], ["love", "Everything that matters is right here.", "كل ما يهم موجود هنا."], ["cool", "I'll remember it in the shower.", "سأتذكره وأنا أستحم."]] },
  ] },
  { id: "day", needs: ["on", "days"], title: ["{on}", "{on}"], scenes: [
    { at: "hall", with: "calendar", note: ["{on}", "{on}"], what: ["The big morning. {him} is ready. His shirt is inside out.", "صباح اليوم الكبير. {him} جاهز، وقميصه مقلوب."], say: [
      ["cool", "That's how they wear it in Paris.", "هكذا يلبسونه في باريس."], ["shock", "What time is it? No, don't tell me.", "كم الساعة؟ لا، لا أريد أن أعرف."], ["yum", "Has anybody had breakfast?", "هل تناول أحد الفطور؟"], ["love", "Today. It's really today.", "اليوم. إنه اليوم حقًا."]] },
    { at: "car", what: ["The car is covered in flowers. Nobody can find the door.", "السيارة مغطاة بالزهور، ولا أحد يجد الباب."], say: [
      ["silly", "I'll go in through the window.", "سأدخل من النافذة."], ["look", "Is this even our car?", "هل هذه سيارتنا أصلًا؟"], ["dizzy", "A bee. There's a bee in here.", "نحلة. هناك نحلة."], ["star", "Everybody honk!", "لتنطلق الأبواق!"]] },
    { at: "venue", with: "banner", note: ["{him} & {her}", "{him} و{her}"], what: ["{her} walks in, and the music stops. Someone stood on the cable.", "تدخل {her}، فتتوقف الموسيقى. داس أحدهم على السلك."], say: [
      ["lol", "It wasn't me. It was my uncle.", "لست أنا. إنه عمي."], ["love", "I heard music anyway.", "سمعت الموسيقى على أي حال."], ["cry", "These aren't tears. It's the flowers.", "هذه ليست دموعًا. إنها الزهور."], ["strong", "I'll sing until it's mended.", "سأغني حتى تعود."]] },
    { at: "venue", night: true, with: "banner", note: ["{him} & {her}", "{him} و{her}"], what: ["The last guest has left. One piece of cake, two forks.", "غادر آخر ضيف. بقيت قطعة كعك واحدة وشوكتان."], say: [
      ["yum", "I've waited for this all day.", "انتظرت هذه اللحظة طوال اليوم."], ["love", "The best day. Again tomorrow?", "أجمل يوم. هل نكرره غدًا؟"], ["sleep", "My shoes went home an hour ago.", "عاد حذائي إلى البيت قبل ساعة."], ["wink", "Let's share. Both forks are mine.", "لنتقاسمها. الشوكتان لي."]] },
  ] },
  { id: "flight", needs: ["to"], title: ["The way to {to}", "الطريق إلى {to}"], scenes: [
    { at: "airport", with: "board", note: ["{to}", "{to}"], what: ["{to}, gate 40. You two are at gate 2.", "{to}، البوابة 40. وأنتما عند البوابة 2."], say: [
      ["strong", "Run!", "هيا، ركضًا!"], ["cool", "They won't leave without us.", "لن يقلعوا من دوننا."], ["shy", "I only stopped for one coffee.", "توقفت لشراء قهوة واحدة فقط."], ["dizzy", "Which one of us has the passports?", "مع من منّا جوازا السفر؟"]] },
    { at: "plane", what: ["On the plane. One window, two of you.", "في الطائرة. نافذة واحدة، وأنتما اثنان."], say: [
      ["please", "Half the way each?", "نصف الطريق لكل منا؟"], ["sleep", "I can only sleep on a shoulder.", "لا أنام إلا على كتف."], ["look", "Is the wing supposed to do that?", "هل يهتز الجناح هكذا دائمًا؟"], ["yum", "I'm here for the little sandwiches.", "جئت من أجل الشطائر الصغيرة."]] },
    { at: "city", with: "board", note: ["{to}", "{to}"], what: ["{to} at last. {him} asks the way with his hands.", "{to} أخيرًا. يسأل {him} عن الطريق بالإشارة."], say: [
      ["cool", "That meant left. Or lunch.", "معناها: يسارًا. أو: الغداء."], ["lol", "I think we've just hired a donkey.", "أظن أننا استأجرنا حمارًا للتو."], ["star", "I know three words already!", "تعلّمت ثلاث كلمات!"], ["look", "That's the same fountain again.", "هذه هي النافورة نفسها مرة أخرى."]] },
    { at: "city", night: true, what: ["The first evening in {to}. Two chairs, and nobody calls.", "أول مساء في {to}. كرسيان، ولا أحد يتصل."], say: [
      ["love", "Let's stay. I'll learn to cook.", "لنبقَ هنا. سأتعلم الطبخ."], ["yum", "I've ordered. I don't know what.", "طلبت الطعام. لا أعرف ما هو."], ["wink", "Both phones go in the drawer.", "لنضع الهاتفين في الدرج."], ["sleep", "My feet have resigned.", "قدّمت قدماي استقالتهما."]] },
  ] },
  { id: "photo", needs: ["to"], title: ["One photo in {to}", "صورة واحدة في {to}"], scenes: [
    { at: "city", what: ["{to}. {her} wants one photo with nobody else in it.", "{to}. تريد {her} صورة واحدة لا يظهر فيها غيركما."], say: [
      ["cool", "We only have to wait for winter.", "يكفي أن ننتظر حتى الشتاء."], ["strong", "I'll ask the whole square to move.", "سأطلب من الساحة كلها أن تبتعد."], ["silly", "Let's wave until they go.", "لنلوّح لهم حتى يذهبوا."], ["star", "Now! Quick! Now!", "الآن! بسرعة! الآن!"]] },
    { at: "city", with: "cat", what: ["A cat walks into every single one.", "قطة تدخل في كل صورة."], say: [
      ["love", "She's the best thing in it.", "إنها أجمل ما في الصورة."], ["grumpy", "I was smiling in that one!", "كنت أبتسم في تلك الصورة!"], ["look", "Does she want to be paid?", "هل تريد أجرًا؟"], ["lol", "She knows her good side.", "إنها تعرف زاويتها الأجمل."]] },
    { at: "city", with: "phone", what: ["{him} sets the timer and runs. The phone takes the sky.", "يضبط {him} المؤقت ويركض، فيصوّر الهاتف السماء."], say: [
      ["cool", "It's a very good sky.", "إنها سماء جميلة جدًا."], ["shock", "Is that my elbow?", "هل هذا مرفقي؟"], ["wink", "The next one will be perfect.", "الصورة القادمة ستكون مثالية."], ["dizzy", "I've run eleven times now.", "ركضت إحدى عشرة مرة حتى الآن."]] },
    { at: "city", night: true, what: ["Somebody passing by takes it. Your eyes are closed.", "التقطها أحد المارة، وأعينكما مغمضة."], say: [
      ["love", "It's my favourite already.", "إنها صورتي المفضلة منذ الآن."], ["sleep", "That's what I really look like.", "هذا شكلي الحقيقي."], ["cool", "We're thinking.", "نحن نفكر."], ["star", "This one goes on the wall.", "هذه ستُعلّق على الجدار."]] },
  ] },
  { id: "home", needs: ["home"], title: ["A parcel for the house", "طرد إلى البيت"], scenes: [
    { at: "hall", with: "parcel", note: ["{home}", "{home}"], what: ["A parcel, from your list for the house: \"{home}\".", "وصل طرد من قائمة بيتكما: «{home}»."], say: [
      ["happy", "At last! Now it's a real home.", "أخيرًا! أصبح بيتًا حقيقيًا."], ["look", "Will it fit through the door?", "هل يتسع الباب لهذا؟"], ["cool", "I'll carry the receipt.", "سأحمل الوصل."], ["dizzy", "Did we order one, or eleven?", "هل طلبنا قطعة واحدة أم إحدى عشرة؟"]] },
    { at: "living", with: "parcel", note: ["{home}", "{home}"], what: ["Where does it go? {him} says here. {her} says there.", "أين مكانه؟ يقول {him}: هنا. وتقول {her}: هناك."], say: [
      ["cool", "In the middle. We walk around it.", "في الوسط، ونمشي حوله."], ["please", "Let's decide tomorrow, from a distance.", "لنقرر غدًا، من بعيد."], ["strong", "I've moved it nine times. It stays.", "نقلته تسع مرات. يكفي."], ["silly", "Or we move the house.", "أو ننقل البيت."]] },
    { at: "living", what: ["It has its place. You stand there and admire it for an hour.", "أخذ مكانه، ووقفتما تتأملانه ساعة كاملة."], say: [
      ["love", "Ours. All of it.", "إنه لنا. كله."], ["star", "I want everybody to see this!", "أريد أن يراه الجميع!"], ["shy", "Are we allowed to touch it?", "هل يُسمح لنا بلمسه؟"], ["sleep", "That's enough furniture for one life.", "يكفي هذا من الأثاث مدى الحياة."]] },
    { at: "hall", night: true, with: "parcel", note: ["{home}", "{home}"], what: ["The doorbell. The same thing again, this time as a present.", "جرس الباب. الشيء نفسه مرة أخرى، هدية هذه المرة."], say: [
      ["happy", "What a surprise! Thank you!", "يا لها من مفاجأة! شكرًا!"], ["wink", "Quick, hide the first one.", "بسرعة، لنخبئ الأول."], ["lol", "Now we have one each.", "أصبح لكل منا واحد."], ["cool", "I know what the neighbours are getting.", "أعرف ما سنهديه إلى الجيران."]] },
  ] },
  { id: "pack", needs: ["pack"], title: ["The forgotten thing", "الشيء المنسي"], scenes: [
    { at: "living", with: "suitcase", what: ["The suitcase is closed. {him} had to sit on it.", "أُغلقت الحقيبة أخيرًا، بعد أن جلس عليها {him}."], say: [
      ["strong", "Nothing else goes in. Nothing.", "لن يدخل فيها شيء آخر. لا شيء."], ["shy", "There's one more small thing.", "بقي شيء صغير واحد."], ["cool", "That's how professionals pack.", "هكذا يرتّب المحترفون حقائبهم."], ["shock", "Did something just crack?", "هل انكسر شيء للتو؟"]] },
    { at: "car", with: "sign", what: ["Halfway to the airport, somebody remembers: \"{pack}\".", "في منتصف الطريق إلى المطار يتذكر أحدكما: «{pack}»."], say: [
      ["shock", "On the table. I can see it now.", "على الطاولة. المشهد أمام عينيّ."], ["cool", "They must sell that there.", "لا بد أنه يُباع هناك."], ["look", "Whose half of the list was that?", "في أي نصف من القائمة كان ذلك؟"], ["love", "You're here. The rest can stay.", "يكفي أنك معي.", "يكفي أنكِ معي."]] },
    { at: "house", what: ["Back at the house. The key is in the suitcase.", "عدتما إلى البيت. والمفتاح في الحقيبة."], say: [
      ["dizzy", "That suitcase never opens again.", "تلك الحقيبة لن تُفتح مرة أخرى."], ["silly", "I'll try the window.", "سأجرّب النافذة."], ["grumpy", "I said so at the door.", "قلت ذلك عند الباب."], ["wink", "The neighbour has one. And questions.", "عند الجار نسخة. وأسئلة كثيرة."]] },
    { at: "airport", with: "suitcase", what: ["You make it. And in the side pocket: \"{pack}\".", "وصلتما في الوقت المناسب. وفي الجيب الجانبي: «{pack}»."], say: [
      ["lol", "It was with us all the way.", "كان معنا طوال الطريق."], ["shy", "We tell nobody.", "لن نخبر أحدًا."], ["cool", "That was a test. We passed.", "كان هذا اختبارًا، ونجحنا."], ["love", "Next time we only take each other.", "في المرة القادمة نكتفي ببعضنا."]] },
  ] },
  { id: "ten", needs: ["on"], title: ["Ten years later", "بعد عشر سنوات"], scenes: [
    { at: "living", with: "calendar", note: ["{ten}", "{ten}"], what: ["Ten years married. {him} remembers. At noon.", "عشر سنوات من الزواج. تذكّر {him} ذلك عند الظهر."], say: [
      ["cool", "I was building up the suspense.", "كنت أصنع بعض التشويق."], ["shock", "Ten? It feels like a week.", "عشر؟ كأنها أسبوع."], ["wink", "The present has been ready since nine.", "الهدية جاهزة منذ التاسعة."], ["grumpy", "I dropped hints for a month.", "بقيت ألمّح شهرًا كاملًا."]] },
    { at: "living", with: "photos", what: ["You look through the wedding photos.", "تتصفحان صور الزفاف."], say: [
      ["lol", "Who said that hair was a good idea?", "من قال إن تلك التسريحة فكرة جيدة؟"], ["love", "Nothing that matters has changed.", "لم يتغيّر شيء مهم."], ["look", "Who is that man? He's in all of them.", "من هذا الرجل؟ إنه في كل الصور."], ["yum", "I still think about that cake.", "ما زلت أفكر في تلك الكعكة."]] },
    { at: "living", with: "notes", what: ["{her} puts on the song from the first dance.", "تشغّل {her} أغنية الرقصة الأولى."], say: [
      ["strong", "My knees say no. I say yes.", "ركبتاي تقولان لا. وأنا أقول نعم."], ["dizzy", "One, two. What came after two?", "واحد، اثنان. ماذا كان بعدهما؟"], ["star", "Move the table!", "لنُبعد الطاولة!"], ["shy", "The neighbours are watching.", "الجيران ينظرون إلينا."]] },
    { at: "house", night: true, with: "tea", what: ["Late, in front of the house, with tea.", "آخر الليل، أمام البيت، مع الشاي."], say: [
      ["love", "Ten more of those, please.", "عشر أخرى مثلها من فضلك."], ["cool", "I knew it from the start.", "كنت أعلم ذلك منذ البداية."], ["sleep", "The tea is cold. I don't mind.", "برد الشاي، ولا بأس."], ["silly", "For the twentieth I need new shoes.", "أحتاج إلى حذاء جديد للعشرين."]] },
  ] },
  { id: "eggs", needs: [], title: ["The first breakfast", "الفطور الأول"], scenes: [
    { at: "kitchen", with: "pot", what: ["{her} wants tea. {him} wants to sleep. The cooker wants neither.", "تريد {her} الشاي، ويريد {him} النوم، والموقد لا يريد شيئًا."], say: [
      ["sleep", "Good morning. Wake me at ten.", "صباح الخير. موعدنا في العاشرة."], ["strong", "I make the best eggs in this street.", "أعدّ أفضل بيض في هذا الشارع."], ["look", "Where do we keep the spoons?", "أين نضع الملاعق؟"], ["yum", "I can smell toast. Is it ours?", "أشم رائحة خبز. هل هو لنا؟"]] },
    { at: "kitchen", with: "smoke", what: ["The eggs are ready. As round as a plate, and as hard.", "البيض جاهز. مستدير كالطبق، وصلب مثله."], say: [
      ["cool", "That's just how I like them.", "هكذا أحبه تمامًا."], ["silly", "We could hang it on the wall.", "يمكننا تعليقه على الجدار."], ["shy", "The pan did it.", "المقلاة هي السبب."], ["love", "I'll eat it. Slowly.", "سآكله. ببطء."]] },
    { at: "table", with: "tea", what: ["How do you take your tea? {him} and {her} answer at once.", "كيف تشربان الشاي؟ أجاب {him} و{her} في اللحظة نفسها."], say: [
      ["shock", "Without sugar? Is that allowed?", "من دون سكر؟ هل هذا مسموح؟"], ["yum", "Four spoons. It's a small glass.", "أربع ملاعق. فالكوب صغير."], ["wink", "Two teapots. Problem solved.", "إبريقان، وانتهت المشكلة."], ["grumpy", "We've talked about this.", "تحدثنا في هذا من قبل."]] },
    { at: "bakery", with: "bread", what: ["Nine o'clock. The neighbours are in the bread queue too.", "التاسعة صباحًا. الجيران أيضًا في طابور الخبز."], say: [
      ["cool", "We've eaten. This is for later.", "تناولنا الفطور. هذا لوقت لاحق."], ["lol", "They've burned theirs too.", "احترق فطورهم أيضًا."], ["star", "This is our tradition now!", "هذه عادتنا من الآن!"], ["love", "The best breakfast of my life.", "أجمل فطور في حياتي."]] },
  ] },
];

// ------------------------------------------------------------------ filling the gaps
const cut = (x: string, n: number) => { const t = x.trim().replace(/[«»"{}]/g, "").replace(/\s+/g, " "); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
const isDay = (x: unknown): x is Day => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x));
const plusTen = (day: Day): Day => { const d = parseDay(day); d.setUTCFullYear(d.getUTCFullYear() + 10); return d.toISOString().slice(0, 10); };
const spell = (day: Day, lang: Lang, year = false) => dateFormat(lang === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", { day: "numeric", month: "long", ...(year && { year: "numeric" }), timeZone: "UTC" }).format(parseDay(day));

function fill(text: string, f: Facts, lang: Lang): string {
  const gap: Record<string, string> = {
    him: cut(f.him, 16), her: cut(f.her, 16), days: String(f.days ?? ""), left: String(f.left ?? ""), to: cut(f.to ?? "", 22), home: cut(f.home ?? "", 26), pack: cut(f.pack ?? "", 26),
    on: f.on ? spell(f.on, lang) : "", ten: f.on ? spell(plusTen(f.on), lang, true) : "",
  };
  return countWords(text.replace(/\{(\w+)\}/g, (all, k: string) => gap[k] ?? all), lang);
}
const both = (x: readonly [string, string], f: Facts): readonly [string, string] => [fill(x[0], f, "en"), fill(x[1], f, "ar")];

/** What a story was begun with, read back. Anything missing or strange, or a story this Life doesn't know, gives null. */
export function oursOf(about: Strip["about"]): Story | null {
  const o = about && OURS.find((x) => x.id === about.s), v = about?.v;
  if (!o || !v || typeof v !== "object") return null;
  const word = (k: string) => (typeof v[k] === "string" && (v[k] as string).trim() ? (v[k] as string) : undefined), num = (k: string) => (Number.isInteger(v[k]) ? (v[k] as number) : undefined);
  const him = word("him"), her = word("her");
  if (!him || !her) return null;
  const f: Facts = { him, her, days: num("days"), left: num("left"), on: isDay(v.on) ? v.on : undefined, to: word("to"), home: word("home"), pack: word("pack") };
  if (o.needs.some((k) => f[k] === undefined)) return null;
  const scene = (x: Scene): Scene => ({ ...x, what: both(x.what, f), ...(x.note && { note: both(x.note, f) }) });
  return { title: both(o.title, f), scenes: o.scenes.map(scene) as unknown as Story["scenes"] };
}

// ------------------------------------------------------------------ which one comes next
/** Things for the suitcase that nobody minds in a story: no papers, nothing for the wash bag, no underwear. */
const FUN = new Set(["tech", "other"]);
/** What the two phones know right now that a story could be about. */
export function factsOf(s: { couple: Couple | null; members: readonly Member[]; things: readonly Thing[] }, left: number, today: Day): Facts | null {
  const name = (role: Member["role"]) => s.members.find((m) => m.role === role)?.name.trim();
  const him = name("groom"), her = name("bride");
  if (!him || !her) return null;
  const on = isDay(s.couple?.wedding_on) ? s.couple.wedding_on : undefined, days = on ? daysBetween(today, on) : undefined, to = s.couple?.trip_to?.trim();
  // What is still to come first, so a story is about something that's on their minds.
  const pick = (list: Thing["list"], ok: (t: Thing) => boolean) => { const all = s.things.filter((t) => t.list === list && t.title.trim() && ok(t)); return (all.find((t) => !t.done_at) ?? all[0])?.title.trim(); };
  const home = pick("home", () => true), pack = pick("pack", (t) => FUN.has(t.kind ?? "other"));
  return { him, her, ...(on && { on }), ...(days !== undefined && days >= 2 && { days }), ...(days !== undefined && days >= 2 && left >= 2 && { left }), ...(to && { to }), ...(home && { home }), ...(pack && { pack }) };
}
/** In this order what is most about them comes first, with one that needs nothing in between. */
const ORDER = ["days", "flight", "met", "home", "day", "minis", "photo", "list", "eggs", "pack", "ten"];
/** The next story about the two: one they haven't had, or else the one longest ago. With what it needs written down. */
export function nextOurs(f: Facts | null, strips: readonly Pick<Strip, "about" | "created_at">[]): NonNullable<Strip["about"]> | null {
  if (!f) return null;
  const can = ORDER.map((id) => OURS.find((o) => o.id === id)!).filter((o) => o.needs.every((k) => f[k] !== undefined));
  const when = (id: string) => strips.reduce((a, x) => (x.about?.s === id && x.created_at > a ? x.created_at : a), "");
  const o = [...can].sort((a, b) => when(a.id).localeCompare(when(b.id)))[0];
  return o ? { s: o.id, v: { him: cut(f.him, 16), her: cut(f.her, 16), ...Object.fromEntries(o.needs.map((k) => [k, typeof f[k] === "string" && k !== "on" ? cut(f[k] as string, 40) : f[k]])) } } : null;
}
