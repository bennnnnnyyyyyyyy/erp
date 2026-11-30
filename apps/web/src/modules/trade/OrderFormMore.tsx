import { useEffect, useMemo, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from 'react';
import { tr, trf } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { emptyLine, type Line, type OrderFormProps } from './common';

// The order form (sales and purchase orders), versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). Prices, units,
// VAT, checks and saving are the same as A–C (useOrderForm, passed in from OrderFormNew.tsx); only the layout differs.
//   D  Catalogue and cart: the items as tiles to tap; the order builds up in a cart beside them (like a till).
//   E  Fill in the paper: the order drawn as the printed document; a new empty line appears as soon as the last one is used.
//   F  Paste lines: type or paste many lines at once ("code quantity price"); a live check shows what was understood.

type Item = { id: string; sku: string; name: string; nameAr?: string | null };
type Props = {
  version: 'D' | 'E' | 'F';
  props: OrderFormProps;
  items: Item[];
  lines: Line[];
  setLines: Dispatch<SetStateAction<Line[]>>;
  setLine: (i: number, patch: Partial<Line>) => void;
  defaultUnitOf: (itemId: string) => string;
  baseUnitOf: (itemId: string) => string;
  lineTotal: (l: Line) => number;
  total: number;
  money2: (minor: number) => string;
  partyField: ReactNode;
  warehouseField: ReactNode;
  grid: (withPicker: boolean) => ReactNode;
  errorToast: ReactNode;
  quickAddModal: ReactNode;
  submit: (e: FormEvent) => void | Promise<void>;
  busy: boolean;
  part: (id: string) => { 'data-part': string };
};

const saveBtn = (p: Props) => <button type="submit" className="pk-act pk-act-main" disabled={p.busy} {...p.part('actions')}>{p.busy ? tr('Saving…') : p.props.submitLabel}</button>;

export function OrderFormMore(p: Props) {
  if (p.version === 'D') return <Catalogue {...p} />;
  if (p.version === 'E') return <Paper {...p} />;
  return <Paste {...p} />;
}

function Catalogue(p: Props) {
  const [q, setQ] = useState('');
  const shown = p.items.filter((it) => !q.trim() || `${it.sku} ${it.name} ${it.nameAr ?? ''}`.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())).slice(0, 60);
  const add = (id: string) => {
    const i = p.lines.findIndex((l) => l.itemId === id);
    if (i >= 0) p.setLine(i, { qty: String((Number(p.lines[i]?.qty) || 0) + 1) });
    else p.setLines((ls) => [...ls.filter((l) => l.itemId), { ...emptyLine(), itemId: id, unit: p.defaultUnitOf(id) }]);
  };
  const chosen = p.lines.map((l, i) => ({ l, i })).filter((x) => x.l.itemId);
  const name = (id: string) => p.items.find((it) => it.id === id)?.name ?? '';
  return (
    <section className="page pk pk-wide fm">
      <Link to={p.props.backTo} className="back-link">← {p.props.backLabel}</Link>
      <h1 {...p.part('title')}>{p.props.title}</h1>
      <form className="fm-cat" onSubmit={p.submit}>
        <div className="fm-cat-items" {...p.part('catalogue')}>
          <input type="search" className="pk-search" placeholder={tr('Find an item')} aria-label={tr('Find an item')} value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="fm-tiles">
            {shown.map((it) => {
              const n = Number(p.lines.find((l) => l.itemId === it.id)?.qty) || 0;
              return (
                <button key={it.id} type="button" className={n ? 'fm-tile on' : 'fm-tile'} onClick={() => add(it.id)}>
                  <code>{it.sku}</code><b>{it.name}</b>{n ? <span className="fm-tile-n">{n}</span> : <span className="fm-tile-add">+</span>}
                </button>
              );
            })}
          </div>
        </div>
        <aside className="fm-cart" {...p.part('cart')}>
          <div {...p.part('general')}>{p.partyField}{p.warehouseField}</div>
          <h2 className="pk-h2">{trf('{n} items', { n: chosen.length })}</h2>
          <ul className="fm-cart-lines" {...p.part('lines')}>
            {chosen.map(({ l, i }) => (
              <li key={l.itemId}>
                <span className="fm-cart-name">{name(l.itemId)}</span>
                <span className="fm-step">
                  <button type="button" aria-label={tr('Less')} onClick={() => ((Number(l.qty) || 0) <= 1 ? p.setLines((ls) => (ls.length > 1 ? ls.filter((_, n) => n !== i) : [emptyLine()])) : p.setLine(i, { qty: String((Number(l.qty) || 0) - 1) }))}>−</button>
                  <input inputMode="decimal" aria-label={tr('Quantity')} value={l.qty} onChange={(e) => p.setLine(i, { qty: e.target.value })} />
                  <button type="button" aria-label={tr('More')} onClick={() => p.setLine(i, { qty: String((Number(l.qty) || 0) + 1) })}>+</button>
                </span>
                <input className="fm-cart-price" inputMode="decimal" aria-label={tr('Price')} placeholder="0.00" value={l.price} onChange={(e) => p.setLine(i, { price: e.target.value, suggested: false })} />
                <span className="pk-num">{p.money2(p.lineTotal(l))}</span>
              </li>
            ))}
            {chosen.length === 0 ? <li className="pk-empty">{tr('Tap an item to add it.')}</li> : null}
          </ul>
          <div className="pk-totals" {...p.part('totals')}><span>{tr('Total')}</span><strong className="pk-num">{p.money2(p.total)}</strong></div>
          {p.errorToast}
          {saveBtn(p)}
        </aside>
      </form>
      {p.quickAddModal}
    </section>
  );
}

function Paper(p: Props) {
  // A new empty line appears as soon as the last one has an item, so the paper never runs out of rows.
  const lastUsed = !!p.lines[p.lines.length - 1]?.itemId;
  const { setLines } = p;
  useEffect(() => {
    if (lastUsed) setLines((ls) => (ls[ls.length - 1]?.itemId ? [...ls, emptyLine()] : ls));
  }, [lastUsed, setLines]);
  return (
    <section className="page pk fm">
      <Link to={p.props.backTo} className="back-link">← {p.props.backLabel}</Link>
      <form className="fm-paper" onSubmit={p.submit}>
        <header className="fm-paper-head" {...p.part('title')}>
          <h1>{p.props.title}</h1>
          <span className="pk-muted">{new Date().toLocaleDateString(document.documentElement.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB')}</span>
        </header>
        <div className="fm-paper-parties" {...p.part('general')}>{p.partyField}{p.warehouseField}</div>
        <div {...p.part('lines')}>{p.grid(true)}</div>
        <div className="fm-paper-total" {...p.part('totals')}><span>{tr('Total')}</span><strong className="pk-num">{p.money2(p.total)}</strong></div>
        {p.errorToast}
        <div className="fm-foot">{saveBtn(p)}<Link to={p.props.backTo} className="pk-link">{tr('Cancel')}</Link></div>
      </form>
      {p.quickAddModal}
    </section>
  );
}

function Paste(p: Props) {
  const [text, setText] = useState('');
  const parsed = useMemo(() => {
    const byCode = new Map(p.items.map((it) => [it.sku.toLocaleLowerCase(), it]));
    return text.split(/\r?\n/).map((raw) => raw.trim()).filter(Boolean).map((raw) => {
      const parts = raw.split(/[\t,;]+|\s{2,}|\s+(?=[\d.]+(?:\s|$))/).map((x) => x.trim()).filter(Boolean);
      const [code = '', qty = '1', price = ''] = parts;
      const it = byCode.get(code.toLocaleLowerCase()) ?? p.items.find((x) => x.name.toLocaleLowerCase() === code.toLocaleLowerCase());
      const okQty = /^\d+(\.\d+)?$/.test(qty);
      const okPrice = price === '' || /^\d+(\.\d+)?$/.test(price);
      return { raw, it, qty, price, ok: !!it && okQty && okPrice };
    });
  }, [text, p.items]);
  const good = parsed.filter((x) => x.ok);
  const use = () => {
    p.setLines((ls) => [...ls.filter((l) => l.itemId), ...good.map((x) => ({ ...emptyLine(), itemId: x.it?.id ?? '', qty: x.qty, unit: p.defaultUnitOf(x.it?.id ?? ''), price: x.price }))]);
    setText('');
  };
  const chosen = p.lines.filter((l) => l.itemId);
  return (
    <section className="page pk fm">
      <Link to={p.props.backTo} className="back-link">← {p.props.backLabel}</Link>
      <h1 {...p.part('title')}>{p.props.title}</h1>
      <form className="fm-body" onSubmit={p.submit}>
        <div className="fm-two" {...p.part('general')}>{p.partyField}{p.warehouseField}</div>
        <label className="fm-field" {...p.part('paste')}>
          <span className="fm-label">{tr('Type or paste lines: item code, quantity, price (price is optional)')}</span>
          <textarea className="fm-paste" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={'GLV-001  10  55\nTAP-002, 24'} dir="ltr" />
        </label>
        {parsed.length ? (
          <div className="fm-check" {...p.part('check')}>
            <ul>
              {parsed.map((x, i) => (
                <li key={`${i}-${x.raw}`} className={x.ok ? 'ok' : 'bad'}>
                  <span aria-hidden="true">{x.ok ? '✓' : '✕'}</span>
                  <code dir="ltr">{x.raw}</code>
                  <span>{x.ok ? `${x.it?.name} × ${x.qty}${x.price ? ` · ${x.price}` : ''}` : !x.it ? tr('No item with this code') : tr('Check the quantity or price')}</span>
                </li>
              ))}
            </ul>
            <button type="button" className="pk-act" disabled={!good.length} onClick={use}>{trf('Add {n} lines', { n: good.length })}</button>
          </div>
        ) : null}
        {chosen.length ? <div {...p.part('lines')}>{p.grid(false)}</div> : null}
        <div className="pk-totals" {...p.part('totals')}><span>{tr('Total')}</span><strong className="pk-num">{p.money2(p.total)}</strong></div>
        {p.errorToast}
        <div className="fm-foot">{saveBtn(p)}</div>
      </form>
      {p.quickAddModal}
    </section>
  );
}
