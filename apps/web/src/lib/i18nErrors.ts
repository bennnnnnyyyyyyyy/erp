// Arabic for the messages the server sends when it refuses something (apps/api/src/lib/rpc.ts and the common route errors). Translated
// once in lib/api.ts for every screen (UX audit 9 Nov 2026: errors always showed in English). Machine drafts for Ben's review.

export const ERRORS_AR: Record<string, string> = {
  'A credit note cannot credit more than was invoiced': 'لا يمكن أن يتجاوز إشعار الدائن قيمة الفاتورة',
  'A payment by "other" needs a note saying how it was paid': 'الدفع بطريقة «أخرى» يحتاج ملاحظة توضح طريقة الدفع',
  'Accounting is switched on from Accounting setup and cannot be switched off': 'تُفعَّل المحاسبة من إعداد المحاسبة ولا يمكن إيقافها',
  'An account role is not set up in Accounting setup': 'أحد أدوار الحسابات غير مُعدّ في إعداد المحاسبة',
  'An organization needs at least one owner': 'يجب أن يكون للشركة مالك واحد على الأقل',
  'Billed quantity cannot exceed received quantity': 'لا يمكن أن تتجاوز الكمية المفوترة الكمية المستلمة',
  'Both accounts must hold the same currency': 'يجب أن يكون الحسابان بنفس العملة',
  'The VAT entered does not match the rates on the lines': 'الضريبة المُدخلة لا تطابق النسب على البنود',
  "The VAT entered is too far from the VAT worked out from the line rates: check the VAT you typed against the supplier's invoice, and the rate on each line":
    'الضريبة المُدخلة بعيدة جدًا عن الضريبة المحسوبة من نسب البنود: راجع الضريبة التي كتبتها مقابل فاتورة المورد، والنسبة على كل بند',
  'This VAT cannot be deducted':'لا يمكن خصم هذه الضريبة',
  'VAT and Shopify cannot be used together yet': 'لا يمكن استخدام ضريبة القيمة المضافة مع Shopify معًا بعد',
  'Choose the default VAT rate in Settings, then try again': 'اختر نسبة ضريبة القيمة المضافة الافتراضية من الإعدادات ثم أعد المحاولة',
  'Cannot return more than was delivered and not yet returned': 'لا يمكن إرجاع أكثر مما سُلّم ولم يُرجع بعد',
  'Choose an organization first': 'اختر الشركة أولًا',
  'Choose the cash box or bank account the money went through': 'اختر الخزينة أو الحساب البنكي الذي مرّ عبره المبلغ',
  'Choose two different accounts': 'اختر حسابين مختلفين',
  'Confirm your email address first, then try again': 'أكّد بريدك الإلكتروني أولًا ثم حاول مرة أخرى',
  'The Tax Authority has this invoice: cancel it on the ETA portal or issue a credit note instead': 'هذه الفاتورة لدى مصلحة الضرائب: ألغِها على بوابة المصلحة أو أصدر إشعارًا دائنًا بدلًا من ذلك',
  'Credit or debit notes still refer to this invoice: cancel or reject them first': 'ما زالت إشعارات دائنة أو مدينة تشير إلى هذه الفاتورة: ألغِها أو ارفضها أولًا',
  'Debits and credits must be equal': 'يجب أن يتساوى المدين والدائن',
  'Every line of the count needs a counted quantity first': 'يحتاج كل سطر في الجرد إلى كمية معدودة أولًا',
  'Not enough stock available': 'لا يوجد مخزون كافٍ',
  'Not enough usable batch stock (quarantined and expired batches cannot move)': 'لا يوجد مخزون كافٍ صالح في التشغيلات (التشغيلات المحجوزة أو المنتهية لا يمكن نقلها)',
  'Not found': 'غير موجود',
  'Only an owner can invite, change or disable an owner': 'المالك فقط يمكنه دعوة مالك أو تغييره أو إيقافه',
  'Only delivered orders can be invoiced': 'لا يمكن إصدار فاتورة إلا للطلبات المُسلّمة',
  'Post to a detail account, not a group account': 'رحّل إلى حساب فرعي، لا إلى حساب رئيسي',
  'Posted entries cannot be changed; reverse them instead': 'لا يمكن تعديل القيود المرحّلة؛ اعكسها بدلًا من ذلك',
  'Production mode needs stored ETA credentials and a real signer, which are not set up': 'وضع التشغيل الفعلي يحتاج بيانات اعتماد مصلحة الضرائب وتوقيعًا حقيقيًا، وهما غير مُعدّين',
  'Some stock receipts have no cost yet: enter them in Accounting setup first': 'بعض استلامات المخزون بلا تكلفة بعد: أدخلها في إعداد المحاسبة أولًا',
  'That account already has entries': 'هذا الحساب عليه قيود بالفعل',
  'That account is inactive or not part of this company': 'هذا الحساب غير نشط أو لا يتبع هذه الشركة',
  'That account still holds money: transfer it out first': 'ما زال في هذا الحساب رصيد: حوّله أولًا',
  'That already exists': 'هذا موجود بالفعل',
  'A report with that name already exists': 'يوجد تقرير بهذا الاسم بالفعل',
  'That batch has already expired': 'انتهت صلاحية هذه التشغيلة',
  'That cash box or bank account does not fit this payment': 'هذه الخزينة أو الحساب البنكي لا يناسب هذه الدفعة',
  'That date is in a locked period': 'هذا التاريخ في فترة مقفلة',
  'That is more than is still owed': 'هذا أكثر من المبلغ المستحق',
  'That is not possible in the current state': 'هذا غير ممكن في الحالة الحالية',
  'That is still in use': 'ما زال هذا مستخدمًا',
  'That item does not track batches': 'هذا الصنف لا يتتبّع التشغيلات',
  'That supplier invoice number is already recorded': 'رقم فاتورة المورد هذا مسجّل بالفعل',
  'That unit is not set up for this item': 'هذه الوحدة غير مُعدّة لهذا الصنف',
  'That value is not valid': 'هذه القيمة غير صالحة',
  'The due date cannot be before the invoice date': 'لا يمكن أن يسبق تاريخ الاستحقاق تاريخ الفاتورة',
  'This expense has payments: void its payments first': 'لهذا المصروف دفعات: ألغِ دفعاته أولًا',
  'This module is not enabled for your organization': 'هذا التطبيق غير مفعّل لشركتك',
  'This needs an approved request first': 'يحتاج هذا إلى طلب معتمد أولًا',
  'This person is already a member (re-enable them if they are disabled)': 'هذا الشخص عضو بالفعل (أعد تفعيله إن كان موقوفًا)',
  'Too many tries; wait a while and try again': 'محاولات كثيرة؛ انتظر قليلًا ثم حاول مرة أخرى',
  'With accounting on, received stock needs a unit cost': 'مع تفعيل المحاسبة، يحتاج المخزون المستلم إلى تكلفة الوحدة',
  'You cannot approve your own request': 'لا يمكنك اعتماد طلبك بنفسك',
  'You cannot approve your own request: another owner or manager must approve it': 'لا يمكنك اعتماد طلبك بنفسك: يجب أن يعتمده مالك أو مدير آخر',
  'This purchase order needs approval before goods can be received': 'يجب اعتماد أمر الشراء هذا قبل استلام البضاعة',
  'Wait 30 seconds before checking this connection again': 'انتظر 30 ثانية قبل فحص هذا الاتصال مرة أخرى',
  'A Teams webhook URL is on webhook.office.com, logic.azure.com or api.powerplatform.com':
    'رابط Teams يجب أن يكون على webhook.office.com أو logic.azure.com أو api.powerplatform.com',
  'Supplier name is required': 'اسم المورد مطلوب',
  'Customer name is required': 'اسم العميل مطلوب',
  'Item name is required': 'اسم الصنف مطلوب',
  'Each line needs a quantity of 0 or more, and say whether the rest is still coming': 'يحتاج كل سطر إلى كمية صفر أو أكثر، وحدّد إن كان الباقي سيصل',
  'You cannot invoice more than was delivered': 'لا يمكن إصدار فاتورة بأكثر مما سُلّم',
  'You have reached the limit of companies you can create': 'وصلت إلى الحد الأقصى من الشركات التي يمكنك إنشاؤها',
  'Your session has ended: sign in again': 'انتهت جلستك: سجّل الدخول مرة أخرى',
  "You don't have permission to do that": 'ليست لديك صلاحية لهذا الإجراء',
  "You aren't a member of this organization": 'لست عضوًا في هذه الشركة',
  "You can't change or disable yourself": 'لا يمكنك تغيير حسابك أو إيقافه بنفسك',
  "This item's storage condition does not match the destination warehouse": 'شرط تخزين هذا الصنف لا يناسب المستودع المستلِم',
  'Something went wrong on our side': 'حدث خطأ من جانبنا',
  'Too many requests. Wait a minute and try again.': 'طلبات كثيرة. انتظر دقيقة ثم حاول مرة أخرى.',
  'Cannot reach the server. Check your internet connection and try again.': 'تعذّر الوصول إلى الخادم. تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.',
  'The server sent an unreadable response': 'أرسل الخادم ردًا غير مفهوم',
  'This file was already imported for this account': 'تم استيراد هذا الملف من قبل لهذا الحساب',
  'The statement does not match the books yet': 'الكشف لا يطابق الدفاتر بعد',
  // Input and speed audit (25 Nov 2026): database errors as plain messages (apps/api/src/lib/rpc.ts plainDbError) and input checks.
  'This took too long. Try a shorter period or fewer rows, or try again in a moment': 'استغرق هذا وقتًا طويلًا. جرّب فترة أقصر أو صفوفًا أقل، أو حاول مرة أخرى بعد قليل',
  'The server is busy. Try again in a moment': 'الخادم مشغول. حاول مرة أخرى بعد قليل',
  'You are not allowed to do that': 'غير مسموح لك بذلك',
  'That is still linked to other records': 'هذا ما زال مرتبطًا بسجلات أخرى',
  'A value is missing or outside what is allowed': 'قيمة ناقصة أو خارج المسموح',
  'That date is not valid': 'هذا التاريخ غير صحيح',
  'A number is too large': 'رقم كبير جدًا',
  'A text is too long': 'نص طويل جدًا',
  'A value is not in the right form': 'قيمة ليست بالشكل الصحيح',
  'The tax registration number is 9 digits': 'رقم التسجيل الضريبي 9 أرقام',
  'The ETA activity code is 4 digits': 'كود النشاط لدى المصلحة 4 أرقام',
  'A business tax registration number is 9 digits': 'رقم التسجيل الضريبي للشركة 9 أرقام',
  'A national ID is 14 digits': 'الرقم القومي 14 رقمًا',
  'Line {n}': 'السطر {n}',
  '{field}: at most {n} characters': '{field}: {n} حرفًا على الأكثر',
  'choose an item': 'اختر صنفًا',
  'the quantity must be above 0, with at most 3 decimals': 'يجب أن تكون الكمية أكبر من صفر، بثلاث خانات عشرية على الأكثر',
  'the price must be 0 or more': 'يجب أن يكون السعر صفرًا أو أكثر',
  'the cost must be 0 or more': 'يجب أن تكون التكلفة صفرًا أو أكثر',
  '7 to 15 digits (spaces, dashes and a leading + are fine)': 'من 7 إلى 15 رقمًا (المسافات والشرطات و+ في البداية مقبولة)',
  // database rules (sql/114)
  'the date cannot be after today': 'لا يمكن أن يكون التاريخ بعد اليوم',
  'the date must be between 1900 and 2100': 'يجب أن يكون التاريخ بين 1900 و2100',
  'the due time is in the past': 'موعد الاستحقاق في الماضي',
  // the country-aware phone rule (packages/shared/src/phone.ts; Ben, 25 Nov 2026)
  // the phone rule by company region (packages/shared/src/phone.ts, sql/117; Ben, 25 Nov 2026)
  "a phone number is 10 to 15 digits and starts with + or 00 and the country code, or with 0 for a number in your company's country":
    'رقم الهاتف من 10 إلى 15 رقمًا ويبدأ بـ + أو 00 ثم كود الدولة، أو بـ 0 لرقم داخل دولة شركتك',
  'Customer name': 'اسم العميل',
  'Supplier name': 'اسم المورد',
  'Tax ID': 'الرقم الضريبي',
  'Task title': 'عنوان المهمة',
  'Line memo': 'بيان السطر',
  'Enter a valid email address': 'أدخل بريدًا إلكترونيًا صحيحًا',
  // an item without a group under the group code rule (Ben's live test, 30 Nov 2026)
  'Choose an item group: this company gives item codes by group': 'اختر مجموعة الصنف: هذه الشركة تعطي أكواد الأصناف حسب المجموعة',
  // a request body over its route's size limit (apps/api/src/middleware/bodyLimit.ts; Ben, 30 Nov 2026)
  'This is too large to send. Make it smaller, or send it in parts': 'هذا أكبر من أن يُرسل. صغّره أو أرسله على أجزاء',
  // the licence of an on-premises server (sql/119, apps/api/src/lib/licence.ts)
  'This server is read-only: its licence has expired or is not valid. You can still look, print and export. An owner can upload a new licence under Settings, Licence':
    'هذا الخادم للقراءة فقط: انتهى ترخيصه أو هو غير صالح. ما زال بإمكانك العرض والطباعة والتصدير. يمكن للمالك رفع ترخيص جديد من الإعدادات، الترخيص',
  'This server is read-only until a valid licence is uploaded': 'هذا الخادم للقراءة فقط حتى يُرفع ترخيص صالح',
  'The licence limit is reached': 'تم بلوغ حد الترخيص',
  'The licence of this server does not include this app': 'ترخيص هذا الخادم لا يشمل هذا التطبيق',
  'This server can not check licences yet: it needs the update that holds our licence key': 'لا يستطيع هذا الخادم فحص التراخيص بعد: يحتاج التحديث الذي يحمل مفتاح الترخيص الخاص بنا',
  'This licence file is not signed by us, or it was changed after signing': 'ملف الترخيص هذا ليس موقّعًا منا، أو تم تغييره بعد التوقيع',
  'Choose the licence file you received': 'اختر ملف الترخيص الذي استلمته',
  'This is not a licence file': 'هذا ليس ملف ترخيص',
  'the licence file is missing a field': 'ينقص ملف الترخيص حقل',
  'the licence file can not be read': 'لا يمكن قراءة ملف الترخيص',
  // a typed item code that is taken (Ben's live test, 25 Nov 2026)
  'This item code is already used; choose another code': 'كود الصنف هذا مستخدم بالفعل؛ اختر كودًا آخر',
  'This item code was used by a removed item; choose another code': 'كود الصنف هذا استُخدم لصنف محذوف؛ اختر كودًا آخر',
  "The supplier's invoice number": 'رقم فاتورة المورد',

  // Which state is needed and who acts next (sql/120, packages/shared/src/stateReasons.ts). Machine draft for Ben's review.
  'This request is already approved. It now waits for the warehouse to issue the goods.':
    'تم اعتماد هذا الطلب بالفعل. وهو الآن بانتظار أن يصرف المستودع البضاعة.',
  'This request is already approved and issued. Nothing is left to decide.':
    'تم اعتماد هذا الطلب وصُرف بالفعل. لم يعد هناك ما يُقرَّر.',
  'This request was already rejected. If the goods are still needed, make a new request.':
    'رُفض هذا الطلب بالفعل. إذا كانت البضاعة ما زالت مطلوبة، أنشئ طلبًا جديدًا.',
  'This request was cancelled. If the goods are still needed, make a new request.':
    'أُلغي هذا الطلب. إذا كانت البضاعة ما زالت مطلوبة، أنشئ طلبًا جديدًا.',
  'This request must be approved first. It is waiting for a manager to approve it.':
    'يجب اعتماد هذا الطلب أولًا. وهو بانتظار اعتماد مدير.',
  'This request is already issued. The goods have left the warehouse.': 'صُرف هذا الطلب بالفعل. خرجت البضاعة من المستودع.',
  'This request was rejected, so nothing can be issued. If the goods are still needed, make a new request.':
    'رُفض هذا الطلب، لذا لا يمكن صرف شيء. إذا كانت البضاعة ما زالت مطلوبة، أنشئ طلبًا جديدًا.',
  'This request was cancelled, so nothing can be issued. If the goods are still needed, make a new request.':
    'أُلغي هذا الطلب، لذا لا يمكن صرف شيء. إذا كانت البضاعة ما زالت مطلوبة، أنشئ طلبًا جديدًا.',
  'This request is already issued, so it can no longer be cancelled.': 'صُرف هذا الطلب بالفعل، لذا لم يعد من الممكن إلغاؤه.',
  'This request was rejected, so there is nothing to cancel.': 'رُفض هذا الطلب، لذا لا يوجد ما يُلغى.',
  'This request is already cancelled.': 'أُلغي هذا الطلب بالفعل.',
  'This request is already issued, so its reason can no longer change.': 'صُرف هذا الطلب بالفعل، لذا لم يعد من الممكن تغيير سببه.',
  'This request was rejected, so its reason can no longer change.': 'رُفض هذا الطلب، لذا لم يعد من الممكن تغيير سببه.',
  'This request was cancelled, so its reason can no longer change.': 'أُلغي هذا الطلب، لذا لم يعد من الممكن تغيير سببه.',
  'This transfer is already approved. It now waits to be dispatched from the sending warehouse.':
    'تم اعتماد هذا التحويل بالفعل. وهو الآن بانتظار إرساله من المستودع المصدر.',
  'This transfer is already approved and on its way. It now waits to be received at the receiving warehouse.':
    'تم اعتماد هذا التحويل وهو في الطريق. وهو الآن بانتظار استلامه في المستودع الوجهة.',
  'This transfer is already complete: the goods were received.': 'اكتمل هذا التحويل بالفعل: استُلمت البضاعة.',
  'This transfer was already rejected. If the goods still need to move, make a new transfer.':
    'رُفض هذا التحويل بالفعل. إذا كانت البضاعة ما زالت تحتاج إلى النقل، أنشئ تحويلًا جديدًا.',
  'This transfer was cancelled. If the goods still need to move, make a new transfer.':
    'أُلغي هذا التحويل. إذا كانت البضاعة ما زالت تحتاج إلى النقل، أنشئ تحويلًا جديدًا.',
  'This transfer must be approved first. It is waiting for a manager to approve it.':
    'يجب اعتماد هذا التحويل أولًا. وهو بانتظار اعتماد مدير.',
  'This transfer is already dispatched. It now waits to be received at the receiving warehouse.':
    'أُرسل هذا التحويل بالفعل. وهو الآن بانتظار استلامه في المستودع الوجهة.',
  'This transfer was rejected, so it cannot be dispatched. If the goods still need to move, make a new transfer.':
    'رُفض هذا التحويل، لذا لا يمكن إرساله. إذا كانت البضاعة ما زالت تحتاج إلى النقل، أنشئ تحويلًا جديدًا.',
  'This transfer was cancelled, so it cannot be dispatched. If the goods still need to move, make a new transfer.':
    'أُلغي هذا التحويل، لذا لا يمكن إرساله. إذا كانت البضاعة ما زالت تحتاج إلى النقل، أنشئ تحويلًا جديدًا.',
  'This transfer has not been sent yet. It must be approved and dispatched first: it is waiting for a manager to approve it.':
    'لم يُرسَل هذا التحويل بعد. يجب اعتماده وإرساله أولًا: وهو بانتظار اعتماد مدير.',
  'This transfer has not been sent yet. It is approved and waits to be dispatched from the sending warehouse.':
    'لم يُرسَل هذا التحويل بعد. اعتُمد وهو بانتظار إرساله من المستودع المصدر.',
  'These goods were already received.': 'استُلمت هذه البضاعة بالفعل.',
  'This transfer was rejected, so there is nothing to receive.': 'رُفض هذا التحويل، لذا لا يوجد ما يُستلم.',
  'This transfer was cancelled, so there is nothing to receive.': 'أُلغي هذا التحويل، لذا لا يوجد ما يُستلم.',
  'This transfer is already on its way, so it can no longer be cancelled. Receive it at the receiving warehouse.':
    'هذا التحويل في الطريق بالفعل، لذا لم يعد من الممكن إلغاؤه. استلمه في المستودع الوجهة.',
  'This transfer is already complete, so it can no longer be cancelled.': 'اكتمل هذا التحويل بالفعل، لذا لم يعد من الممكن إلغاؤه.',
  'This transfer was rejected, so there is nothing to cancel.': 'رُفض هذا التحويل، لذا لا يوجد ما يُلغى.',
  'This transfer is already cancelled.': 'أُلغي هذا التحويل بالفعل.',
  'This count is already submitted and waits for a manager to approve it. Its quantities can no longer change.':
    'أُرسل هذا الجرد بالفعل وهو بانتظار اعتماد مدير. لم يعد من الممكن تغيير كمياته.',
  'This count is already approved and applied to stock. To count again, start a new count.':
    'تم اعتماد هذا الجرد وطُبّق على المخزون بالفعل. للعد مرة أخرى، ابدأ جردًا جديدًا.',
  'This count was rejected. To count again, start a new count.': 'رُفض هذا الجرد. للعد مرة أخرى، ابدأ جردًا جديدًا.',
  'This count was cancelled. To count again, start a new count.': 'أُلغي هذا الجرد. للعد مرة أخرى، ابدأ جردًا جديدًا.',
  'This count is not submitted yet. Every quantity must be entered and the count submitted first.':
    'لم يُرسَل هذا الجرد بعد. يجب إدخال كل الكميات وإرسال الجرد أولًا.',
  'This count is already approved and applied to stock.': 'تم اعتماد هذا الجرد وطُبّق على المخزون بالفعل.',
  'This count was already rejected.': 'رُفض هذا الجرد بالفعل.',
  'This count was cancelled.': 'أُلغي هذا الجرد.',
  'This count is already applied to stock, so it can no longer be cancelled.': 'طُبّق هذا الجرد على المخزون بالفعل، لذا لم يعد من الممكن إلغاؤه.',
  'This count was rejected, so there is nothing to cancel.': 'رُفض هذا الجرد، لذا لا يوجد ما يُلغى.',
  'This count is already cancelled.': 'أُلغي هذا الجرد بالفعل.',
  'This adjustment is already approved and applied to stock.': 'تم اعتماد هذه التسوية وطُبّقت على المخزون بالفعل.',
  'This adjustment was already rejected.': 'رُفضت هذه التسوية بالفعل.',
  'This adjustment was cancelled.': 'أُلغيت هذه التسوية.',
  'This adjustment is already applied to stock, so it can no longer be cancelled.':
    'طُبّقت هذه التسوية على المخزون بالفعل، لذا لم يعد من الممكن إلغاؤها.',
  'This adjustment was rejected, so there is nothing to cancel.': 'رُفضت هذه التسوية، لذا لا يوجد ما يُلغى.',
  'This adjustment is already cancelled.': 'أُلغيت هذه التسوية بالفعل.',
  'You have already approved this request. It now waits for another approver.':
    'لقد اعتمدت هذا الطلب بالفعل. وهو الآن بانتظار اعتماد معتمِد آخر.',
  'You have already approved this transfer. It now waits for another approver.':
    'لقد اعتمدت هذا التحويل بالفعل. وهو الآن بانتظار اعتماد معتمِد آخر.',

  // Batch 2: sales orders, invoices, drafts, notes, purchase orders and supplier notes (sql/125, SALES_STATE_REASONS). Machine draft.
  'Stock was already requested for this order. The request is waiting for a manager to approve it.':
    'طُلب المخزون لهذا الأمر بالفعل. والطلب بانتظار اعتماد مدير.',
  'Stock was already requested and approved for this order. It now waits for the warehouse to issue the goods.':
    'طُلب المخزون لهذا الأمر واعتُمد بالفعل. وهو الآن بانتظار أن يصرف المستودع البضاعة.',
  'This order is already delivered. Nothing more can be requested.': 'سُلّم هذا الأمر بالفعل. لا يمكن طلب المزيد.',
  'Stock was already requested for this order.': 'طُلب المخزون لهذا الأمر بالفعل.',
  'This order was cancelled, so no stock can be requested for it.': 'أُلغي هذا الأمر، لذا لا يمكن طلب مخزون له.',
  'This order is already delivered, so it can no longer be cancelled.': 'سُلّم هذا الأمر بالفعل، لذا لم يعد من الممكن إلغاؤه.',
  'This order is already cancelled.': 'أُلغي هذا الأمر بالفعل.',
  'Stock was already requested for this order, so its units can no longer change.':
    'طُلب المخزون لهذا الأمر بالفعل، لذا لم يعد من الممكن تغيير وحداته.',
  'This order was cancelled, so its units can no longer change.': 'أُلغي هذا الأمر، لذا لم يعد من الممكن تغيير وحداته.',
  'This order was cancelled, so it cannot be shipped.': 'أُلغي هذا الأمر، لذا لا يمكن شحنه.',
  'This invoice is already void.': 'أُبطلت هذه الفاتورة بالفعل.',
  'This invoice is void, so no credit or debit note can be made for it.':
    'هذه الفاتورة مُبطلة، لذا لا يمكن إنشاء إشعار دائن أو مدين لها.',
  'This draft is already issued as an invoice, so it can no longer change. To correct the invoice, make a credit or debit note.':
    'صدرت هذه المسودة كفاتورة بالفعل، لذا لم يعد من الممكن تغييرها. لتصحيح الفاتورة، أنشئ إشعارًا دائنًا أو مدينًا.',
  'This draft was discarded, so it can no longer change. Make a new draft.':
    'تم تجاهل هذه المسودة، لذا لم يعد من الممكن تغييرها. أنشئ مسودة جديدة.',
  'This draft is already issued as an invoice.': 'صدرت هذه المسودة كفاتورة بالفعل.',
  'This draft was discarded, so it cannot be issued. Make a new draft.':
    'تم تجاهل هذه المسودة، لذا لا يمكن إصدارها. أنشئ مسودة جديدة.',
  'This draft is already issued as an invoice, so it can no longer be discarded. To cancel the invoice, void it.':
    'صدرت هذه المسودة كفاتورة بالفعل، لذا لم يعد من الممكن تجاهلها. لإلغاء الفاتورة، أبطِلها.',
  'This draft is already discarded.': 'تم تجاهل هذه المسودة بالفعل.',
  'This note is already approved.': 'تم اعتماد هذا الإشعار بالفعل.',
  'This note was already rejected. If it is still needed, make a new note.':
    'رُفض هذا الإشعار بالفعل. إذا كان ما زال مطلوبًا، أنشئ إشعارًا جديدًا.',
  'This note was cancelled. If it is still needed, make a new note.': 'أُلغي هذا الإشعار. إذا كان ما زال مطلوبًا، أنشئ إشعارًا جديدًا.',
  'The invoice of this note is void, so the note cannot be approved. Reject it instead.':
    'فاتورة هذا الإشعار مُبطلة، لذا لا يمكن اعتماد الإشعار. ارفضه بدلًا من ذلك.',
  'This note is already approved, so it can no longer be cancelled.': 'تم اعتماد هذا الإشعار بالفعل، لذا لم يعد من الممكن إلغاؤه.',
  'This note was rejected, so there is nothing to cancel.': 'رُفض هذا الإشعار، لذا لا يوجد ما يُلغى.',
  'This note is already cancelled.': 'أُلغي هذا الإشعار بالفعل.',
  'This purchase order is already approved. It now waits for the goods to arrive.':
    'تم اعتماد أمر الشراء هذا بالفعل. وهو الآن بانتظار وصول البضاعة.',
  'This purchase order does not need approval. It now waits for the goods to arrive.':
    'أمر الشراء هذا لا يحتاج إلى اعتماد. وهو الآن بانتظار وصول البضاعة.',
  'This purchase order was already rejected.': 'رُفض أمر الشراء هذا بالفعل.',
  'This purchase order is already received. Nothing is left to decide.': 'استُلم أمر الشراء هذا بالفعل. لم يعد هناك ما يُقرَّر.',
  'This purchase order was cancelled. Nothing is left to decide.': 'أُلغي أمر الشراء هذا. لم يعد هناك ما يُقرَّر.',
  'This purchase order must be approved first. It is waiting for a manager to approve it.':
    'يجب اعتماد أمر الشراء هذا أولًا. وهو بانتظار اعتماد مدير.',
  'This purchase order was rejected, so it cannot be confirmed.': 'رُفض أمر الشراء هذا، لذا لا يمكن تأكيده.',
  'This purchase order is already received, so it can no longer be confirmed.':
    'استُلم أمر الشراء هذا بالفعل، لذا لم يعد من الممكن تأكيده.',
  'This purchase order was cancelled, so it cannot be confirmed.': 'أُلغي أمر الشراء هذا، لذا لا يمكن تأكيده.',
  'This purchase order is already received, so it can no longer be cancelled.':
    'استُلم أمر الشراء هذا بالفعل، لذا لم يعد من الممكن إلغاؤه.',
  'This purchase order is already cancelled.': 'أُلغي أمر الشراء هذا بالفعل.',
  'Part of this purchase order was already received, so it can no longer be cancelled. Close it instead: receive it and say the rest will not come.':
    'استُلم جزء من أمر الشراء هذا بالفعل، لذا لم يعد من الممكن إلغاؤه. أغلقه بدلًا من ذلك: استلمه وحدّد أن الباقي لن يصل.',
  'This purchase order is already received and closed.': 'استُلم أمر الشراء هذا وأُغلق بالفعل.',
  'This purchase order was cancelled, so nothing can be received.': 'أُلغي أمر الشراء هذا، لذا لا يمكن استلام شيء.',
  'This purchase order is already received, so its units can no longer change.':
    'استُلم أمر الشراء هذا بالفعل، لذا لم يعد من الممكن تغيير وحداته.',
  'This purchase order was cancelled, so its units can no longer change.': 'أُلغي أمر الشراء هذا، لذا لم يعد من الممكن تغيير وحداته.',
  'Goods were already received on this purchase order, so its units can no longer change.':
    'استُلمت بضاعة على أمر الشراء هذا بالفعل، لذا لم يعد من الممكن تغيير وحداته.',
  'This supplier note is already approved.': 'تم اعتماد إشعار المورد هذا بالفعل.',
  'This supplier note was already rejected. If it is still needed, make a new note.':
    'رُفض إشعار المورد هذا بالفعل. إذا كان ما زال مطلوبًا، أنشئ إشعارًا جديدًا.',
  'This supplier note was cancelled. If it is still needed, make a new note.':
    'أُلغي إشعار المورد هذا. إذا كان ما زال مطلوبًا، أنشئ إشعارًا جديدًا.',
  'This supplier note is already approved, so it can no longer be cancelled.':
    'تم اعتماد إشعار المورد هذا بالفعل، لذا لم يعد من الممكن إلغاؤه.',
  'This supplier note was rejected, so there is nothing to cancel.': 'رُفض إشعار المورد هذا، لذا لا يوجد ما يُلغى.',
  'This supplier note is already cancelled.': 'أُلغي إشعار المورد هذا بالفعل.',
};
