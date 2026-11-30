import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLabChoice } from '../lib/labChoice';
import { newUi } from '../lib/uiMode';
import { Modal } from './Modal';
import { Button } from './ui/button';
import { tr, trf } from '../lib/i18n';

// A "create" form that stays closed until asked for. List screens used to open with a large form above the list, so the records people
// came to look at started half a screen down. The button sits where the form would be; the form opens in place and closes again.

export function FormToggle({ label, children, open: controlled, onOpenChange }: { label: string; children: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  const set = (v: boolean) => { setOwn(v); onOpenChange?.(v); };
  if (!open) {
    return <div className="form-toggle"><Button onClick={() => set(true)}>{label}</Button></div>;
  }
  return (
    <div className="form-card stack">
      <div className="form-toggle-head">
        <h2>{label}</h2>
        <Button variant="ghost" size="sm" onClick={() => set(false)}>{tr('Close')}</Button>
      </div>
      {children}
    </div>
  );
}

/** A button for something that cannot be undone (voiding). The first click asks, in place, without a browser dialog; the second does it. */
// New UI (plan of 23 Nov 2026): how a risky action is confirmed, in three versions being decided (Design Lab "Confirm"). Used in many places
// (cancel an order, cancel a request, remove something), so one choice changes the whole app. The action itself is unchanged.
//   A  Ask in place: the button turns into the question with Yes and Cancel (the behaviour before the new UI).
//   B  Dialog: a small window with the question, a red Yes and Keep it.
//   C  Undo: the action waits 6 seconds with an Undo bar, then is sent; leaving the page sends it at once.
//   D  Hold: press and hold the button (mouse, touch, Enter or Space) until it fills; letting go early does nothing (30 Nov 2026).
//   E  Type to confirm: the question with a box; the action button works once the word ("yes") is typed.
//   F  Slide to confirm: drag the slider (or press the arrow keys) to the end to confirm; a phone pattern.
/** Design Lab 2: fixed part names (lab2/parts.ts). */
const part = (id: string) => ({ 'data-part': `confirm.${id}` });
const HOLD_MS = 1200;
export function ConfirmButton({ label, confirmLabel, question, onConfirm, disabled, size }: { label: string; confirmLabel: string; question: string; onConfirm: () => void; disabled?: boolean; size?: 'sm' }) {
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(0);
  // The old UI always asks in place (its behaviour on main); only the new UI (lib/uiMode.ts) uses the versions being decided.
  const choice = useLabChoice('confirm', ['A', 'B', 'C', 'D', 'E', 'F'] as const, 'A');
  const [held, setHeld] = useState(0);
  const holdT = useRef<number | null>(null);
  const [typed, setTyped] = useState('');
  const [slid, setSlid] = useState(0);
  const version = newUi ? choice : 'A';
  const fire = useRef(onConfirm);
  fire.current = onConfirm;
  const pendingRef = useRef(0);
  pendingRef.current = pending;
  useEffect(() => {
    if (!pending) return;
    const t = window.setInterval(() => setPending((n) => n - 1), 1000);
    return () => window.clearInterval(t);
  }, [pending > 0]);
  useEffect(() => {
    if (pending === 1) {
      const t = window.setTimeout(() => { setPending(0); fire.current(); }, 1000);
      return () => window.clearTimeout(t);
    }
  }, [pending]);
  // Leaving the page while the Undo bar shows sends the action straight away, so nothing is silently lost.
  useEffect(() => () => { if (pendingRef.current) fire.current(); }, []);
  if (version === 'D') {
    const start = () => {
      if (disabled || holdT.current) return;
      const t0 = Date.now();
      holdT.current = window.setInterval(() => {
        const f = Math.min(1, (Date.now() - t0) / HOLD_MS);
        setHeld(f);
        if (f >= 1) { stop(); onConfirm(); }
      }, 30);
    };
    const stop = () => { if (holdT.current) window.clearInterval(holdT.current); holdT.current = null; setHeld(0); };
    return (
      <button type="button" className="hold-btn" disabled={disabled} aria-label={trf('{action}: press and hold', { action: label })} {...part('hold')}
        onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start(); } }}
        onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') stop(); }}>
        <i style={{ inlineSize: `${held * 100}%` }} aria-hidden="true" />
        <span>{held ? tr('Keep holding…') : trf('Hold to {action}', { action: label.toLocaleLowerCase() })}</span>
      </button>
    );
  }
  if (version === 'E') {
    const word = tr('yes');
    if (!asking) return <Button variant="outline" size={size} disabled={disabled} onClick={() => setAsking(true)} {...part('button')}>{label}</Button>;
    const ok = typed.trim().toLocaleLowerCase() === word.toLocaleLowerCase();
    return (
      <div className="confirm-row confirm-type" role="group" aria-label={question} {...part('type')}>
        <span>{question} {trf('Type "{word}" to confirm.', { word })}</span>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={trf('Type "{word}" to confirm.', { word })} />
        <Button variant="destructive" size={size} disabled={disabled || !ok} onClick={() => { setAsking(false); setTyped(''); onConfirm(); }}>{confirmLabel}</Button>
        <Button variant="ghost" size={size} onClick={() => { setAsking(false); setTyped(''); }}>{tr('Cancel')}</Button>
      </div>
    );
  }
  if (version === 'F') {
    if (!asking) return <Button variant="outline" size={size} disabled={disabled} onClick={() => setAsking(true)} {...part('button')}>{label}</Button>;
    return (
      <div className="confirm-slide" role="group" aria-label={question} {...part('slide')}>
        <span>{question}</span>
        <label className="slide-track">
          <span className="pk-visually-hidden">{trf('Slide to {action}', { action: label.toLocaleLowerCase() })}</span>
          <input type="range" min={0} max={100} value={slid} disabled={disabled}
            onChange={(e) => { const v = Number(e.target.value); setSlid(v); if (v >= 100) { setSlid(0); setAsking(false); onConfirm(); } }}
            onPointerUp={() => { if (slid < 100) setSlid(0); }} />
          <em aria-hidden="true">{trf('Slide to {action} →', { action: label.toLocaleLowerCase() })}</em>
        </label>
        <Button variant="ghost" size={size} onClick={() => { setAsking(false); setSlid(0); }}>{tr('Cancel')}</Button>
      </div>
    );
  }
  if (version === 'C') {
    if (pending > 0) {
      return (
        <div className="undo-bar" role="status" {...part('undo')}>
          <span>{trf('{action} in {n} s', { action: label, n: pending })}</span>
          <Button variant="outline" size={size} onClick={() => setPending(0)}>{tr('Undo')}</Button>
        </div>
      );
    }
    return <Button variant="outline" size={size} disabled={disabled} onClick={() => setPending(6)} {...part('button')}>{label}</Button>;
  }
  if (version === 'B') {
    return (
      <>
        <Button variant="outline" size={size} disabled={disabled} onClick={() => setAsking(true)} {...part('button')}>{label}</Button>
        {asking && (
          <Modal title={label} onClose={() => setAsking(false)}>
            <p {...part('dialog')}>{question}</p>
            <div className="form-actions">
              <Button variant="destructive" onClick={() => { setAsking(false); onConfirm(); }}>{confirmLabel}</Button>
              <Button variant="outline" onClick={() => setAsking(false)}>{tr('Keep it')}</Button>
            </div>
          </Modal>
        )}
      </>
    );
  }
  if (!asking) return <Button variant="outline" size={size} disabled={disabled} onClick={() => setAsking(true)} {...part('button')}>{label}</Button>;
  return (
    <div className="confirm-row" role="group" aria-label={question} {...part('question')}>
      <span>{question}</span>
      <Button variant="destructive" size={size} disabled={disabled} onClick={() => { setAsking(false); onConfirm(); }}>{confirmLabel}</Button>
      <Button variant="ghost" size={size} onClick={() => setAsking(false)}>{tr('Cancel')}</Button>
    </div>
  );
}
