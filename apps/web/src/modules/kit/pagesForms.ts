import { T } from './ListKit';
import { type Field, formScreen } from './FormKit';

// Settings pages and forms in the form kit (new UI, Design Lab 2). Sample values only; in the Lab "Save" sends nothing.

const yes = (key: string, label: string, on = true, hint?: string): Field => ({ key, label, kind: 'toggle', value: on ? 'yes' : 'no', ...(hint ? { hint } : {}) });
const text = (key: string, label: string, value: string, hint?: string): Field => ({ key, label, kind: 'text', value, ...(hint ? { hint } : {}) });
const num = (key: string, label: string, value: string, hint?: string): Field => ({ key, label, kind: 'number', value, ...(hint ? { hint } : {}) });
const pick = (key: string, label: string, value: string, options: [string, string][], hint?: string): Field => ({ key, label, kind: 'select', value, options: options.map(([v, l]) => ({ value: v, label: l })), ...(hint ? { hint } : {}) });
const WH: [string, string][] = [['w1', 'Main warehouse, Cairo'], ['w2', 'Alexandria store']];
const ITEMS: [string, string][] = [['i1', 'Safety gloves'], ['i2', 'Packing tape'], ['i3', 'Carton 40x30']];

// ---------------------------------------------------------------- settings
export const GeneralSettingsNew = formScreen({
  key: 'general', section: T('Settings'), title: T('General'), save: T('Save'),
  sections: [
    { id: 'company', title: T('Company'), fields: [text('name', T('Company name'), 'Demo Trading Co.'), pick('country', T('Where does your company work?'), 'EG', [['EG', T('Only in Egypt')], ['AE', T('Only in United Arab Emirates')], ['none', T('In several countries')]])] },
    { id: 'money', title: T('Money and time'), fields: [pick('currency', T('Currency'), 'EGP', [['EGP', 'EGP'], ['USD', 'USD'], ['AED', 'AED']]), text('tz', T('Time zone'), 'Africa/Cairo'), pick('datefmt', T('Date format'), 'dmy', [['dmy', '31/12/2026'], ['ymd', '2026-12-31']])] },
    { id: 'week', title: T('Work week'), fields: [text('days', T('Workdays'), 'Sun–Thu'), text('start', T('Start time'), '09:00'), text('end', T('End time'), '17:00')] },
  ],
});
export const MySettingsNew = formScreen({
  key: 'mysettings', section: T('Settings'), title: T('My settings'), save: T('Save'),
  sections: [
    { id: 'me', title: T('About me'), fields: [text('name', T('Name'), 'Layla Hassan'), text('phone', T('Phone'), '+20 100 123 4567', T('Used for WhatsApp approvals.'))] },
    { id: 'look', title: T('Language and look'), fields: [pick('lang', T('Language'), 'en', [['en', 'English'], ['ar', 'العربية']]), yes('dark', T('Dark mode'), false)] },
    { id: 'notify', title: T('Notifications'), fields: [yes('wa', T('Send me approvals on WhatsApp')), yes('mail', T('Send me a daily email'), false)] },
  ],
});
export const LicenceNew = formScreen({
  key: 'licence', section: T('Settings'), title: T('Licence'), save: T('Upload the licence'),
  sections: [{ id: 'lic', title: T('This server’s licence'), note: T('Only for companies that run the ERP on their own server.'), fields: [text('holder', T('Licensed to'), 'Demo Trading Co.'), text('expires', T('Ends on'), '2027-11-30'), num('users', T('Users allowed'), '25')] }],
});
export const IntegrationsNew = formScreen({
  key: 'integrations', section: T('Settings'), title: T('Integrations'), save: T('Save'),
  sections: [
    { id: 'shop', title: T('Online shop'), fields: [yes('shopify', T('Take orders from Shopify'), false), text('shopurl', T('Shop address'), 'demo-shop.myshopify.com')] },
    { id: 'pay', title: T('Payment links'), fields: [yes('paymob', T('Send payment links'), false)] },
    { id: 'ship', title: T('Shipping'), fields: [yes('bosta', T('Book deliveries with Bosta'), false)] },
    { id: 'ai', title: T('Reading bills'), fields: [pick('ai', T('Reader'), 'off', [['off', T('Off')], ['on', T('On')]], T('Reads photos of supplier bills.'))] },
  ],
});
export const DocumentSettingsNew = formScreen({
  key: 'docsettings', section: T('Settings'), title: T('Invoices and documents'), save: T('Save'),
  sections: [
    { id: 'look', title: T('Layout'), fields: [pick('layout', T('Layout'), 'classic', [['classic', T('Classic')], ['modern', T('Modern')], ['eta', T('Tax authority (ETA)')]]), yes('both', T('Arabic and English side by side'))] },
    { id: 'text', title: T('Texts'), fields: [text('footer', T('Footer'), 'Thank you for your business.'), text('bank', T('Bank details'), 'CIB 100012345678')] },
  ],
});
export const EInvoicingNew = formScreen({
  key: 'einvoicing', section: T('Settings'), title: T('E-invoicing'), save: T('Save'),
  sections: [{ id: 'eta', title: T('Egyptian Tax Authority'), fields: [text('regno', T('Tax registration number'), '123-456-789'), text('activity', T('Activity code'), '4690'), yes('auto', T('Submit invoices automatically'), false)] }],
});
export const InventorySettingsNew = formScreen({
  key: 'invsettings', section: T('Stock'), title: T('Inventory settings'), save: T('Save'),
  sections: [
    { id: 'codes', title: T('Item codes'), fields: [pick('codes', T('Item codes'), 'group', [['group', T('By item group')], ['free', T('Typed freely')]])] },
    { id: 'rules', title: T('Rules'), fields: [yes('negative', T('Allow stock below zero'), false), yes('batches', T('Track batches and expiry'))] },
  ],
});
export const ApprovalPoliciesNew = formScreen({
  key: 'approvalpolicies', section: T('Stock'), title: T('Approval policies'), save: T('Save'),
  sections: [
    { id: 'requests', title: T('Requests'), fields: [num('minqty', T('Ask for approval from this quantity'), '0', T('0 = every request needs approval.')), num('approvals', T('Approvals needed'), '1')] },
    { id: 'self', title: T('Approving your own'), fields: [yes('ownerself', T('Owners may approve their own'), false, T('Off by default; each such decision is marked in the audit log.'))] },
  ],
});
export const AccountingSetupNew = formScreen({
  key: 'acctsetup', section: T('Accounting'), title: T('Accounting setup'), save: T('Save'),
  sections: [
    { id: 'year', title: T('Financial year'), fields: [pick('start', T('Year starts in'), '1', [['1', T('January')], ['7', T('July')]]), text('opening', T('Opening balances on'), '2026-01-01')] },
    { id: 'roles', title: T('Head accountants'), fields: [text('heads', T('People who may post without approval'), 'Layla Hassan')] },
    { id: 'on', title: T('Switch on'), fields: [yes('on', T('Accounting is on'))] },
  ],
});
export const ConnectPhoneNew = formScreen({
  key: 'connectphone', section: T('People'), title: T('Connect WhatsApp and Telegram'), save: T('Connect'),
  sections: [
    { id: 'wa', title: T('WhatsApp'), fields: [text('wanum', T('Your WhatsApp number'), '+20 100 123 4567'), yes('waon', T('Get approvals on WhatsApp'))] },
    { id: 'tg', title: T('Telegram'), fields: [yes('tgon', T('Get approvals on Telegram'), false)] },
  ],
});

// ---------------------------------------------------------------- forms
export const ReceiveGoodsNew = formScreen({
  key: 'receive', section: T('Stock'), title: T('Receive goods'), save: T('Receive'), intro: T('Goods that came in: from a purchase order, or without one.'),
  sections: [
    { id: 'from', title: T('From'), fields: [pick('po', T('Purchase order'), 'po1', [['po1', 'PO-0007 · Nile Packaging Co.'], ['none', T('Without an order')]]), pick('wh', T('Warehouse'), 'w1', WH), text('note', T('Supplier delivery note'), 'DN-88120')] },
    { id: 'lines', title: T('What came in'), fields: [num('q1', 'Pallet wrap 23 micron', '50'), num('q2', 'Corner boards', '300')] },
  ],
});
export const NewTransferNew = formScreen({
  key: 'newtransfer', section: T('Stock'), title: T('Move between warehouses'), save: T('Ask for approval'),
  sections: [
    { id: 'where', title: T('From and to'), fields: [pick('from', T('From'), 'w1', WH), pick('to', T('To'), 'w2', WH), text('reason', T('Reason'), 'Refill the branch')] },
    { id: 'what', title: T('What to move'), fields: [pick('item', T('Item'), 'i1', ITEMS), num('qty', T('Quantity'), '80')] },
  ],
});
export const CountStockNew = formScreen({
  key: 'countstock', section: T('Stock'), title: T('Count stock'), save: T('Send the count'),
  sections: [
    { id: 'where', title: T('Where'), fields: [pick('wh', T('Warehouse'), 'w1', WH)] },
    { id: 'count', title: T('What you counted'), note: T('Type what is on the shelf; the difference is worked out for you.'), fields: [num('c1', 'Safety gloves', '416'), num('c2', 'Packing tape', '18'), num('c3', 'Carton 40x30', '460')] },
  ],
});
export const ImportNew = formScreen({
  key: 'import', section: T('Settings'), title: T('Import from a file'), save: T('Check the file'),
  sections: [
    { id: 'what', title: T('What to import'), fields: [pick('kind', T('Import'), 'items', [['items', T('Items')], ['customers', T('Customers')], ['suppliers', T('Suppliers')], ['opening', T('Opening stock')]])] },
    { id: 'file', title: T('The file'), fields: [text('file', T('File'), 'items.xlsx', T('Excel or CSV; the first row holds the column names.')), yes('update', T('Update rows that already exist'), false)] },
  ],
});
export const SetupWizardNew = formScreen({
  key: 'setupwizard', section: T('Set up'), title: T('Set up your company'), save: T('Finish'),
  sections: [
    { id: 'wh', title: T('Your first warehouse'), fields: [text('whname', T('Warehouse name'), 'Main warehouse'), text('city', T('City'), 'Cairo')] },
    { id: 'items', title: T('Your items'), fields: [pick('how', T('How to add them'), 'file', [['file', T('From a file')], ['hand', T('One by one')]])] },
    { id: 'people', title: T('Your team'), fields: [text('invite', T('Invite by email'), 'karim@example.com')] },
  ],
});
