import { type ReactNode, useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { AgeKey, AgeWords, ages, allInvoices, chev, cityName, CreditWords, facts, invTotal, Lnk, notDue, personName, withVat } from './shared';
import { Missing } from './Missing';
import { BUYER_TAX_ID, CUSTOMER_SINCE } from './facts';
import { SW } from './words';

// A customer, version F: master data you can edit (after SAP Business One's business partner master data: behaviour only). A header
// of fixed facts (code, name, type, currency, balance with a link to what makes it up), then tabs: General, Contact person, Address,
// Payment terms, Account balance. "Edit" turns the fields into inputs that check what you type as you type; Save keeps the change on
// this page (the sample build has no customer-change call yet), Cancel puts it back.
type Tab = 'general' | 'contact' | 'address' | 'terms' | 'balance';
const TABS: Tab[] = ['general', 'contact', 'address', 'terms', 'balance'];
const TAB_KEY: Record<Tab, keyof typeof SW> = { general: 'tGeneral', contact: 'tContact', address: 'tAddress', terms: 'tTerms', balance: 'tBalance' };
type Form = { contact: string; phone: string; city: string; address: string; limit: string; terms: string };

export function CustomerF({ d, id, go }: AltProps) {
  const { t, ar } = useW(SW);
  const f = useFmt();
  const [tab, setTab] = useState<Tab>('general');
  const [edit, setEdit] = useState(false);
  const [saved, setSaved] = useState<Form | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const c = d.customers.find((x) => x.id === id);
  if (!c) return <Missing go={go} to="/bx/sales/customers" list="customers" />;
  const x = facts(c.id);
  const start: Form = saved ?? { contact: c.contact, phone: c.phone, city: c.city, address: c.address, limit: String(Math.round((x?.limitMinor ?? 0) / 100)), terms: '30' };
  const v = form ?? start;
  const set = (k: keyof Form, val: string) => setForm({ ...v, [k]: val });
  const digits = v.phone.replace(/\D/g, '');
  const errs: Partial<Record<keyof Form, string>> = {
    ...(!v.contact.trim() ? { contact: t('errNeeded') } : {}),
    ...(digits.length < 9 || digits.length > 13 ? { phone: t('errPhone') } : {}),
    ...(!v.city.trim() ? { city: t('errNeeded') } : {}),
    ...(!/^\d{1,9}$/.test(v.limit) ? { limit: t('errWhole') } : Number(v.limit) * 100 < (x?.balanceMinor ?? 0) ? { limit: t('errBelowBalance', { amount: whole(x?.balanceMinor ?? 0) }) } : {}),
    ...(!/^\d{1,3}$/.test(v.terms) || Number(v.terms) > 180 ? { terms: t('errTerms') } : {}),
  };
  const ok = Object.keys(errs).length === 0;
  const inv = allInvoices(d).filter((i) => i.customerId === c.id);
  const orders = d.orders.filter((o) => o.customerId === c.id);
  const idx = d.customers.findIndex((y) => y.id === c.id);
  const prev = d.customers[idx - 1]; const next = d.customers[idx + 1];
  const ch = chev(ar);
  const a = ages(c.id);

  const field = (k: keyof Form, label: keyof typeof SW, opts: { num?: boolean; max?: number; suffix?: string } = {}) => (
    <div className={`xsl-bp-field${errs[k] && edit ? ' xsl-bp-err' : ''}`}>
      <label htmlFor={`xsl-bp-${k}`}>{t(label)}</label>
      {edit ? (
        <span className="xsl-bp-in">
          <input id={`xsl-bp-${k}`} value={v[k]} maxLength={opts.max ?? 80} inputMode={opts.num ? 'numeric' : undefined} aria-invalid={!!errs[k]} aria-describedby={errs[k] ? `xsl-bp-${k}-e` : undefined}
            onChange={(e) => set(k, opts.num ? e.target.value.replace(/\D/g, '') : e.target.value)} />
          {opts.suffix ? <span className="bx-muted">{opts.suffix}</span> : null}
          {errs[k] ? <small id={`xsl-bp-${k}-e`} className="bx-bad"><Icon name="alert" size={12} /> {errs[k]}</small> : null}
        </span>
      ) : <output id={`xsl-bp-${k}`} className="xsl-bp-val">{k === 'phone' ? <bdi>{v[k]}</bdi> : k === 'city' ? cityName(v[k], ar) || '—' : v[k] || '—'}{opts.suffix ? ` ${opts.suffix}` : ''}</output>}
    </div>
  );
  const fixed = (label: keyof typeof SW, value: ReactNode) => <div className="xsl-bp-field"><span className="xsl-bp-l">{t(label)}</span><span className="xsl-bp-val">{value}</span></div>;

  return (
    <div className="bx-page bx-wide xsl-page xsl-ci xsl-bp">
      <header data-part="bxcustomer.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('customers'), to: '/bx/sales/customers' }, { label: c.name }]} />
        <div className="xsl-title">
          <p className="bx-kicker">{t('bpMaster')}</p>
          <h1 className="bx-h1">{c.name}</h1>
          <span className="xsl-recnav">
            <button type="button" className="bx-icon-btn" disabled={!prev || edit} onClick={() => prev && go(`/bx/sales/customers/${prev.id}`)} aria-label={t('prevRecord')}><Icon name={ch.start} size={16} /></button>
            <button type="button" className="bx-icon-btn" disabled={!next || edit} onClick={() => next && go(`/bx/sales/customers/${next.id}`)} aria-label={t('nextRecord')}><Icon name={ch.end} size={16} /></button>
          </span>
        </div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomer.actions">
        {edit ? (
          <>
            <button type="button" className="bx-btn bx-btn-primary" disabled={!ok} onClick={() => { setSaved(v); setForm(null); setEdit(false); }}><Icon name="check" size={16} />{t('save')}</button>
            <button type="button" className="bx-btn" onClick={() => { setForm(null); setEdit(false); }}>{t('cancel')}</button>
            {!ok ? <span className="bx-small bx-bad">{t('fixFirst', { n: Object.keys(errs).length })}</span> : null}
          </>
        ) : (
          <>
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
            <button type="button" className="bx-btn" onClick={() => setEdit(true)}><Icon name="file" size={16} />{t('edit')}</button>
          </>
        )}
      </div>
      {saved && !edit ? <p className="bx-note bx-note-ok" role="status">{t('savedHere')}</p> : null}
      <section className="bx-panel xsl-bp-head" data-part="bxcustomer.general">
        {fixed('code', <b>{c.id.toUpperCase()}</b>)}
        {fixed('bpType', t('customerType'))}
        {fixed('currency', 'EGP')}
        {fixed('taxId', <>{BUYER_TAX_ID[c.id] ?? '—'} <span className="bx-muted bx-small">({t('sample')})</span></>)}
        {fixed('balance', <button type="button" className="xsl-drill" onClick={() => setTab('balance')}>{whole(x?.balanceMinor ?? 0)} <Icon name={ch.end} size={14} /><span className="bx-sr">{t('seeMakeup')}</span></button>)}
        {fixed('openOrders', <Lnk to="/bx/sales/orders" go={go}>{orders.filter((o) => o.status === 'open' || o.status === 'stock_requested' || o.status === 'approved').length}</Lnk>)}
      </section>
      <div className="bx-tabs" role="tablist">
        {TABS.map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t(TAB_KEY[k])}</button>)}
      </div>
      <section className="bx-panel xsl-pad xsl-bp-body" role="tabpanel" data-part="bxcustomer.lines">
        {tab === 'general' ? (
          <div className="xsl-bp-grid">
            {fixed('customer', c.name)}
            {field('city', 'city')}
            {fixed('salesperson', personName(x?.salesperson, ar))}
            {fixed('customerSinceL', String(CUSTOMER_SINCE[c.id] ?? '—'))}
            {fixed('ordersWord', String(orders.length))}
            {fixed('soldSoFar', whole(orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + withVat(o), 0)))}
          </div>
        ) : tab === 'contact' ? (
          <div className="xsl-bp-grid">{field('contact', 'contact')}{field('phone', 'phone', { max: 20 })}</div>
        ) : tab === 'address' ? (
          <div className="xsl-bp-grid">{field('address', 'address', { max: 120 })}{field('city', 'city')}{fixed('country', t('egypt'))}</div>
        ) : tab === 'terms' ? (
          <div className="xsl-bp-grid">{field('terms', 'paymentTerms', { num: true, max: 3, suffix: t('daysWord') })}{field('limit', 'creditLimit', { num: true, max: 9, suffix: 'EGP' })}{fixed('creditUsed', <CreditWords id={c.id} />)}{fixed('priceList', t('standardPrices'))}<p className="bx-small bx-muted xsl-bp-wide">{t('creditSampleNote')}</p></div>
        ) : (
          <div data-part="bxcustomer.totals">
            <div className="bx-tablewrap">
            <table className="bx-table">
              <caption className="xsl-cap">{t('balanceByAge')}</caption>
              <thead><tr><th scope="col" className="bx-num">{t('notDueYet')}</th>{['1–30', '31–60', '61–90', '90+'].map((b) => <th key={b} scope="col" className="bx-num">{t('lateTotal')} {b}</th>)}<th scope="col" className="bx-num">{t('total')}</th></tr></thead>
              <tbody><tr><td className="bx-num">{whole(notDue(c.id))}</td>{a.map((n, i) => <td key={i} className={`bx-num${n ? ' bx-bad' : ' bx-muted'}`}>{whole(n)}</td>)}<td className="bx-num"><b>{whole(x?.balanceMinor ?? 0)}</b></td></tr></tbody>
            </table>
            </div>
            <div className="xsl-mt"><AgeWords id={c.id} wide /></div>
            <AgeKey />
            <h2 className="bx-h3 xsl-mt">{t('openItems')}</h2>
            <ul className="xsl-mini">
              {inv.filter((i) => i.status !== 'paid').map((i) => <li key={i.id}><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk><span className="bx-muted">{f.date(i.due)}</span><b className={`bx-num${i.status === 'overdue' ? ' bx-bad' : ''}`}>{money(invTotal(i))}</b></li>)}
              {!inv.some((i) => i.status !== 'paid') ? <li className="bx-muted">{t('noOpenItems')}</li> : null}
            </ul>
            <p className="bx-small bx-muted">{t('balanceNote')}</p>
          </div>
        )}
      </section>
    </div>
  );
}
