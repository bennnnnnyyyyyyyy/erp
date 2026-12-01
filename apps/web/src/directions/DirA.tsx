import { type ReactNode, useState } from 'react';
import { type Biz, firstName, OWED_TO_US, PEOPLE, PRICE, WE_OWE, act, canDecide, errText, figures, itemName, onHand, placeName, runningOut, useBusiness, vatDate } from './core';
import { type DirProps, Strip, money, part } from './Directions';
import { useWords } from './words';

// Direction A, "Just tell me what to do" (1 Dec 2026). The start screen is the morning check: one sentence that says if you are OK,
// then a list of things to do, each with one plain button. Every job is a row of big steps, one question per screen, with Back and
// Next under the thumb. Plain white page, very large type, no cards.

type Msg = { ok: boolean; text: string } | null;

function Steps({ title, steps, onExit }: { title: string; steps: { q: string; body: ReactNode; ok: boolean; next?: string; onNext?: () => Promise<void> | void }[]; onExit: () => void }) {
  const { w, ar } = useWords();
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const s = steps[i]!;
  const next = async () => {
    if (!s.ok) return;
    setBusy(true);
    try { await s.onNext?.(); if (i < steps.length - 1) setI(i + 1); } finally { setBusy(false); }
  };
  return (
    <section className="da-steps" {...part('a')}>
      <header className="da-steps-head">
        <button type="button" className="da-x" onClick={onExit} aria-label={w('cancel')}>✕</button>
        <span>{title}</span>
        <span className="da-dots" aria-label={`${i + 1} / ${steps.length}`}>{steps.map((_, k) => <i key={k} className={k <= i ? 'on' : undefined} />)}</span>
      </header>
      <h1 className="da-q">{s.q}</h1>
      <div className="da-answer">{s.body}</div>
      <footer className="da-foot">
        {i > 0 && !s.next?.startsWith('!') ? <button type="button" className="da-btn da-btn-ghost" onClick={() => setI(i - 1)}>{ar ? '→' : '←'} {w('back')}</button> : <span />}
        {s.next === '!' ? <button type="button" className="da-btn da-btn-go" onClick={onExit}>{w('done')}</button>
          : <button type="button" className="da-btn da-btn-go" disabled={!s.ok || busy} onClick={() => void next()}>{s.next ?? w('next')} {ar ? '←' : '→'}</button>}
      </footer>
    </section>
  );
}

const Choices = <T extends string>({ value, set, items }: { value: T | ''; set: (v: T) => void; items: { v: T; label: string; sub?: string }[] }) => (
  <div className="da-choices" role="radiogroup">
    {items.map((x) => (
      <button key={x.v} type="button" role="radio" aria-checked={value === x.v} className={value === x.v ? 'on' : undefined} onClick={() => set(x.v)}>
        <span>{x.label}</span>{x.sub ? <small>{x.sub}</small> : null}
      </button>
    ))}
  </div>
);
function Count({ n, set, max }: { n: number; set: (n: number) => void; max?: number }) {
  return (
    <div className="da-count">
      <button type="button" onClick={() => set(Math.max(1, n - 1))} aria-label="−">−</button>
      <input inputMode="numeric" value={n} onChange={(e) => { const v = Number(e.target.value.replace(/\D/g, '')); set(Number.isFinite(v) && v > 0 ? Math.min(v, 99999) : 1); }} aria-label="#" />
      <button type="button" onClick={() => set(Math.min(max ?? 99999, n + 1))} aria-label="+">+</button>
    </div>
  );
}

/** The morning check and the list of things to do (job 1). */
function Today({ b, reload, go, person }: { b: Biz; reload: () => void; go: DirProps['go']; person: DirProps['person'] }) {
  const { w, ar } = useWords();
  const [msg, setMsg] = useState<Msg>(null);
  const f = figures(b);
  const me = PEOPLE.find((p) => p.id === person)!;
  const decide = async (id: string, n: string, a: 'approve' | 'reject') => {
    try { await act.decide(id, a); setMsg({ ok: true, text: w(a === 'approve' ? 'approved' : 'rejected', { n }) }); } catch (e) { setMsg({ ok: false, text: w('couldNot', { why: errText(e) }) }); }
    reload();
  };
  const send = async (id: string, n: string) => {
    try { await act.sendOut(id); setMsg({ ok: true, text: w('sentOut', { n }) }); } catch (e) { setMsg({ ok: false, text: w('couldNot', { why: errText(e) }) }); }
    reload();
  };
  const arrow = (n: number | null) => (n === null ? '' : w('vsLast', { arrow: n >= 0 ? '▲' : '▼', n: Math.abs(n) }));
  const what = (r: Biz['reqs'][number]) => r.lines.map((l) => `${l.qty} × ${itemName(b, l.itemId, ar)}`).join('، ');
  const todo: ReactNode[] = [];
  for (const r of b.reqs.filter((x) => x.status === 'submitted')) {
    const mine = r.requesterId === person;
    todo.push(
      <li key={r.id} className="da-todo da-todo-decide">
        <p><b>{w('askedBy', { who: firstName(r.requesterId, r.requesterName, ar), what: what(r) })}</b> <span>{w('from', { where: placeName(b, r.warehouseId) })}</span>{r.reason ? <span className="da-why">{w('forReason', { why: r.reason })}</span> : null}</p>
        {canDecide(person) && !mine ? (
          <span className="da-todo-acts"><button type="button" className="da-btn da-btn-go" onClick={() => void decide(r.id, r.number, 'approve')}>{w('approve')}</button><button type="button" className="da-btn da-btn-line" onClick={() => void decide(r.id, r.number, 'reject')}>{w('reject')}</button></span>
        ) : <span className="da-todo-wait">{mine ? w('ownRule') : w('notAllowed', { name: ar ? me.firstAr : me.first })}</span>}
      </li>,
    );
  }
  for (const r of b.reqs.filter((x) => x.status === 'approved')) {
    todo.push(<li key={r.id} className="da-todo"><p><b>{w('readyToSend')}</b> · {what(r)} <span>{w('from', { where: placeName(b, r.warehouseId) })}</span></p><span className="da-todo-acts"><button type="button" className="da-btn da-btn-go" onClick={() => void send(r.id, r.number)}>{w('sendOut')}</button></span></li>);
  }
  for (const x of OWED_TO_US.filter((o) => o.daysLate > 0)) {
    todo.push(<li key={x.id} className="da-todo"><p className="da-bad">{w('lateMoney', { name: ar ? x.nameAr : x.name, days: x.daysLate, amount: money(x.amountMinor) })}</p><span className="da-todo-acts"><button type="button" className="da-btn da-btn-line" onClick={() => go('/directions/a/job5')}>{w('getPaid')}</button></span></li>);
  }
  for (const x of WE_OWE) {
    todo.push(<li key={x.id} className="da-todo"><p>{w('billDue', { name: ar ? x.nameAr : x.name, amount: money(x.amountMinor), days: x.inDays })}</p><span className="da-todo-acts"><button type="button" className="da-btn da-btn-line" onClick={() => go('/directions/a/job5')}>{w('payBill')}</button></span></li>);
  }
  for (const i of runningOut(b)) {
    todo.push(<li key={i.id} className="da-todo"><p className="da-bad">{w('runningOut', { item: ar ? i.nameAr : i.name, left: onHand(b, i.id) })}</p></li>);
  }
  for (const po of b.pos.filter((p) => p.status === 'ordered')) {
    todo.push(<li key={po.id} className="da-todo"><p>{w('receive')} · {b.suppliers.find((s) => s.id === po.supplierId)?.name} · {po.number}</p><span className="da-todo-acts"><button type="button" className="da-btn da-btn-line" onClick={() => go('/directions/a/job4')}>{w('receive')}</button></span></li>);
  }
  if (b.vatDueMinor > 0) todo.push(<li key="vat" className="da-todo"><p>{w('vatDue', { amount: money(b.vatDueMinor), date: vatDate().toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB') })}</p></li>);
  return (
    <main className="da-today" {...part('a')}>
      <p className="da-hello">{w('goodMorning', { name: ar ? me.firstAr : me.first })}</p>
      <h1 className={`da-verdict da-${f.tone}`}>{f.tone === 'good' ? w('okYes') : f.tone === 'watch' ? w('okWatch') : w('okNo')}</h1>
      <p className="da-big"><span>{w('cashNow')}</span> <b>{money(f.cash)}</b></p>
      <p className="da-line">{w('cashLater', { amount: money(f.later) })}</p>
      <p className="da-line">{w('makingMoney', { sales: money(f.soldNow), profit: money(f.keptNow) })} <span className={f.soldChange !== null && f.soldChange < 0 ? 'da-bad' : 'da-good'}>{arrow(f.soldChange)}</span></p>
      {msg ? <p className={msg.ok ? 'da-msg' : 'da-msg da-msg-bad'} role="status">{msg.text}</p> : null}
      <p className="da-count-line">{w('thingsToday', { n: todo.length, d: b.reqs.filter((x) => x.status === 'submitted' && canDecide(person) && x.requesterId !== person).length })}</p>
      {todo.length ? (
        <>
          <h2 className="da-h2">{w('doFirst')}</h2>
          <ul className="da-feed da-first">{todo[0]}</ul>
          {todo.length > 1 ? <><h2 className="da-h2">{w('thenDo')}</h2><ol className="da-feed da-then">{todo.slice(1)}</ol></> : null}
        </>
      ) : <p className="da-line">{w('allDone')}</p>}
      <h2 className="da-h2">{w('suggestions')}</h2>
      <ul className="da-verbs">
        {(['job2', 'job3', 'job4', 'job5'] as const).map((j) => <li key={j}><button type="button" onClick={() => go(`/directions/a/${j}`)}>{w(j)} <span aria-hidden="true">{ar ? '←' : '→'}</span></button></li>)}
      </ul>
    </main>
  );
}

function AskFlow({ b, reload, done }: { b: Biz; reload: () => void; done: () => void }) {
  const { w, ar } = useWords();
  const [item, setItem] = useState('');
  const [qty, setQty] = useState(10);
  const [wh, setWh] = useState('w1');
  const [why, setWhy] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  const managers = PEOPLE.filter((p) => p.role !== 'member').map((p) => (ar ? p.firstAr : p.first)).join(ar ? ' أو ' : ' or ');
  return (
    <Steps title={w('job3')} onExit={done} steps={[
      { q: w('whatNeed'), ok: !!item, body: <Choices value={item} set={setItem} items={b.items.map((i) => ({ v: i.id, label: ar ? i.nameAr : i.name, sub: w('inStock', { n: onHand(b, i.id) }) }))} /> },
      { q: w('howMany'), ok: qty > 0, body: <Count n={qty} set={setQty} /> },
      { q: w('fromWhere'), ok: !!wh, body: <Choices value={wh} set={setWh} items={b.places.map((p) => ({ v: p.id, label: p.name, sub: item ? w('inStock', { n: onHand(b, item, p.id) }) : undefined }))} /> },
      { q: w('why'), ok: why.trim().length > 1, next: w('sendAsk'), body: <><input className="da-text" value={why} maxLength={120} onChange={(e) => setWhy(e.target.value)} placeholder={w('whyHint')} /></>,
        onNext: async () => { try { const r = await act.ask(wh, item, qty, why.trim()); setMsg({ ok: true, text: w('asked', { n: r.number, who: managers }) }); } catch (e) { setMsg({ ok: false, text: w('couldNot', { why: errText(e) }) }); } reload(); } },
      { q: msg?.ok ? '✓' : '!', ok: true, next: '!', body: <p className={msg?.ok ? 'da-msg' : 'da-msg da-msg-bad'}>{msg?.text}</p> },
    ]} />
  );
}

function SellFlow({ b, reload, done }: { b: Biz; reload: () => void; done: () => void }) {
  const { w, ar } = useWords();
  const [who, setWho] = useState('');
  const [item, setItem] = useState('');
  const [qty, setQty] = useState(10);
  const [inv, setInv] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const net = (PRICE[item] ?? 0) * qty;
  const vat = Math.round(net * 0.14);
  const name = b.customers.find((c) => c.id === who)?.name ?? '';
  return (
    <Steps title={w('job2')} onExit={done} steps={[
      { q: w('whoBuys'), ok: !!who, body: <Choices value={who} set={setWho} items={b.customers.map((c) => ({ v: c.id, label: c.name, sub: c.city }))} /> },
      { q: w('whatSell'), ok: !!item, body: <Choices value={item} set={setItem} items={b.items.map((i) => ({ v: i.id, label: ar ? i.nameAr : i.name, sub: `${money(PRICE[i.id] ?? 0)} · ${w('inStock', { n: onHand(b, i.id) })}` }))} /> },
      { q: w('howMany'), ok: qty > 0, body: <Count n={qty} set={setQty} /> },
      { q: w('makeInvoice'), ok: true, next: w('makeInvoice'), body: (
        <dl className="da-sum"><div><dt>{itemName(b, item, ar)} × {qty}</dt><dd>{money(net)}</dd></div><div><dt>{w('vat')}</dt><dd>{money(vat)}</dd></div><div className="da-sum-total"><dt>{w('totalWithVat')}</dt><dd>{money(net + vat)}</dd></div></dl>
      ), onNext: async () => { try { const o = await act.sell(who, 'w1', [{ itemId: item, qty, unitPriceMinor: PRICE[item] ?? 0 }]); setInv(o.number.replace('SO', 'INV')); } catch (e) { setErr(errText(e)); } reload(); } },
      { q: inv ? w('invoiceReady', { n: inv }) : '!', ok: true, next: '!', body: inv ? (
        <><p className="da-line">{w('orderSaved', { n: inv.replace('INV', 'SO'), who: name })}</p><div className="da-send"><a className="da-btn da-btn-go" href={`https://wa.me/?text=${encodeURIComponent(`${inv} · ${money(net + vat)}`)}`} target="_blank" rel="noreferrer">{w('sendWhatsApp')}</a><button type="button" className="da-btn da-btn-line">{w('sendEmail')}</button><button type="button" className="da-btn da-btn-line" onClick={() => window.print()}>{w('print')}</button></div><p className="da-proto">{w('protoNote')}</p></>
      ) : <p className="da-msg da-msg-bad">{w('couldNot', { why: err })}</p> },
    ]} />
  );
}

function ReceiveFlow({ b, reload, done }: { b: Biz; reload: () => void; done: () => void }) {
  const { w, ar } = useWords();
  const open = b.pos.filter((p) => p.status === 'ordered');
  const [po, setPo] = useState(open[0]?.id ?? '');
  const [msg, setMsg] = useState<Msg>(null);
  const p = b.pos.find((x) => x.id === po);
  if (!open.length && !msg) return <Steps title={w('job4')} onExit={done} steps={[{ q: w('nothingToReceive'), ok: true, next: '!', body: null }]} />;
  return (
    <Steps title={w('job4')} onExit={done} steps={[
      { q: w('whichDelivery'), ok: !!po, body: <Choices value={po} set={setPo} items={open.map((x) => ({ v: x.id, label: `${b.suppliers.find((s) => s.id === x.supplierId)?.name ?? ''} · ${x.number}`, sub: w('ordered', { date: new Date(x.createdAt).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB') }) }))} /> },
      { q: w('checkCame'), ok: true, next: w('allCame'), body: <ul className="da-lines">{p?.lines.map((l) => <li key={l.itemId}><span>{itemName(b, l.itemId, ar)}</span><b>{l.qty}</b></li>)}</ul>,
        onNext: async () => { try { const r = await act.receive(po); setMsg({ ok: true, text: w('received', { n: r.number }) }); } catch (e) { setMsg({ ok: false, text: w('couldNot', { why: errText(e) }) }); } reload(); } },
      { q: msg?.ok ? '✓' : '!', ok: true, next: '!', body: <p className={msg?.ok ? 'da-msg' : 'da-msg da-msg-bad'}>{msg?.text}</p> },
    ]} />
  );
}

function MoneyFlow({ done }: { done: () => void }) {
  const { w, ar } = useWords();
  const [dir, setDir] = useState<'' | 'in' | 'out'>('');
  const [who, setWho] = useState('');
  const [amount, setAmount] = useState('');
  const [how, setHow] = useState('');
  const list = dir === 'out' ? WE_OWE : OWED_TO_US;
  const x = list.find((p) => p.id === who);
  const amt = Math.round(Number(amount.replace(/[^\d.]/g, '')) * 100) || 0;
  return (
    <Steps title={w('job5')} onExit={done} steps={[
      { q: w('job5'), ok: !!dir, body: <Choices value={dir} set={setDir} items={[{ v: 'in', label: w('getPaid') }, { v: 'out', label: w('payBill') }]} /> },
      { q: dir === 'out' ? w('whoGetsPaid') : w('whoPays'), ok: !!who, body: <Choices value={who} set={(v) => { setWho(v); setAmount(String((list.find((p) => p.id === v)?.amountMinor ?? 0) / 100)); }} items={list.map((p) => ({ v: p.id, label: ar ? p.nameAr : p.name, sub: dir === 'out' ? w('youOweThem', { amount: money(p.amountMinor) }) : w('owes', { amount: money(p.amountMinor) }) }))} /> },
      { q: w('howMuch'), ok: amt > 0, body: <input className="da-text da-money" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, '').slice(0, 12))} /> },
      { q: w('how'), ok: !!how, next: w('saveMoney'), body: <Choices value={how} set={setHow} items={[{ v: 'cash', label: w('cash') }, { v: 'bank', label: w('bank') }, { v: 'wallet', label: w('wallet') }]} /> },
      { q: '✓', ok: true, next: '!', body: <><p className="da-msg">{dir === 'out' ? w('paidOut', { amount: money(amt), who: ar ? x?.nameAr ?? '' : x?.name ?? '', left: money(Math.max(0, (x?.amountMinor ?? 0) - amt)) }) : w('paidIn', { amount: money(amt), who: ar ? x?.nameAr ?? '' : x?.name ?? '', left: money(Math.max(0, (x?.amountMinor ?? 0) - amt)) })}</p><p className="da-proto">{w('protoNote')}</p></> },
    ]} />
  );
}

export function DirA({ job, go, person, setPerson }: DirProps) {
  const { w } = useWords();
  const { d, reload } = useBusiness();
  const home = () => go('/directions/a');
  return (
    <div className="da">
      <Strip go={go} person={person} setPerson={setPerson} />
      {!d ? <p className="da-wait">{w('loading')}</p>
        : job === 'job2' ? <SellFlow b={d} reload={reload} done={home} />
        : job === 'job3' ? <AskFlow b={d} reload={reload} done={home} />
        : job === 'job4' ? <ReceiveFlow b={d} reload={reload} done={home} />
        : job === 'job5' ? <MoneyFlow done={home} />
        : <Today b={d} reload={reload} go={go} person={person} />}
    </div>
  );
}
