import { type ComponentType, type ReactNode, useContext, useState } from 'react';
import { DEMO_ORG_NAME } from '../../lib/demo';
import { SessionContext } from '../../session';
import { useI18n } from '../../lib/i18n';
import type { Data } from '../data';
import type { Go } from '../Shell';

// New versions per screen (Ben, 2 Dec 2026: "keep what I voted for and make 3 new options for everything, and take into
// consideration what the other ERPs do for those pages"). Each new version is a whole page of its own, built for that screen, not
// the shared list / record kit. A screen's page is swapped for its new version only when that version is chosen in the Lab (or
// picked); otherwise the page that was there before shows, unchanged.
//
// Each section keeps its own files under bx/alt/<section>/: labels.ts (the version names for the Lab, plain data), pages.tsx (the
// pages), words.ts (English and Arabic), and its own CSS file with a section prefix.

export type AltProps = { d: Data; id?: string; go: Go; reload: () => void };
export type AltPage = ComponentType<AltProps>;
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q'] as const;
type Letter = (typeof LETTERS)[number];

/** Words for one section: English and Arabic side by side; {x} marks a value. */
export type Dict = Record<string, readonly [string, string]>;
export function useW<T extends Dict>(dict: T) {
  const { lang } = useI18n();
  const ar = lang === 'ar';
  const t = (k: keyof T, v: Record<string, string | number> = {}) => {
    let s: string = dict[k]![ar ? 1 : 0];
    for (const [key, val] of Object.entries(v)) s = s.split(`{${key}}`).join(String(val));
    return s;
  };
  return { t, ar };
}

/** The signed-in company's name, from the session; without one (the sample screens in the Lab), the sample company's own record.
 *  Never typed into a page. */
export function useCompanyName(): string {
  return useContext(SessionContext)?.session.org?.name ?? DEMO_ORG_NAME;
}

/** A small folding block, for pages that fold their parts. */
export function Fold({ title, open: start = true, children, className }: { title: ReactNode; open?: boolean; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(start);
  return (
    <section className={className}>
      <button type="button" className="bx-fasttab-head" aria-expanded={open} onClick={() => setOpen(!open)}>{title}</button>
      {open ? children : null}
    </section>
  );
}
