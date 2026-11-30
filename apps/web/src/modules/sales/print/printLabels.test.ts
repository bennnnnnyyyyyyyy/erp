import { describe, expect, it } from 'vitest';
import { label, PRINT_LABELS, printDir } from './printLabels';

describe('Arabic print labels', () => {
  it('keeps critical invoice labels attached to stable keys', () => {
    const expected: Record<keyof typeof PRINT_LABELS, string> = {
      taxInvoice: 'فاتورة ضريبية',
      invoice: 'فاتورة',
      creditNote: 'إشعار دائن',
      debitNote: 'إشعار مدين',
      draft: 'مسودة',
      void: 'ملغاة',
      number: 'الرقم',
      date: 'التاريخ',
      dueDate: 'تاريخ الاستحقاق',
      order: 'أمر البيع',
      forInvoice: 'عن الفاتورة',
      reason: 'السبب',
      billTo: 'الفاتورة إلى',
      seller: 'البائع',
      taxNumber: 'رقم التسجيل الضريبي',
      activityCode: 'كود النشاط',
      customerTaxId: 'الرقم الضريبي للعميل',
      phone: 'الهاتف',
      address: 'العنوان',
      lineNo: 'م',
      item: 'الصنف',
      itemCode: 'كود الصنف',
      codeType: 'نوع الكود',
      unitCode: 'كود الوحدة',
      qty: 'الكمية',
      unitPrice: 'سعر الوحدة',
      unitPriceWithVat: 'سعر الوحدة شامل ضريبة القيمة المضافة',
      beforeVat: 'قبل ضريبة القيمة المضافة',
      vatRate: 'نسبة ضريبة القيمة المضافة',
      vat: 'ضريبة القيمة المضافة',
      amount: 'المبلغ',
      lineTotal: 'الإجمالي',
      taxType: 'نوع الضريبة',
      subtotal: 'المجموع الفرعي',
      total: 'الإجمالي',
      totalWithVat: 'الإجمالي شامل ضريبة القيمة المضافة',
      salesAmount: 'إجمالي المبيعات',
      discount: 'الخصم',
      netAmount: 'صافي المبلغ',
      bank: 'البيانات البنكية',
      terms: 'شروط السداد',
      currency: 'العملة',
      etaNotSubmitted: 'لم تُرسل بعد إلى مصلحة الضرائب المصرية',
      etaQr: 'رمز QR الخاص بمنظومة الضرائب المصرية',
      appQr: 'امسح الرمز لفتح المستند في التطبيق',
      page: 'صفحة',
    };

    for (const [key, arabic] of Object.entries(expected)) {
      expect(PRINT_LABELS[key as keyof typeof PRINT_LABELS].ar, key).toBe(arabic);
    }
  });

  it('keeps the two Total contexts distinct while giving each the right label', () => {
    expect(label('lineTotal', 'ar')).toBe('الإجمالي');
    expect(label('total', 'ar')).toBe('الإجمالي');
    expect(PRINT_LABELS.lineTotal.en).toBe('Total');
    expect(PRINT_LABELS.total.en).toBe('Total');
    expect(PRINT_LABELS.lineTotal).not.toBe(PRINT_LABELS.total);
  });

  it('renders the selected language and keeps Arabic documents right to left', () => {
    expect(label('billTo', 'ar')).toBe('الفاتورة إلى');
    expect(label('billTo', 'en')).toBe('Bill to');
    expect(label('billTo', 'both')).toBe('الفاتورة إلى / Bill to');
    expect(printDir('ar')).toBe('rtl');
    expect(printDir('en')).toBe('ltr');
    expect(printDir('both')).toBe('rtl');
  });
});
