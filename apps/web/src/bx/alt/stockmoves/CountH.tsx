import { useState } from 'react';
import { Icon } from '../../icons';
import { Crumbs } from '../../ui';
import { itemOf } from '../../data';
import type { AltProps } from '../kit';
import { useCompanyName } from '../kit';
import { Badge, CT, wh } from './common';
import { allCounts } from './facts';
import { useC } from './s2cshared';
import { S2CW } from './wordsS2C';

// Stock count, version H: the count sheet. The paper a store keeper takes to the shelves for this count's branch: every item kept
// there, with an empty box to write what is on the shelf. "Blind count" hides the book quantity, so the count is not copied from it
// (switch it off to show it). This count's own line is filled in. English and Arabic side by side; it prints alone.
const both = (k: keyof typeof S2CW) => `${S2CW[k][0]} / ${S2CW[k][1]}`;

export function CountH({ d, id, go }: AltProps) {
  const { t } = useC();
  const company = useCompanyName();
  const [blind, setBlind] = useState(true);
  const c = allCounts(d).find((x) => x.id === id);
  if (!c) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/counts')}>{t('backToCounts')}</button></div>;
  const rows = d.stock.filter((s) => s.warehouseId === c.warehouseId).map((s) => ({ s, it: itemOf(d, s.itemId) })).sort((a, b) => (a.it?.sku ?? '').localeCompare(b.it?.sku ?? ''));
  const dEn = new Date(c.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <div className="bx-page bx-wide xs2c-page">
      <header data-part="bxcount.title" className="xs2c-noprint">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock') }, { label: t('counts'), to: '/bx/stock/counts' }, { label: c.number }]} />
        <div className="xs2c-title"><h1 className="bx-h1">{t('sheetTitle', { wh: wh(d, c.warehouseId) })}</h1><Badge map={CT} s={c.status} />
          <div className="xs2c-acts" data-part="bxcount.actions">
            <label className="xs2c-inline"><input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} />{t('blind')}</label>
            <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('printSheet')}</button>
          </div>
        </div>
        <p className="xs2c-sub" data-part="bxcount.next">{t('blindSay')}</p>
      </header>
      <article className="xs2c-paper" dir="ltr" aria-label={t('sheetLabel')} data-part="bxcount.general">
        <header className="xs2c-p-head">
          <div><p className="xs2c-p-co">{company}</p><p className="xs2c-p-mute">{wh(d, c.warehouseId)}</p></div>
          <div className="xs2c-p-title"><h2>{both('countSheet')}</h2><p className="xs2c-p-no">{c.number} · {dEn}</p></div>
        </header>
        <table className="xs2c-p-lines" data-part="bxcount.lines">
          <thead><tr><th scope="col">{both('code')}</th><th scope="col">{both('item')}</th><th scope="col">{both('unit')}</th>{blind ? null : <th scope="col" className="xs2c-n">{both('inBooks')}</th>}<th scope="col" className="xs2c-n">{both('onShelf')}</th></tr></thead>
          <tbody>{rows.map(({ s, it }) => {
            const mine = s.itemId === c.itemId;
            return (
              <tr key={s.itemId} className={mine ? 'xs2c-p-mine' : undefined}>
                <td>{it?.sku}</td><td>{it?.name}<br /><span dir="rtl" lang="ar" className="xs2c-p-mute">{it?.nameAr}</span></td><td>{it?.uom}</td>
                {blind ? null : <td className="xs2c-n">{mine ? c.expectedQty : s.onHand}</td>}
                <td className="xs2c-n xs2c-box">{mine ? c.countedQty : ''}</td>
              </tr>
            );
          })}</tbody>
        </table>
        <div className="xs2c-p-sign">
          <div><p className="xs2c-p-k">{both('countedBy')}</p><p className="xs2c-p-line" /></div>
          <div><p className="xs2c-p-k">{both('checkedBy')}</p><p className="xs2c-p-line" /></div>
          <div><p className="xs2c-p-k">{both('date')}</p><p className="xs2c-p-line" /></div>
        </div>
      </article>
      <p className="bx-small bx-muted xs2c-noprint">{t('sheetNote')}</p>
    </div>
  );
}
