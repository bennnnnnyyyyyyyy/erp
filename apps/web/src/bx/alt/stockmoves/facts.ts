import { type Count, customerOf, type Data, type Req, type Transfer } from '../../data';

// Extra sample history for the stockmoves pages (stock requests, transfers, counts). The sample company starts with one or two live
// records of each; a page about deciding, sending and counting needs a past to compare with. All of it is made up, read only
// (`past: true`), and follows the sample build's own records: each earlier sales order that went to the warehouse has its stock
// request here. Arabic reasons sit beside the English ones (`reasonAr`).

const DAY = 86_400_000;
const ago = (d: number, h = 10) => new Date(Date.now() - d * DAY - h * 3_600_000).toISOString();
const plus = (iso: string, hours: number) => new Date(new Date(iso).getTime() + hours * 3_600_000).toISOString();

export type XReq = Req & { past?: boolean; reasonAr?: string; decidedBy?: string | null; decidedAt?: string | null; issuedAt?: string | null; decisionComment?: string | null };
export type XTransfer = Transfer & { reasonAr?: string };
export type XCount = Count & { reasonAr?: string };

/** The stock requests behind the earlier sales orders, plus two that were turned down. */
function pastReqs(d: Data): XReq[] {
  const fromOrders: XReq[] = d.orders.filter((o) => o.past && o.requestNumber).map((o) => ({
    id: `px-${o.id}`, number: o.requestNumber!, requesterId: o.createdBy, requesterName: o.createdBy, warehouseId: o.warehouseId,
    reason: `${o.number} · ${customerOf(d, o.customerId)?.name ?? o.customerId}`, status: o.status === 'delivered' ? 'issued' : 'approved',
    lines: o.lines.map((l) => ({ itemId: l.itemId, qty: l.qty })), createdAt: o.createdAt, past: true,
    decidedBy: o.createdBy === 'u1' ? 'u2' : 'u1', decidedAt: plus(o.createdAt, 3), issuedAt: o.status === 'delivered' ? plus(o.createdAt, 20) : null,
  }));
  const turnedDown: XReq[] = [
    { id: 'px-r1', number: 'OUT-7731', requesterId: 'u3', requesterName: 'u3', warehouseId: 'w2', reason: 'Samples for a trade fair', reasonAr: 'عينات لمعرض تجاري', status: 'rejected', lines: [{ itemId: 'i5', qty: 12 }], createdAt: ago(19), past: true, decidedBy: 'u1', decidedAt: ago(19, 6), decisionComment: 'No budget for samples this month' },
    { id: 'px-r2', number: 'OUT-7704', requesterId: 'u2', requesterName: 'u2', warehouseId: 'w1', reason: 'Spare stock for the van', reasonAr: 'مخزون احتياطي للسيارة', status: 'cancelled', lines: [{ itemId: 'i1', qty: 40 }, { itemId: 'i3', qty: 60 }], createdAt: ago(33), past: true },
  ];
  return [...fromOrders, ...turnedDown];
}

/** Live requests first, then the history; newest first. */
export const allReqs = (d: Data): XReq[] => [...(d.reqs as XReq[]), ...pastReqs(d)].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** Arabic for the reasons of the sample build's own earlier records (data.ts keeps English only). */
export const REASON_AR: Record<string, string> = {
  pt1: 'مخزون لطلبات الإسكندرية', pt2: 'إرجاع الطبليات الزائدة إلى القاهرة', pt3: 'قفازات لفريق الإسكندرية',
  pc1: 'جرد شهري: ٤ لفات تالفة', pc2: 'جرد شهري: كرتونة لم تُسجَّل', pc3: 'الجرد لم يطابق؛ أُعيد العد',
};

const MORE_TRANSFERS: XTransfer[] = [
  { id: 'pt4', number: 'TR-008009', requesterId: 'u2', fromWarehouseId: 'w1', toWarehouseId: 'w2', reason: 'Weekly top-up for Alexandria', reasonAr: 'تزويد أسبوعي للإسكندرية', status: 'received', createdAt: ago(29), decidedAt: ago(29, 7), dispatchedAt: ago(28, 4), receivedAt: ago(26, 9), lines: [{ itemId: 'i1', qty: 60 }, { itemId: 'i3', qty: 80 }, { itemId: 'i5', qty: 6 }], past: true },
  { id: 'pt5', number: 'TR-008008', requesterId: 'u3', fromWarehouseId: 'w1', toWarehouseId: 'w2', reason: 'Big order for Alex Medical Supply', reasonAr: 'طلبية كبيرة لـ Alex Medical Supply', status: 'received', createdAt: ago(41), decidedAt: ago(41, 5), dispatchedAt: ago(40), receivedAt: ago(39, 2), lines: [{ itemId: 'i2', qty: 30 }, { itemId: 'i4', qty: 4 }], past: true },
  { id: 'pt6', number: 'TR-008007', requesterId: 'u1', fromWarehouseId: 'w2', toWarehouseId: 'w1', reason: 'Slow items back to the main store', reasonAr: 'أصناف بطيئة الحركة تعود للمخزن الرئيسي', status: 'received', createdAt: ago(55), decidedAt: ago(55, 4), dispatchedAt: ago(53), receivedAt: ago(52), lines: [{ itemId: 'i4', qty: 3 }], past: true },
  { id: 'pt7', number: 'TR-008006', requesterId: 'u3', fromWarehouseId: 'w1', toWarehouseId: 'w2', reason: 'Weekly top-up for Alexandria', reasonAr: 'تزويد أسبوعي للإسكندرية', status: 'cancelled', createdAt: ago(62), decidedAt: null, dispatchedAt: null, receivedAt: null, lines: [{ itemId: 'i3', qty: 100 }], past: true },
];
export const allTransfers = (d: Data): XTransfer[] => [...(d.transfers as XTransfer[]), ...MORE_TRANSFERS].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const MORE_COUNTS: XCount[] = [
  { id: 'pc4', number: 'ADJ-0809', itemId: 'i1', warehouseId: 'w1', countedQty: 118, expectedQty: 120, delta: -2, reason: 'Monthly count: 2 boxes torn', reasonAr: 'جرد شهري: علبتان ممزقتان', status: 'applied', requesterId: 'u3', createdAt: ago(39), past: true },
  { id: 'pc5', number: 'ADJ-0808', itemId: 'i3', warehouseId: 'w1', countedQty: 506, expectedQty: 500, delta: 6, reason: 'Monthly count: a return not booked', reasonAr: 'جرد شهري: مرتجع لم يُسجَّل', status: 'applied', requesterId: 'u2', createdAt: ago(40), past: true },
  { id: 'pc6', number: 'ADJ-0807', itemId: 'i4', warehouseId: 'w2', countedQty: 9, expectedQty: 10, delta: -1, reason: 'Pallet damaged by the forklift', reasonAr: 'طبلية تلفت بالرافعة', status: 'applied', requesterId: 'u3', createdAt: ago(47), past: true },
  { id: 'pc7', number: 'ADJ-0806', itemId: 'i2', warehouseId: 'w2', countedQty: 3, expectedQty: 0, delta: 3, reason: 'Found rolls in the wrong rack', reasonAr: 'وُجدت لفات في رف خاطئ', status: 'applied', requesterId: 'u2', createdAt: ago(68), past: true },
  { id: 'pc8', number: 'ADJ-0805', itemId: 'i5', warehouseId: 'w2', countedQty: 4, expectedQty: 5, delta: -1, reason: 'Monthly count: one bottle broken', reasonAr: 'جرد شهري: زجاجة مكسورة', status: 'applied', requesterId: 'u3', createdAt: ago(70), past: true },
  { id: 'pc9', number: 'ADJ-0804', itemId: 'i1', warehouseId: 'w2', countedQty: 30, expectedQty: 40, delta: -10, reason: 'Count did not match; counted again', reasonAr: 'الجرد لم يطابق؛ أُعيد العد', status: 'rejected', requesterId: 'u3', createdAt: ago(72), past: true },
];
export const allCounts = (d: Data): XCount[] => [...(d.counts as XCount[]), ...MORE_COUNTS].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** A record's reason in the page's language. */
export const reasonOf = (r: { id: string; reason: string; reasonAr?: string }, ar: boolean) => (ar ? r.reasonAr ?? REASON_AR[r.id] ?? r.reason : r.reason);
