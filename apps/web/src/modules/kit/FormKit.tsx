import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { demoMode } from '../../lib/demo';
import { tr, trf } from '../../lib/i18n';
import { useLabChoice } from '../../lib/labChoice';
import '../sales/pagekit.css';
import './kit.css';

// The form kit (every page in 5+ versions, 1 Dec 2026): one set of versions for every settings page and every form that is not yet in
// the Design Lab (receive goods, move between warehouses, count stock, import, the set-up wizard…). Each page gives its sections and
// fields (modules/kit/pagesForms.ts). In the Design Lab the values are samples and "Save" only says what would be saved: nothing is
// sent anywhere. Outside the sample build these new versions say they are Lab only; the old pages keep working in the old UI.
//   A  Grouped list: every section under the other, each field with its hint.
//   B  Two panes: the sections on one side, the chosen section's fields on the other.
//   C  Search first: one search box over every field, the matches grouped by section.
//   D  Tabs: one tab per section.
//   E  One question at a time: a guided path through every field, with Back and Next.

export type Field = { key: string; label: string; kind: 'text' | 'number' | 'select' | 'toggle' | 'date' | 'textarea'; value: string; options?: { value: string; label: string }[]; hint?: string };
export type Section = { id: string; title: string; note?: string; fields: Field[] };
export type FormCfg = { key: string; section: string; title: string; intro?: string; save: string; sections: Section[] };

const VERSIONS = ['A', 'B', 'C', 'D', 'E'] as const;

export function formScreen(cfg: FormCfg): ComponentType {
  const Screen = () => <FormKit cfg={cfg} />;
  Screen.displayName = `Form(${cfg.key})`;
  return Screen;
}

export function FormKit({ cfg }: { cfg: FormCfg }) {
  const version = useLabChoice(cfg.key, VERSIONS, 'A');
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(cfg.sections.flatMap((s) => s.fields.map((f) => [f.key, f.value]))));
  const [secId, setSecId] = useState(cfg.sections[0]?.id ?? '');
  const [q, setQ] = useState('');
  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState('');
  const part = (p: string) => ({ 'data-part': `${cfg.key}.${p}` });
  const all = useMemo(() => cfg.sections.flatMap((s) => s.fields.map((f) => ({ s, f }))), [cfg]);
  const changed = all.filter(({ f }) => values[f.key] !== f.value).length;
  const set = (k: string, v: string) => { setValues((x) => ({ ...x, [k]: v })); setMsg(''); };
  const save = () => setMsg(changed ? trf('{n} changes would be saved. This is the Design Lab: nothing is sent.', { n: changed }) : tr('Nothing has changed.'));

  if (!demoMode) {
    return (
      <section className="page pk pk-wide kit">
        <div className="pk-head"><div><p className="pk-kind">{tr(cfg.section)}</p><h1>{tr(cfg.title)}</h1></div></div>
        <p className="pk-muted">{tr('This new version is in the Design Lab only for now. Use the old screen for real changes.')}</p>
      </section>
    );
  }
  const input = (f: Field) => {
    const v = values[f.key] ?? '';
    const id = `${cfg.key}-${f.key}`;
    const control = f.kind === 'toggle' ? (
      <label className="kit-toggle"><input id={id} type="checkbox" checked={v === 'yes'} onChange={(e) => set(f.key, e.target.checked ? 'yes' : 'no')} /> {tr(f.label)}</label>
    ) : f.kind === 'select' ? (
      <select id={id} value={v} onChange={(e) => set(f.key, e.target.value)}>{(f.options ?? []).map((o) => <option key={o.value} value={o.value}>{tr(o.label)}</option>)}</select>
    ) : f.kind === 'textarea' ? (
      <textarea id={id} rows={3} value={v} maxLength={500} onChange={(e) => set(f.key, e.target.value)} />
    ) : (
      <input id={id} type={f.kind === 'number' ? 'text' : f.kind === 'date' ? 'date' : 'text'} inputMode={f.kind === 'number' ? 'decimal' : undefined} value={v} maxLength={120} onChange={(e) => set(f.key, e.target.value)} />
    );
    return (
      <div key={f.key} className="kit-block kit-formfield">
        {f.kind === 'toggle' ? null : <label htmlFor={id} className="kit-formlabel">{tr(f.label)}</label>}
        {control}
        {f.hint ? <span className="pk-muted kit-hint">{tr(f.hint)}</span> : null}
      </div>
    );
  };
  const sectionBlock = (s: Section, fields = s.fields) => (
    <section key={s.id} className="kit-formsec">
      <h2 className="pk-h2">{tr(s.title)}</h2>
      {s.note ? <p className="pk-muted">{tr(s.note)}</p> : null}
      <div className="kit-formgrid">{fields.map(input)}</div>
    </section>
  );
  const foot = (
    <div className="pk-bar kit-formfoot" {...part('save')}>
      <button type="button" className="pk-act pk-act-main" onClick={save}>{tr(cfg.save)}{changed ? ` (${changed})` : ''}</button>
      <button type="button" className="pk-act" onClick={() => { setValues(Object.fromEntries(all.map(({ f }) => [f.key, f.value]))); setMsg(''); }} disabled={!changed}>{tr('Undo changes')}</button>
      {msg ? <span className="pk-muted" role="status">{msg}</span> : null}
    </div>
  );
  let body: ReactNode;
  if (version === 'B') {
    const sec = cfg.sections.find((s) => s.id === secId) ?? cfg.sections[0];
    body = (
      <div className="kit-split">
        <ul className="kit-list" {...part('nav')}>
          {cfg.sections.map((s) => <li key={s.id}><button type="button" className={s.id === sec?.id ? 'on' : undefined} aria-pressed={s.id === sec?.id} onClick={() => setSecId(s.id)}><span className="kit-list-name">{tr(s.title)}</span><span className="pk-muted">{trf('{n} settings', { n: s.fields.length })}</span></button></li>)}
        </ul>
        <div {...part('fields')}>{sec ? sectionBlock(sec) : null}</div>
      </div>
    );
  } else if (version === 'C') {
    const s = q.trim().toLowerCase();
    const hits = cfg.sections.map((x) => ({ x, fields: x.fields.filter((f) => !s || tr(f.label).toLowerCase().includes(s) || f.label.toLowerCase().includes(s) || (f.hint && tr(f.hint).toLowerCase().includes(s))) })).filter((h) => h.fields.length);
    body = (
      <>
        <input className="kit-search kit-bigsearch" type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={tr('Find a setting')} aria-label={tr('Find a setting')} {...part('search')} />
        <div {...part('fields')}>{hits.length ? hits.map((h) => sectionBlock(h.x, h.fields)) : <p className="pk-empty">{tr('Nothing matches.')}</p>}</div>
      </>
    );
  } else if (version === 'D') {
    const sec = cfg.sections.find((x) => x.id === secId) ?? cfg.sections[0];
    body = (
      <>
        <div className="kit-tabs" role="tablist" aria-label={tr('Sections')} {...part('nav')}>
          {cfg.sections.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === sec?.id} onClick={() => setSecId(x.id)}>{tr(x.title)}</button>)}
        </div>
        <div {...part('fields')}>{sec ? sectionBlock(sec) : null}</div>
      </>
    );
  } else if (version === 'E') {
    const cur = all[Math.min(step, all.length - 1)];
    body = (
      <section className="kit-next kit-onebyone" {...part('fields')}>
        <p className="pk-muted" {...part('nav')}>{trf('Question {i} of {n}', { i: Math.min(step, all.length - 1) + 1, n: all.length })} · {cur ? tr(cur.s.title) : ''}</p>
        {cur ? input(cur.f) : null}
        <div className="pk-bar">
          <button type="button" className="pk-act" disabled={step === 0} onClick={() => setStep(step - 1)}>{tr('Back')}</button>
          <button type="button" className="pk-act pk-act-main" disabled={step >= all.length - 1} onClick={() => setStep(step + 1)}>{tr('Next')}</button>
        </div>
      </section>
    );
  } else {
    body = <div {...part('fields')}>{cfg.sections.map((s) => sectionBlock(s))}</div>;
  }
  return (
    <section className={`page pk pk-wide kit kit-form kit-${version.toLowerCase()}`}>
      <div className="pk-head" {...part('title')}><div><p className="pk-kind">{tr(cfg.section)}</p><h1>{tr(cfg.title)}</h1>{cfg.intro ? <p className="pk-muted">{tr(cfg.intro)}</p> : null}</div></div>
      <p className="pk-muted kit-sample" {...part('sample')}>{tr('Sample values (demo). Saving here changes nothing.')}</p>
      {body}
      {foot}
    </section>
  );
}

export const FORM_PARTS = ['title', 'sample', 'fields', 'nav', 'search', 'save'] as const;
