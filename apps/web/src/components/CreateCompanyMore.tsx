import { useState, type FormEvent, type ReactNode } from 'react';
import { tr, trf } from '../lib/i18n';
import { Err, Field, type Form, LanguageCards, Top, part } from './CreateCompanyNew';
import { CurrencySelect, TimeZoneSelect } from './ZoneCurrencyFields';

// Create company, versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). Same form as A–C (useCompanyForm in
// CreateCompanyNew.tsx, one call to core_create_organization), passed in; only the layout differs.
//   D  One sentence: "My company is called …, it works in … on … time, in …", every blank a box inside the sentence.
//   E  Name first: only the name and the language; Egypt's currency and time zone are folded under "Change"; beside it, what Create does.
//   F  Set-up checklist: four rows that open in place, each ticked when done, then Create.

type Props = { version: 'D' | 'E' | 'F'; f: Form; onCancel?: () => void; first: boolean };

export function CreateCompanyMore({ version, f, onCancel, first }: Props) {
  const title = first ? tr('Set up your company') : tr('Create another company');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (f.nameOk) void f.create();
  };
  const create = <button type="submit" className="cc-btn cc-btn-primary" disabled={!f.nameOk || f.busy} {...part('actions')}>{f.busy ? tr('Setting up…') : tr('Create my company')}</button>;

  if (version === 'D') {
    return (
      <main className="cc cc-d">
        <Top onCancel={onCancel} />
        <form className="cc-d-stage" onSubmit={submit} {...part('form')}>
          <p className="cc-d-kicker" {...part('title')}>{title}</p>
          <p className="cc-d-sentence" {...part('questions')}>
            <span>{tr('My company is called')}</span>{' '}
            <input className="cc-d-name" required minLength={2} maxLength={120} autoComplete="organization" aria-label={tr('Company name')}
              placeholder={tr('e.g. Nile Cosmetics')} value={f.name} onChange={(e) => f.setName(e.target.value)} />
            <span>{tr(', it works in')}</span>{' '}
            <span className="cc-d-pick"><CurrencySelect value={f.currency} onChange={f.setCurrency} /></span>{' '}
            <span>{tr('on the time of')}</span>{' '}
            <span className="cc-d-pick"><TimeZoneSelect value={f.timezone} onChange={f.setTimezone} /></span>
            <span>{tr(', and its documents are in')}</span>{' '}
            <span className="cc-d-pick" {...part('language')}>
              <select aria-label={tr('Language for the whole company')} value={f.language} onChange={(e) => f.setLanguage(e.target.value as 'en' | 'ar')}>
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>.
            </span>
          </p>
          <p className="cc-sub">{tr('You become the owner and every module is enabled. All of this can be changed later in Settings.')}</p>
          <Err f={f} />
          <div className="cc-d-act">{create}</div>
        </form>
      </main>
    );
  }

  if (version === 'E') return <VersionE f={f} title={title} onCancel={onCancel} submit={submit} create={create} />;
  return <VersionF f={f} title={title} onCancel={onCancel} submit={submit} create={create} />;
}

type Inner = { f: Form; title: string; onCancel?: () => void; submit: (e: FormEvent) => void; create: ReactNode };

function VersionE({ f, title, onCancel, submit, create }: Inner) {
  const [more, setMore] = useState(false);
  return (
    <main className="cc cc-e">
      <Top onCancel={onCancel} />
      <div className="cc-e-grid">
        <form className="cc-e-form" onSubmit={submit} {...part('form')}>
          <h1 {...part('title')}>{title}</h1>
          <Field label={tr('Company name')}>
            <input required minLength={2} maxLength={120} autoComplete="organization" value={f.name} onChange={(e) => f.setName(e.target.value)} placeholder={tr('e.g. Nile Cosmetics')} />
          </Field>
          <Field label={tr('Language for the whole company')}><LanguageCards f={f} /></Field>
          <div className="cc-e-defaults" {...part('questions')}>
            <p><b>{trf('Money in {currency}, time in {zone}.', { currency: f.currency, zone: f.timezone })}</b>{' '}
              <button type="button" className="cc-link" aria-expanded={more} onClick={() => setMore((m) => !m)}>{more ? tr('Done') : tr('Change')}</button></p>
            {more && (
              <div className="cc-two">
                <Field label={tr('Currency')}><CurrencySelect value={f.currency} onChange={f.setCurrency} /></Field>
                <Field label={tr('Time zone')}><TimeZoneSelect value={f.timezone} onChange={f.setTimezone} /></Field>
              </div>
            )}
          </div>
          <Err f={f} />
          {create}
        </form>
        <aside className="cc-e-what" {...part('review')}>
          <h2>{tr('When you press Create')}</h2>
          <ol>
            <li>{tr('Your company gets its own space: nobody else sees its data.')}</li>
            <li>{tr('You become its owner.')}</li>
            <li>{tr('Every module is switched on; turn off what you do not need in Settings.')}</li>
            <li>{tr('Home shows the first steps: add items, customers and your opening stock.')}</li>
          </ol>
        </aside>
      </div>
    </main>
  );
}

function VersionF({ f, title, onCancel, submit, create }: Inner) {
  const [open, setOpen] = useState<'name' | 'language' | 'money' | 'time' | null>('name');
  const rows: { key: 'name' | 'language' | 'money' | 'time'; label: string; value: string; done: boolean }[] = [
    { key: 'name', label: tr('Company name'), value: f.name.trim() || tr('Not filled in yet'), done: f.nameOk },
    { key: 'language', label: tr('Language for the whole company'), value: f.language === 'ar' ? 'العربية' : 'English', done: true },
    { key: 'money', label: tr('Currency'), value: f.currency, done: true },
    { key: 'time', label: tr('Time zone'), value: f.timezone, done: true },
  ];
  const doneN = rows.filter((r) => r.done).length;
  return (
    <main className="cc cc-f">
      <Top onCancel={onCancel} />
      <form className="cc-f-box" onSubmit={submit} {...part('form')}>
        <div className="cc-f-head" {...part('title')}>
          <h1>{title}</h1>
          <span className="cc-f-count" {...part('steps')}>{trf('{n} of {total} ready', { n: doneN, total: rows.length })}</span>
        </div>
        <ul className="cc-f-list" {...part('questions')}>
          {rows.map((r) => (
            <li key={r.key} className={open === r.key ? 'open' : undefined}>
              <button type="button" className="cc-f-row" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? null : r.key)}>
                <span className={`cc-f-tick${r.done ? ' on' : ''}`} aria-hidden="true">{r.done ? '✓' : ''}</span>
                <span className="cc-f-label">{r.label}</span>
                <span className="cc-f-value"><bdi>{r.value}</bdi></span>
              </button>
              {open === r.key && (
                <div className="cc-f-body">
                  {r.key === 'name' && <input required minLength={2} maxLength={120} autoComplete="organization" aria-label={tr('Company name')} value={f.name} onChange={(e) => f.setName(e.target.value)} placeholder={tr('e.g. Nile Cosmetics')} />}
                  {r.key === 'language' && <LanguageCards f={f} />}
                  {r.key === 'money' && <CurrencySelect value={f.currency} onChange={f.setCurrency} />}
                  {r.key === 'time' && <TimeZoneSelect value={f.timezone} onChange={f.setTimezone} />}
                </div>
              )}
            </li>
          ))}
        </ul>
        <Err f={f} />
        <div className="cc-f-act">{create}</div>
      </form>
    </main>
  );
}
