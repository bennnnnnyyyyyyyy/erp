import { useState } from 'react';
import { Icon } from '../../icons';
import { Initial } from '../../kit/viz';
import { whole } from '../../Shell';
import type { AltProps } from '../kit';
import { supExtra, supStats, tn, Top, usePW } from './lib';

// bxsuppliers G: Odoo-style contact cards. One card per supplier with its kind of goods, the person to call, the phone, what we owe and
// what is on the way; cards are grouped by city, and can be searched and filtered by kind. Call and order straight from the card.

export function SupsG({ d, go }: AltProps) {
  const { t, ar } = usePW();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'owe' | 'way'>('name');
  const cats = [...new Set(d.suppliers.map((s) => supExtra(s.id).cat[0]))];
  const shown = d.suppliers.filter((s) => (!cat || supExtra(s.id).cat[0] === cat) && (!q || `${s.name} ${s.contact} ${s.city} ${s.phone}`.toLowerCase().includes(q.toLowerCase()))).map((s) => ({ s, st: supStats(d, s) }))
    .sort((a, b) => (sortBy === 'owe' ? b.st.open - a.st.open : sortBy === 'way' ? b.st.toReceive - a.st.toReceive : 0) || a.s.name.localeCompare(b.s.name)).map((x) => x.s);
  const cities = [...new Set(shown.map((s) => s.city))].sort();
  const catName = (en: string) => { const s = d.suppliers.find((x) => supExtra(x.id).cat[0] === en); return s ? supExtra(s.id).cat[ar ? 1 : 0] : en; };

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxsuppliers" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('suppliers') }]} title={t('suppliers')} sub={tn(t, 'nSuppliers', d.suppliers.length)}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newSupplier')}><Icon name="plus" size={16} />{t('newSupplier')}</button>} />
      <div className="xp-bar" data-part="bxsuppliers.filters">
        <label className="xp-search"><Icon name="search" size={16} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchSuppliers')} aria-label={t('searchSuppliers')} /></label>
        <div className="xp-pickrow" role="group" aria-label={t('kind')} data-part="bxsuppliers.views">
          <button type="button" className="bx-chip" aria-pressed={!cat} onClick={() => setCat('')}>{t('all')}</button>
          {cats.map((c) => <button key={c} type="button" className="bx-chip" aria-pressed={cat === c} onClick={() => setCat(cat === c ? '' : c)}>{catName(c)}</button>)}
        </div>
        <span className="xp-grow" />
        <span className="bx-small bx-muted" id="xpi-sg-sort">{t('sortBy')}</span>
        <div className="bx-seg" role="group" aria-labelledby="xpi-sg-sort">
          {(['name', 'owe', 'way'] as const).map((k) => <button key={k} type="button" aria-pressed={sortBy === k} onClick={() => setSortBy(k)}>{t(k === 'name' ? 'sortName' : k === 'owe' ? 'sortOwe' : 'sortWay')}</button>)}
        </div>
      </div>
      <div data-part="bxsuppliers.table">
        {cities.length ? cities.map((city) => (
          <section key={city} className="xp-city" aria-labelledby={`xpi-city-${city}`}>
            <h2 className="bx-h3" id={`xpi-city-${city}`}><Icon name="pin" size={14} />{city} <span className="bx-muted">· {shown.filter((s) => s.city === city).length}</span></h2>
            <div className="xp-cards">
              {shown.filter((s) => s.city === city).map((s) => {
                const st = supStats(d, s);
                const x = supExtra(s.id);
                return (
                  <article key={s.id} className="bx-panel xp-scard">
                    <header>
                      <Initial name={s.name} />
                      <div>
                        <h3 className="xp-scard-name"><a href={`/bx/buy/suppliers/${s.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/suppliers/${s.id}`); }}>{s.name}</a></h3>
                        <span className="xp-tag">{x.cat[ar ? 1 : 0]}</span>
                      </div>
                    </header>
                    <dl className="xp-dl xp-dl-tight">
                      <div><dt>{t('contact')}</dt><dd>{s.contact}</dd></div>
                      <div><dt>{t('phone')}</dt><dd><bdi>{s.phone}</bdi></dd></div>
                      <div><dt>{t('weOwe')}</dt><dd className={st.overdue ? 'bx-bad' : undefined}>{whole(st.open)}{st.overdue ? ` · ${t('stOverdue')}` : ''}</dd></div>
                      <div><dt>{t('onTheWay')}</dt><dd>{st.toReceive ? tn(t, 'nOrders', st.toReceive) : t('none')}</dd></div>
                    </dl>
                    <footer className="xp-btnrow">
                      <a className="bx-btn" href={`tel:${s.phone.replace(/\s/g, '')}`}><Icon name="phone" size={16} />{t('call')}</a>
                      <button type="button" className="bx-btn" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="cart" size={16} />{t('order')}</button>
                    </footer>
                  </article>
                );
              })}
            </div>
          </section>
        )) : <p className="bx-muted">{t('noneMatch')}</p>}
      </div>
    </div>
  );
}
