import type { AltPage } from '../kit';
import { CollectA } from './CollectS3';
import { CustomersK } from './CustomersK';
import { InvoicesK } from './InvoicesK';
import { ToPayA } from './ToPayS3';

// The S3 pages, by screen and letter (same shape as PAGES in pages.tsx; the lead adds these to it). Their CSS (s3.css) is imported
// by s3shared.tsx, which every page here uses. bxcollect ("Who to call today", /bx/sales/collect) and bxtopay ("Who to pay",
// /bx/buy/topay) are new screens with one version each.
export const PAGES_S3: Record<string, Record<string, AltPage>> = {
  bxcustomers: { K: CustomersK },
  bxinvoices: { K: InvoicesK },
  bxcollect: { A: CollectA },
  bxtopay: { A: ToPayA },
};
