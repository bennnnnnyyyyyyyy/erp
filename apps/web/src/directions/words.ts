import { useI18n } from '../lib/i18n';

// Plain words for the three Directions (1 Dec 2026). Written for owners and staff who are not into tech: no ERP terms ("money
// you're owed", not "receivables"). Each entry is English and Arabic side by side; {x} marks a value. Kept apart from the app's
// old translation tables on purpose: the Directions are designed from the tasks, not from the old pages.
export const W = {
  // shared
  directions: ['Three ways to run your business', 'ثلاث طرق لإدارة عملك'],
  pickNote: ['Try the same five jobs in each one, then pick the one that feels easiest.', 'جرّب نفس المهام الخمس في كل طريقة، ثم اختر الأسهل لك.'],
  dirA: ['A · Just tell me what to do', 'أ · قل لي ماذا أفعل'],
  dirAsub: ['A list of what needs doing. Each job in big, simple steps, one question at a time.', 'قائمة بما يجب عمله. كل مهمة بخطوات كبيرة وبسيطة، سؤال واحد في كل مرة.'],
  dirB: ['B · Ask it', 'ب · اسأله'],
  dirBsub: ['One big box. Type or say what you want, in Arabic or English, and the right short form opens.', 'مربع واحد كبير. اكتب أو قل ما تريد، بالعربية أو الإنجليزية، فيفتح النموذج المناسب.'],
  dirC: ['C · My work, simply', 'ج · عملي ببساطة'],
  dirCsub: ['Four calm places: Sell, Buy, Stock, Money. Each says what to do next.', 'أربعة أماكن هادئة: البيع، الشراء، المخزون، المال. كل منها يقول لك الخطوة التالية.'],
  job1: ['Morning check', 'نظرة الصباح'],
  job2: ['Sell and send the invoice', 'بيع وإرسال الفاتورة'],
  job3: ['Ask for stock, get it approved, send it out', 'طلب بضاعة، اعتمادها، ثم صرفها'],
  job4: ['Receive goods from a supplier', 'استلام بضاعة من مورد'],
  job5: ['Get paid or pay a bill', 'تحصيل مبلغ أو دفع فاتورة'],
  tryJobs: ['The five jobs', 'المهام الخمس'],
  open: ['Open', 'افتح'],
  back: ['Back', 'رجوع'],
  next: ['Next', 'التالي'],
  done: ['Done', 'تم'],
  cancel: ['Cancel', 'إلغاء'],
  home: ['Start', 'البداية'],
  allDirections: ['All three ways', 'الطرق الثلاث'],
  youAre: ['You are', 'أنت'],
  person_u1: ['Layla, the owner', 'ليلى، المالكة'],
  person_u2: ['Karim, the manager', 'كريم، المدير'],
  person_u3: ['Mona, in the warehouse', 'منى، في المخزن'],
  switchTo: ['Switch to {name}', 'بدّل إلى {name}'],
  sampleNote: ['Sample company. Nothing here is real money.', 'شركة تجريبية. لا شيء هنا مال حقيقي.'],
  protoNote: ['Prototype: this step is shown, not saved yet.', 'نموذج أولي: هذه الخطوة للعرض فقط ولا تُحفظ بعد.'],
  loading: ['One moment…', 'لحظة…'],
  couldNot: ['That did not work: {why}', 'لم ينجح ذلك: {why}'],

  picked: ["Ben's pick", 'اختيار بن'],
  stBuilt: ['Ready to try', 'جاهز للتجربة'],
  stDoing: ['Being built', 'قيد البناء'],
  stTodo: ['Not started', 'لم يبدأ'],
  archive: ['Archive: old screen versions', 'الأرشيف: نسخ الشاشات القديمة'],
  archiveNote: ['Parked: read-only, comments kept.', 'موقوف: للقراءة فقط، والتعليقات محفوظة.'],

  thingsToday: ['Today: {n} · To decide: {d}', 'اليوم: {n} · للقرار: {d}'],
  doFirst: ['Do this first', 'ابدأ بهذا'],
  thenDo: ['Then', 'ثم'],
  allDone: ['That is everything for today.', 'هذا كل شيء لليوم.'],
  goTo: ['Go to {place}', 'اذهب إلى {place}'],
  sumSell: ['Late customers: {n}, owing {amount}.', 'عملاء متأخرون: {n}، عليهم {amount}.'],
  sumSellOk: ['Nobody is late paying you.', 'لا أحد متأخر في الدفع لك.'],
  sumBuy: ['Deliveries to receive: {d}. Bills to pay soon: {b}.', 'شحنات للاستلام: {d}. فواتير للدفع قريبًا: {b}.'],
  sumStock: ['To decide: {d}. Ready to send out: {r}. Running out: {l}.', 'للقرار: {d}. جاهزة للصرف: {r}. على وشك النفاد: {l}.'],
  sumMoney: ['{cash} in the bank and cash box. VAT due {vat}.', '{cash} في البنك والخزنة. الضريبة المستحقة {vat}.'],

  // job 1: morning check
  goodMorning: ['Good morning, {name}', 'صباح الخير يا {name}'],
  okYes: ['You are OK.', 'وضعك جيد.'],
  okWatch: ['You are OK today, but more money is going out than coming in.', 'وضعك جيد اليوم، لكن المال الخارج أكثر من الداخل.'],
  okNo: ['Money is tight.', 'المال ضيق.'],
  cashNow: ['Money in the bank and the cash box', 'المال في البنك والخزنة'],
  cashLater: ['After everyone pays you and you pay your bills: {amount}', 'بعد أن يدفع لك الجميع وتدفع فواتيرك: {amount}'],
  owedToYou: ['Money you are owed', 'المال المستحق لك'],
  youOwe: ['Money you owe', 'المال المستحق عليك'],
  makingMoney: ['This month you sold {sales} and kept {profit} of it.', 'هذا الشهر بعت بـ {sales} وبقي لك منها {profit}.'],
  vsLast: ['{arrow} {n}% compared with last month', '{arrow} {n}% مقارنة بالشهر الماضي'],
  sold: ['Sold this month', 'المبيعات هذا الشهر'],
  kept: ['Kept (after the cost of goods)', 'الربح (بعد تكلفة البضاعة)'],
  needsYou: ['Waiting for you', 'بانتظارك'],
  nothingNeeds: ['Nothing is waiting for you.', 'لا شيء بانتظارك.'],
  dueSoon: ['Coming up', 'قريبًا'],
  lateMoney: ['{name} is {days} days late paying {amount}', '{name} متأخر {days} يومًا في دفع {amount}'],
  billDue: ['Pay {name} {amount} in {days} days', 'ادفع لـ {name} مبلغ {amount} خلال {days} أيام'],
  vatDue: ['VAT for last month: {amount}, by {date}', 'ضريبة الشهر الماضي: {amount}، قبل {date}'],
  runningOut: ['{item} is running out: {left} left', '{item} على وشك النفاد: متبقٍ {left}'],
  askedBy: ['{who} asks for {what}', '{who} يطلب {what}'],
  forReason: ['Reason: {why}', 'السبب: {why}'],
  from: ['from {where}', 'من {where}'],

  // job 3: stock request
  askStock: ['Ask for stock', 'اطلب بضاعة'],
  whatNeed: ['What do you need?', 'ما الذي تحتاجه؟'],
  howMany: ['How many?', 'كم العدد؟'],
  fromWhere: ['From which warehouse?', 'من أي مخزن؟'],
  why: ['What is it for?', 'لأي غرض؟'],
  whyHint: ['A few words, for the person who approves.', 'كلمات قليلة لمن سيعتمد الطلب.'],
  inStock: ['{n} in stock', 'متوفر {n}'],
  sendAsk: ['Send the request', 'أرسل الطلب'],
  asked: ['Request {n} sent. A manager ({who}) must approve it; you cannot approve your own request.', 'تم إرسال الطلب {n}. يجب أن يعتمده مدير ({who})؛ لا يمكنك اعتماد طلبك.'],
  approve: ['Approve', 'اعتماد'],
  reject: ['Reject', 'رفض'],
  approved: ['{n} approved. The warehouse can send it out now.', 'تم اعتماد {n}. يمكن للمخزن صرفه الآن.'],
  rejected: ['{n} rejected. The stock is free again.', 'تم رفض {n}. البضاعة متاحة مرة أخرى.'],
  sendOut: ['Send it out', 'اصرف البضاعة'],
  sentOut: ['{n} sent out. Stock is now lower by the amounts asked.', 'تم صرف {n}. نقص المخزون بالكميات المطلوبة.'],
  waitingApproval: ['Waiting for approval', 'بانتظار الاعتماد'],
  readyToSend: ['Approved, ready to send out', 'معتمد، جاهز للصرف'],
  ownRule: ['Someone else must approve this. Switch to the manager to approve it.', 'يجب أن يعتمد هذا شخص آخر. بدّل إلى المدير للاعتماد.'],
  notAllowed: ['{name} cannot do this step.', 'لا يستطيع {name} القيام بهذه الخطوة.'],

  // job 2: sell
  sell: ['Sell', 'بيع'],
  whoBuys: ['Who is buying?', 'من المشتري؟'],
  whatSell: ['What are they buying?', 'ماذا يشتري؟'],
  price: ['Price', 'السعر'],
  total: ['Total', 'الإجمالي'],
  vat: ['VAT 14%', 'ضريبة 14%'],
  totalWithVat: ['To pay', 'المطلوب سداده'],
  makeInvoice: ['Make the invoice', 'أنشئ الفاتورة'],
  invoiceReady: ['Invoice {n} is ready.', 'الفاتورة {n} جاهزة.'],
  sendWhatsApp: ['Send on WhatsApp', 'أرسل عبر واتساب'],
  sendEmail: ['Send by email', 'أرسل بالبريد'],
  print: ['Print', 'اطبع'],
  orderSaved: ['Order {n} saved for {who}.', 'تم حفظ الطلب {n} لـ {who}.'],

  // job 4: receive goods
  receive: ['Receive goods', 'استلام بضاعة'],
  whichDelivery: ['Which delivery came in?', 'أي شحنة وصلت؟'],
  checkCame: ['Check what came in', 'راجع ما وصل'],
  allCame: ['Everything came in', 'وصل كل شيء'],
  received: ['{n} received. The goods are in stock now.', 'تم استلام {n}. البضاعة في المخزون الآن.'],
  nothingToReceive: ['No deliveries are waiting.', 'لا توجد شحنات منتظرة.'],
  ordered: ['Ordered {date}', 'طُلبت {date}'],

  // job 5: money
  getPaid: ['Get paid', 'تحصيل'],
  payBill: ['Pay a bill', 'دفع فاتورة'],
  whoPays: ['Who paid you?', 'من دفع لك؟'],
  whoGetsPaid: ['Who are you paying?', 'لمن تدفع؟'],
  howMuch: ['How much?', 'كم المبلغ؟'],
  how: ['How?', 'كيف؟'],
  cash: ['Cash', 'نقدًا'],
  bank: ['Bank transfer', 'تحويل بنكي'],
  wallet: ['Mobile wallet', 'محفظة إلكترونية'],
  saveMoney: ['Save', 'احفظ'],
  paidIn: ['{amount} from {who} saved. They now owe {left}.', 'تم حفظ {amount} من {who}. المتبقي عليه {left}.'],
  paidOut: ['{amount} to {who} saved. You now owe them {left}.', 'تم حفظ {amount} لـ {who}. المتبقي لهم {left}.'],
  owes: ['owes {amount}', 'عليه {amount}'],
  youOweThem: ['you owe {amount}', 'لهم {amount}'],

  // direction B
  askBox: ['What do you want to do?', 'ماذا تريد أن تفعل؟'],
  askHint: ['For example: "sell 20 gloves to Delta", "how am I doing", "ask for 30 cartons"', 'مثلًا: «بيع 20 قفاز لدلتا»، «كيف وضعي»، «اطلب 30 كرتونة»'],
  speak: ['Speak', 'تحدّث'],
  listening: ['Listening…', 'أستمع…'],
  noVoice: ['Speaking is not available in this browser. Type instead.', 'التحدث غير متاح في هذا المتصفح. اكتب بدلًا من ذلك.'],
  suggestions: ['You could', 'يمكنك'],
  notUnderstood: ['I did not understand. Try one of these:', 'لم أفهم. جرّب واحدًا من هذه:'],
  understood: ['I understood: {what}', 'فهمت: {what}'],

  // direction C
  areaSell: ['Sell', 'البيع'],
  areaBuy: ['Buy', 'الشراء'],
  areaStock: ['Stock', 'المخزون'],
  areaMoney: ['Money', 'المال'],
  areaToday: ['Today', 'اليوم'],
  nextThing: ['Next', 'الخطوة التالية'],
} as const satisfies Record<string, readonly [string, string]>;

export type WordKey = keyof typeof W;

/** w('key', { x: 1 }): the word in the page's language, with {x} filled in. */
export function useWords() {
  const { lang } = useI18n();
  const ar = lang === 'ar';
  const w = (k: WordKey, v: Record<string, string | number> = {}) => {
    let s: string = W[k][ar ? 1 : 0];
    for (const [key, val] of Object.entries(v)) s = s.split(`{${key}}`).join(String(val));
    return s;
  };
  return { w, ar, lang };
}
