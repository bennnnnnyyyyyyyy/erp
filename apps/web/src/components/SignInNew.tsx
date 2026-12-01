import { useEffect, useRef, useState, type FormEvent } from 'react';
import { authLinkError, googleSignInEnabled, supabase, supabaseConfigured } from '../lib/supabase';
import { BRAND } from '../lib/brand';
import { tr, trf, useI18n } from '../lib/i18n';
import { authErrorMessage } from '../lib/authErrors';
import { demoMode } from '../lib/demo';
import { useLabChoice } from '../lib/labChoice';
import { SignInMore } from './SignInMore';
import './signin.css';

// Sign in, create an account, reset the password. New UI, three versions (Design Lab "Sign in"; Ben reset his votes on 30 Nov 2026 and
// decides again in Design Lab 2). Same logic in all three (Supabase sign-in, sign-up, reset; no email probing):
//   A  Split: a dark brand panel on the start side, the form on the end side (email and password together).
//   B  One step at a time: one big question per step (email, then password), beside A's brand half page (Ben's note, 30 Nov).
//   C  Red stage: a bilingual welcome on the brand red, a card with Sign in / Create account tabs.
//   D, E, F (30 Nov 2026, "3 more options"): chat, account card, bottom sheet (SignInMore.tsx).

type Mode = 'sign-in' | 'sign-up' | 'forgot';

/** English / العربية. Each name is written in its own language, so it is not translated. Saved on this device until sign-in. */
function LanguageSwitch() {
  const { lang, setPersonalLang } = useI18n();
  return (
    <div className="si-lang" role="group" aria-label={tr('Language')}>
      <button type="button" lang="en" aria-pressed={lang === 'en'} onClick={() => setPersonalLang('en')}>English</button>
      <button type="button" lang="ar" aria-pressed={lang === 'ar'} onClick={() => setPersonalLang('ar')}>العربية</button>
    </div>
  );
}

export function SignInNew() {
  const version = useLabChoice('signin', ['A', 'B', 'C', 'D', 'E', 'F'] as const, 'B');
  const part = (id: string) => ({ 'data-part': `signin.${id}` });
  const [mode, setMode] = useState<Mode>('sign-in');
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(authLinkError);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  const twoSteps = mode !== 'forgot';
  // Keyboard: the cursor is always in the one box of the step.
  useEffect(() => {
    field.current?.focus();
  }, [step, mode]);

  function switchMode(next: Mode) {
    setMode(next);
    setStep(1);
    setPassword('');
    setAgain('');
    setError(null);
    setNotice(null);
  }

  async function signInWithGoogle() {
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (error) setError(authErrorMessage(error));
  }

  async function finish() {
    setBusy(true);
    setError(null);
    setNotice(null);
    if (mode === 'sign-in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(authErrorMessage(error));
    } else if (mode === 'sign-up') {
      if (password.length < 8) setError(tr('Use at least 8 characters for the password.'));
      else if (password !== again) setError(tr('The two passwords are not the same.'));
      else {
        // The confirmation link brings the person back here. If the project does not require confirmation they are signed in at once
        // and go straight to setting up their company; otherwise they confirm first and then sign in.
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) setError(authErrorMessage(error));
        else if (!data.session) {
          // Same message whether or not the address already has an account, so the form can't be used to probe emails.
          setMode('sign-in');
          setStep(1);
          setPassword('');
          setAgain('');
          setNotice(trf('We sent a confirmation link to {email}. Open it, then come back here and sign in to set up your company.', { email }));
        }
      }
    } else {
      // The link brings the user back to this app, which then shows SetPassword.
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
      if (error) setError(authErrorMessage(error));
      // Same message whether or not the account exists, so the form can't be used to probe emails.
      else setNotice(tr('If an account exists for that email, a reset link is on its way. Check your inbox.'));
    }
    setBusy(false);
  }

  function next(e: FormEvent) {
    e.preventDefault();
    if (step === 1 && twoSteps) {
      setError(null);
      setNotice(null);
      setStep(2);
    } else void finish();
  }

  /** A and C: email and password in one form, so Enter or the button finishes at once. */
  function submitOne(e: FormEvent) {
    e.preventDefault();
    void finish();
  }

  const question =
    step === 1
      ? mode === 'forgot' ? tr('Which email should get the reset link?') : mode === 'sign-up' ? tr('What is your work email?') : tr('Welcome back. What is your email?')
      : mode === 'sign-up' ? tr('Write a strong password') : tr('Your password');
  const action =
    step === 1 && twoSteps ? tr('Continue')
      : mode === 'sign-in' ? (busy ? tr('Signing in…') : tr('Sign in'))
      : mode === 'sign-up' ? (busy ? tr('Creating…') : tr('Create account'))
      : busy ? tr('Sending…') : tr('Send reset link');

  const messages = (
    <>
      {!supabaseConfigured && !demoMode && <p className="si-msg si-msg-error">{tr('Supabase isn\'t configured. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to the .env at the repo root, then restart the web app.')}</p>}
      {error && <p className="si-msg si-msg-error" role="alert">{error}</p>}
      {notice && <p className="si-msg si-msg-ok" role="status">{notice}</p>}
    </>
  );
  const logo = (
    <span className="si-logo" {...part('logo')}>
      <img src={BRAND.logo} alt={BRAND.name} />
      <span aria-hidden="true">{BRAND.suffix}</span>
    </span>
  );
  const oneTitle = mode === 'sign-in' ? tr('Sign in') : mode === 'sign-up' ? tr('Create account') : tr('Reset your password');
  const oneAction = mode === 'sign-in' ? (busy ? tr('Signing in…') : tr('Sign in')) : mode === 'sign-up' ? (busy ? tr('Creating…') : tr('Create account')) : busy ? tr('Sending…') : tr('Send reset link');
  // A and C: the classic form, every box at once.
  const oneForm = (
    <form className="si1-form" onSubmit={submitOne} {...part('form')}>
      <label className="si1-field" {...part('email')}>
        <span>{tr('Email')}</span>
        <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {mode !== 'forgot' && (
        <label className="si1-field" {...part('password')}>
          <span className="si1-row">{tr('Password')}{mode === 'sign-in' && <button type="button" className="si-link" onClick={() => switchMode('forgot')}>{tr('Forgot password?')}</button>}</span>
          <span className="si1-pass">
            <input type={shown ? 'text' : 'password'} autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} required minLength={mode === 'sign-up' ? 8 : undefined}
              value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="si1-eye" onClick={() => setShown((v) => !v)} aria-pressed={shown}>{shown ? tr('Hide') : tr('Show')}</button>
          </span>
          {mode === 'sign-up' && <span className="si-hint">{tr('At least 8 characters.')}</span>}
        </label>
      )}
      {mode === 'sign-up' && (
        <label className="si1-field">
          <span>{tr('Repeat the password')}</span>
          <input type={shown ? 'text' : 'password'} autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
      )}
      {messages}
      <button type="submit" className="si1-go" disabled={busy} {...part('submit')}>{oneAction}</button>
      {googleSignInEnabled && mode !== 'forgot' && <button type="button" className="si-link" onClick={signInWithGoogle}>{tr('Continue with Google')}</button>}
    </form>
  );
  const switchLine = (
    <p className="si1-switch" {...part('switch')}>
      {mode === 'sign-in'
        ? <>{tr('New here?')} <button type="button" className="si-link" onClick={() => switchMode('sign-up')}>{tr('Create an account')}</button></>
        : <button type="button" className="si-link" onClick={() => switchMode('sign-in')}>{tr('Back to sign in')}</button>}
    </p>
  );

  if (version === 'D' || version === 'E' || version === 'F') {
    return (
      <SignInMore version={version} k={{ mode, switchMode, step, setStep, email, setEmail, password, setPassword, again, setAgain, shown, setShown, busy, field, next,
        submitOne, question, action, oneForm, oneTitle, messages, logo, language: <LanguageSwitch />, part }} />
    );
  }

  // A's dark half page with the red glow; Ben (30 Nov 2026) asked for it beside B too.
  const brandHalf = (
    <section className="si1-brand" {...part('brand')}>
      {logo}
      <div>
        <h2>{tr('One place for stock, sales, money and approvals.')}</h2>
        <ul>
          <li>{tr('Approve from WhatsApp or by voice.')}</li>
          <li>{tr('Arabic and English, side by side.')}</li>
          <li>{tr('Built for Egyptian companies: VAT and e-invoices.')}</li>
        </ul>
      </div>
      <span className="si1-small">{BRAND.name}</span>
    </section>
  );

  if (version === 'A') {
    return (
      <main className="si1 si1-a">
        {brandHalf}
        <section className="si1-side">
          <div className="si1-lang" {...part('language')}><LanguageSwitch /></div>
          <div className="si1-box">
            <h1 {...part('title')}>{oneTitle}</h1>
            {oneForm}
            {switchLine}
          </div>
        </section>
      </main>
    );
  }

  if (version === 'C') {
    return (
      <main className="si1 si1-c">
        <header className="si1-ctop">{logo}<span {...part('language')}><LanguageSwitch /></span></header>
        <h1 className="si1-welcome" {...part('title')}><span lang="ar">أهلاً</span> <span lang="en">Welcome</span></h1>
        <div className="si1-card">
          {mode !== 'forgot' ? (
            <div className="si1-tabs" role="tablist" aria-label={tr('Sign in')} {...part('tabs')}>
              <button type="button" role="tab" aria-selected={mode === 'sign-in'} onClick={() => switchMode('sign-in')}>{tr('Sign in')}</button>
              <button type="button" role="tab" aria-selected={mode === 'sign-up'} onClick={() => switchMode('sign-up')}>{tr('Create account')}</button>
            </div>
          ) : <h2 className="si1-h2">{oneTitle}</h2>}
          {oneForm}
          {mode === 'forgot' && switchLine}
        </div>
        <p className="si1-tag" {...part('tagline')}>{tr('Stock, sales, money and approvals, in Arabic and English.')}</p>
      </main>
    );
  }

  // B (Ben's pick, with his note of 30 Nov 2026: "simplicity of entry, add the gradient and half page from A and keep this style in the
  // other half"): A's brand half on the start side, B's one question at a time on the other.
  return (
    <div className="si1 si1-a si-b2">
    {brandHalf}
    <main className="si">
      <header className="si-top">
        <span />
        <span {...part('language')}><LanguageSwitch /></span>
      </header>

      <form className="si-stage" onSubmit={next} {...part('form')}>
        <p className="si-step">{twoSteps ? trf('Step {n} of 2', { n: step }) : tr('Reset your password')}</p>
        <h1 {...part('title')}>{question}</h1>

        {step === 1 ? (
          <input
            ref={field}
            className="si-big"
            type="email"
            autoComplete="email"
            required
            aria-label={tr('Email')}
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        ) : (
          <>
            <p className="si-who">
              <bdi>{email}</bdi>
              <button type="button" className="si-link" onClick={() => setStep(1)}>{tr('Change')}</button>
            </p>
            <span className="si-pass">
              <input
                ref={field}
                className="si-big"
                type={shown ? 'text' : 'password'}
                autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
                required
                minLength={mode === 'sign-up' ? 8 : undefined}
                aria-label={tr('Password')}
                aria-describedby={mode === 'sign-up' ? 'si-hint' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="si-eye" onClick={() => setShown((s) => !s)} aria-pressed={shown}>{shown ? tr('Hide') : tr('Show')}</button>
            </span>
            {mode === 'sign-up' && (
              <>
                <span id="si-hint" className="si-hint">{tr('At least 8 characters.')}</span>
                <input
                  className="si-big si-big-2"
                  type={shown ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  aria-label={tr('Repeat the password')}
                  placeholder={tr('Repeat the password')}
                  value={again}
                  onChange={(e) => setAgain(e.target.value)}
                />
              </>
            )}
          </>
        )}

        {!supabaseConfigured && !demoMode && <p className="si-msg si-msg-error">{tr('Supabase isn\'t configured. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to the .env at the repo root, then restart the web app.')}</p>}
        {error && <p className="si-msg si-msg-error" role="alert">{error}</p>}
        {notice && <p className="si-msg si-msg-ok" role="status">{notice}</p>}

        <div className="si-actions">
          <button type="submit" className="si-go" disabled={busy} {...part('submit')}>
            <span>{action}</span>
            <span className="si-arrow" aria-hidden="true">→</span>
          </button>
          {step === 2 && mode === 'sign-in' && <button type="button" className="si-link" onClick={() => switchMode('forgot')}>{tr('Forgot password?')}</button>}
        </div>
      </form>

      <footer className="si-foot" {...part('switch')}>
        {mode === 'sign-in' ? (
          <span>{tr('New here?')} <button type="button" className="si-link" onClick={() => switchMode('sign-up')}>{tr('Create an account')}</button></span>
        ) : (
          <button type="button" className="si-link" onClick={() => switchMode('sign-in')}>{tr('Back to sign in')}</button>
        )}
        {googleSignInEnabled && mode !== 'forgot' && <button type="button" className="si-link" onClick={signInWithGoogle}>{tr('Continue with Google')}</button>}
      </footer>
    </main>
    </div>
  );
}
