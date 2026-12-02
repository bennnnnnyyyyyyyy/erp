import { Icon } from '../../icons';
import { Crumbs } from '../../ui';
import { itemOf } from '../../data';
import type { AltProps } from '../kit';
import { useCompanyName } from '../kit';
import { Badge, person, To, TR, wh } from './common';
import { allTransfers, reasonOf } from './facts';
import { TrSteps, useC } from './s2cshared';
import { S2CW } from './wordsS2C';

// Transfer, version H: the transfer note. The page is the paper that travels with the goods between branches: from and to, the
// lines with "sent" and "received" boxes, and a place for both sides to sign. English and Arabic side by side, since a driver or a
// store keeper may read either. It prints alone (the app's frame is hidden when printing). The steps sit above the paper.
const both = (k: keyof typeof S2CW) => `${S2CW[k][0]} / ${S2CW[k][1]}`;

export function TransferH({ d, id, go }: AltProps) {
  const { t } = useC();
  const company = useCompanyName();
  const x = allTransfers(d).find((k) => k.id === id);
  if (!x) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/transfers')}>{t('backToTransfers')}</button></div>;
  const dEn = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
  const sent = !!x.dispatchedAt;
  const got = !!x.receivedAt;

  return (
    <div className="bx-page bx-wide xs2c-page">
      <header data-part="bxtransfer.title" className="xs2c-noprint">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock') }, { label: t('transfers'), to: '/bx/stock/transfers' }, { label: x.number }]} />
        <div className="xs2c-title"><h1 className="bx-h1">{x.number}</h1><Badge map={TR} s={x.status} />
          <div className="xs2c-acts" data-part="bxtransfer.actions">
            <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('printNote')}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/stock/transfers')}><Icon name="list" size={16} />{t('allTransfersShort')}</button>
          </div>
        </div>
        <div className="bx-panel xs2c-stepwrap" data-part="bxtransfer.next"><TrSteps x={x} /></div>
      </header>
      <article className="xs2c-paper" dir="ltr" aria-label={t('noteLabel')} data-part="bxtransfer.general">
        <header className="xs2c-p-head">
          <div><p className="xs2c-p-co">{company}</p><p className="xs2c-p-mute">{both('noteSub')}</p></div>
          <div className="xs2c-p-title"><h2>{both('transferNote')}</h2><p className="xs2c-p-no">{x.number}</p></div>
        </header>
        <div className="xs2c-p-route">
          <div><p className="xs2c-p-k">{both('from')}</p><p className="xs2c-p-v">{wh(d, x.fromWarehouseId)}</p><p className="xs2c-p-mute"><bdi>{both('sentOn')}</bdi>: <bdi>{dEn(x.dispatchedAt)}</bdi></p></div>
          <span className="xs2c-p-arrow" aria-hidden="true">→</span>
          <div><p className="xs2c-p-k">{both('to')}</p><p className="xs2c-p-v">{wh(d, x.toWarehouseId)}</p><p className="xs2c-p-mute"><bdi>{both('gotOn')}</bdi>: <bdi>{dEn(x.receivedAt)}</bdi></p></div>
        </div>
        <p className="xs2c-p-mute"><bdi>{both('reason')}</bdi>: <bdi>{x.reason}</bdi>{reasonOf(x, true) !== x.reason ? <> · <span dir="rtl" lang="ar">{reasonOf(x, true)}</span></> : null}</p>
        <table className="xs2c-p-lines" data-part="bxtransfer.lines">
          <thead><tr><th scope="col">{both('code')}</th><th scope="col">{both('item')}</th><th scope="col" className="xs2c-n">{both('qty')}</th><th scope="col" className="xs2c-n">{both('sentBox')}</th><th scope="col" className="xs2c-n">{both('gotBox')}</th></tr></thead>
          <tbody>{x.lines.map((l, i) => { const it = itemOf(d, l.itemId); return (
            <tr key={`${l.itemId}${i}`}><td>{it?.sku}</td><td><To go={go} to={`/bx/stock/items/${l.itemId}`}>{it?.name}</To><br /><span dir="rtl" lang="ar" className="xs2c-p-mute">{it?.nameAr}</span></td><td className="xs2c-n">{l.qty} {it?.uom}</td><td className="xs2c-n xs2c-box">{sent ? l.qty : ''}</td><td className="xs2c-n xs2c-box">{got ? l.qty : ''}</td></tr>
          ); })}</tbody>
        </table>
        <div className="xs2c-p-sign">
          <div><p className="xs2c-p-k">{both('askedBy')}</p><p>{person(x.requesterId, false)}</p></div>
          <div><p className="xs2c-p-k">{both('signSent')}</p><p className="xs2c-p-line" /></div>
          <div><p className="xs2c-p-k">{both('signGot')}</p><p className="xs2c-p-line" /></div>
        </div>
      </article>
      <p className="bx-small bx-muted xs2c-noprint">{t('paperBoth')} {x.past ? t('pastNote') : ''}</p>
    </div>
  );
}
