import type { ReactNode } from 'react';
import { billRecord, billsList, purchaseOrderRecord, purchaseOrdersList, supplierRecord, suppliersList } from './areas/purchasing';
import { countRecord, countsList, itemRecord, itemsList, onHandList, requestRecord, requestsList, transferRecord, transfersList } from './areas/stock';
import { accountRecord, accountsList, entriesList, entryRecord, vatList, vatRecord } from './areas/accounting';
import { reportRecord, reportsList } from './areas/reports';
import { settingRecord, settingsList } from './areas/settings';
import { bankList, bankRecord, paymentRecord, paymentsList } from './areas/money';
import { customerRecord, customersList, invoiceRecord, invoicesList } from './areas/sales';
import { SAMPLE, useData } from './data';
import { NewPO } from './live/NewPO';
import { BxList, type ListCfg } from './kit/BxList';
import { BxRecord, type RecCfg } from './kit/BxRecord';
import type { Go } from './Shell';
import { useT } from './words';

// The areas built on the shared list and record pages (bx). Each list has an address; its records are that address plus an id.
// biome-ignore lint/suspicious/noExplicitAny: a table of configs for different record types
type AnyList = ListCfg<any>; type AnyRec = RecCfg<any>;
const AREAS: { base: string; list: AnyList; rec?: AnyRec }[] = [
  { base: '/bx/sales/customers', list: customersList, rec: customerRecord },
  { base: '/bx/sales/invoices', list: invoicesList, rec: invoiceRecord },
  { base: '/bx/buy/orders', list: purchaseOrdersList, rec: purchaseOrderRecord },
  { base: '/bx/buy/bills', list: billsList, rec: billRecord },
  { base: '/bx/buy/suppliers', list: suppliersList, rec: supplierRecord },
  { base: '/bx/stock/items', list: itemsList, rec: itemRecord },
  { base: '/bx/stock/onhand', list: onHandList },
  { base: '/bx/stock/requests', list: requestsList, rec: requestRecord },
  { base: '/bx/stock/transfers', list: transfersList, rec: transferRecord },
  { base: '/bx/stock/counts', list: countsList, rec: countRecord },
  { base: '/bx/money/payments', list: paymentsList, rec: paymentRecord },
  { base: '/bx/money/bank', list: bankList, rec: bankRecord },
  { base: '/bx/acc/entries', list: entriesList, rec: entryRecord },
  { base: '/bx/acc/accounts', list: accountsList, rec: accountRecord },
  { base: '/bx/acc/vat', list: vatList, rec: vatRecord },
  { base: '/bx/reports', list: reportsList, rec: reportRecord },
  // The kit settings (A-C) moved to the Lab archive (Ben, 2 Dec 2026); Settings itself is bx/alt/settings (D, E, F).
  { base: '/bx/settings-old', list: settingsList, rec: settingRecord },
];

function Load({ render }: { render: (d: NonNullable<ReturnType<typeof useData>['d']>, reload: () => void) => ReactNode }) {
  const { t } = useT();
  const { d, err, reload } = useData();
  if (!d) return <div className="bx-page"><p className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</p></div>;
  return <>{render(d, reload)}</>;
}

/** The Lab screen an address shows, and the record id when it is a record page (for the new versions, bx/alt). */
export function screenOfPath(path: string): { screen: string; id?: string } | null {
  const p = path.replace(/\/$/, '') || '/bx';
  if (p === '/bx') return { screen: 'bxhome' };
  if (p === '/bx/sales/orders') return { screen: 'bxorders' };
  if (p === '/bx/sales/collect') return { screen: 'bxcollect' };
  if (p === '/bx/buy/topay') return { screen: 'bxtopay' };
  const so = /^\/bx\/sales\/orders\/([^/]+)$/.exec(p)?.[1];
  if (so) return so === 'new' ? null : { screen: 'bxorder', id: so };
  if (!SAMPLE && p === '/bx/buy/orders/new') return null; // the new purchase order form (bx/live/NewPO.tsx), real data only
  const st = /^\/bx\/settings(?:\/([^/]+))?$/.exec(p);
  if (st) return { screen: 'bxsettings', id: st[1] };
  for (const a of AREAS) {
    if (p === a.base) return { screen: a.list.key };
    if (a.rec && p.startsWith(`${a.base}/`)) return { screen: a.rec.key, id: p.slice(a.base.length + 1) };
  }
  return null;
}

/** The page for an address in one of these areas, or null when the address is not theirs. */
export function areaPage(path: string, go: Go): ReactNode | null {
  if (!SAMPLE && /^\/bx\/buy\/orders\/new\/?$/.test(path)) return <NewPO key="newpo" go={go} />;
  for (const a of AREAS) {
    if (path === a.base || path === `${a.base}/`) return <Load key={a.base} render={(d, reload) => <BxList cfg={a.list} d={d} go={go} reload={reload} />} />;
    if (a.rec && path.startsWith(`${a.base}/`)) { const id = path.slice(a.base.length + 1).replace(/\/$/, ''); return <Load key={path} render={(d, reload) => <BxRecord cfg={a.rec!} d={d} id={id} go={go} reload={reload} />} />; }
  }
  return null;
}
