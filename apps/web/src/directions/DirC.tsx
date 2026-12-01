import { type ReactNode, useEffect, useState } from 'react';
import { type Biz, firstName, OWED_TO_US, PEOPLE, PRICE, WE_OWE, act, canDecide, errText, figures, itemName, onHand, placeName, runningOut, useBusiness, vatDate } from './core';
import { type DirProps, Strip, money, part } from './Directions';
import { type WordKey, useWords } from './words';

// Direction C, "My work, simply" (1 Dec 2026). Five calm places: Today, Sell, Buy, Stock, Money. Each place opens with ONE obvious
// next step in a band of its own colour, then short plain lists with a verb on each row. A job opens as one short sheet with every
// field on it (not steps). On a computer the places are a wide column on the side; on a phone, a bar under the thumb.

type Area = 'today' | 'sell' | 'buy' | 'stock' | 'money';
type Sheet = null | { kind: 'ask' } | { kind: 'sell' } | { kind: 'receive'; poId: string } | { kind: 'money'; dir: 'in' | 'out'; who: string };
const AREAS: { a: Area; w: WordKey; icon: string }[] = [
  { a: 'today', w: 'areaToday', icon: '☀' }, { a: 'sell', w: 'areaSell', icon: '↗' }, { a: 'buy', w: 'areaBuy', icon: '↙' },
  { a: 'stock', w: 'areaStock', icon: '▦' }, { a: 'money', w: 'areaMoney', icon: '◎' },
];
const JOB_AREA: Record<string, [Area, Sheet]> = {
  job1: ['today', null], job2: ['sell', { kind: 'sell' }], job3: ['stock', { kind: 'ask' }], job4: ['buy', null], job5: ['money', null],
};

export function DirC({ job, go, person, setPerson }: DirProps) {
  const { w } = useWords();
  const { d, reload } = useBusiness();
  const [area, setArea] = useState<Area>(JOB_AREA[job ?? '']?.[0] ?? 'today');
  const [sheet, setSheet] = useState<Sheet>(JOB_AREA[job ?? '']?.[1] ?? null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { const j = JOB_AREA[job ?? '']; if (j) { setArea(j[0]); setSheet(j[1]); } }, [job]);
  const say = (ok: boolean, text: string) => { setMsg({ ok, text }); reload(); };
  const run = async (f: () => Promise<unknown>, ok: string) => { try { await f(); say(true, ok); } catch (e) { say(false, w('couldNot', { why: errText(e) })); } };
  return (
    <div className={`dc dc-${area}`}>
      <Strip go={go} person={person} setPerson={setPerson} />
      <div className="dc-body">
        <nav className="dc-areas" aria-label={w('directions')} {...part('c')}>
          {AREAS.map((x) => <button key={x.a} type="button" className={area === x.a ? 'on' : undefined} aria-current={area === x.a ? 'page' : undefined} onClick={() => { setArea(x.a); setSheet(null); setMsg(null); }}><span aria-hidden="true">{x.icon}</span>{w(x.w)}</button>)}
        </nav>
        <main className="dc-main">
          {msg ? <p className={msg.ok ? 'dc-msg' : 'dc-msg dc-msg-bad'} role="status">{msg.text}</p> : null}
          {!d ? <p>{w('loading')}</p> : <AreaView area={area} b={d} person={person} open={setSheet} run={run} />}
        </main>
      </div>
      {d && sheet ? <SheetView sheet={sheet} b={d} close={() => setSheet(null)} say={say} /> : null}
    </div>
  );
}

function Next({ text, action }: { text: string; action?: ReactNode }) {
  const { w } = useWords();
  return <section className="dc-next"><span className="dc-next-h">{w('nextThing')}</span><p>{text}</p>{action}</section>;
}
const Row = ({ main, sub, tone, action }: { main: ReactNode; sub?: ReactNode; tone?: 'bad' | 'good'; action?: ReactNode }) => (
  <li className="dc-row"><span className={tone ? `dc-${tone}` : undefined}><b>{main}</b>{sub ? <small>{sub}</small> : null}</span>{action}</li>
);

function AreaView({ area, b, person, open, run }: { area: Area; b: Biz; person: DirProps['person']; open: (s: Sheet) => void; run: (f: () => Promise<unknown>, ok: string) => Promise<void> }) {
  const { w, ar } = useWords();
  const me = PEOPLE.find((p) => p.id === person)!;
  const f = figures(b);
  const waiting = b.reqs.filter((r) => r.status === 'submitted');
  const ready = b.reqs.filter((r) => r.status === 'approved');
  const deliveries = b.pos.filter((p) => p.status === 'ordered');
  const what = (r: Biz['reqs'][number]) => r.lines.map((l) => `${l.qty} × ${itemName(b, l.itemId, ar)}`).join('، ');
  const decideBtns = (r: Biz['reqs'][number]) => (canDecide(person) && r.requesterId !== person
    ? <span className="dc-acts"><button type="button" className="dc-btn dc-btn-go" onClick={() => void run(() => act.decide(r.id, 'approve'), w('approved', { n: r.number }))}>{w('approve')}</button><button type="button" className="dc-btn" onClick={() => void run(() => act.decide(r.id, 'reject'), w('rejected', { n: r.number }))}>{w('reject')}</button></span>
    : <small className="dc-wait">{r.requesterId === person ? w('ownRule') : w('notAllowed', { name: ar ? me.firstAr : me.first })}</small>);
  const h = (k: WordKey) => <h1 className="dc-h1">{w(k)}</h1>;
  if (area === 'today') {
    return (
      <>
        <p className="dc-hello">{w('goodMorning', { name: ar ? me.firstAr : me.first })}</p>
        <h1 className={`dc-verdict dc-${f.tone}`}>{f.tone === 'good' ? w('okYes') : f.tone === 'watch' ? w('okWatch') : w('okNo')}</h1>
        <dl className="dc-nums">
          <div><dt>{w('cashNow')}</dt><dd>{money(f.cash)}</dd></div>
          <div><dt>{w('sold')}</dt><dd>{money(f.soldNow)}{f.soldChange !== null ? <small className={f.soldChange < 0 ? 'dc-bad' : 'dc-good'}>{f.soldChange >= 0 ? '▲' : '▼'} {Math.abs(f.soldChange)}%</small> : null}</dd></div>
          <div><dt>{w('kept')}</dt><dd>{money(f.keptNow)}</dd></div>
        </dl>
        <p className="dc-line">{w('cashLater', { amount: money(f.later) })}</p>
        <h2 className="dc-h2">{w('needsYou')}</h2>
        <ul className="dc-list">
          {waiting.map((r) => <Row key={r.id} main={w('askedBy', { who: firstName(r.requesterId, r.requesterName, ar), what: what(r) })} sub={`${placeName(b, r.warehouseId)}${r.reason ? ` · ${r.reason}` : ''}`} action={decideBtns(r)} />)}
          {OWED_TO_US.filter((x) => x.daysLate > 0).map((x) => <Row key={x.id} tone="bad" main={w('lateMoney', { name: ar ? x.nameAr : x.name, days: x.daysLate, amount: money(x.amountMinor) })} action={<button type="button" className="dc-btn" onClick={() => open({ kind: 'money', dir: 'in', who: x.id })}>{w('getPaid')}</button>} />)}
          {!waiting.length ? <li className="dc-row"><span>{w('nothingNeeds')}</span></li> : null}
        </ul>
        <h2 className="dc-h2">{w('dueSoon')}</h2>
        <ul className="dc-list">
          {WE_OWE.map((x) => <Row key={x.id} main={w('billDue', { name: ar ? x.nameAr : x.name, amount: money(x.amountMinor), days: x.inDays })} action={<button type="button" className="dc-btn" onClick={() => open({ kind: 'money', dir: 'out', who: x.id })}>{w('payBill')}</button>} />)}
          {b.vatDueMinor ? <Row main={w('vatDue', { amount: money(b.vatDueMinor), date: vatDate().toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB') })} /> : null}
          {runningOut(b).map((i) => <Row key={i.id} tone="bad" main={w('runningOut', { item: ar ? i.nameAr : i.name, left: onHand(b, i.id) })} action={<button type="button" className="dc-btn" onClick={() => open({ kind: 'ask' })}>{w('askStock')}</button>} />)}
        </ul>
      </>
    );
  }
  if (area === 'sell') {
    return (
      <>
        {h('areaSell')}
        <Next text={w('job2')} action={<button type="button" className="dc-btn dc-btn-go dc-btn-big" onClick={() => open({ kind: 'sell' })}>{w('sell')}</button>} />
        <h2 className="dc-h2">{w('owedToYou')}</h2>
        <ul className="dc-list">{OWED_TO_US.map((x) => <Row key={x.id} tone={x.daysLate ? 'bad' : undefined} main={ar ? x.nameAr : x.name} sub={x.daysLate ? w('lateMoney', { name: '', days: x.daysLate, amount: money(x.amountMinor) }).trim() : money(x.amountMinor)} action={<button type="button" className="dc-btn" onClick={() => open({ kind: 'money', dir: 'in', who: x.id })}>{w('getPaid')}</button>} />)}</ul>
        <h2 className="dc-h2">{w('sold')}</h2>
        <ul className="dc-list">{b.orders.slice(0, 6).map((o) => <Row key={o.id} main={`${b.customers.find((c) => c.id === o.customerId)?.name ?? ''} · ${money(o.totalMinor)}`} sub={o.number} />)}</ul>
      </>
    );
  }
  if (area === 'buy') {
    return (
      <>
        {h('areaBuy')}
        {deliveries[0] ? <Next text={`${w('receive')}: ${b.suppliers.find((s) => s.id === deliveries[0]!.supplierId)?.name} · ${deliveries[0]!.number}`} action={<button type="button" className="dc-btn dc-btn-go dc-btn-big" onClick={() => open({ kind: 'receive', poId: deliveries[0]!.id })}>{w('receive')}</button>} /> : <Next text={w('nothingToReceive')} />}
        <h2 className="dc-h2">{w('whichDelivery')}</h2>
        <ul className="dc-list">{deliveries.map((po) => <Row key={po.id} main={`${b.suppliers.find((s) => s.id === po.supplierId)?.name} · ${po.number}`} sub={po.lines.map((l) => `${l.qty} × ${itemName(b, l.itemId, ar)}`).join('، ')} action={<button type="button" className="dc-btn" onClick={() => open({ kind: 'receive', poId: po.id })}>{w('receive')}</button>} />)}</ul>
        <h2 className="dc-h2">{w('youOwe')}</h2>
        <ul className="dc-list">{WE_OWE.map((x) => <Row key={x.id} main={ar ? x.nameAr : x.name} sub={w('billDue', { name: '', amount: money(x.amountMinor), days: x.inDays }).trim()} action={<button type="button" className="dc-btn" onClick={() => open({ kind: 'money', dir: 'out', who: x.id })}>{w('payBill')}</button>} />)}</ul>
      </>
    );
  }
  if (area === 'stock') {
    const myDecisions = canDecide(person) ? waiting.filter((r) => r.requesterId !== person) : [];
    return (
      <>
        {h('areaStock')}
        {myDecisions[0] ? <Next text={w('askedBy', { who: firstName(myDecisions[0].requesterId, myDecisions[0].requesterName, ar), what: what(myDecisions[0]) })} action={decideBtns(myDecisions[0])} />
          : ready[0] ? <Next text={`${w('readyToSend')}: ${what(ready[0])}`} action={<button type="button" className="dc-btn dc-btn-go dc-btn-big" onClick={() => void run(() => act.sendOut(ready[0]!.id), w('sentOut', { n: ready[0]!.number }))}>{w('sendOut')}</button>} />
          : <Next text={w('askStock')} action={<button type="button" className="dc-btn dc-btn-go dc-btn-big" onClick={() => open({ kind: 'ask' })}>{w('askStock')}</button>} />}
        <h2 className="dc-h2">{w('waitingApproval')}</h2>
        <ul className="dc-list">{waiting.length ? waiting.map((r) => <Row key={r.id} main={`${r.number} · ${what(r)}`} sub={`${firstName(r.requesterId, r.requesterName, ar)} · ${placeName(b, r.warehouseId)}${r.reason ? ` · ${r.reason}` : ''}`} action={decideBtns(r)} />) : <li className="dc-row"><span>{w('nothingNeeds')}</span></li>}</ul>
        <h2 className="dc-h2">{w('readyToSend')}</h2>
        <ul className="dc-list">{ready.length ? ready.map((r) => <Row key={r.id} main={`${r.number} · ${what(r)}`} sub={placeName(b, r.warehouseId)} action={<button type="button" className="dc-btn dc-btn-go" onClick={() => void run(() => act.sendOut(r.id), w('sentOut', { n: r.number }))}>{w('sendOut')}</button>} />) : <li className="dc-row"><span>{w('nothingNeeds')}</span></li>}</ul>
        <h2 className="dc-h2">{w('areaStock')}</h2>
        <ul className="dc-list">{b.items.map((i) => <Row key={i.id} tone={runningOut(b).some((x) => x.id === i.id) ? 'bad' : undefined} main={ar ? i.nameAr : i.name} sub={w('inStock', { n: onHand(b, i.id) })} />)}</ul>
        <p><button type="button" className="dc-btn" onClick={() => open({ kind: 'ask' })}>+ {w('askStock')}</button></p>
      </>
    );
  }
  return (
    <>
      {h('areaMoney')}
      <dl className="dc-nums"><div><dt>{w('cashNow')}</dt><dd>{money(f.cash)}</dd></div><div><dt>{w('owedToYou')}</dt><dd>{money(f.owedIn)}</dd></div><div><dt>{w('youOwe')}</dt><dd>{money(f.owedOut)}</dd></div></dl>
      <Next text={w('job5')} action={<span className="dc-acts"><button type="button" className="dc-btn dc-btn-go dc-btn-big" onClick={() => open({ kind: 'money', dir: 'in', who: OWED_TO_US[0]!.id })}>{w('getPaid')}</button><button type="button" className="dc-btn dc-btn-big" onClick={() => open({ kind: 'money', dir: 'out', who: WE_OWE[0]!.id })}>{w('payBill')}</button></span>} />
      <h2 className="dc-h2">{w('owedToYou')}</h2>
      <ul className="dc-list">{OWED_TO_US.map((x) => <Row key={x.id} tone={x.daysLate ? 'bad' : undefined} main={ar ? x.nameAr : x.name} sub={money(x.amountMinor)} action={<button type="button" className="dc-btn" onClick={() => open({ kind: 'money', dir: 'in', who: x.id })}>{w('getPaid')}</button>} />)}</ul>
      <h2 className="dc-h2">{w('youOwe')}</h2>
      <ul className="dc-list">{WE_OWE.map((x) => <Row key={x.id} main={ar ? x.nameAr : x.name} sub={money(x.amountMinor)} action={<button type="button" className="dc-btn" onClick={() => open({ kind: 'money', dir: 'out', who: x.id })}>{w('payBill')}</button>} />)}</ul>
      {b.vatDueMinor ? <p className="dc-line">{w('vatDue', { amount: money(b.vatDueMinor), date: vatDate().toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB') })}</p> : null}
    </>
  );
}

const F = ({ label, children }: { label: string; children: ReactNode }) => <label className="dc-f"><span>{label}</span>{children}</label>;

function SheetView({ sheet, b, close, say }: { sheet: NonNullable<Sheet>; b: Biz; close: () => void; say: (ok: boolean, t: string) => void }) {
  const { w, ar } = useWords();
  const [item, setItem] = useState(b.items[0]?.id ?? '');
  const [qty, setQty] = useState(10);
  const [wh, setWh] = useState('w1');
  const [why, setWhy] = useState('');
  const [who, setWho] = useState(sheet.kind === 'money' ? sheet.who : b.customers[0]?.id ?? '');
  const list = sheet.kind === 'money' && sheet.dir === 'out' ? WE_OWE : OWED_TO_US;
  const [amount, setAmount] = useState(sheet.kind === 'money' ? String((list.find((x) => x.id === sheet.who)?.amountMinor ?? 0) / 100) : '');
  const [how, setHow] = useState('cash');
  const [inv, setInv] = useState<string | null>(null);
  const managers = PEOPLE.filter((p) => p.role !== 'member').map((p) => (ar ? p.firstAr : p.first)).join(ar ? ' أو ' : ' or ');
  const submit = async () => {
    try {
      if (sheet.kind === 'ask') { const r = await act.ask(wh, item, qty, why.trim() || '—'); say(true, w('asked', { n: r.number, who: managers })); close(); }
      else if (sheet.kind === 'sell') { const o = await act.sell(who, 'w1', [{ itemId: item, qty, unitPriceMinor: PRICE[item] ?? 0 }]); setInv(o.number.replace('SO', 'INV')); say(true, w('orderSaved', { n: o.number, who: b.customers.find((c) => c.id === who)?.name ?? '' })); }
      else if (sheet.kind === 'receive') { const r = await act.receive(sheet.poId); say(true, w('received', { n: r.number })); close(); }
      else {
        const x = list.find((y) => y.id === who); const amt = Math.round(Number(amount) * 100) || 0; const name = ar ? x?.nameAr ?? '' : x?.name ?? ''; const left = money(Math.max(0, (x?.amountMinor ?? 0) - amt));
        say(true, `${sheet.dir === 'out' ? w('paidOut', { amount: money(amt), who: name, left }) : w('paidIn', { amount: money(amt), who: name, left })} ${w('protoNote')}`); close();
      }
    } catch (e) { say(false, w('couldNot', { why: errText(e) })); close(); }
  };
  const net = (PRICE[item] ?? 0) * qty; const vat = Math.round(net * 0.14);
  const po = sheet.kind === 'receive' ? b.pos.find((p) => p.id === sheet.poId) : undefined;
  const title = sheet.kind === 'ask' ? w('askStock') : sheet.kind === 'sell' ? w('sell') : sheet.kind === 'receive' ? w('receive') : sheet.dir === 'out' ? w('payBill') : w('getPaid');
  return (
    <div className="dc-sheet-wrap" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <form className="dc-sheet" role="dialog" aria-label={title} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <header><h2>{title}</h2><button type="button" className="dc-x" onClick={close} aria-label={w('cancel')}>✕</button></header>
        {inv ? (
          <>
            <p className="dc-msg">{w('invoiceReady', { n: inv })} {money(net + vat)}</p>
            <div className="dc-acts"><a className="dc-btn dc-btn-go" href={`https://wa.me/?text=${encodeURIComponent(`${inv} · ${money(net + vat)}`)}`} target="_blank" rel="noreferrer">{w('sendWhatsApp')}</a><button type="button" className="dc-btn">{w('sendEmail')}</button><button type="button" className="dc-btn" onClick={() => window.print()}>{w('print')}</button></div>
            <p className="dc-note">{w('protoNote')}</p>
          </>
        ) : sheet.kind === 'receive' ? (
          <>
            <p>{b.suppliers.find((s) => s.id === po?.supplierId)?.name} · {po?.number}</p>
            <ul className="dc-list">{po?.lines.map((l) => <Row key={l.itemId} main={itemName(b, l.itemId, ar)} sub={String(l.qty)} />)}</ul>
            <button type="submit" className="dc-btn dc-btn-go dc-btn-big">{w('allCame')}</button>
          </>
        ) : sheet.kind === 'money' ? (
          <>
            <F label={sheet.dir === 'out' ? w('whoGetsPaid') : w('whoPays')}><select value={who} onChange={(e) => { setWho(e.target.value); setAmount(String((list.find((y) => y.id === e.target.value)?.amountMinor ?? 0) / 100)); }}>{list.map((y) => <option key={y.id} value={y.id}>{ar ? y.nameAr : y.name} · {money(y.amountMinor)}</option>)}</select></F>
            <F label={w('howMuch')}><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, '').slice(0, 12))} /></F>
            <F label={w('how')}><select value={how} onChange={(e) => setHow(e.target.value)}><option value="cash">{w('cash')}</option><option value="bank">{w('bank')}</option><option value="wallet">{w('wallet')}</option></select></F>
            <button type="submit" className="dc-btn dc-btn-go dc-btn-big">{w('saveMoney')}</button>
          </>
        ) : (
          <>
            {sheet.kind === 'sell' ? <F label={w('whoBuys')}><select value={who} onChange={(e) => setWho(e.target.value)}>{b.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></F> : null}
            <F label={sheet.kind === 'sell' ? w('whatSell') : w('whatNeed')}><select value={item} onChange={(e) => setItem(e.target.value)}>{b.items.map((i) => <option key={i.id} value={i.id}>{ar ? i.nameAr : i.name} · {w('inStock', { n: onHand(b, i.id) })}</option>)}</select></F>
            <F label={w('howMany')}><input inputMode="numeric" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1))} /></F>
            {sheet.kind === 'ask' ? <><F label={w('fromWhere')}><select value={wh} onChange={(e) => setWh(e.target.value)}>{b.places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></F><F label={w('why')}><input value={why} maxLength={120} onChange={(e) => setWhy(e.target.value)} placeholder={w('whyHint')} /></F></>
              : <p className="dc-total">{w('totalWithVat')}: <b>{money(net + vat)}</b> <small>({w('vat')}: {money(vat)})</small></p>}
            <button type="submit" className="dc-btn dc-btn-go dc-btn-big">{sheet.kind === 'ask' ? w('sendAsk') : w('makeInvoice')}</button>
          </>
        )}
      </form>
    </div>
  );
}
