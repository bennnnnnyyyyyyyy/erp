import { PEOPLE } from '../data';
import type { H, ListCfg, Tone } from '../kit/BxList';
import { Facts, Fields, type RecCfg } from '../kit/BxRecord';
import type { Key } from '../words';

// Settings area of the new ERP screens (bx): the setting groups as a list, each opening as a record with its current values. The
// values are the sample company's (read only here); changing one goes to "coming next" until the setting forms are built.
// Nothing about a customer is fixed in the code: name, currency, time zone, tax and rules are all company settings.

type Setting = { id: string; title: Key; group: 'company' | 'people' | 'rules'; about: Key };
const SETTINGS: Setting[] = [
  { id: 'company', title: 'sCompany', group: 'company', about: 'sCompanyAbout' },
  { id: 'region', title: 'sRegion', group: 'company', about: 'sRegionAbout' },
  { id: 'tax', title: 'sTax', group: 'company', about: 'sTaxAbout' },
  { id: 'warehouses', title: 'sWarehouses', group: 'company', about: 'sWarehousesAbout' },
  { id: 'people', title: 'sPeople', group: 'people', about: 'sPeopleAbout' },
  { id: 'approvals', title: 'sApprovals', group: 'rules', about: 'sApprovalsAbout' },
  { id: 'numbers', title: 'sNumbers', group: 'rules', about: 'sNumbersAbout' },
  { id: 'modules', title: 'sModules', group: 'rules', about: 'sModulesAbout' },
];
const GROUP: Record<string, [Key, Tone]> = { company: ['sgCompany', 'info'], people: ['sgPeople', 'ok'], rules: ['sgRules', 'warn'] };
const ROLE: Record<string, Key> = { u1: 'roleOwner', u2: 'roleManager', u3: 'roleMember' };
const yes = (h: H) => h.t('yesWord'); const no = (h: H) => h.t('noWord');

export const settingsList: ListCfg<Setting> = {
  key: 'oldsettings', title: 'settings', area: 'settings', areaTo: '/bx/settings-old',
  rows: () => SETTINGS, id: (s) => s.id, search: (s, h) => `${h.t(s.title)} ${h.t(s.about)}`,
  cols: [
    { k: 'title', label: 'setting', get: (s, h) => h.t(s.title), sort: (s, h) => h.t(s.title) },
    { k: 'about', label: 'whatItShows', get: (s, h) => h.t(s.about), muted: true },
  ],
  status: { get: (s) => s.group, label: (g, h) => h.t(GROUP[g]![0]), tone: (g) => GROUP[g]![1], order: ['company', 'people', 'rules'] },
  facts: (s, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t(GROUP[s.group]![0])}</p><h2 className="bx-h2">{h.t(s.title)}</h2></div></header>
      <p className="bx-small">{h.t(s.about)}</p>
    </>
  ),
  open: (s) => `/bx/settings-old/${s.id}`,
};

export const settingRecord: RecCfg<Setting> = {
  key: 'oldsetting', area: 'settings', areaTo: '/bx/settings-old', list: 'settings', listTo: '/bx/settings-old',
  find: (_d, id) => SETTINGS.find((s) => s.id === id), all: () => SETTINGS, id: (s) => s.id,
  kicker: 'setting', title: (s, h) => h.t(s.title),
  primary: () => ({ label: 'change', icon: 'gear', to: '/bx/soon/settings' }),
  summary: (s, h) => [{ label: 'setting', value: h.t(s.title) }, { label: 'kindCol', value: h.t(GROUP[s.group]![0]) }],
  sections: (s, h) => {
    if (s.id === 'company') return [{ title: 'general', body: <Fields items={[{ label: h.t('sCompanyName'), value: h.t('sampleCompany') }, { label: h.t('sLegalForm'), value: h.t('sLlc') }, { label: h.t('sTaxNo'), value: '—' }, { label: h.t('sCommercialReg'), value: '—' }, { label: h.t('city'), value: h.ar ? 'القاهرة' : 'Cairo' }]} /> }];
    if (s.id === 'region') return [{ title: 'general', body: <Fields items={[{ label: h.t('currency'), value: 'EGP' }, { label: h.t('sTimeZone'), value: 'Africa/Cairo' }, { label: h.t('sLanguages'), value: h.ar ? 'العربية، الإنجليزية' : 'Arabic, English' }, { label: h.t('sWeekStart'), value: h.t('saturday') }, { label: h.t('sFiscalYear'), value: h.t('sJanDec') }]} /> }];
    if (s.id === 'tax') return [{ title: 'general', body: <Fields items={[{ label: h.t('sVatRegistered'), value: yes(h) }, { label: h.t('sVatRate'), value: '14%' }, { label: h.t('sEInvoicing'), value: h.t('sNotConnected') }, { label: h.t('sVatReturn'), value: h.t('sMonthly') }]} /> }];
    if (s.id === 'warehouses') return [{ title: 'sWarehouses', body: <table className="bx-table"><thead><tr><th scope="col">{h.t('warehouseCol')}</th><th scope="col">{h.t('code')}</th></tr></thead><tbody>{h.d.warehouses.map((w) => <tr key={w.id}><td>{w.name}</td><td className="bx-muted">{w.id.toUpperCase()}</td></tr>)}</tbody></table> }];
    if (s.id === 'people') return [{ title: 'sPeople', body: <table className="bx-table"><thead><tr><th scope="col">{h.t('sName')}</th><th scope="col">{h.t('sRole')}</th></tr></thead><tbody>{Object.entries(PEOPLE).map(([id, p]) => <tr key={id}><td>{h.ar ? p.nameAr : p.name}</td><td>{h.t(ROLE[id] ?? 'roleMember')}</td></tr>)}</tbody></table> }];
    if (s.id === 'approvals') return [{ title: 'general', body: <Fields items={[{ label: h.t('sOutNeedsApproval'), value: yes(h) }, { label: h.t('sSelfApprove'), value: no(h) }, { label: h.t('sOwnersSelf'), value: no(h) }, { label: h.t('sChannels'), value: h.ar ? 'التطبيق، واتساب' : 'In the app, WhatsApp' }]} /> }];
    if (s.id === 'numbers') return [{ title: 'general', body: <Fields items={[{ label: h.t('salesOrders'), value: 'SO-0001' }, { label: h.t('invoices'), value: 'INV-0001' }, { label: h.t('purchaseOrders'), value: 'PO-0001' }, { label: h.t('requests'), value: 'OUT-0001' }, { label: h.t('transfers'), value: 'TR-000001' }, { label: h.t('journal'), value: 'JE-00001' }]} /> }];
    return [{ title: 'sModules', body: <Fields items={[{ label: h.t('sales'), value: yes(h) }, { label: h.t('purchasing'), value: yes(h) }, { label: h.t('stock'), value: yes(h) }, { label: h.t('accounting'), value: yes(h) }, { label: h.t('reports'), value: yes(h) }]} /> }];
  },
  side: (s, h) => [{ title: 'aboutSetting', body: <Facts items={[{ label: h.t('sWhoCanChange'), value: h.t(s.group === 'rules' || s.id === 'tax' ? 'sOwnersOnly' : 'sOwnersAdmins') }, { label: h.t('sAudited'), value: yes(h) }]} /> }, { title: 'whatItShows', body: <p className="bx-small">{h.t(s.about)}</p> }],
};
