// Arabic for the new-UI versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"), one block per screen. Machine draft:
// native review needed (documentation/reviews/arabic-review-sheet.md). English text is the key. Checked by i18nMoreUi.test.ts.
export const MORE_UI_AR: Record<string, string> = {
  // create company D (one sentence), E (name first), F (set-up checklist)
  'My company is called': 'اسم شركتي',
  ', it works in': '، وتعمل بعملة',
  'on the time of': 'على توقيت',
  ', and its documents are in': '، ومستنداتها باللغة',
  'Money in {currency}, time in {zone}.': 'العملة {currency}، والتوقيت {zone}.',
  'When you press Create': 'عندما تضغط إنشاء',
  'Your company gets its own space: nobody else sees its data.': 'تحصل شركتك على مساحتها الخاصة: لا يرى أحد غيرها بياناتها.',
  'You become its owner.': 'تصبح أنت مالكها.',
  'Every module is switched on; turn off what you do not need in Settings.': 'تُفعَّل كل الوحدات؛ أوقف ما لا تحتاجه من الإعدادات.',
  'Home shows the first steps: add items, customers and your opening stock.': 'تعرض الصفحة الرئيسية الخطوات الأولى: أضف الأصناف والعملاء ورصيد المخزون الافتتاحي.',
  'Not filled in yet': 'لم يُملأ بعد',
  '{n} of {total} ready': '{n} من {total} جاهز',
  // empty start D (a picture), E (tiles), F (say it)
  'What do you want to do first?': 'ماذا تريد أن تفعل أولًا؟',
  Go: 'اذهب',
  'Nothing matches: pick one of these.': 'لا شيء يطابق: اختر واحدًا من هذه.',
  // the empty start's sample (Sales orders, shown in Lab 2 to compare the versions)
  'No sales orders yet': 'لا توجد أوامر بيع بعد',
  'A sales order says what a customer buys. The warehouse sends the goods after a manager approves.': 'أمر البيع يحدد ما يشتريه العميل. يرسل المخزن البضاعة بعد موافقة المدير.',
  'Add your first customer': 'أضف أول عميل',
  'Add a customer': 'أضف عميلًا',
  'Name and phone are enough.': 'الاسم والهاتف يكفيان.',
  'Create the order': 'أنشئ الأمر',
  'Pick the customer and the items; prices fill in.': 'اختر العميل والأصناف؛ تُملأ الأسعار تلقائيًا.',
  'Or bring in your customers': 'أو استورد عملاءك',
  'From a CSV or Excel file.': 'من ملف CSV أو Excel.',
  // create company A (Ben's note, 30 Nov: the time zone is picked up at once)
  'Time zone: {zone}, taken from this computer.': 'المنطقة الزمنية: {zone}، مأخوذة من هذا الجهاز.',
  // create company A-C texts that had no Arabic yet (found by this table's test, 30 Nov 2026)
  'Money and time': 'العملة والتوقيت',
  Review: 'المراجعة',
  'As it should appear on invoices.': 'كما يجب أن يظهر على الفواتير.',
  'This is the default language for your company; each person can pick their own under Settings.': 'هذه هي اللغة الافتراضية لشركتك؛ ويمكن لكل شخص اختيار لغته من الإعدادات.',
  'This company will be created. You can change everything later in Settings.': 'سيتم إنشاء هذه الشركة. يمكنك تغيير كل شيء لاحقًا من الإعدادات.',
  Back: 'رجوع',
  'Step {n} of {total}': 'الخطوة {n} من {total}',
  'What is your company called?': 'ما اسم شركتك؟',
  'Which language should your company use?': 'ما اللغة التي تستخدمها شركتك؟',
  'Money and time: is this right?': 'العملة والتوقيت: هل هذا صحيح؟',
  'Four things, all filled in except the name. You can change them later in Settings.': 'أربعة أشياء، كلها مملوءة عدا الاسم. يمكنك تغييرها لاحقًا من الإعدادات.',
  'How it will look': 'كيف سيبدو',
  'Sample figures. Your real invoices use your own settings and logo.': 'أرقام نموذجية. فواتيرك الحقيقية تستخدم إعداداتك وشعارك.',
};
