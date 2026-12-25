import { shuffled } from "./games/types";
import type { Lang } from "./types";

/**
 * "Say it for me": the stories. Each has four scenes, and each scene four ready lines that fit in either mouth and
 * after anything the other one may have been made to say. Loaded with the game, never with the rest of Life.
 * A line goes out by its number, so the order here never changes: new stories go at the end.
 */
export type Place = "kitchen" | "living" | "bakery" | "hall" | "bedroom" | "car" | "field" | "house" | "venue" | "shop" | "table" | "park" | "airport" | "beach" | "plane" | "city";
export type Prop = "plate" | "crumbs" | "cakes" | "fridge" | "clothes" | "gift" | "guests" | "sign" | "sheep" | "fuel" | "spider" | "sofa" | "sofas" | "boxes" | "chair" | "smoke" | "pot" | "dish" | "kebab" | "notes" | "mic" | "alarm" | "bench" | "bread" | "photos" | "shoes" | "suitcase" | "phone" | "sun" | "tea" | "candles" | "tv" | "cat" | "rain" | "cards" | "plant" | "wilted" | "calendar" | "list" | "minis" | "camel" | "banner" | "board" | "parcel";
/** The face that suits it, the English, the Arabic, and the Arabic said to a woman where it differs. */
export type Ready = readonly [face: string, en: string, ar: string, toHer?: string];
export type Scene = { at: Place; night?: true; with?: Prop; /** What is written on it: a date, a place, their names. */ note?: readonly [en: string, ar: string]; what: readonly [en: string, ar: string]; say: readonly [Ready, Ready, Ready, Ready] };
export type Story = { title: readonly [en: string, ar: string]; scenes: readonly [Scene, Scene, Scene, Scene] };

export const STORIES: readonly Story[] = [
  { title: ["The cake is gone", "اختفت الكعكة"], scenes: [
    { at: "kitchen", with: "plate", what: ["An empty plate. There was cake on it.", "طبق فارغ. كانت عليه كعكة."], say: [
      ["shy", "I was only smelling it.", "كنت أشمّها فقط."], ["cool", "It was like that when I came in.", "كان الطبق هكذا عندما دخلت."], ["shock", "There was cake?", "وهل كانت هناك كعكة؟"], ["wink", "Let's say it was the cat.", "لنقل إنها القطة."]] },
    { at: "living", with: "crumbs", what: ["Crumbs on the sofa. A whole trail of them.", "فتات على الأريكة، بل طريق كامل من الفتات."], say: [
      ["cool", "That's decoration.", "هذه زينة."], ["sleep", "I'll clean tomorrow. Always tomorrow.", "سأنظف غدًا. دائمًا غدًا."], ["please", "My love for you is bigger than this sofa.", "حبي لك أكبر من هذه الأريكة."], ["silly", "Follow it, if you can.", "اتبع الفتات إن استطعت.", "اتبعي الفتات إن استطعتِ."]] },
    { at: "bakery", with: "cakes", what: ["The bakery. One cake is left.", "المخبز. بقيت كعكة واحدة."], say: [
      ["star", "We need two. I mean one. I mean two.", "نحتاج إلى اثنتين. أقصد واحدة. أقصد اثنتين."], ["yum", "I'll hold it on the way home.", "سأحملها أنا في الطريق."], ["shock", "Hide it before anyone sees.", "لنخبئها قبل أن يراها أحد."], ["please", "Is there a wedding discount?", "هل من خصم للعرسان؟"]] },
    { at: "kitchen", night: true, with: "fridge", what: ["Midnight. The fridge is open, and there you both are.", "منتصف الليل. الثلاجة مفتوحة، وأنتما أمامها."], say: [
      ["cool", "I came for water.", "جئت لأشرب الماء."], ["love", "After you.", "تفضل أولًا.", "تفضلي أولًا."], ["wink", "None of this ever happened.", "لم يحدث شيء من هذا."], ["yum", "We need two spoons.", "نحتاج إلى ملعقتين."]] },
  ] },
  { title: ["Just five minutes", "خمس دقائق فقط"], scenes: [
    { at: "hall", what: ["The taxi is outside. You leave in five minutes.", "السيارة في الخارج، والخروج بعد خمس دقائق."], say: [
      ["silly", "Which five minutes?", "أي خمس دقائق؟"], ["shy", "I only need shoes. And clothes. And a shower.", "ينقصني الحذاء فقط. والملابس. والاستحمام."], ["cool", "Time is a matter of opinion.", "الوقت مسألة رأي."], ["grumpy", "I've been at this door for an hour.", "أقف عند هذا الباب منذ ساعة."]] },
    { at: "bedroom", with: "clothes", what: ["Forty minutes later. The wardrobe is on the floor.", "بعد أربعين دقيقة، صارت الخزانة على الأرض."], say: [
      ["cry", "I have nothing to wear.", "ليس عندي ما ألبسه."], ["look", "This one, or the same one in blue?", "هذا، أم هذا نفسه بالأزرق؟"], ["cool", "It isn't a mess, it's a system.", "هذه ليست فوضى، هذا نظام."], ["please", "Say that I look good. Quickly.", "قل إن شكلي جميل، بسرعة.", "قولي إن شكلي جميل، بسرعة."]] },
    { at: "car", with: "gift", what: ["On the road at last. Something was forgotten.", "على الطريق أخيرًا، لكن شيئًا ما نُسي."], say: [
      ["shock", "The present!", "الهدية!"], ["dizzy", "The iron is on. I think. No. Yes.", "المكواة تعمل. أظن. لا. بل نعم."], ["silly", "The address.", "العنوان."], ["shy", "Don't look at me like that.", "لا تنظر إليّ هكذا.", "لا تنظري إليّ هكذا."]] },
    { at: "venue", night: true, with: "guests", what: ["You arrive. Everyone else is leaving.", "وصلتما، والجميع يغادر."], say: [
      ["cool", "We're early for the next one.", "وصلنا مبكرًا إلى الحفلة القادمة."], ["yum", "Is there any food left?", "هل بقي طعام؟"], ["grumpy", "It was the traffic. Only the traffic.", "السبب هو الزحام، والزحام فقط."], ["wink", "Smile. We were here all evening.", "لنبتسم. نحن هنا منذ بداية الحفلة."]] },
  ] },
  { title: ["We don't need a map", "لا نحتاج إلى خريطة"], scenes: [
    { at: "car", with: "sign", what: ["A fork in the road. The map says left.", "مفترق طرق. الخريطة تقول: يسارًا."], say: [
      ["cool", "The map is wrong.", "الخريطة مخطئة."], ["star", "I know a shortcut.", "أعرف طريقًا مختصرًا."], ["look", "My left or your left?", "يساري أم يسارك؟"], ["please", "Let's ask someone. Please.", "لنسأل أحدًا، أرجوك."]] },
    { at: "field", with: "sheep", what: ["An hour later. Sheep everywhere.", "بعد ساعة، أغنام في كل مكان."], say: [
      ["cool", "We're very close.", "نحن قريبان جدًا."], ["look", "I've seen that sheep before.", "رأيت هذا الخروف من قبل."], ["yum", "I see dinner.", "أرى العشاء."], ["strong", "This isn't lost, this is exploring.", "هذا ليس ضياعًا، هذا استكشاف."]] },
    { at: "car", night: true, with: "fuel", what: ["It's dark, and the fuel light is on.", "حلّ الليل، وأضاءت إشارة الوقود."], say: [
      ["cool", "It does fifty more kilometres like that.", "تكفي لخمسين كيلومترًا أخرى."], ["grumpy", "I said so ten times.", "قلت ذلك عشر مرات."], ["silly", "We live here now.", "سنعيش هنا من الآن."], ["love", "At least the stars are lovely.", "النجوم جميلة على الأقل."]] },
    { at: "house", night: true, what: ["Home at last. It was ten minutes away.", "البيت أخيرًا. كان على بعد عشر دقائق."], say: [
      ["cool", "Exactly as I planned.", "تمامًا كما خططت."], ["cry", "Never again. Until Friday.", "لن أكررها أبدًا. حتى يوم الجمعة."], ["lol", "I'm telling everyone.", "سأخبر الجميع."], ["love", "The best trip of my life.", "أجمل رحلة في حياتي."]] },
  ] },
  { title: ["The spider", "العنكبوت"], scenes: [
    { at: "living", with: "spider", what: ["A spider on the wall. It's looking at you both.", "عنكبوت على الجدار، ينظر إليكما."], say: [
      ["wink", "It's all yours.", "أتركه لك."], ["shock", "Nobody move.", "لا حركة."], ["dizzy", "It's as big as my head.", "إنه بحجم رأسي."], ["shy", "It was here before us.", "كان هنا قبلنا."]] },
    { at: "living", with: "sofa", what: ["You're both standing on the sofa now.", "أنتما الآن فوق الأريكة."], say: [
      ["cool", "I'm here for the view.", "أنا هنا من أجل المنظر."], ["please", "Let's hold hands. For your sake, not mine.", "لنمسك الأيدي. من أجلك، لا من أجلي."], ["cry", "I'm calling my mother.", "سأتصل بأمي."], ["strong", "I'll have a word with it.", "سأتفاوض معه."]] },
    { at: "living", what: ["It's gone. That's worse.", "اختفى. وهذا أسوأ."], say: [
      ["sad", "We have to move house.", "علينا الانتقال إلى بيت آخر."], ["shock", "I can feel it on my back.", "أشعر به على ظهري."], ["wink", "Look inside your shoe.", "انظر داخل حذائك.", "انظري داخل حذائك."], ["dizzy", "Sleep? Who said anything about sleep?", "النوم؟ ومن ذكر النوم؟"]] },
    { at: "bedroom", night: true, what: ["In the night, something touches a foot.", "في الليل، شيء ما يلمس إحدى الأقدام."], say: [
      ["shy", "That was me. Sorry.", "هذا أنا، عذرًا."], ["cry", "Goodbye, world.", "وداعًا أيها العالم."], ["cool", "I was never afraid.", "لم أخف لحظة واحدة."], ["sleep", "It can have the blanket.", "ليأخذ البطانية كلها."]] },
  ] },
  { title: ["Furniture day", "يوم الأثاث"], scenes: [
    { at: "shop", with: "sofas", what: ["The shop has four hundred sofas.", "في المتجر أربعمئة أريكة."], say: [
      ["dizzy", "The first one was the best.", "الأولى كانت الأجمل."], ["sleep", "I'll wait here. On this one.", "سأنتظر هنا، على هذه."], ["look", "Do you have the same colour, but different?", "هل يوجد اللون نفسه، ولكن مختلفًا؟"], ["shock", "How much? And without the sofa?", "كم السعر؟ ومن دون الأريكة؟"]] },
    { at: "living", with: "boxes", what: ["It came in boxes. The instructions have no words.", "وصل في صناديق، وورقة التعليمات بلا كلمات."], say: [
      ["strong", "I don't need the paper.", "لا أحتاج إلى الورقة."], ["look", "What is this screw for?", "لأي شيء هذا البرغي؟"], ["cool", "The lifting is yours, the advice is mine.", "عليك الحمل، وعليّ النصائح."], ["sleep", "Let's just sit on the boxes.", "لنجلس على الصناديق فحسب."]] },
    { at: "living", with: "chair", what: ["The chair is ready. It has three legs.", "اكتمل الكرسي، وله ثلاث أرجل."], say: [
      ["cool", "That's the modern style.", "هذا هو الطراز الحديث."], ["wink", "The first try is yours.", "التجربة الأولى لك."], ["silly", "Nobody is going to count.", "لن يعدّها أحد."], ["cry", "I was so happy an hour ago.", "كانت سعادتي كبيرة قبل ساعة."]] },
    { at: "living", with: "sofa", what: ["Guests are coming in ten minutes.", "الضيوف بعد عشر دقائق."], say: [
      ["cool", "We eat on the floor. It's a tradition.", "سنأكل على الأرض. إنها عادة قديمة."], ["shock", "Lights off. We're not home.", "لنطفئ الضوء. نحن لسنا هنا."], ["strong", "Everything into the bedroom!", "كل شيء إلى غرفة النوم!"], ["wink", "They can bring their own chairs.", "ليحضروا كراسيهم معهم."]] },
  ] },
  { title: ["The first dinner", "العشاء الأول"], scenes: [
    { at: "kitchen", with: "pot", what: ["You're cooking together. The pot makes a noise.", "تطبخان معًا، والقدر يصدر صوتًا غريبًا."], say: [
      ["look", "That's normal. I think.", "هذا طبيعي على ما أظن."], ["grumpy", "My mother does it another way.", "أمي تعدّه بطريقة أخرى."], ["star", "More salt. Always more salt.", "المزيد من الملح. دائمًا المزيد."], ["shy", "I read the recipe. Half of it.", "قرأت الوصفة. نصفها."]] },
    { at: "kitchen", with: "smoke", what: ["There's smoke. It smells of victory, or of rice.", "دخان. رائحة نصر، أو رائحة رز."], say: [
      ["cool", "Now it's grilled.", "أصبح مشويًّا الآن."], ["shock", "The window! The door! The neighbours!", "النافذة! الباب! الجيران!"], ["yum", "The black part is the best part.", "الجزء الأسود هو الألذ."], ["shy", "I only looked away for an hour.", "لم أغب عنه سوى ساعة."]] },
    { at: "table", with: "dish", what: ["You both taste it. A long silence.", "تذوّقتما الطعام. صمت طويل."], say: [
      ["shy", "It's an interesting taste.", "طعم مثير للاهتمام."], ["cool", "I'm full already.", "أشعر بالشبع."], ["silly", "It needs one thing: another dinner.", "ينقصه شيء واحد: عشاء آخر."], ["love", "I'd eat this every day. Please, no.", "يمكنني أكله كل يوم. أرجوك، لا."]] },
    { at: "hall", night: true, with: "kebab", what: ["The doorbell. The kebab is here.", "جرس الباب. وصل الكباب."], say: [
      ["silly", "What a coincidence!", "يا لها من مصادفة!"], ["wink", "I ordered it before we started.", "طلبته قبل أن نبدأ الطبخ."], ["love", "I love you. I'm talking to the kebab.", "أحبك. كلامي موجّه إلى الكباب."], ["cool", "We tell nobody.", "لن نخبر أحدًا."]] },
  ] },
  { title: ["The first dance", "الرقصة الأولى"], scenes: [
    { at: "venue", with: "notes", what: ["The first dance. Everyone is filming.", "الرقصة الأولى، والجميع يصوّر."], say: [
      ["dizzy", "One, two, three. What comes after three?", "واحد، اثنان، ثلاثة. ماذا بعد الثلاثة؟"], ["shy", "Just sway. Nobody will notice.", "لنتمايل فقط، ولن يلاحظ أحد."], ["cool", "I practised this with a broom.", "تدربت على هذا مع المكنسة."], ["shock", "My legs have left the party.", "غادرت ساقاي الحفلة."]] },
    { at: "venue", with: "notes", what: ["The music changes. Now it's very fast.", "تغيّرت الموسيقى، وأصبحت سريعة جدًا."], say: [
      ["star", "This is my song!", "هذه أغنيتي!"], ["dizzy", "I need a chair and some water.", "أحتاج إلى كرسي وماء."], ["lol", "Neither of us knows the steps. Go!", "لا أحد منا يعرف الخطوات. هيا!"], ["yum", "Look, the cake. Let's dance that way.", "هناك الكعكة. لنرقص نحوها."]] },
    { at: "venue", with: "mic", what: ["An uncle takes the microphone.", "أحد الأعمام يمسك الميكروفون."], say: [
      ["look", "Is he your uncle or mine?", "هل هو عمي أم عمك؟"], ["shock", "Somebody take it from him.", "ليأخذه منه أحد."], ["cry", "I'm going to cry. Because of the sound.", "سأبكي. بسبب الصوت."], ["sleep", "This will take two hours.", "سيستمر هذا ساعتين."]] },
    { at: "car", night: true, with: "shoes", what: ["In the car. The shoes are off.", "في السيارة، وقد خُلعت الأحذية."], say: [
      ["love", "Are we really married?", "هل تزوجنا حقًا؟"], ["cry", "I didn't eat a thing.", "لم آكل شيئًا."], ["star", "Again! From the beginning!", "مرة أخرى، من البداية!"], ["sleep", "I'm not walking one more step.", "لن أمشي خطوة أخرى."]] },
  ] },
  { title: ["Tomorrow we run", "غدًا نبدأ الجري"], scenes: [
    { at: "bedroom", with: "alarm", what: ["Five in the morning. Both alarms ring.", "الخامسة صباحًا، ويرن المنبهان معًا."], say: [
      ["sleep", "Five more minutes.", "خمس دقائق أخرى."], ["strong", "Today we start running!", "اليوم نبدأ الجري!"], ["grumpy", "Whose idea was this?", "من صاحب هذه الفكرة؟"], ["dizzy", "I'm awake. My eyes aren't.", "استيقظت. عيناي لم تستيقظا."]] },
    { at: "park", with: "bench", what: ["The park. You've been running for one minute.", "الحديقة، بعد دقيقة واحدة من الجري."], say: [
      ["cool", "Is that enough for a photo?", "هل تكفي هذه لصورة؟"], ["cry", "I can't feel my legs.", "لا أشعر بساقيّ."], ["star", "I'll race you to that tree.", "لنتسابق إلى تلك الشجرة."], ["love", "A bench. What a beautiful bench.", "مقعد. ما أجمله من مقعد!"]] },
    { at: "bakery", with: "bread", what: ["Across the road, someone sells hot samoon.", "في الجهة المقابلة، مخبز يبيع الصمون الحار."], say: [
      ["yum", "Sport makes me hungry.", "الرياضة تثير الجوع."], ["star", "We've earned it.", "نحن نستحقه."], ["strong", "No. We're strong. All right, two.", "لا، لن نضعف. حسنًا، اثنان فقط."], ["cool", "With cheese. For our health.", "مع الجبن، من أجل الصحة."]] },
    { at: "bedroom", with: "shoes", what: ["Eight o'clock. You're both back in bed.", "الثامنة صباحًا، وقد عدتما إلى السرير."], say: [
      ["sleep", "Same time tomorrow.", "غدًا في الموعد نفسه."], ["cool", "My watch is proud of me.", "ساعتي فخورة بي."], ["wink", "Let's say that we ran all the way.", "لنقل إننا ركضنا طوال الطريق."], ["lol", "That counts for the whole week.", "هذا يكفي للأسبوع كله."]] },
  ] },
  { title: ["The family is here", "وصلت العائلة"], scenes: [
    { at: "hall", with: "guests", what: ["The whole family is at the door. Nobody called.", "العائلة كلها عند الباب، ولم يتصل أحد."], say: [
      ["dizzy", "How many are they? Let's count again.", "كم عددهم؟ لنعدّ مرة أخرى."], ["grumpy", "You knew. I can see it in your face.", "كنت تعلم. وجهك يقول ذلك.", "كنتِ تعلمين. وجهك يقول ذلك."], ["happy", "Welcome! Help.", "أهلًا وسهلًا! النجدة."], ["wink", "I'll be in the shower for three hours.", "سأستحم ثلاث ساعات."]] },
    { at: "kitchen", with: "tea", what: ["One tea glass, and eleven guests.", "كوب شاي واحد، وأحد عشر ضيفًا."], say: [
      ["cool", "They can take turns.", "ليشربوا بالدور."], ["star", "Tea in soup bowls. Very modern.", "الشاي في أطباق الحساء. فكرة حديثة."], ["wink", "I'll go and buy glasses. Back on Monday.", "سأشتري الأكواب، وأعود يوم الاثنين."], ["silly", "Let's say we gave up tea.", "لنقل إننا تركنا الشاي."]] },
    { at: "living", with: "photos", what: ["They brought your baby photos.", "أحضروا معهم صور طفولتكما."], say: [
      ["shy", "That isn't me.", "لست أنا في هذه الصورة."], ["shock", "Who cut that hair?", "من قصّ هذا الشعر؟"], ["love", "I want a copy of that one.", "أريد نسخة من هذه الصورة."], ["lol", "What happened after that?", "وماذا حدث بعد ذلك؟"]] },
    { at: "hall", night: true, with: "shoes", what: ["Midnight. They've been saying goodbye for an hour.", "منتصف الليل. يودّعونكما منذ ساعة."], say: [
      ["happy", "Stay a little longer!", "ابقوا قليلًا بعد!"], ["shock", "Nobody say \"stay\". Nobody.", "لا أحد يقول «ابقوا». لا أحد."], ["love", "I love them. Is the door locked?", "أحبهم كثيرًا. هل الباب مقفل؟"], ["sleep", "I'm asleep. This is a recording.", "أنا في نوم عميق. هذا تسجيل."]] },
  ] },
  { title: ["Four kilos too many", "أربعة كيلوغرامات زائدة"], scenes: [
    { at: "airport", with: "suitcase", what: ["The honeymoon. The suitcase is four kilos too heavy.", "شهر العسل. الحقيبة أثقل من المسموح بأربعة كيلوغرامات."], say: [
      ["cool", "All of that is yours.", "كل ما فيها لك."], ["strong", "I can wear six shirts at once.", "يمكنني لبس ستة قمصان معًا."], ["grumpy", "The tea stays in. That's final.", "الشاي لن يخرج منها. انتهى الكلام."], ["wink", "Let's smile at the man.", "لنبتسم للموظف."]] },
    { at: "beach", with: "phone", what: ["The beach. Work is calling.", "الشاطئ. والعمل يتصل."], say: [
      ["shy", "One message. The very last one.", "رسالة واحدة، وهي الأخيرة."], ["grumpy", "That phone is going into the sea.", "سيذهب هذا الهاتف إلى البحر."], ["cool", "This is my office now.", "هذا مكتبي من الآن."], ["silly", "Say that a fish took it.", "لنقل إن سمكة أخذته."]] },
    { at: "beach", with: "sun", what: ["You both fell asleep in the sun.", "نمتما تحت الشمس."], say: [
      ["shock", "Am I red? I only accept no.", "هل احمرّ وجهي؟ لا أقبل إلا «لا»."], ["love", "I'm a tomato in love.", "أنا طماطم عاشقة."], ["dizzy", "The cream? It's in the suitcase. At home.", "المرهم؟ في الحقيبة. في البيت."], ["cool", "It was worth it.", "كان الأمر يستحق."]] },
    { at: "beach", night: true, with: "suitcase", what: ["The last evening. Nobody wants to pack.", "المساء الأخير، ولا أحد يريد ترتيب الحقيبة."], say: [
      ["wink", "Let's miss the plane.", "لنفوّت الطائرة."], ["yum", "I'll miss the breakfast most.", "سأشتاق إلى الفطور أكثر من أي شيء."], ["love", "Next year, same beach, same us.", "العام القادم: الشاطئ نفسه، ونحن أنفسنا."], ["silly", "I'm taking some sand home.", "سآخذ بعض الرمل معي."]] },
  ] },
  { title: ["The lights went out", "انقطعت الكهرباء"], scenes: [
    { at: "living", night: true, with: "candles", what: ["The lights go out in the middle of the film.", "انقطعت الكهرباء في منتصف الفيلم."], say: [
      ["shock", "But who did it? I need to know!", "ومن الفاعل؟ يجب أن أعرف!"], ["cool", "I know the ending. I'll act it out.", "أعرف النهاية. سأمثّلها الآن."], ["love", "How romantic. And how hot.", "ما أجمل هذه الأجواء، وما أشدّ الحر!"], ["wink", "Now nobody sees who takes the last biscuit.", "الآن لن يرى أحد من أخذ آخر قطعة."]] },
    { at: "kitchen", night: true, with: "fridge", what: ["Everything in the fridge is going to melt.", "كل ما في الثلاجة سيذوب."], say: [
      ["star", "Ice cream first. It's an emergency.", "المثلجات أولًا. هذه حالة طارئة."], ["strong", "I'll save them all, one by one.", "سأنقذها كلها، واحدة واحدة."], ["yum", "Tonight's dinner: everything.", "عشاء الليلة: كل شيء."], ["shy", "Its light was broken before this, too.", "كان ضوؤها معطلًا قبل ذلك أيضًا."]] },
    { at: "house", night: true, what: ["The whole street is dark, and everyone is outside.", "الشارع كله مظلم، والجميع في الخارج."], say: [
      ["look", "Is it only us, or everybody?", "هل انقطعت عندنا فقط، أم عند الجميع؟"], ["happy", "Let's make tea for the whole street.", "لنُعدّ الشاي للشارع كله."], ["love", "You can see every star tonight.", "كل النجوم واضحة الليلة."], ["grumpy", "Their generator is louder than ours.", "مولّدتهم أعلى صوتًا من مولّدتنا."]] },
    { at: "living", with: "tv", what: ["It's back, and so is the film. From the beginning.", "عادت الكهرباء، وعاد الفيلم من بدايته."], say: [
      ["sleep", "I'll sleep until the ending.", "سأنام حتى النهاية."], ["cry", "The candles were nicer.", "كانت الشموع أجمل."], ["star", "Again! From the very first minute!", "من جديد! من الدقيقة الأولى!"], ["wink", "Shall we turn the lights off ourselves?", "هل نطفئ الأنوار بأنفسنا؟"]] },
  ] },
  { title: ["The cat who stayed", "القطة التي بقيت"], scenes: [
    { at: "hall", with: "cat", what: ["A cat at the door. It walks in as if it lives here.", "قطة عند الباب، تدخل كأنه بيتها."], say: [
      ["love", "It chose us.", "لقد اختارتنا."], ["grumpy", "One night. Only one.", "ليلة واحدة. واحدة فقط."], ["look", "Why does it look at me like my mother?", "لماذا تنظر إليّ مثل أمي؟"], ["happy", "Come in! Does it drink tea?", "أهلًا بها! هل تشرب الشاي؟"]] },
    { at: "living", with: "cat", what: ["It took the best seat. Nobody dares to move it.", "أخذت أفضل مكان، ولا أحد يجرؤ على إبعادها."], say: [
      ["cool", "I like the floor better anyway.", "أفضّل الأرض على أي حال."], ["shy", "I asked nicely. It closed its eyes.", "طلبت منها بلطف، فأغمضت عينيها."], ["strong", "Tomorrow I'll be strict. Tomorrow.", "غدًا سأتعامل معها بحزم. غدًا."], ["love", "Look at those tiny paws!", "ما أجمل هذه المخالب الصغيرة!"]] },
    { at: "kitchen", with: "plate", what: ["The fish was here a minute ago.", "كانت السمكة هنا قبل دقيقة."], say: [
      ["shock", "That was our dinner!", "كانت هذه عشاءنا!"], ["wink", "This time it really was the cat.", "هذه المرة كانت القطة حقًا."], ["cool", "It left us the lemon.", "تركت لنا الليمون."], ["dizzy", "It eats more than the two of us.", "تأكل أكثر منا معًا."]] },
    { at: "bedroom", night: true, with: "cat", what: ["Three in one bed. The cat has the middle.", "ثلاثة في سرير واحد، والقطة في الوسط."], say: [
      ["sleep", "I have ten centimetres. It's enough.", "عندي عشرة سنتيمترات، وهي تكفي."], ["love", "All right. It stays.", "حسنًا، ستبقى معنا."], ["grumpy", "It snores louder than you.", "شخيرها أعلى من شخيرك."], ["please", "What shall we call it?", "ماذا نسمّيها؟"]] },
  ] },
  { title: ["A picnic in the rain", "نزهة في المطر"], scenes: [
    { at: "park", with: "bench", what: ["A picnic. The sky is blue from end to end.", "نزهة، والسماء صافية تمامًا."], say: [
      ["star", "Nothing can go wrong today.", "لن يفسد هذا اليوم شيء."], ["yum", "Let's eat. We've been here four minutes.", "لنأكل. نحن هنا منذ أربع دقائق."], ["look", "Is that cloud looking at us?", "هل تنظر إلينا تلك الغيمة؟"], ["sleep", "I'll nap until the food is ready.", "سأغفو حتى يجهز الطعام."]] },
    { at: "park", with: "rain", what: ["It rains. Only on the two of you.", "هطل المطر، عليكما وحدكما."], say: [
      ["shock", "Save the bread!", "أنقذ الخبز!", "أنقذي الخبز!"], ["cool", "They say it's good for the skin.", "يقولون إنه مفيد للبشرة."], ["lol", "Run! No, the other way!", "لنركض! لا، من الجهة الأخرى!"], ["love", "Let's dance in it.", "لنرقص تحت المطر."]] },
    { at: "car", with: "rain", what: ["In the car. Wet clothes and wet sandwiches.", "في السيارة. ملابس مبللة وشطائر مبللة."], say: [
      ["yum", "Sandwich soup. A new recipe.", "حساء الشطائر. وصفة جديدة."], ["grumpy", "The phone said sunny.", "قال الهاتف إن الجو مشمس."], ["dizzy", "My shoes are swimming.", "حذائي يسبح."], ["happy", "The best picnic so far.", "أجمل نزهة حتى الآن."]] },
    { at: "house", what: ["You reach home. The sun comes out at once.", "وصلتما إلى البيت، فأشرقت الشمس فورًا."], say: [
      ["grumpy", "It did that on purpose.", "فعلت ذلك عمدًا."], ["strong", "Back to the park. Right now.", "لنعد إلى الحديقة حالًا."], ["wink", "The living room floor is a park too.", "أرض غرفة الجلوس حديقة أيضًا."], ["sleep", "Next year, perhaps.", "ربما في العام القادم."]] },
  ] },
  { title: ["The guest list", "قائمة المدعوين"], scenes: [
    { at: "table", with: "cards", what: ["The guest list. The hall holds two hundred.", "قائمة المدعوين. القاعة تتسع لمئتين."], say: [
      ["dizzy", "My side alone is three hundred.", "أقاربي وحدهم ثلاثمئة."], ["cool", "Let's invite nobody. More cake for us.", "لن ندعو أحدًا، وتبقى الكعكة لنا."], ["look", "Who is \"the friend of the friend\"?", "من هو «صديق الصديق»؟"], ["strong", "Give me that pen.", "أعطني القلم.", "أعطيني القلم."]] },
    { at: "living", with: "phone", what: ["An aunt is calling. She has a few more names.", "العمة تتصل، ومعها بضعة أسماء أخرى."], say: [
      ["shy", "Let's say that the line is bad.", "لنقل إن الاتصال ضعيف."], ["happy", "Of course, dear aunt! All of them!", "بكل سرور يا عمتي! كلهم!"], ["cry", "\"A few\" means forty.", "«بضعة أسماء» تعني أربعين."], ["sleep", "Say that I've been asleep since Monday.", "لنقل إنني في نوم عميق منذ يوم الاثنين."]] },
    { at: "table", with: "cards", what: ["Who sits where? Nobody can sit next to anybody.", "من يجلس بجانب من؟ لا أحد يناسب أحدًا."], say: [
      ["star", "One very, very long table.", "طاولة واحدة طويلة جدًا."], ["wink", "Let's leave it to luck.", "لنترك الأمر للقرعة."], ["grumpy", "This is harder than any exam.", "هذا أصعب من أي امتحان."], ["cool", "We sit near the food. The rest is detail.", "نجلس نحن قرب الطعام، والباقي تفاصيل."]] },
    { at: "venue", night: true, with: "guests", what: ["The day itself. A man hugs you both. Who is he?", "يوم الزفاف. رجل يعانقكما. من هو؟"], say: [
      ["happy", "So good to see you, uncle!", "سعدنا برؤيتك يا عم!"], ["look", "He's from your side.", "إنه من جهتك."], ["lol", "I have never seen him in my life.", "لم أره في حياتي."], ["love", "Whoever he is, he dances well.", "أيًّا كان، فهو يجيد الرقص."]] },
  ] },
  { title: ["The remote control", "جهاز التحكم"], scenes: [
    { at: "living", with: "tv", what: ["One television, and two who know what's best.", "تلفاز واحد، واثنان يعرفان ما هو الأفضل."], say: [
      ["please", "Only this episode. It's the last one.", "هذه الحلقة فقط. إنها الأخيرة."], ["grumpy", "The match won't wait.", "المباراة لا تنتظر."], ["cool", "Whoever holds it decides.", "القرار لمن يمسك الجهاز."], ["wink", "Look, a spider! Thank you for the remote.", "هناك عنكبوت! وشكرًا على الجهاز."]] },
    { at: "living", with: "sofa", what: ["The remote is gone. The sofa ate it.", "اختفى الجهاز. ابتلعته الأريكة."], say: [
      ["strong", "I'm going in.", "سأدخل للبحث عنه."], ["look", "I found three coins and a biscuit.", "وجدت ثلاث قطع نقدية وبسكويتة."], ["shy", "I may be sitting on it.", "ربما أجلس فوقه."], ["star", "We could talk to each other instead!", "يمكننا أن نتحدث بدلًا من ذلك!"]] },
    { at: "living", with: "tv", what: ["You agree on a film. Choosing took an hour.", "اتفقتما على فيلم، بعد ساعة من الاختيار."], say: [
      ["sleep", "The list was the film.", "كانت القائمة هي الفيلم."], ["happy", "This one. We've only seen it six times.", "هذا. لم نشاهده سوى ست مرات."], ["dizzy", "What was the first one called?", "ما اسم الفيلم الأول؟"], ["yum", "The popcorn is already finished.", "انتهى الفشار."]] },
    { at: "living", night: true, with: "sofa", what: ["You're both asleep. The film is watching you.", "نمتما، والفيلم يشاهدكما."], say: [
      ["sleep", "I'm not asleep. I'm listening.", "لم أنم. أنا أستمع."], ["cool", "What an ending. Who won?", "يا لها من نهاية! من فاز؟"], ["love", "Don't move. This is perfect.", "لا تتحرك. كل شيء مثالي.", "لا تتحركي. كل شيء مثالي."], ["grumpy", "Who turned it off?", "من أطفأ التلفاز؟"]] },
  ] },
  { title: ["Photo day", "يوم التصوير"], scenes: [
    { at: "park", what: ["The photographer says: just be natural.", "يقول المصوّر: تصرّفا بشكل طبيعي."], say: [
      ["dizzy", "What do I usually do with my hands?", "ماذا أفعل بيديّ عادة؟"], ["cool", "This is my good side. So is the other.", "هذا جانبي الأجمل. والآخر أيضًا."], ["shy", "I blinked. And I blinked again.", "أغمضت عينيّ. ومرة أخرى."], ["lol", "Don't make me laugh.", "لا تُضحكني.", "لا تُضحكيني."]] },
    { at: "beach", what: ["Now he wants a jump. On three.", "والآن يريد قفزة، عند الرقم ثلاثة."], say: [
      ["star", "One, two, four!", "واحد، اثنان، أربعة!"], ["cry", "My back. My poor back.", "ظهري. يا لظهري المسكين."], ["strong", "Higher than that palm tree!", "أعلى من تلك النخلة!"], ["silly", "I did jump. Inside.", "لقد قفزت. في داخلي."]] },
    { at: "field", with: "sheep", what: ["The perfect picture. A sheep walks into it.", "الصورة المثالية، ثم دخلها خروف."], say: [
      ["love", "Let it stay. It looks better than us.", "ليبقَ فيها. شكله أجمل منا."], ["grumpy", "Who invited that one?", "من دعا هذا؟"], ["wink", "Now it's a family picture.", "أصبحت الآن صورة عائلية."], ["shock", "It's eating the flowers!", "إنه يأكل الورد!"]] },
    { at: "living", with: "photos", what: ["Six hundred photos. You may choose one.", "ستمئة صورة، ولكما اختيار واحدة."], say: [
      ["happy", "This one. We're both laughing.", "هذه. نضحك فيها معًا."], ["look", "This one. My hair behaved.", "هذه. شعري فيها مرتب."], ["yum", "The one with the sandwich.", "صورة الشطيرة."], ["dizzy", "All of them, on every wall.", "كلها، وعلى كل الجدران."]] },
  ] },
  { title: ["The surprise", "المفاجأة"], scenes: [
    { at: "bakery", with: "cakes", what: ["A cake for a friend's birthday. It's a secret.", "كعكة لعيد ميلاد صديق، والأمر سر."], say: [
      ["shy", "I've told only five people.", "أخبرت خمسة أشخاص فقط."], ["strong", "I won't say a word.", "لن أقول كلمة واحدة."], ["yum", "Somebody has to test it.", "يجب أن يجرّبها أحد."], ["look", "Is it today or tomorrow?", "هل هو اليوم أم غدًا؟"]] },
    { at: "living", night: true, with: "guests", what: ["Lights off. Everyone hides and holds their breath.", "الأنوار مطفأة، والجميع يختبئ ويحبس أنفاسه."], say: [
      ["shock", "Who is standing on my foot?", "من يقف على قدمي؟"], ["lol", "I'm going to laugh. I can feel it.", "سأضحك. أشعر بذلك."], ["sleep", "It's so nice and dark in here.", "ما أجمل هذا الظلام للنوم."], ["dizzy", "I need to sneeze.", "سأعطس الآن."]] },
    { at: "hall", night: true, what: ["The door opens, and all shout. It's the neighbour.", "يُفتح الباب، ويهتف الجميع. إنه الجار."], say: [
      ["happy", "Happy birthday anyway!", "عيد ميلاد سعيد على أي حال!"], ["shy", "Come in. We have cake.", "تفضل بالدخول. عندنا كعكة."], ["shock", "Nobody was ever this surprised.", "لم يتفاجأ أحد هكذا من قبل."], ["cool", "That was only the rehearsal.", "كانت هذه تجربة فقط."]] },
    { at: "kitchen", night: true, with: "plate", what: ["The friend arrives. The cake is finished.", "وصل الصديق، وانتهت الكعكة."], say: [
      ["silly", "Surprise! It was delicious.", "مفاجأة! كانت لذيذة."], ["wink", "Ask the neighbour about it.", "الجار يعرف الجواب."], ["love", "We kept the candle for you.", "احتفظنا لك بالشمعة."], ["star", "Kebab with a candle in it!", "كباب، وفوقه شمعة!"]] },
  ] },
  { title: ["The plant", "النبتة"], scenes: [
    { at: "living", with: "plant", what: ["A present: one plant. It needs water and love.", "هدية: نبتة واحدة تحتاج إلى الماء والحب."], say: [
      ["love", "Its name is Captain.", "سأسمّيها «القبطان»."], ["strong", "This one will live.", "هذه ستعيش."], ["look", "Does it like music?", "هل تحب الموسيقى؟"], ["cool", "The water is yours, the love is mine.", "عليك الماء، وعليّ الحب."]] },
    { at: "living", with: "wilted", what: ["A week later. It's looking at the floor.", "بعد أسبوع، صارت تنظر إلى الأرض."], say: [
      ["shy", "I watered it. Last month, I think.", "سقيتها. في الشهر الماضي على ما أظن."], ["wink", "It's only thinking.", "إنها تفكر فحسب."], ["shock", "We both watered it? Every day?", "كلانا سقاها؟ كل يوم؟"], ["cry", "It was so young.", "كانت في أول عمرها."]] },
    { at: "shop", with: "plant", what: ["At the shop: \"Do you have one just like it?\"", "في المتجر: «هل عندكم واحدة مثلها؟»"], say: [
      ["shy", "Nobody will notice.", "لن يلاحظ أحد."], ["cool", "A little greener, please. We're experts.", "أكثر خضرة من فضلكم. نحن خبراء."], ["look", "And one made of plastic?", "وهل توجد واحدة من البلاستيك؟"], ["strong", "This time there will be a timetable.", "هذه المرة سنضع جدولًا للسقي."]] },
    { at: "living", with: "plant", what: ["An aunt comes to visit: \"How it has grown!\"", "زارتكما العمة وقالت: «كم كبرت!»"], say: [
      ["happy", "It's all the love.", "كل هذا بفضل الحب."], ["shy", "We talk to it every day.", "نتحدث إليها كل يوم."], ["lol", "Don't look at me. Don't look at me.", "سأضحك إن التقت أعيننا."], ["wink", "Another glass of tea, dear aunt?", "كوب شاي آخر يا عمتي؟"]] },
  ] },
  { title: ["The driving lesson", "درس القيادة"], scenes: [
    { at: "car", what: ["A driving lesson. The engine is still off.", "درس في القيادة. والمحرك ما زال مطفأً."], say: [
      ["dizzy", "Which one is the brake?", "أين المكابح؟"], ["strong", "Born to drive.", "القيادة في دمي."], ["please", "Slowly. More slowly. Stop.", "ببطء. أبطأ. توقف.", "ببطء. أبطأ. توقفي."], ["cool", "I'll say it only once. An hour long.", "سأقولها مرة واحدة، تستمر ساعة."]] },
    { at: "car", with: "sign", what: ["A roundabout. This is the fifth time round.", "دوّار. وهذه هي الدورة الخامسة حوله."], say: [
      ["look", "I know that shop from somewhere.", "رأيت هذا المتجر من قبل."], ["dizzy", "There were exits?", "وهل كانت هناك مخارج؟"], ["happy", "It's a nice place to live.", "إنه مكان جميل للعيش."], ["grumpy", "The next one. No, the one after.", "المخرج القادم. لا، الذي بعده."]] },
    { at: "car", with: "guests", what: ["Time to park. The whole street gives advice.", "حان وقت الوقوف، والشارع كله يقدّم النصائح."], say: [
      ["shock", "One at a time, please!", "واحدًا واحدًا من فضلكم!"], ["cool", "There's room for a lorry in here.", "المكان يتسع لشاحنة."], ["cry", "Let's leave it here and walk.", "لنتركها هنا ونذهب سيرًا."], ["star", "Perfect! Only a metre from the kerb.", "ممتاز! متر واحد فقط عن الرصيف."]] },
    { at: "house", what: ["Home again. The car has one new scratch.", "عدتما إلى البيت، وفي السيارة خدش جديد."], say: [
      ["shy", "It was always there.", "كان موجودًا من قبل."], ["wink", "Now we'll always find it in a car park.", "الآن سنعرفها بين كل السيارات."], ["love", "We're both fine. That's what counts.", "المهم أننا بخير."], ["lol", "The bin started it.", "سلة المهملات هي التي بدأت."]] },
  ] },
  { title: ["The missing ring", "الخاتم المفقود"], scenes: [
    { at: "bedroom", with: "clothes", what: ["A ring is missing. It isn't anywhere.", "ضاع خاتم، ولا أثر له في أي مكان."], say: [
      ["shock", "Nobody tells my mother.", "لا أحد يخبر أمي."], ["dizzy", "It was here. Or there. Or yesterday.", "كان هنا. أو هناك. أو أمس."], ["strong", "Nobody leaves this house.", "لن يغادر أحد هذا البيت."], ["shy", "What ring?", "أي خاتم؟"]] },
    { at: "living", with: "sofa", what: ["Every cushion is on the floor.", "كل الوسائد على الأرض الآن."], say: [
      ["look", "I found your other sock.", "وجدت جوربك الآخر."], ["yum", "Popcorn! From last year.", "فشار! من العام الماضي."], ["cry", "The rubbish! Who took it out?", "القمامة! من أخرجها؟"], ["grumpy", "It's always in the last place. Start there.", "يكون دائمًا في آخر مكان. لنبدأ به."]] },
    { at: "kitchen", with: "tea", what: ["A break for tea, and for thinking.", "استراحة لشرب الشاي وللتفكير."], say: [
      ["sleep", "I think best with my eyes closed.", "أفكر أفضل وعيناي مغمضتان."], ["look", "Let's go over yesterday again.", "لنراجع ما حدث أمس."], ["shy", "There's something I should say.", "عندي شيء يجب أن أقوله."], ["love", "A ring made of paper is enough for me.", "يكفيني خاتم من ورق."]] },
    { at: "hall", what: ["It was on a finger the whole time.", "كان في الإصبع طوال الوقت."], say: [
      ["lol", "Whose finger?", "إصبع من؟"], ["shy", "We never speak of this again.", "لن نتحدث عن هذا أبدًا."], ["cool", "I knew. I wanted the house tidied.", "كنت أعلم. أردت ترتيب البيت."], ["love", "It never wanted to leave.", "لم يرغب في المغادرة."]] },
  ] },
];

export const titleOf = (x: Story, lang: Lang): string => x.title[lang === "ar" ? 1 : 0];
export const whatOf = (x: Scene, lang: Lang): string => x.what[lang === "ar" ? 1 : 0];
/** A ready line as it's said, to her or to him. */
export const readyText = (r: Ready, lang: Lang, toHer: boolean): string => (lang === "en" ? r[1] : toHer ? r[3] ?? r[2] : r[2]);

/** They go round ten at a time, so a story once read stays the same story when more are added. */
const HEAP = 10;
/** The same story on both phones, and none again until all of them have been round. */
export function storyFor(couple: string, n: number): Story {
  let seed = 29;
  for (const ch of couple) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  const heaps = STORIES.length / HEAP, turn = Math.floor(n / HEAP), from = (turn % heaps) * HEAP;
  return shuffled(STORIES.slice(from, from + HEAP), seed + Math.floor(turn / heaps))[n % HEAP];
}
