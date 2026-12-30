/* Badalak: medicine names in a phone call (27 Dec 2026).
   The phone line's speech service writes a medicine's name the way it sounds («سيري طارق» for C-Retard). This file knows the names of
   medicines sold in Egypt and says which one was probably meant. It runs on the user's phone; nothing is sent from here.
   Rules: what was heard is never changed, only marked; a name that is only near is shown as «not confirmed»; the place is asked to confirm
   every name the user did not ask for; a dose, a strength or a number is never read or guessed. This is not medical advice.
   Names (mednames.json): Egyptian Drug Authority, non-prescription list of 5 Jan 2026, and the open list
   karem505/egyptian-drug-database (CC0, June 2026). Newer products are missing. */
(function () {
'use strict';
const MED_BLOCK = 'اتلانتا اتلانتيك ارسنال اريكسون استقال اسرائيليين اسطوانات افلاطون اكتساب اكتسب اكتفيت اكسترا اكسسوارات الابتكار الاثقال الادرينالين الاربعون الارجل الارجواني الاستبيان الاسترالي الاستراليه الاستراليين الاستعانه الاسرائيليون الاسفار الاصابات الاطلنطي الاعترافات الاعدامات الاقتراع الاقدام الاقليميين الاكاديميات الاكاديميين الاكرم الالتزام الامثال الامريكيون الانتداب الانتر الانتقالي الانجلو الانجليز الانذار الانطلاق الانظار الانفاس الانفس الاوربيين الاوسكار الاوكرانيين البابطين البارزين الباستيل الباطل الباطن البرازيل البرنس البروستات البروستاتا البستاني البطانه البطل البطن البطين البلاتين البلجيكي البلطيق البنطال البوتاسيوم الترجي التعبيرات التعريفات التعليقات التقرب التكاليف التكفيري التماثيل التماس التناسلي التنين التونسيين الثلاثون الثلثين الجانبان الجانبين الجرانيت الجنوبيين الحاصلين الحاضرين الحكومتين الدارسين الدستوري الدلافين الرئتين الرافدين الرافضين الراقص الراقصين الربان الرباني الربانيه الرجال الرجل الرستن الرسومات الرقص الروبيان الروتين الزعفران الزمر السابقتين السالكين السباقات الستينات الستينيات السلاطين السلبيات السلطاني السلطتين السلفيون السلفيين السيبراني السيستاني السيليكون الصفاقسي الصليبيون الصليبيين الصوماليين الصيدلاني الضمانات الطبراني الطرفان الطيارين الطيبين الطيران الظلام العارفين العرفان العسقلاني الغصن الغلوتين الفئران الفارين الفاسق الفاطميين الفاعلين الفانيلا الفتيل الفرعون الفرعوني الفرعونيه الفرقان الفرن الفريقان الفريقين الفساتين الفلبين الفلبينيين الفلق الفلك الفوليك الفيلق الفينيل القاصرات القرابين القران القراني القرانيه القرن القرون القريبين القرين القسط القوميين القياسات القيروان الكاحل الكافيين الكالسيوم الكتريك الكتفين الكحل الكحول الكحولي الكحوليه الكربون الكرتوني الكرملين الكرنب الكفر الكفره الكفن الكلاسيكي الكلور الكوريتين الكوريين الكولاجين الكوليرا الكيبورد اللاتينيين المؤلفون المؤلفين المؤمنات المؤيدين الماريجوانا المارينز المالكين المباحثات المبذول المتعاونين المجالات المراجعين المرتب المرسلين المساحات المستعان المصاب المصابين المصاعب المضاعفات المطهر المطورين المعاكس المعالجين المعروفين المغنيسيوم المفاجات المقاولون المقاولين المقاومين المقص المقيمون المكثف المكيفات الملكيات الملكين الملوثات المناديل المنديل المنصف المنصوري الموسيقار المولودين المونديال الميادين الميزانيات الناديين النطرون النفسيين النفيس النيسابوري النيكوتين الهاربين الهولندي الهيدروجين امريكان امريكيين انتقال انتقل انعكاسات انعكست انفجار اوركسترا باربارا بارتفاع بارتون بارسال باركس باصابات باعتقال باكستان باكستاني بالابر بالاسواق بالاسود بالامتناع بالبر بالدوين بالدين بالزواج بالسم بالسماء بالسيد بالصيد بالصين بالعبور بالعكس بالفارسيه بالفرصه بالفيروس بالقصه بالكاس باللاتينيه بالمشي بالمواطن بالوثائق بالوطن بانتظام بانكس بتقول بتنظيم بثلاث برامج براميل براند براندت براندون برايتون بربري برجال برصيد برغبه برلين برمجه بروتون بروتين بروكس بروكسل بروكسي برونكس بريسلي بريطاني بريكس برينت بريندا برينس بساتين بساعتين بستان بسلوك بضمير بفريق بفيلم بقتال بلادنا بلجيكا بلدين بلسان بلفاست بلقيس بمزيد بميدان بنزين بورسعيد بوروندي بوريسوف بوسطن بوكيمون بولتون بوليفار بومدين بيدهم بينكم بينكما تبريد تبقين تبكين ترامب تردين تريبل تريدين تشعرون تعرفين تقارب تقصير تكسير تكفير تكلفه تكليف تلفون تمثال تمثيل تناقص ثانيتين ثلاثين جالسين جرانت جعلتنا جلستين جولتين جولدن جينفر حالتين حبتين حربنا داغستان دفاتر دلفين دلوقت دولفين ديناصور راقصات راندال راندولف رقصات روبرت روبيرت زلاتان زيارتك سانتوس سبيرز ستاند ستانلي سترات سترفع سترون ستريت ستريم ستزول ستعرف ستيفان ستيفانو ستيفاني ستيفن ستيفين سكينر سلطان سلطانا سلطانه سلوفينيا سندريلا سوليفان سيترك سيتعامل سيراليون سيفعلون سيلفر سيلفستر صابرين صالونات صفاقس طابقين طرطوس طرفين طريقتي طريقتين عسقلان غرانت غريفين غلطان غولدن فارسل فاسدين فالكون فالوقت فايرفوكس فراغات فرانس فرصتي فروست فريند فسيكون فلبيني فلدينا فلوريدا فلوريس فليست فليكس فليكن فورست فوركس فورمان فورمولا فوستر فولكس فونسيكا فيروسات فيرونيكا فيلسوف فيلكس فيليكس فينيكس قادمون قادمين قدمين قرطاج قرنين قسطره قضبان قلنسوه قمصان كابتن كاتالونيا كارتون كارولاينا كارولين كارولينا كاستر كاسترو كاليفورنيا كثيرات كريستال كسفير كلارنس كلاسيكو كلثوم كلوريد كليوباترا كولورادو لاريجاني لاصابات لاعتقال لافكار لاكتب لانعدام لانقاص لايستطيعون لباريس لتامين لتبين لساعتين لسرطان لعصابات لفتره لفيروس لقرون للابتكار للجنرال للطرفين للفيروسات للقران للميدان لوموند ليبرالي ليبراليه ليقدم لينكس لينوكس مارفن مارلين ماستر ماكلين ماونتن متالق متهور مجالس مرفقه مساعدين مستعار مضايقات مطران معلقين مقصوره مقيمين مكارم مكافات مكتوب مكسور مكسوره مكسيكيه ملبورن منقول مونتانا مونتيرو مونيتور ميركل ميكسيكو نبتون نترات نستعين نظيفين نقصت نقطتين نورتون هانتر هرمون هوفمان هيوستن هيوستون وتتكلم وتثبت وتسببت وتكثر وتكلم وكثرت وكسرت ونستون ويسترن ويكيليكس يتركون يثبتون يحاربون يرقصون يسافرون يسيطرون يقطنون يكبرون يكسبون يلتمس يناقشون ينتقص ينضمون بيسالك بيتقال نادي متوفرا بيت انف سطرين ثاني صمم فاتوره يسالك هيسالك بتسال لقيت ينادي يعطيك عافيه وصفه اصوات انادي نداء';
// ---------- medicine names: sound keys, matching, tags (27 Dec 2026, trial) ----------
// Never changes what was heard: it only adds a tag beside it. A dose, a strength or a number is never read, guessed or written here.
const MED = (() => {
  const LET = { A: 'a', B: 'bi', C: 'si', D: 'di', E: 'i', F: 'if', G: 'gi', H: 'itS', I: 'i', J: 'gi', K: 'ki', L: 'il', M: 'im', N: 'in', O: 'u', P: 'bi', Q: 'ku', R: 'ar', S: 'is', T: 'ti', U: 'u', V: 'fi', W: 'u', X: 'iks', Y: 'ui', Z: 'zid' };
  const squeeze = s => s.replace(/(.)\1+/g, '$1');
  const enWord = w => {
    w = w.toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return '';
    if (w.length === 1) return LET[w.toUpperCase()];
    if (w.length <= 4 && !/[aeiouy]/.test(w)) return w.toUpperCase().split('').map(c => LET[c]).join('');
    w = w.replace(/^x/, 'z').replace(/ph/g, 'f').replace(/tion/g, 'Sun').replace(/sch|sh/g, 'S').replace(/tch/g, 'S').replace(/ch/g, 'k').replace(/th/g, 't').replace(/ck/g, 'k').replace(/cc(?=[eiy])/g, 'ks').replace(/qu/g, 'ku').replace(/q/g, 'k')
      .replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/x/g, 'ks').replace(/j/g, 'g').replace(/gh/g, 'g').replace(/v/g, 'f').replace(/p/g, 'b').replace(/w/g, 'u')
      .replace(/([^aeiouy])e$/, '$1').replace(/ou|oo|oe|eu/g, 'u').replace(/ee|ea|ei|ie|ey/g, 'i').replace(/ai|ay/g, 'i').replace(/au|aw/g, 'u').replace(/y|e/g, 'i').replace(/o/g, 'u');
    return squeeze(w);
  };
  const AR = { 'ب': 'b', 'پ': 'b', 'ت': 't', 'ط': 't', 'ث': 's', 'س': 's', 'ص': 's', 'ج': 'g', 'چ': 'g', 'ح': 'h', 'ه': 'h', 'خ': 'x', 'د': 'd', 'ض': 'd', 'ذ': 'z', 'ز': 'z', 'ظ': 'z', 'ر': 'r', 'ش': 'S', 'غ': 'g', 'ف': 'f', 'ڤ': 'f', 'ق': 'k', 'ك': 'k', 'ک': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n', 'و': 'u', 'ؤ': 'u', 'ي': 'i', 'ی': 'i', 'ى': 'i', 'ئ': 'i', 'ا': 'a', 'أ': 'a', 'آ': 'a', 'إ': 'i', 'ع': '', 'ء': '', 'ة': 'a' };
  const strip = s => String(s || '').replace(/[\u064B-\u0652\u0640\u200e\u200f]/g, '');
  const arWord = w => squeeze(strip(w).replace(/^أو|^او(?=[^اوي])/, 'و').replace(/^إي|^اي(?=[^اوي])/, 'ي').split('').map(c => c in AR ? AR[c] : '').join(''));
  const wordKey = w => /[A-Za-z]/.test(w) ? (/[ء-ي]/.test(w) ? '' : w.split(/[-']/).map(enWord).join('')) : arWord(w);
  const VOW = c => c === 'a' || c === 'i' || c === 'u';
  const PAIR = {}; [['s', 'z', .3], ['s', 't', .6], ['s', 'S', .5], ['z', 'd', .6], ['t', 'd', .4], ['k', 'g', .5], ['k', 'x', .4], ['g', 'x', .6], ['h', 'x', .5], ['b', 'f', .6], ['b', 'm', .7], ['m', 'n', .4], ['l', 'r', .7], ['l', 'n', .7], ['g', 'S', .6], ['z', 'S', .6]].forEach(([a, b, c]) => { PAIR[a + b] = PAIR[b + a] = c; });
  const STOP = 'tdkgb'; // the last sound of a word on a phone line: t, d, k, g, b are easily taken one for another
  const sub = (a, b, end) => a === b ? 0 : VOW(a) && VOW(b) ? .25 : VOW(a) || VOW(b) ? 1.2 : Math.min(end && STOP.includes(a) && STOP.includes(b) ? .5 : 1, PAIR[a + b] || 1);
  const gap = c => VOW(c) ? .3 : c === 'h' ? .5 : .9;
  const dist = (a, b, max, strict) => {
    let p = [0]; for (let j = 0; j < b.length; j++) p.push(p[j] + gap(b[j]));
    for (let i = 0; i < a.length; i++) {
      const q = [p[0] + gap(a[i])]; let lo = q[0];
      for (let j = 0; j < b.length; j++) { const v = Math.min(p[j] + (strict && a[i] !== b[j] && VOW(a[i]) && VOW(b[j]) ? (a[i] === 'u' || b[j] === 'u' ? 2 : .5) : sub(a[i], b[j], i === a.length - 1 && j === b.length - 1)), p[j + 1] + gap(a[i]), q[j] + gap(b[j])); q.push(v); if (v < lo) lo = v; }
      if (lo > max) return 99; p = q;
    }
    return p[b.length];
  };
  // everyday words of a call: never the start of a medicine name by themselves
  const DAY = new Set(('اريد نريد احتاج نحتاج اود ابحث ارغب من فضلكم ايوه ايوا اه اها لا لاء تمام اوكي اوك ماشي طيب خلاص حاضر الو اهلا اتفضل اتفضلي مساء صباح الخير النور السلام عليكم وعليكم مع سلامه الف سلامه يا فندم فندم حضرتك باشا استاذ استاذه دكتور دكتوره دكتورة باشمهندس مدام شكرا العفو عفوا من فضلك سمحت لو ممكن معلش ثواني ثانيه لحظه دقيقه دقايق دقائق ساعه ساعات نص ربع تلت يوم بكره النهارده الليله حالا دلوقتي بعد قبل خلال هو هي هم احنا انا انت انتي انتم ده دي دول اللي الي ان انه انها كان كانت هيبقي هيكون يبقي تبقي في فيه فيها عن علي عليه عليها من منه منها الي ليه ليها له لها لي لك لنا عند عندي عندنا عنده عندها عندك بتاع بتاعه بتاعك بتاعنا موجود موجوده متاح متاحه متوفر متوفره خلصان خلصت ناقص مفيش مافيش مش لسه برضه برضو كمان بس كده كدا يعني طبعا اكيد ان شاء الله الحمد لله ربنا يخليك تحت امرك امر تاني تانيه حاجه حاجات غيره غير اي ايه مين فين امتي ليه ازاي كام بكام سعر سعره سعرها السعر تمن ثمن تمنه حساب الحساب بالتوصيل توصيل التوصيل دليفري الدليفري المندوب مندوب مجاني ببلاش شامل جنيه جنيها قرش مصري علبه علبتين العلبه علب شريط شريطين الشريط حبايه حبه حبوب قرص اقراص كبسول كبسولات كبسوله شراب مرهم كريم جل نقط قطره بخاخ حقنه حقن امبول لبوس فوار اكياس كيس تركيز تركيزه جرام مللي ملي مجم مل وحده لتر دوا الدوا دواء الدواء علاج العلاج ادويه نوع نوعه النوع بديل بديله البديل ماركه شركه الشركه مستورد محلي مصريه الماني فرنساوي اسم اسمه اسمها الاسم باسم عنوان العنوان شارع عماره الدور شقه رقم التليفون تليفون موبايل الموبايل واتساب روشته الروشته صيدليه الصيدليه صيدلي مستشفي عياده طلب الطلب اوردر الاوردر واحد واحده اتنين تلاته اربعه خمسه سته سبعه تمانيه تسعه عشره عشرين تلاتين اربعين خمسين ستين سبعين تمانين تسعين ميه ميتين الف صفر كبير كبيره صغير صغيره كويس كويسه احسن افضل اقوي اضعف زي نفس نفسه ماده الماده الفعاله فيتامين الفيتامين عايز عايزه عاوز محتاج محتاجه ابعت ابعته ابعتها هبعت هبعته هبعتلك هيوصل يوصل توصل اوصل هيجي ييجي تيجي هيجيلك قول قولي اقول قلت بيقول عارف عارفه فاهم فاهمه سامع سامعك معايا معاك معاه معانا اسال هسال اسالك استني خليك دور هدور ادور هشوف اشوف شوف شفت حضرتكم انتو الناس ولا او بيه بيها به بها ب ل و ف ك ه حوالي تقريبا مثلا يومين يوميا مره مرتين مرات الاكل الفطار الغدا العشا النوم للكبار للاطفال اطفال كبار سن الضغط ضغط السكر سكر حساسيه حامل برد البرد كحه الكحه صداع الصداع مغص وجع سخونيه حراره المعده الضهر تاني اول الاول اخر الاخر جاي جايه راجع هنا هناك جنب قدام فوق تحت كل كله كلها بعض شويه شوي كتير قليل فرع الفرع كاش فيزا فوري الدفع ادفع يدفع عربي انجليزي اسبوع شهر سنه متر صح صحيح مظبوط بالظبط غلط لازم ضروري شخص صاحب صاحبه موبايلي عميل العميل الحضور خدمه خدمتك اساعدك اساعد نورتنا شرفتنا اتشرفنا كلمني كلمه اتصل هتصل يتصل بتتصل استاذه انسه مكان المكان محل سؤال اجابه موافق موافقه يناسب مناسب وصل خد خده ياخد تاخد اخد هاخد ناخد حط يحط لحضرتك بحضرتك وحضرتك اطلب اطلبه طلبت مطلوب ليكي ليك جدا اوي قوي خالص بعت وصلت جديد جديده قديم حاليا الايام دي السوق سوق الموضوع باقي الباقي عدد كميه تحب تحبي احب نحب اجيب اجيبه اجيبلك نجيب جبت جاب يجيب صلاحيه تاريخ انتاج الثلاجه تلاجه عايزين مضاد حيوي مسكن خافض مقوي مكمل غذائي منتج المنتج بودره بخاخه غسول معجون الشراب الحقن الكريم المرهم اشرف محمد احمد محمود مصطفي ساره منه الشريف شريف اسلام كريم خالد عمر علي حسن حسين ابراهيم يوسف مريم فاطمه سمير هاني وليد طارق صديق صديقي').split(/\s+/));
  const norm = w => strip(w).replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^ء-يA-Za-z0-9]/g, '');
  const day = w => { const n = norm(w); if (!n || /^[0-9]+$/.test(n)) return true; if (/[A-Za-z]/.test(n)) return /^(ok|yes|no|hello|sir|the|and|it|is|a|for|you|pounds?|mg|ml|gm?|cm|box|pack|strip|price|name|its|we|have|available|delivery|minutes?|with|thank|thanks|please)$/i.test(n);
    if (DAY.has(n)) return true; for (const p of ['و', 'ف', 'ب', 'ل', 'ك', 'ال', 'وال', 'بال', 'لل', 'هال', 'فال']) if (n.length > p.length + 2 && n.startsWith(p) && (DAY.has(n.slice(p.length)) || DAY.has('ال' + n.slice(p.length)))) return true;
    return n.length > 4 && /(ها|هم|كم|نا|ني|ك|ه|ين|ات|وا)$/.test(n) && DAY.has(n.replace(/(ها|هم|كم|نا|ني|ك|ه|ين|ات|وا)$/, '')); };
  // other Arabic words that sound like some name on the list: only a word like «اسمه» before them makes them a name
  const BLK = new Set((typeof MED_BLOCK === 'string' ? MED_BLOCK : '').split(' '));
  // words that say what a box is like, not what it is called: «العلبة الأصلية», «الشريط المستورد». Right after such a word they are never a medicine's name;
  // after «اسمه» the name itself follows, so nothing changes there (30 Dec 2026)
  const PLAIN = new Set('اصلي اصليه مستورد مستورده محلي محليه اجنبي اجنبيه قديم قديمه جديد جديده عادي عاديه رخيص رخيصه غالي غاليه ارخص اغلي كامل كامله نفسها نفسه بتاعتها بتاعته بتاعت بتاعه اول اولي اخير اخيره وحيد وحيده سليم سليمه مقفول مقفوله مفتوح مفتوحه جاهز جاهزه ناقص ناقصه الماني المانيه فرنساوي فرنسي فرنسيه سويسري سويسريه تركي تركيه هندي هنديه مصري مصريه رجالي حريمي سايب سايبه مغلف مغلفه معقم معقمه قوي قويه خفيف خفيفه مركز مركزه مخفف مخففه تمنها ثمنها لوحدها لوحده ده دي بس ازرق زرقا زرقاء احمر حمرا حمراء اخضر خضرا خضراء ابيض بيضا بيضاء اصفر صفرا صفراء اسود سودا سوداء دهبي دهبيه ذهبي ذهبيه فضي فضيه'.split(' '));
  const plain = w => { const n = norm(w); return PLAIN.has(n) || /^[بلو]?[0-9٠-٩]+$/.test(n) || (/^(و|ب|ف)?ال/.test(n) && PLAIN.has(n.replace(/^(و|ب|ف)?ال/, ''))); };
  // a word that comes right before a medicine's name
  const CUE = /^(و|ف|ب|ال|وال|بال)?(اسم(ه|ها)|دوا(ء|ه)?|بديل(ه|ها)?|نوع(ه)?|ماركه|علبه|علبتين|شريط|حقن(ه)?|كريم|مرهم|شراب|قطره|نقط|فوار|كبسول(ات)?|اقراص|حبوب|برشام)$/;
  const WHO = /^(دكتور|دكتوره|د|استاذ|استاذه|ا|انسه|مدام|باشمهندس|معاك|معاكي|انا|اسمي|شارع|ميدان|عماره|اسمك|باسم)$/; // a person's name or a street follows, not a medicine
  const CI = { b: 0, t: 1, s: 2, g: 3, h: 4, x: 5, d: 6, z: 7, r: 8, S: 9, f: 10, k: 11, l: 12, m: 13, n: 14 };
  const bag = k => { const a = new Array(15).fill(0); for (const c of k) if (c in CI) a[CI[c]]++; return a; };
  // the least a distance can be: consonants left over on the longer side are at best cheap swaps (.3 each)
  const least = (a, b) => { let p = 0, q = 0; for (let i = 0; i < 15; i++) { const d = a[i] - b[i]; if (d > 0) p += d; else q -= d; } const lo = p < q ? p : q, hi = p < q ? q : p; return lo * .3 + (hi - lo) * .5; };
  const load = d => {
    const I = String(d.ings || '').split('\n'), L = [], by = {};
    String(d.names || '').split('\n').forEach(r => { const p = r.split('|'); if (!p[0]) return; const k = p[0].split(/[ \-&+]+/).map(enWord).join(''), key = squeeze(k); if (key.length < 3) return;
      const e = { w: 0, c: bag(key), n: p[0], k: key, i: p[1] ? I[parseInt(p[1], 36)] || '' : '', f: p[2] || '' }; L.push(e); (by[key] = by[key] || []).push(e); });
    const fam = {}; L.forEach(e => { const f = e.n.split(/[ +]/)[0]; fam[f] = (fam[f] || 0) + 1; }); L.forEach(e => { const f = fam[e.n.split(/[ +]/)[0]]; e.w = e.f === 'o' ? 0 : e.f === 'x' ? .3 : f > 3 ? .05 : f > 1 ? .15 : .25; });
    return { L, by };
  };
  // the name as it is written on the box
  const box = n => n.split(' ').map(w => w.split('-').map(x => x.length <= 2 || !/[AEIOUY]/.test(x) ? x : x[0] + x.slice(1).toLowerCase()).join('-')).join(' ');
  const SAY = { 'C-RETARD': 'سي ريتارد', 'C-VIT': 'سي فيت', 'C-VITON': 'سي فيتون', 'C-APEX': 'سي أبيكس', 'C-SAFE': 'سي سيف', PANADOL: 'بنادول', 'PANADOL EXTRA': 'بنادول إكسترا', 'PANADOL ADVANCE': 'بنادول أدفانس', 'PANADOL MIGRAINE': 'بنادول ميجرين', AUGMENTIN: 'أوجمنتين', CONGESTAL: 'كونجستال', ANTINAL: 'أنتينال', CATAFLAM: 'كتافلام', BRUFEN: 'بروفين', VOLTAREN: 'فولتارين', CONCOR: 'كونكور', DAFLON: 'دافلون', OTRIVIN: 'أوتريفين', ZYRTEC: 'زيرتك', TELFAST: 'تلفاست', CETAL: 'سيتال', ABIMOL: 'أبيمول', KETOFAN: 'كيتوفان', MILGA: 'ميلجا', ALPHINTERN: 'ألفنترن', AMBEZIM: 'أمبيزيم', CONTROLOC: 'كونترولوك', BUSCOPAN: 'بوسكوبان', NEUROVIT: 'نيوروفيت', CLARITINE: 'كلاريتين', FLIXONASE: 'فليكسونيز', NASONEX: 'نازونكس', ENTEROGERMINA: 'إنتيروجرمينا', GAVISCON: 'جافيسكون', MAALOX: 'مالوكس', ADOL: 'أدول', 'ADOL EXTRA': 'أدول إكسترا', NEXIUM: 'نيكسيوم', LASIX: 'لازكس', LOSEC: 'لوسيك', GLUCOPHAGE: 'جلوكوفاج', CIDOPHAGE: 'سيدوفاج', FLAGYL: 'فلاجيل', AMARYL: 'أماريل', PLAVIX: 'بلافيكس', CONVENTIN: 'كونفنتين', LYRICA: 'ليريكا', HIBIOTIC: 'هاي بيوتك', CURAM: 'كيورام', KLACID: 'كلاسيد', MEGAMOX: 'ميجاموكس', DEXAMETHASONE: 'ديكساميثازون', VITACID: 'فيتاسيد', 'VITACID C': 'فيتاسيد سي', DAVALINDI: 'دافاليندي', CEVITIL: 'سيفيتيل', CEVAROL: 'سيفارول', 'FAWAR C': 'فوار سي' };
  // the usual Arabic spelling of a well-known name, written the same way = that name
  const spell = t => norm(String(t).replace(/^ال/, '').replace(/[\s\-]+/g, '')), SAID = {}; Object.keys(SAY).forEach(n => { SAID[n] = spell(SAY[n]); });
  const LAR = { A: 'إيه', B: 'بي', C: 'سي', D: 'دي', E: 'إي', F: 'إف', G: 'جي', H: 'إتش', I: 'آي', J: 'جي', K: 'كيه', L: 'إل', M: 'إم', N: 'إن', O: 'أو', P: 'بي', Q: 'كيو', R: 'آر', S: 'إس', T: 'تي', U: 'يو', V: 'في', W: 'دبليو', X: 'إكس', Y: 'واي', Z: 'زد' };
  const arW = w => { if (w.length === 1) return LAR[w] || w; if (w.length <= 4 && !/[AEIOUY]/.test(w)) return w.split('').map(c => LAR[c] || c).join(' ');
    let s = w.toLowerCase().replace(/^x/, 'z').replace(/([^aeiou])e$/, '$1').replace(/([^aeiouy])\1/g, '$1'), o = '';
    const T = [['tion', 'شن'], ['sch', 'ش'], ['sh', 'ش'], ['ph', 'ف'], ['th', 'ث'], ['ch', 'ك'], ['ck', 'ك'], ['qu', 'كو'], ['ce', 'سي'], ['ci', 'سي'], ['cy', 'سي'], ['x', 'كس'], ['ee', 'ي'], ['ea', 'ي'], ['ou', 'و'], ['oo', 'و'], ['ai', 'ي'], ['ay', 'ي'], ['au', 'و'], ['aw', 'و'], ['a', 'ا'], ['b', 'ب'], ['c', 'ك'], ['d', 'د'], ['e', 'ي'], ['f', 'ف'], ['g', 'ج'], ['h', 'ه'], ['i', 'ي'], ['j', 'ج'], ['k', 'ك'], ['l', 'ل'], ['m', 'م'], ['n', 'ن'], ['o', 'و'], ['p', 'ب'], ['q', 'ك'], ['r', 'ر'], ['s', 'س'], ['t', 'ت'], ['u', 'و'], ['v', 'ف'], ['w', 'و'], ['y', 'ي'], ['z', 'ز']];
    while (s) { const t = T.find(x => s.startsWith(x[0])); if (!t) { s = s.slice(1); continue; } o += !o && /^[aeiou]/.test(t[0]) ? { a: 'أ', e: 'إ', i: 'إ', o: 'أو', u: 'أو' }[t[0][0]] : t[1]; s = s.slice(t[0].length); }
    return o; };
  const say = n => { if (SAY[n]) return SAY[n]; const w = n.split(' '); for (let i = w.length - 1; i > 0; i--) { const h = w.slice(0, i).join(' '); if (SAY[h]) return SAY[h] + ' ' + w.slice(i).map(x => x === 'EXTRA' ? 'إكسترا' : x === 'PLUS' ? 'بلس' : x === 'FORTE' ? 'فورت' : x.split('-').map(arW).join(' ')).join(' '); } return w.map(x => x === 'EXTRA' ? 'إكسترا' : x === 'PLUS' ? 'بلس' : x === 'FORTE' ? 'فورت' : x === '&' ? 'و' : x.split('-').filter(Boolean).map(arW).join(' ')).join(' '); };
  const cons = k => k.replace(/[aiu]/g, '');
  const words = t => { const out = []; const re = /[^\s،,.؟?!:;«»"()]+/g; let m; while ((m = re.exec(t))) out.push({ w: m[0], a: m.index, b: m.index + m[0].length }); return out; };
  // is this call about a medicine at all?
  const about = g => /دوا|دواء|صيدلي|علاج|روشت|فيتامين|برشام|اقراص|أقراص|شريط|كبسول|مرهم|حقن|مسكن|مضاد|medicine|pharmac|drug|vitamin|tablet|pills?\b|capsule|syrup|ointment|prescription/i.test(String(g || ''));
  // what the user asked for: the names of the list that are said in the goal, and their substance
  const wanted = (D, goal) => { const W = words(String(goal || '')), out = [], med = about(goal); for (let i = 0; i < W.length; i++) for (let n = 3; n > 0; n--) { const S = W.slice(i, i + n); if (S.length < n) continue; const k = squeeze(S.map(x => wordKey(x.w)).join('')); if (k.length < 4 || (n === 1 && day(S[0].w)) || /^[\d\s]+$/.test(S.map(x => x.w).join(''))) continue;
      let h = n === 1 && BLK.has(norm(S[0].w)) ? [] : D.by[k] || []; const sp = spell(S.map(x => x.w).join('')); if (h.length && (cons(k).length < 4 || (n > 1 && S.filter(x => day(x.w)).length > (/^(سي|بي|دي)$/.test(norm(S[0].w)) ? 1 : 0))) && !h.some(e => SAID[e.n] === sp) && !(med && n === 1 && cons(k).length === 3 && k.length > 4)) h = [];
      if (!h.length) h = D.L.filter(e => SAID[e.n] === sp); // well known, in its usual spelling
      if (!h.length && k.length > 5 && !S.some(x => day(x.w) || BLK.has(norm(x.w)))) { const c = cons(k); if (c.length >= 4) { const near = D.L.filter(e => cons(e.k) === c && dist(k, e.k, 1, 1) <= .5); if (near.length && near.length < 4) h = near; } }
      h.forEach(e => { if (!out.includes(e)) out.push(e); }); } return out; };
  const VC = /فيتامين ?(سي|c)(?![ء-ي])|vitamin ?-?c\b/i, VD = /فيتامين ?(دي|د|d)(?![ء-ي])|vitamin ?-?d\b/i;
  const substances = (W, goal) => { const s = new Set(W.map(e => e.i).filter(Boolean)); if (VC.test(goal)) s.add('VITAMIN C'); if (VD.test(goal)) s.add('VITAMIN D3'); return s; };
  const related = (e, subs) => e.i && [...subs].some(s => e.i === s || (s && !s.includes('+') && e.i.split('+').includes(s)));
  // one sentence of the place -> tags [{h: as heard, a, b, c: 'hit'|'ask'|'none', n, en, ar, o: [other candidates]}]
  const tag = (D, text, opt) => {
    opt = opt || {}; const goal = String(opt.goal || ''), T = String(text || ''), W = words(T), W0 = wanted(D, goal), subs = substances(W0, goal), out = [], used = [];
    if (!opt.force && !about(goal) && !W0.length) return out;
    const goalKeys = new Set(W0.map(e => e.k)), no = new Set(opt.no || []);
    const cand = [];
    for (let i = 0; i < W.length; i++) for (let n = 1; n <= 4 && i + n <= W.length; n++) {
      const S = W.slice(i, i + n); if (S.some(x => /^[0-9٠-٩]+/.test(x.w))) break; if (n > 1 && /[.،,؟?!:]/.test(T.slice(S[n - 2].b, S[n - 1].a))) break;
      const D1 = S.map(x => day(x.w)), p1 = W[i - 1] ? norm(W[i - 1].w) : '', prev = W[i - 2] && /^(بتاع(ه|ها)|من|هو|هي|هوه)$/.test(p1) && CUE.test(norm(W[i - 2].w)) ? norm(W[i - 2].w) : p1, touch = W[i - 1] && !/[.؟?!]/.test(T.slice(W[i - 1].b, W[i].a));
      if (touch && WHO.test(prev)) continue; if (D1.every(Boolean)) continue; if (plain(S[0].w) && !/^[0-9بلو]*[0-9]/.test(norm(S[0].w)) && !/اسم(ه|ها)$/.test(prev) && S.every((x, q) => D1[q] || plain(x.w))) continue; if (D1[0] && !(n > 1 && /^(سي|بي|دي|ايه|ام|هاي|تي)$/.test(norm(S[0].w)))) continue; if (D1[n - 1] && n > 1 && !(touch && CUE.test(prev))) continue;
      const cue = !!(touch && CUE.test(prev)) || !!(opt.reply && W.slice(0, i).every(x => day(x.w))), key = squeeze(S.map(x => wordKey(x.w)).join('')), al = /^ال/.test(norm(S[0].w)) ? squeeze([arWord(norm(S[0].w).slice(2))].concat(S.slice(1).map(x => wordKey(x.w))).join('')) : ''; // «الكونجستال»
      if (key.length < 4) continue;
      const max = Math.min(2.4, key.length * (cue ? .24 : .12)), hits = [];
      for (const kk of al && al.length > 3 ? [key, al] : [key]) { const kb = bag(kk); for (const e of D.L) { if (Math.abs(e.k.length - kk.length) > 3 || least(kb, e.c) > max) continue; const d = dist(kk, e.k, max); if (d <= max) hits.push({ e, d, r: d - (related(e, subs) ? .35 : 0) + e.w }); } }
      if (!cue) { if (n > 1 && /^(لو|او|في|عن|ان|لم|لن|ما|لا|قد|مش|من|الي|علي|يا|و|ب|ل|للي|اللي|ان|اذا|كان)$/.test(norm(S[0].w))) continue; if (S.every(x => D1[S.indexOf(x)] || BLK.has(norm(x.w)) || BLK.has(norm(x.w).replace(/^(ال|وال|بال|و|ب|ل|ف)/, '')))) continue; const ck = cons(key), ca = cons(al || key); for (let q = hits.length - 1; q >= 0; q--) { const ce = cons(hits[q].e.k), ok = ce === ck || ce === ca, rel = related(hits[q].e, subs); if (!(ok && ce.length >= (rel ? 3 : 4) && (n === 1 || rel || hits[q].d <= .56)) && !(rel && ce.length >= 4 && hits[q].d <= .6)) hits.splice(q, 1); } }
      if (hits.length || cue) cand.push({ i, n, cue, key, al: al.length > 3 ? al : '', S, hits: hits.sort((x, y) => x.r - y.r) });
    }
    // the best window for each place in the sentence: the closest name, and the longer one when equal
    cand.filter(c => c.hits.length).sort((x, y) => (x.hits[0].d / x.key.length - x.n * .012) - (y.hits[0].d / y.key.length - y.n * .012)).forEach(c => {
      if (used.some(u => c.i < u[1] && u[0] < c.i + c.n)) return; used.push([c.i, c.i + c.n]);
      const h = T.slice(c.S[0].a, c.S[c.n - 1].b), top = c.hits[0], fam = e => e.n.split(/[ +]/)[0], uniq = []; c.hits.forEach(x => { if (!no.has(x.e.n) && !uniq.some(u => u.e.k === x.e.k)) uniq.push(x); });
      if (goalKeys.has(c.key) || W0.some(e => SAID[e.n] === spell(h))) return; // the very name the user asked for, written as they wrote it: nothing to add
      if (!uniq.length) { out.push({ h, a: c.S[0].a, b: c.S[c.n - 1].b, c: 'none' }); return; }
      const known = uniq.find(x => SAID[x.e.n] === spell(h)); if (known) { uniq.splice(uniq.indexOf(known), 1); uniq.unshift(known); }
      const b = uniq[0], rival = known ? [] : uniq.filter(x => x !== b && x.r < b.r + .45 && fam(x.e) !== fam(b.e)), exact = !!known || (cons(c.key) === cons(b.e.k) || (c.al && cons(c.al) === cons(b.e.k))) && Math.min(dist(c.key, b.e.k, 1, 1), c.al ? dist(c.al, b.e.k, 1, 1) : 9) <= .5, risky = D.L.some(e => e.i !== b.e.i && fam(e) !== fam(b.e) && Math.abs(e.k.length - b.e.k.length) < 2 && least(e.c, b.e.c) <= .6 && dist(b.e.k, e.k, .6) <= .6);
      const asked = [...goalKeys].includes(b.e.k);
      const t = { h, a: c.S[0].a, b: c.S[c.n - 1].b, c: exact && !rival.length && (known || b.e === top.e) ? 'hit' : 'ask', n: b.e.n, en: box(b.e.n), ar: say(b.e.n) };
      if (risky) t.risky = 1; if (asked) t.asked = 1;
      if (t.c === 'ask' && rival.length) t.o = rival.slice(0, 2).map(x => ({ n: x.e.n, en: box(x.e.n), ar: say(x.e.n) }));
      out.push(t);
    });
    // «اسمه ...» and nothing on the list is near: say so, don't guess
    cand.filter(c => !c.hits.length && c.n === 1 && c.cue && /اسم(ه|ها)$/.test(norm((W[c.i - 1] || { w: '' }).w))).forEach(c => { if (used.some(u => c.i < u[1] && u[0] < c.i + 1)) return; let j = c.i; while (j + 1 < W.length && j - c.i < 2 && !day(W[j + 1].w) && !/^[0-9]/.test(W[j + 1].w) && !/[.،,؟?!:]/.test(T.slice(W[j].b, W[j + 1].a)) && !used.some(u => j + 1 >= u[0] && j + 1 < u[1])) j++; used.push([c.i, j + 1]); out.push({ h: T.slice(W[c.i].a, W[j].b), a: W[c.i].a, b: W[j].b, c: 'none' }); });
    return out.sort((x, y) => x.a - y.a);
  };
  // the names the listener should expect in this call (sent to the speech service before dialling): the pharmacy, what the user asked for, and the brands of the same substance
  const terms = (D, goal, max) => { if (!about(goal) && !wanted(D, goal).length) return ''; const W = wanted(D, goal), subs = substances(W, goal), out = ['صيدلية', 'سعره', 'اسمه', 'البديل']; const add = s => { s = String(s).replace(/[,{}]/g, ' ').trim(); if (s && !out.includes(s)) out.push(s); };
    W.slice(0, 6).forEach(e => { add(say(e.n)); add(box(e.n)); });
    const fam = new Set(); D.L.filter(e => e.f !== 'x' && e.f !== 'g' && [...subs].some(s => e.i === s)).sort((a, b) => (b.f === 'o') - (a.f === 'o') || a.n.length - b.n.length).forEach(e => { const f = e.n.split(' ')[0]; if (fam.size < 24 && !fam.has(f)) { fam.add(f); add(say(e.n)); } });
    const r = []; let n = 0; for (const t of out) { if (n + t.length + 2 > (max || 900)) break; r.push(t); n += t.length + 2; } return r.join(', '); };
  // ---- the whole call: tags for every new line of the place, then what the place itself confirmed ----
  // lines: [{r:'wasl'|'callee'|'user', t, m?}] in time order. Returns for each line its tags (null = not a line of the place).
  // c: 'ok' = the place confirmed the name · 'hit' = clear, not confirmed yet · 'ask' = near, not sure · 'none' = a name was said, nothing on the list is near · 'old' = the place said another name instead
  const ASKN = /(اسم (ال)?(دوا|دواء|علاج)|اسمه|الدوا اسمه|اسم الدواء)/, YES = /^(و)?(ايوه|ايوا|اه|اها|مظبوط|مضبوط|صح|صحيح|بالظبط|تمام|هو|نعم|اكيد|طبعا|yes|right|correct)$/i, NO = /^(لا|لاء|مش|غلط|مو|ليس|no|not|wrong)$/i;
  const asks = t => ASKN.test(norm2(t)) && /[؟?]|مظبوط|مضبوط|صح|تقول|تعيد|تاني/.test(String(t));
  const norm2 = t => String(t || '').split(/\s+/).map(norm).join(' ');
  const saidIn = (t, ar) => { const k = key0(ar), W = words(t); for (let i = 0; i < W.length; i++) for (let n = 1; n <= 5 && i + n <= W.length; n++) { const q = squeeze(W.slice(i, i + n).map(x => wordKey(x.w)).join('')); if (cons(q) === cons(k) && dist(q, k, 1, 1) <= .5) return true; } return false; };
  const key0 = w => squeeze(w.split(/[\s\-]+/).map(wordKey).join(''));
  const whole = (D, lines, goal, cache) => {
    cache = cache || {};
    const L = (lines || []).map(l => ({ r: l.r, t: String(l.t || ''), m: Array.isArray(l.m) ? l.m.map(x => ({ ...x })) : null })), force = L.some(l => l.m && l.m.length);
    const prev = i => { for (let j = i - 1; j >= 0; j--) if (L[j].r !== 'user') return L[j]; return null; };
    L.forEach((l, i) => { if (l.r !== 'callee') { l.m = null; return; } if (l.m) return; const b = prev(i), reply = !!(b && b.r === 'wasl' && asks(b.t)), k = (reply ? '1' : '0') + l.t; if (!cache[k]) cache[k] = tag(D, l.t, { goal, force, reply }); l.m = cache[k].map(x => ({ ...x, o: x.o && x.o.slice() })).map(x => { if (!x.o) delete x.o; return x; }); });
    L.forEach((l, i) => (l.m || []).forEach(t => {
      if (t.c === 'ok' || t.c === 'old') return;
      for (let j = i + 1; j < L.length; j++) {
        if (L[j].r !== 'wasl' || !asks(L[j].t)) continue; let k = j + 1; while (k < L.length && L[k].r !== 'callee') k++; if (k >= L.length) break;
        const all = [t].concat(t.o || []).filter(x => x.ar), x = all.find(y => saidIn(L[j].t, y.ar)), ans = words(L[k].t).map(w => norm(w.w)), y = (L[k].m || [])[0], neg = ans.some(w => NO.test(w)), pos = !neg && ans.some(w => YES.test(w));
        if (y && y.n && x && y.n === x.n) { take(t, x); y.c = 'ok'; break; }
        if (y) { t.c = 'old'; break; }
        if (x && pos) { take(t, x); break; }
        if (x && neg) { const o = (t.o || []).filter(z => z.n !== x.n); if (x.n !== t.n && t.n) { t.o = o; } else { t.c = 'none'; delete t.n; delete t.en; delete t.ar; delete t.o; break; } }
      } }));
    const okd = {}; L.forEach(l => (l.m || []).forEach(t => { if (t.c === 'ok') okd[t.n] = t; }));
    L.forEach(l => (l.m || []).forEach(t => { if (t.n && okd[t.n] && (t.c === 'hit' || t.c === 'ask')) { t.c = 'ok'; delete t.o; } }));
    return L.map(l => l.m && l.m.map(({ a, b, risky, ...x }) => x));
  };
  const take = (t, x) => { t.c = 'ok'; t.n = x.n; t.en = x.en; t.ar = x.ar; delete t.o; };
  // what Badalak still has to ask the place, in one sentence for the assistant ('' = nothing, or it was asked twice already)
  const todo = lines => { const T = (lines || []).flatMap(l => l && l.r === 'callee' && Array.isArray(l.m) ? l.m : []).filter(t => !t.p && ['hit', 'ask', 'none'].includes(t.c)); if (!T.length || (lines || []).filter(l => l && l.r === 'wasl' && asks(l.t)).length >= 2) return ''; const t = T[T.length - 1];
    return t.c === 'none' || (t.o && t.o.length) ? '?' : t.ar; };
  // ---- the called place's own name in its greeting («صديقي الشريف» = «صيدلية الشريف»). The saved name stays on the phone. ----
  const PH = /^(ال)?(صديق|صديقي|صديقه|صديقك|صيدلي|صيدله|صيدليه|صيدليات|سيدليه|صدقيه|صديليه|صادليه)$/, PHN = /صيدلي|pharma/i;
  const place = (text, name, goal) => {
    const W = words(text), out = [], nm = String(name || '').trim(), ph = PHN.test(nm) || (!nm && about(goal)) || (nm && about(goal));
    const nw = nm.split(/[\s\-]+/).filter(w => w && !/^(el|al|the|dr\.?|pharmac(y|ies)|branch|صيدلي(ة|ات)|دكتور|د\.?|فرع|مجموعة)$/i.test(w)).map(w => squeeze(wordKey(w.replace(/^ال/, '').replace(/^(el|al)[\- ]?(?=[a-z]{4})/i, '')))).filter(k => k.length > 2);
    for (let i = 0; i < W.length; i++) { const n = norm(W[i].w); if (!PH.test(n) || !ph) continue; const right = /^(ال)?صيدلي(ه|ات)$/.test(n);
      // the words after it that belong to the place's name
      let j = i, sure = false; for (let q = i + 1; q < W.length && q <= i + 3 && !/[.،,؟?!:]/.test(text.slice(W[q - 1].b, W[q].a)); q++) { const k = squeeze(arWord(norm(W[q].w).replace(/^ال/, ''))); if (/^(دكتور|دكتوره)$/.test(norm(W[q].w))) continue; if (nw.some(x => dist(x, k, .7) <= .6)) { j = q; sure = true; } else break; }
      if (right && !sure) return out; if (right) return out; // written well already
      const next = W[i + 1] && !/[.،,؟?!:]/.test(text.slice(W[i].b, W[i + 1].a)) && /^ال[ء-ي]{3,}$/.test(norm(W[i + 1].w)) && !/^(الخير|النور|حمد|الحمد|السلام)$/.test(norm(W[i + 1].w)) ? W[i + 1] : null;
      if (!sure && next && !nm) j = i + 1; // no saved name: «صديقي الشريف» in a call about medicine is most likely a pharmacy's name, shown as a guess
      if (!sure && j === i && (!/^(صديق|صديقي)$/.test(n) || (W[i + 1] && !/[.،,؟?!:]/.test(text.slice(W[i].b, W[i + 1].a))))) continue; // alone, and nothing said right after it
      const tail = text.slice(W[i].b, W[j].b), ar = /[ء-ي]/.test(nm) && (sure || j === i) ? (/^(ال)?صيدلي/.test(nm) ? nm : 'صيدلية ' + nm) : j > i ? 'صيدلية' + tail : 'صيدلية';
      out.push({ p: 1, h: text.slice(W[i].a, W[j].b), s: j > i ? 'صيدلية' + tail : 'صيدلية', c: sure ? 'ok' : 'ask', ar, en: nm && !/[ء-ي]/.test(nm) && (sure || j === i) ? nm : '' }); break; }
    return out; };
  return { load, tag, whole, todo, asks, place, terms, say, box, about, wanted, dist, key: w => squeeze(w.split(/[\s\-]+/).map(wordKey).join('')), day, norm };
})();
let D = null, P = null;
window.WaslMedNames = Object.assign(MED, {
  data: null,
  /* the list is read once, only when a call screen opens; no list (weak line) = the call works as before, without the marks */
  ready() { if (!P) P = fetch('mednames.json?v=1', { cache: 'force-cache' }).then(r => r.ok ? r.json() : Promise.reject(0)).then(j => new Promise(ok => setTimeout(() => { MED.data = D = MED.load(j); ok(D); }, 0))).catch(() => { P = null; return null; }); return P; }
});
})();
