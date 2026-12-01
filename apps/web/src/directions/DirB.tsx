import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Biz, firstName, OWED_TO_US, PEOPLE, PRICE, WE_OWE, act, canDecide, errText, figures, itemName, onHand, placeName, runningOut, useBusiness, vatDate } from './core';
import { type DirProps, Strip, money, part } from './Directions';
import { useWords } from './words';

// Direction B, "Ask it" (1 Dec 2026). One big box: type or speak what you want, in Arabic or English. It opens the right short
// form, already filled in from what you said; you check it and press one button. Suggestions under the box. Answers stack under it,
// newest first. Few screens: everything happens here. Dark ink top, white answers.

type Intent = 'check' | 'sell' | 'ask' | 'decide' | 'send' | 'receive' | 'paid' | 'pay';
type Parsed = { intent: Intent; qty?: number; itemId?: string; partyId?: string; text: string };

const digits = (s: string) => s.replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
const ITEM_WORDS: [string, RegExp][] = [['i1', /glove|قفاز/i], ['i2', /tape|شريط/i], ['i3', /carton|box(?!es of label)|كرتون/i], ['i4', /wrap|فيلم|بالت/i], ['i5', /label|ملصق|باركود/i]];
const RULES: [Intent, RegExp][] = [
  ['check', /how am i|how are we|doing|morning|today|am i ok|وضع|كيف|صباح|اليوم|أخبار/i],
  ['send', /send (it )?out|issue|اصرف|صرف/i],
  ['decide', /approv|waiting|اعتم|بانتظار|موافق/i],
  ['receive', /receiv|arriv|deliver|came in|استلم|استلام|وصل/i],
  ['paid', /paid me|got paid|collect|payment from|دفع لي|تحصيل|حصّل|حصل|استلمت مبلغ/i],
  ['pay', /\bpay\b|bill|ادفع|سدد|فاتورة مورد/i],
  ['sell', /sell|sold|order for|invoice|بيع|بع |فاتورة/i],
  ['ask', /ask|need|request|want|اطلب|احتاج|طلب|عايز/i],
];
function parse(text: string, b: Biz): Parsed | null {
  const t = digits(text.toLowerCase());
  const intent = RULES.find(([, re]) => re.test(t))?.[0];
  if (!intent) return null;
  const qty = Number(/(\d+)/.exec(t)?.[1] ?? '') || undefined;
  const itemId = ITEM_WORDS.find(([, re]) => re.test(t))?.[0];
  const parties = [...b.customers, ...b.suppliers, ...OWED_TO_US, ...WE_OWE];
  const partyId = parties.find((p) => p.name.toLowerCase().split(/\s+/).some((w) => w.length > 3 && t.includes(w)) || ('nameAr' in p && (p.nameAr as string).split(/\s+/).some((w) => w.length > 2 && t.includes(w))))?.id;
  return { intent, qty, itemId, partyId, text };
}

const START: Record<string, { en: string; ar: string }> = {
  job1: { en: 'How am I doing today?', ar: 'كيف وضعي اليوم؟' },
  job2: { en: 'Sell 20 gloves to Al-Ahram', ar: 'بيع 20 قفاز للأهرام' },
  job3: { en: 'Ask for 30 cartons for the night shift', ar: 'اطلب 30 كرتونة لوردية الليل' },
  job4: { en: 'The delivery came in', ar: 'وصلت الشحنة' },
  job5: { en: 'Delta Pharmacies paid me', ar: 'صيدليات دلتا دفعت لي' },
};

export function DirB({ job, go, person, setPerson }: DirProps) {
  const { w, ar } = useWords();
  const { d, reload } = useBusiness();
  const [q, setQ] = useState('');
  const [answers, setAnswers] = useState<{ id: number; p: Parsed | null; text: string }[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState('');
  const n = useRef(0);
  const seeded = useRef<string | null>(null);
  const run = (text: string) => {
    if (!d || !text.trim()) return;
    n.current += 1;
    setAnswers((a) => [{ id: n.current, p: parse(text, d), text }, ...a].slice(0, 6));
    setQ('');
  };
  // A job link opens with its sentence already asked (so each of the five jobs can be tried from the Directions page).
  useEffect(() => {
    if (!d || !job || seeded.current === `${job}${ar}`) return;
    seeded.current = `${job}${ar}`;
    const s = START[job];
    if (s) run(ar ? s.ar : s.en);
    // biome-ignore lint/correctness/useExhaustiveDependencies: run once per job and language
  }, [d, job, ar]);
  const speak = () => {
    const SR = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;
    if (!SR) { setVoiceMsg(w('noVoice')); return; }
    const r = new SR();
    r.lang = ar ? 'ar-EG' : 'en-GB';
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript ?? ''; setQ(t); run(t); };
    r.onend = () => setListening(false);
    setListening(true);
    setVoiceMsg('');
    r.start();
  };
  const sugg = ar ? [START.job1!.ar, START.job2!.ar, START.job3!.ar, 'ما بانتظار الاعتماد؟', START.job4!.ar, START.job5!.ar] : [START.job1!.en, START.job2!.en, START.job3!.en, "What's waiting for approval?", START.job4!.en, START.job5!.en];
  return (
    <div className="db">
      <Strip go={go} person={person} setPerson={setPerson} tone="dark" />
      <section className="db-top" {...part('b')}>
        <form className="db-box" onSubmit={(e) => { e.preventDefault(); run(q); }}>
          <label htmlFor="db-q" className="db-label">{w('askBox')}</label>
          <div className="db-row">
            <input id="db-q" value={q} maxLength={160} onChange={(e) => setQ(e.target.value)} placeholder={w('askHint')} autoComplete="off" />
            <button type="button" className={listening ? 'db-mic on' : 'db-mic'} onClick={speak} aria-label={w('speak')} title={w('speak')}>{listening ? '●' : '🎤'}</button>
            <button type="submit" className="db-go" aria-label={w('next')}>{ar ? '←' : '→'}</button>
          </div>
          {voiceMsg ? <p className="db-note">{voiceMsg}</p> : listening ? <p className="db-note">{w('listening')}</p> : null}
        </form>
        <div className="db-sugg">
          <span>{w('suggestions')}</span>
          {sugg.map((s) => <button key={s} type="button" onClick={() => run(s)}>{s}</button>)}
        </div>
      </section>
      <section className="db-answers">
        {!d ? <p>{w('loading')}</p> : answers.map((a) => <Answer key={a.id} a={a} b={d} reload={reload} person={person} run={run} sugg={sugg} />)}
      </section>
    </div>
  );
}

type SpeechRec = { lang: string; start: () => void; onresult: (e: { results: { 0?: { transcript?: string } }[] }) => void; onend: () => void };

function Answer({ a, b, reload, person, run, sugg }: { a: { p: Parsed | null; text: string }; b: Biz; reload: () => void; person: DirProps['person']; run: (t: string) => void; sugg: string[] }) {
  const { w, ar } = useWords();
  const said = <p className="db-said">“{a.text}”</p>;
  if (!a.p) {
    return <article className="db-a">{said}<p>{w('notUnderstood')}</p><div className="db-sugg db-sugg-in">{sugg.map((s) => <button key={s} type="button" onClick={() => run(s)}>{s}</button>)}</div></article>;
  }
  const p = a.p;
  let body: ReactNode;
  if (p.intent === 'check') body = <Check b={b} />;
  else if (p.intent === 'sell') body = <SellForm b={b} p={p} reload={reload} />;
  else if (p.intent === 'ask') body = <AskForm b={b} p={p} reload={reload} />;
  else if (p.intent === 'decide' || p.intent === 'send') body = <Decide b={b} reload={reload} person={person} only={p.intent} />;
  else if (p.intent === 'receive') body = <Receive b={b} reload={reload} />;
  else body = <MoneyForm p={p} />;
  return <article className="db-a">{said}{body}</article>;
}

function Check({ b }: { b: Biz }) {
  const { w, ar } = useWords();
  const f = figures(b);
  const late = OWED_TO_US.filter((x) => x.daysLate > 0);
  const waiting = b.reqs.filter((r) => r.status === 'submitted').length;
  return (
    <div className="db-check">
      <p className={`db-verdict db-${f.tone}`}>{f.tone === 'good' ? w('okYes') : f.tone === 'watch' ? w('okWatch') : w('okNo')}</p>
      <dl className="db-nums">
        <div><dt>{w('cashNow')}</dt><dd>{money(f.cash)}</dd></div>
        <div><dt>{w('sold')}</dt><dd>{money(f.soldNow)}{f.soldChange !== null ? <small className={f.soldChange < 0 ? 'db-bad' : 'db-good'}> {f.soldChange >= 0 ? '▲' : '▼'} {Math.abs(f.soldChange)}%</small> : null}</dd></div>
        <div><dt>{w('kept')}</dt><dd>{money(f.keptNow)}</dd></div>
      </dl>
      <ul className="db-list">
        <li>{w('cashLater', { amount: money(f.later) })}</li>
        {waiting ? <li><b>{w('needsYou')}: {waiting}</b></li> : null}
        {late.map((x) => <li key={x.id} className="db-bad">{w('lateMoney', { name: ar ? x.nameAr : x.name, days: x.daysLate, amount: money(x.amountMinor) })}</li>)}
        {WE_OWE.map((x) => <li key={x.id}>{w('billDue', { name: ar ? x.nameAr : x.name, amount: money(x.amountMinor), days: x.inDays })}</li>)}
        {b.vatDueMinor ? <li>{w('vatDue', { amount: money(b.vatDueMinor), date: vatDate().toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB') })}</li> : null}
        {runningOut(b).map((i) => <li key={i.id} className="db-bad">{w('runningOut', { item: ar ? i.nameAr : i.name, left: onHand(b, i.id) })}</li>)}
      </ul>
    </div>
  );
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="db-f"><span>{label}</span>{children}</label>;

function AskForm({ b, p, reload }: { b: Biz; p: Parsed; reload: () => void }) {
  const { w, ar } = useWords();
  const [item, setItem] = useState(p.itemId ?? b.items[0]?.id ?? '');
  const [qty, setQty] = useState(p.qty ?? 10);
  const [wh, setWh] = useState('w1');
  const [why, setWhy] = useState(/for (.+)$|لـ?(.+)$/i.exec(p.text)?.slice(1).find(Boolean)?.trim() ?? '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const managers = PEOPLE.filter((x) => x.role !== 'member').map((x) => (ar ? x.firstAr : x.first)).join(ar ? ' أو ' : ' or ');
  if (msg?.ok) return <p className="db-msg">{msg.text}</p>;
  return (
    <form className="db-form" onSubmit={async (e) => { e.preventDefault(); try { const r = await act.ask(wh, item, qty, why.trim() || '—'); setMsg({ ok: true, text: w('asked', { n: r.number, who: managers }) }); } catch (er) { setMsg({ ok: false, text: w('couldNot', { why: errText(er) }) }); } reload(); }}>
      <p className="db-understood">{w('understood', { what: w('askStock') })}</p>
      <Field label={w('whatNeed')}><select value={item} onChange={(e) => setItem(e.target.value)}>{b.items.map((i) => <option key={i.id} value={i.id}>{ar ? i.nameAr : i.name} · {w('inStock', { n: onHand(b, i.id) })}</option>)}</select></Field>
      <Field label={w('howMany')}><input inputMode="numeric" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1))} /></Field>
      <Field label={w('fromWhere')}><select value={wh} onChange={(e) => setWh(e.target.value)}>{b.places.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
      <Field label={w('why')}><input value={why} maxLength={120} onChange={(e) => setWhy(e.target.value)} placeholder={w('whyHint')} /></Field>
      <button type="submit" className="db-btn db-btn-go">{w('sendAsk')}</button>
      {msg ? <p className="db-msg db-msg-bad">{msg.text}</p> : null}
    </form>
  );
}

function SellForm({ b, p, reload }: { b: Biz; p: Parsed; reload: () => void }) {
  const { w, ar } = useWords();
  const [who, setWho] = useState(b.customers.some((c) => c.id === p.partyId) ? p.partyId! : b.customers[0]?.id ?? '');
  const [item, setItem] = useState(p.itemId ?? 'i1');
  const [qty, setQty] = useState(p.qty ?? 1);
  const [inv, setInv] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const net = (PRICE[item] ?? 0) * qty; const vat = Math.round(net * 0.14);
  if (inv) return <div><p className="db-msg">{w('invoiceReady', { n: inv })} {money(net + vat)}</p><div className="db-row-btns"><a className="db-btn db-btn-go" href={`https://wa.me/?text=${encodeURIComponent(`${inv} · ${money(net + vat)}`)}`} target="_blank" rel="noreferrer">{w('sendWhatsApp')}</a><button type="button" className="db-btn">{w('sendEmail')}</button><button type="button" className="db-btn" onClick={() => window.print()}>{w('print')}</button></div><p className="db-note">{w('protoNote')}</p></div>;
  return (
    <form className="db-form" onSubmit={async (e) => { e.preventDefault(); try { const o = await act.sell(who, 'w1', [{ itemId: item, qty, unitPriceMinor: PRICE[item] ?? 0 }]); setInv(o.number.replace('SO', 'INV')); } catch (er) { setErr(errText(er)); } reload(); }}>
      <p className="db-understood">{w('understood', { what: w('sell') })}</p>
      <Field label={w('whoBuys')}><select value={who} onChange={(e) => setWho(e.target.value)}>{b.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <Field label={w('whatSell')}><select value={item} onChange={(e) => setItem(e.target.value)}>{b.items.map((i) => <option key={i.id} value={i.id}>{ar ? i.nameAr : i.name} · {money(PRICE[i.id] ?? 0)}</option>)}</select></Field>
      <Field label={w('howMany')}><input inputMode="numeric" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1))} /></Field>
      <p className="db-total">{w('totalWithVat')}: <b>{money(net + vat)}</b> <small>({w('vat')}: {money(vat)})</small></p>
      <button type="submit" className="db-btn db-btn-go">{w('makeInvoice')}</button>
      {err ? <p className="db-msg db-msg-bad">{w('couldNot', { why: err })}</p> : null}
    </form>
  );
}

function Decide({ b, reload, person, only }: { b: Biz; reload: () => void; person: DirProps['person']; only: 'decide' | 'send' }) {
  const { w, ar } = useWords();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const list = b.reqs.filter((r) => r.status === (only === 'decide' ? 'submitted' : 'approved'));
  const me = PEOPLE.find((x) => x.id === person)!;
  const doIt = async (f: () => Promise<unknown>, ok: string) => { try { await f(); setMsg({ ok: true, text: ok }); } catch (e) { setMsg({ ok: false, text: w('couldNot', { why: errText(e) }) }); } reload(); };
  return (
    <div>
      <p className="db-understood">{only === 'decide' ? w('waitingApproval') : w('readyToSend')}</p>
      {!list.length ? <p>{w('nothingNeeds')}</p> : (
        <ul className="db-reqs">
          {list.map((r) => (
            <li key={r.id}>
              <span><b>{r.number}</b> · {r.lines.map((l) => `${l.qty} × ${itemName(b, l.itemId, ar)}`).join('، ')} · {placeName(b, r.warehouseId)}<small>{firstName(r.requesterId, r.requesterName, ar)}{r.reason ? ` · ${r.reason}` : ''}</small></span>
              {only === 'send' ? <button type="button" className="db-btn db-btn-go" onClick={() => void doIt(() => act.sendOut(r.id), w('sentOut', { n: r.number }))}>{w('sendOut')}</button>
                : canDecide(person) && r.requesterId !== person ? <span className="db-row-btns"><button type="button" className="db-btn db-btn-go" onClick={() => void doIt(() => act.decide(r.id, 'approve'), w('approved', { n: r.number }))}>{w('approve')}</button><button type="button" className="db-btn" onClick={() => void doIt(() => act.decide(r.id, 'reject'), w('rejected', { n: r.number }))}>{w('reject')}</button></span>
                : <small className="db-wait">{r.requesterId === person ? w('ownRule') : w('notAllowed', { name: ar ? me.firstAr : me.first })}</small>}
            </li>
          ))}
        </ul>
      )}
      {msg ? <p className={msg.ok ? 'db-msg' : 'db-msg db-msg-bad'}>{msg.text}</p> : null}
    </div>
  );
}

function Receive({ b, reload }: { b: Biz; reload: () => void }) {
  const { w, ar } = useWords();
  const open = b.pos.filter((p) => p.status === 'ordered');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (msg) return <p className={msg.ok ? 'db-msg' : 'db-msg db-msg-bad'}>{msg.text}</p>;
  if (!open.length) return <p>{w('nothingToReceive')}</p>;
  return (
    <div>
      <p className="db-understood">{w('whichDelivery')}</p>
      <ul className="db-reqs">
        {open.map((po) => (
          <li key={po.id}>
            <span><b>{b.suppliers.find((s) => s.id === po.supplierId)?.name}</b> · {po.number}<small>{po.lines.map((l) => `${l.qty} × ${itemName(b, l.itemId, ar)}`).join('، ')}</small></span>
            <button type="button" className="db-btn db-btn-go" onClick={async () => { try { const r = await act.receive(po.id); setMsg({ ok: true, text: w('received', { n: r.number }) }); } catch (e) { setMsg({ ok: false, text: w('couldNot', { why: errText(e) }) }); } reload(); }}>{w('allCame')}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MoneyForm({ p }: { p: Parsed }) {
  const { w, ar } = useWords();
  const out = p.intent === 'pay';
  const list = out ? WE_OWE : OWED_TO_US;
  const [who, setWho] = useState(list.some((x) => x.id === p.partyId) ? p.partyId! : list[0]?.id ?? '');
  const x = list.find((y) => y.id === who);
  const [amount, setAmount] = useState(String(p.qty ?? (x?.amountMinor ?? 0) / 100));
  const [how, setHow] = useState('cash');
  const [saved, setSaved] = useState(false);
  const amt = Math.round(Number(amount) * 100) || 0;
  const name = ar ? x?.nameAr ?? '' : x?.name ?? '';
  const left = money(Math.max(0, (x?.amountMinor ?? 0) - amt));
  if (saved) return <><p className="db-msg">{out ? w('paidOut', { amount: money(amt), who: name, left }) : w('paidIn', { amount: money(amt), who: name, left })}</p><p className="db-note">{w('protoNote')}</p></>;
  return (
    <form className="db-form" onSubmit={(e) => { e.preventDefault(); if (amt > 0) setSaved(true); }}>
      <p className="db-understood">{w('understood', { what: out ? w('payBill') : w('getPaid') })}</p>
      <Field label={out ? w('whoGetsPaid') : w('whoPays')}><select value={who} onChange={(e) => { setWho(e.target.value); setAmount(String((list.find((y) => y.id === e.target.value)?.amountMinor ?? 0) / 100)); }}>{list.map((y) => <option key={y.id} value={y.id}>{ar ? y.nameAr : y.name} · {money(y.amountMinor)}</option>)}</select></Field>
      <Field label={w('howMuch')}><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, '').slice(0, 12))} /></Field>
      <Field label={w('how')}><select value={how} onChange={(e) => setHow(e.target.value)}><option value="cash">{w('cash')}</option><option value="bank">{w('bank')}</option><option value="wallet">{w('wallet')}</option></select></Field>
      <button type="submit" className="db-btn db-btn-go">{w('saveMoney')}</button>
    </form>
  );
}
