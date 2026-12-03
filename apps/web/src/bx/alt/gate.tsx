import type { ReactNode } from 'react';
import { useI18n } from '../../lib/i18n';
import { useLabChoice } from '../../lib/labChoice';
import { type Data, useData } from '../data';
import { PICKS } from '../picks';
import type { Go } from '../Shell';
import { LETTERS } from './kit';
import { ALT_PAGES } from './pages';

type Letter = (typeof LETTERS)[number];
/** The version a screen opens on outside the Lab, for screens whose old versions were all moved away. */
const FIRST: Record<string, Letter> = { bxsettings: 'D', bxcollect: 'A', bxtopay: 'A', bxaccounts: 'D' };

/** Shows a screen's new version when one is chosen; else the page that was there (children). */
export function AltGate({ screen, id, go, children }: { screen: string; id?: string; go: Go; children: ReactNode }) {
  const chosen = useLabChoice(screen, LETTERS, (PICKS[screen] as Letter | undefined) ?? FIRST[screen] ?? 'B');
  const Page = ALT_PAGES[screen]?.[chosen];
  if (!Page) return <>{children}</>;
  return <WithData render={(d, reload) => <Page d={d} id={id} go={go} reload={reload} />} />;
}

function WithData({ render }: { render: (d: Data, reload: () => void) => ReactNode }) {
  const { d, err, reload } = useData();
  const { lang } = useI18n();
  if (!d) return <div className="bx-page"><p className="bx-muted">{err ? err : lang === 'ar' ? 'جارٍ التحميل…' : 'Loading…'}</p></div>;
  return <>{render(d, reload)}</>;
}

