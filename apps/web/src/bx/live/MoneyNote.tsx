import { useW } from '../alt/kit';
import { LiveSync, useLiveMoney } from './money';
import { LIVE_MONEY_WORDS } from './moneyWords';

/** On real data: a plain line while the money data loads, or when a call failed; and the list redraws when the data arrives
 *  (`reload`, for the shared list pages). Nothing when all is well. */
export function MoneyNote({ reload, text }: { reload?: () => void; text?: keyof typeof LIVE_MONEY_WORDS }) {
  const { t } = useW(LIVE_MONEY_WORDS);
  const s = useLiveMoney();
  const line = s.state !== 'ready' ? t('loading') : s.failed.length ? t('failed') : text ? t(text) : null;
  return (
    <>
      {reload ? <LiveSync reload={reload} /> : null}
      {line ? <p className="bx-muted bx-small" role="status">{line}</p> : null}
    </>
  );
}
