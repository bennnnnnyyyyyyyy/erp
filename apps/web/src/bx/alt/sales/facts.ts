import type { Invoice } from '../../areas/sales';

// Sample facts that the sample build does not keep, for the sales section's new versions only. Every value is made up and marked
// "sample" on screen; none is a real company's or person's data.

const DAY = 86_400_000;

/** The e-invoice state at the tax authority (Egypt's ETA), worked out from the invoice's age: sample. */
export type EtaState = 'valid' | 'submitted' | 'not_sent';
export function etaState(i: Invoice): EtaState {
  const age = (Date.now() - new Date(i.date).getTime()) / DAY;
  return age < 2 ? 'not_sent' : age < 4 ? 'submitted' : 'valid';
}
/** A sample internal id for the e-invoice (not a real tax authority id). */
export const etaUuid = (i: Invoice) => `SAMPLE-${i.number.replace(/\D/g, '').padStart(6, '0')}-EG`;

/** Sample tax registration numbers (9 digits, made up). */
export const SELLER_TAX_ID = '000-111-222';
export const BUYER_TAX_ID: Record<string, string> = {
  c1: '100-200-301', c2: '100-200-302', c3: '100-200-303', x4: '100-200-304', x5: '100-200-305', x6: '100-200-306', x7: '100-200-307',
};
/** Sample item codes for the e-invoice (EGS style, made up). */
export const EGS_CODE: Record<string, string> = { i1: 'EG-000111222-1001', i2: 'EG-000111222-1002', i3: 'EG-000111222-1003', i4: 'EG-000111222-1004', i5: 'EG-000111222-1005' };

/** When a paid invoice was paid: some days before its due date (sample, fixed by its number). */
export function paidOn(i: Invoice): string {
  const early = (Number(i.number.replace(/\D/g, '').slice(-2)) || 0) % 12;
  return new Date(new Date(i.due).getTime() - early * DAY).toISOString();
}

/** When a customer first bought from us (sample: before the first order we hold). */
export const CUSTOMER_SINCE: Record<string, number> = { c1: 2019, c2: 2021, c3: 2023, x4: 2020, x5: 2022, x6: 2024, x7: 2021 };

/** Arabic names of the sample cities (the sample build keeps the English name only). */
export const CITY_AR: Record<string, string> = {
  Cairo: 'القاهرة', Giza: 'الجيزة', Alexandria: 'الإسكندرية', Tanta: 'طنطا', Dokki: 'الدقي', Hurghada: 'الغردقة', Mansoura: 'المنصورة', Dubai: 'دبي', Maadi: 'المعادي',
};
