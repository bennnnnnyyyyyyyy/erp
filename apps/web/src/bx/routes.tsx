import type { ReactNode } from 'react';
import { billRecord, billsList, purchaseOrderRecord, purchaseOrdersList, supplierRecord, suppliersList } from './areas/purchasing';
import { countRecord, countsList, itemRecord, itemsList, onHandList, requestRecord, requestsList, transferRecord, transfersList } from './areas/stock';
import { accountRecord, accountsList, entriesList, entryRecord, vatList, vatRecord } from './areas/accounting';
import { reportRecord, reportsList } from './areas/reports';
import { settingRecord, settingsList } from './areas/settings';
import { bankList, bankRecord, paymentRecord, paymentsList } from './areas/money';
import { customerRecord, customersList, invoiceRecord, invoicesList } from './areas/sales';
import { useData } from './data';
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
  { base: '/bx/settings', list: settingsList, rec: settingRecord },
];

function Load({ render }: { render: (d: NonNullable<ReturnType<typeof useData>['d']>, reload: () => void) => ReactNode }) {
  const { t } = useT();
  const { d, err, reload } = useData();
  if (!d) return <div className="bx-page"><p className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</p></div>;
  return <>{render(d, reload)}</>;
}

/** The page for an address in one of these areas, or null when the address is not theirs. */
export function areaPage(path: string, go: Go): ReactNode | null {
  for (const a of AREAS) {
    if (path === a.base || path === `${a.base}/`) return <Load key={a.base} render={(d, reload) => <BxList cfg={a.list} d={d} go={go} reload={reload} />} />;
    if (a.rec && path.startsWith(`${a.base}/`)) { const id = path.slice(a.base.length + 1).replace(/\/$/, ''); return <Load key={path} render={(d, reload) => <BxRecord cfg={a.rec!} d={d} id={id} go={go} reload={reload} />} />; }
  }
  return null;
}
