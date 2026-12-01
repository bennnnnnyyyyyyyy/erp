import type { FormEvent, ReactNode, RefObject } from 'react';
import { BRAND } from '../lib/brand';
import { tr, trf } from '../lib/i18n';

// Sign in, versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). Same state and the same Supabase calls as A–C
// (SignInNew.tsx owns them and passes them in); only the layout differs.
//   D  Chat: the screen asks one thing at a time as messages; you answer in a box at the bottom.
//   E  Account card: a small card in the middle of a quiet page; email first, then the password, inside the card.
//   F  Bottom sheet: the brand fills the page, the form rises from the bottom (made for phones, centred on a computer).

type Mode = 'sign-in' | 'sign-up' | 'forgot';
export type SignInKit = {
  mode: Mode;
  switchMode: (m: Mode) => void;
  step: 1 | 2;
  setStep: (s: 1 | 2) => void;
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  again: string;
  setAgain: (v: string) => void;
  shown: boolean;
  setShown: (f: (v: boolean) => boolean) => void;
  busy: boolean;
  field: RefObject<HTMLInputElement | null>;
  next: (e: FormEvent) => void;
  submitOne: (e: FormEvent) => void;
  question: string;
  action: string;
  oneForm: ReactNode;
  oneTitle: string;
  messages: ReactNode;
  logo: ReactNode;
  language: ReactNode;
  part: (id: string) => { 'data-part': string };
};

const foot = (k: SignInKit) =>
  k.mode === 'sign-in'
    ? <span>{tr('New here?')} <button type="button" className="si-link" onClick={() => k.switchMode('sign-up')}>{tr('Create an account')}</button></span>
    : <button type="button" className="si-link" onClick={() => k.switchMode('sign-in')}>{tr('Back to sign in')}</button>;

/** The password box of the step flows (D and E). */
function PasswordBoxes({ k }: { k: SignInKit }) {
  return (
    <>
      <span className="si1-pass">
        <input ref={k.field} type={k.shown ? 'text' : 'password'} autoComplete={k.mode === 'sign-up' ? 'new-password' : 'current-password'} required
          minLength={k.mode === 'sign-up' ? 8 : undefined} aria-label={tr('Password')} value={k.password} onChange={(e) => k.setPassword(e.target.value)} />
        <button type="button" className="si1-eye" onClick={() => k.setShown((v) => !v)} aria-pressed={k.shown}>{k.shown ? tr('Hide') : tr('Show')}</button>
      </span>
      {k.mode === 'sign-up' && (
        <input type={k.shown ? 'text' : 'password'} autoComplete="new-password" required aria-label={tr('Repeat the password')} placeholder={tr('Repeat the password')}
          value={k.again} onChange={(e) => k.setAgain(e.target.value)} />
      )}
    </>
  );
}

export function SignInMore({ version, k }: { version: 'D' | 'E' | 'F'; k: SignInKit }) {
  if (version === 'D') {
    const askEmail = k.mode === 'forgot' ? tr('Which email should get the reset link?') : k.mode === 'sign-up' ? tr('What is your work email?') : tr('Welcome back. What is your email?');
    const askPass = k.mode === 'sign-up' ? tr('Write a strong password') : tr('Your password');
    return (
      <main className="si1 si1-d">
        <header className="si1-ctop si1-dtop">{k.logo}<span {...k.part('language')}>{k.language}</span></header>
        <div className="si1-chat" {...k.part('form')} aria-live="polite">
          <p className="si1-bot" {...k.part('title')}>{trf('Hello, this is {name}.', { name: BRAND.name })}</p>
          <p className="si1-bot">{askEmail}</p>
          {k.step === 2 && k.mode !== 'forgot' ? (
            <>
              <p className="si1-me"><bdi>{k.email}</bdi> <button type="button" className="si-link" onClick={() => k.setStep(1)}>{tr('Change')}</button></p>
              <p className="si1-bot">{askPass}</p>
            </>
          ) : null}
          {k.messages}
        </div>
        <form className="si1-compose" onSubmit={k.next} {...k.part('email')}>
          {k.step === 1 || k.mode === 'forgot' ? (
            <input ref={k.field} type="email" autoComplete="email" required aria-label={tr('Email')} placeholder="name@company.com" value={k.email} onChange={(e) => k.setEmail(e.target.value)} />
          ) : <div className="si1-compose-pass"><PasswordBoxes k={k} /></div>}
          <button type="submit" className="si1-send" disabled={k.busy} aria-label={k.action} {...k.part('submit')}>{k.step === 1 && k.mode !== 'forgot' ? '→' : '✓'}</button>
        </form>
        <p className="si1-switch si1-dfoot" {...k.part('switch')}>
          {foot(k)}{k.mode === 'sign-in' && k.step === 2 ? <> · <button type="button" className="si-link" onClick={() => k.switchMode('forgot')}>{tr('Forgot password?')}</button></> : null}
        </p>
      </main>
    );
  }

  if (version === 'E') {
    return (
      <main className="si1 si1-e">
        <form className="si1-ecard" onSubmit={k.next} {...k.part('form')}>
          {k.logo}
          {k.step === 2 && k.mode !== 'forgot' ? (
            <button type="button" className="si1-eback" onClick={() => k.setStep(1)}><span aria-hidden="true">←</span> <bdi>{k.email}</bdi></button>
          ) : null}
          <h1 {...k.part('title')}>{k.step === 2 && k.mode !== 'forgot' ? (k.mode === 'sign-up' ? tr('Write a strong password') : tr('Enter your password')) : k.oneTitle}</h1>
          {k.step === 1 || k.mode === 'forgot' ? (
            <input ref={k.field} className="si1-eline" type="email" autoComplete="email" required aria-label={tr('Email')} placeholder={tr('Email')} value={k.email}
              onChange={(e) => k.setEmail(e.target.value)} {...k.part('email')} />
          ) : <div className="si1-epass" {...k.part('password')}><PasswordBoxes k={k} /></div>}
          {k.messages}
          <p className="si1-eopts" {...k.part('switch')}>
            {foot(k)}
            {k.mode === 'sign-in' ? <button type="button" className="si-link" onClick={() => k.switchMode('forgot')}>{tr('Forgot password?')}</button> : null}
          </p>
          <div className="si1-eact"><button type="submit" className="si1-ebtn" disabled={k.busy} {...k.part('submit')}>{k.action}</button></div>
        </form>
        <p className="si1-elang" {...k.part('language')}>{k.language}</p>
      </main>
    );
  }

  // F
  return (
    <main className="si1 si1-f">
      <section className="si1-fbrand" {...k.part('brand')}>
        <header className="si1-ctop">{k.logo}<span {...k.part('language')}>{k.language}</span></header>
        <h2>{tr('One place for stock, sales, money and approvals.')}</h2>
        <p>{tr('Arabic and English, side by side.')}</p>
      </section>
      <section className="si1-sheet">
        <span className="si1-grab" aria-hidden="true" />
        <h1 {...k.part('title')}>{k.oneTitle}</h1>
        {k.oneForm}
        <p className="si1-switch" {...k.part('switch')}>{foot(k)}</p>
        <p className="si1-small si1-fnote">{trf('{name} keeps your company’s data in its own space.', { name: BRAND.name })}</p>
      </section>
    </main>
  );
}
