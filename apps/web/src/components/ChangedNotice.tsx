import { tr } from '../lib/i18n';
import { Button } from './ui/button';

// Live updates (Ben, 1 Dec 2026): when the record on screen changed while the person was editing it, say so instead of reloading over
// their typing. The screen's useLoad sets `changed` (lib/useLoad.ts, option `editing`).
export function ChangedNotice({ loaded }: { loaded: { changed: boolean; reload: () => void } }) {
  if (!loaded.changed) return null;
  return (
    <p className="notice flex flex-wrap items-center gap-2" role="status">
      {tr('This changed.')}
      <Button variant="outline" size="sm" onClick={loaded.reload}>{tr('Reload')}</Button>
    </p>
  );
}
