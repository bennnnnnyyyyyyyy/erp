import { type ReactNode, useContext, useId, useState } from 'react';
import {
  FIELD_MAX,
  bankAccountCharsOnly,
  bankAccountOk,
  checkPhone,
  egMobileOk,
  emailOk,
  limitPhoneDigits,
  phoneCharsOnly,
  phoneState,
  readPhoneRegion,
  registryCharsOnly,
  registryOk,
} from '@erp/shared';
import { tr, trf } from '../lib/i18n';
import { type AmountRule, amountCharsOnly, amountProblem } from '../lib/numbers';
import { SessionContext } from '../session';

// Boxes that guide the person while they type (Ben, 25 Nov 2026: "checking only when Save is pressed is not enough"). Each box takes
// at most its limit, drops characters it can never hold, shows a counter near its limit and a red line as soon as the value cannot
// be valid. The form keeps Save off while one of them is not valid (`fieldOk`). The rules are shared with the API and the database
// (packages/shared/src/fieldRules.ts, phone.ts).

export const PHONE_HELP =
  'An Egyptian mobile is 11 digits: 01x xxxx xxxx. A landline is its area code and number. A number in another country starts with + or 00 and its country code (10 to 15 digits).';
export const PHONE_HELP_REGION = 'In {country}: 0 and the number, 9 to 15 digits. Abroad: + or 00 and the country code, 10 to 15 digits.';
export const PHONE_HELP_INTERNATIONAL = 'Start with + or 00 and the country code: 10 to 15 digits.';
export const MOBILE_HELP = 'An Egyptian mobile is 11 digits: 01x xxxx xxxx.';
export const EMAIL_HELP = 'An email address looks like name@company.com.';
export const REGISTRY_HELP = 'Digits only (spaces or dashes between groups are fine).';
export const BANK_HELP = 'An account number is digits; an IBAN starts with the country letters (an Egyptian IBAN is 29 characters).';

/** Is this value acceptable to save? The same rules as the boxes below. */
export const fieldOk = {
  /** `region`: the company's phone region (usePhoneRegion); Egypt when left out. */
  phone: (v: string, region?: string) => checkPhone(v, region).ok,
  mobile: (v: string) => !v.trim() || egMobileOk(v),
  email: (v: string) => !v.trim() || emailOk(v),
  registry: (v: string) => registryOk(v),
  bankAccount: (v: string) => bankAccountOk(v),
  /** A number box's value can be saved (blank counts as fine; the form decides whether the box is required). */
  amount: (v: string, rule: AmountRule = {}) => amountProblem(v, rule) === null,
};

type Base = {
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
  disabled?: boolean;
};

function Count({ length, max }: { length: number; max: number }) {
  if (length < Math.floor(max * 0.8)) return null;
  return (
    <span className={length >= max ? 'field-count full' : 'field-count'} aria-live="polite">
      {length}/{max}
    </span>
  );
}

function Problem({ id, show, text }: { id: string; show: boolean; text: string }) {
  return show ? (
    <span id={id} className="field-error" role="alert">
      {text}
    </span>
  ) : null;
}

/** A text box (or a text area) with its limit and a counter near it. */
export function TextField({
  label,
  value,
  onChange,
  max,
  multiline,
  rows,
  dir,
  ...rest
}: Base & { max: number; multiline?: boolean; rows?: number; dir?: 'ltr' | 'rtl' | 'auto'; minLength?: number; autoComplete?: string }) {
  const common = { value, maxLength: max, dir, onChange: (e: { target: { value: string } }) => onChange(e.target.value.slice(0, max)), ...rest };
  return (
    <label>
      {label}
      {multiline ? <textarea rows={rows ?? 3} {...common} /> : <input {...common} />}
      <Count length={value.length} max={max} />
    </label>
  );
}

/** The signed-in company's phone region (sql/117): a country code, or "none"; Egypt until it is set or outside a company. */
export function usePhoneRegion(): string {
  return readPhoneRegion(useContext(SessionContext)?.session.org?.phoneRegion);
}

/** The line under a phone box, for the company's region. */
function phoneHelp(region: string): string {
  if (region === 'EG') return tr(PHONE_HELP);
  if (region === 'none') return tr(PHONE_HELP_INTERNATIONAL);
  return trf(PHONE_HELP_REGION, { country: countryName(region) });
}

/** A country's name in the reader's language ("United Arab Emirates", "الإمارات العربية المتحدة"); the code when unknown. */
export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames([document.documentElement.lang === 'ar' ? 'ar' : 'en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** A phone box: only phone characters, at most 15 digits (spaces and dashes do not count); red at once when the number can no longer
 * be valid, and on leaving the box when it is not finished. A number starting with 0 is read with the company's phone region.
 * `mobileOnly`: an Egyptian mobile (shipments). */
export function PhoneField({ label, value, onChange, mobileOnly, ...rest }: Base & { mobileOnly?: boolean }) {
  const id = useId();
  const [left, setLeft] = useState(false);
  const region = usePhoneRegion();
  const state = phoneState(value, mobileOnly ? 'EG' : region);
  const bad =
    state === 'invalid' ||
    (left && state === 'incomplete') ||
    (mobileOnly && state === 'ok' && !egMobileOk(value)) ||
    (mobileOnly && left && state !== 'empty' && !egMobileOk(value));
  return (
    <label>
      {label}
      <input
        {...rest}
        type="tel"
        inputMode="tel"
        dir="ltr"
        autoComplete="tel"
        maxLength={FIELD_MAX.phone}
        value={value}
        placeholder={rest.placeholder ?? (region === 'EG' || mobileOnly ? '01x xxxx xxxx' : region === 'none' ? '+xx xxx xxx xxxx' : '0xx xxx xxxx')}
        aria-invalid={bad}
        aria-describedby={bad ? id : undefined}
        onChange={(e) => onChange(limitPhoneDigits(phoneCharsOnly(e.target.value)).slice(0, FIELD_MAX.phone))}
        onBlur={() => setLeft(true)}
      />
      <Problem id={id} show={!!bad} text={mobileOnly ? tr(MOBILE_HELP) : phoneHelp(region)} />
    </label>
  );
}

/** An email box: red as soon as it holds a space or comma, and on leaving the box when it is not an address. */
export function EmailField({ label, value, onChange, max = FIELD_MAX.email, ...rest }: Base & { max?: number }) {
  const id = useId();
  const [left, setLeft] = useState(false);
  const v = value.trim();
  const bad = v !== '' && !emailOk(v) && (left || /[\s,;<>]/.test(v) || (v.match(/@/g) ?? []).length > 1);
  return (
    <label>
      {label}
      <input
        {...rest}
        type="email"
        inputMode="email"
        dir="ltr"
        autoComplete="email"
        maxLength={max}
        value={value}
        aria-invalid={bad}
        aria-describedby={bad ? id : undefined}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
        onBlur={() => setLeft(true)}
      />
      <Problem id={id} show={bad} text={tr(EMAIL_HELP)} />
      <Count length={value.length} max={max} />
    </label>
  );
}

/** A tax registration or commercial registry number: digits (spaces or dashes between groups). `exact`: a fixed number of digits
 * (for example 9 for an ETA registration number), red on leaving the box when it is not that long. */
export function RegistryField({ label, value, onChange, max = FIELD_MAX.taxNumber, exact, ...rest }: Base & { max?: number; exact?: number }) {
  const id = useId();
  const [left, setLeft] = useState(false);
  const digits = value.replace(/[^0-9٠-٩۰-۹]/g, '').length;
  const wrongLength = exact !== undefined && value.trim() !== '' && digits !== exact;
  const bad = !registryOk(value) || (left && wrongLength) || (exact !== undefined && digits > exact);
  return (
    <label>
      {label}
      <input
        {...rest}
        inputMode="numeric"
        dir="ltr"
        maxLength={exact !== undefined ? exact + 4 : max}
        value={value}
        aria-invalid={bad}
        aria-describedby={bad ? id : undefined}
        onChange={(e) => onChange(registryCharsOnly(e.target.value).slice(0, exact !== undefined ? exact + 4 : max))}
        onBlur={() => setLeft(true)}
      />
      <Problem id={id} show={bad} text={exact !== undefined ? trf('Exactly {n} digits.', { n: exact }) : tr(REGISTRY_HELP)} />
    </label>
  );
}

/** The line under a number box, for each problem `amountProblem` names. */
function amountText(problem: NonNullable<ReturnType<typeof amountProblem>>, rule: AmountRule): string {
  const n = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 });
  switch (problem) {
    case 'number':
      return tr('Type a number, for example 1,500 or 12.50.');
    case 'min':
      return (rule.min ?? 0) === 0 ? tr('Type 0 or more.') : trf('Type {n} or more.', { n: n(rule.min ?? 0) });
    case 'above':
      return (rule.min ?? 0) === 0 ? tr('Type a number above 0.') : trf('Type a number above {n}.', { n: n(rule.min ?? 0) });
    case 'max':
      return trf('Type {n} or less.', { n: n(rule.max ?? 0) });
    case 'decimals':
      return trf('At most {n} digits after the point.', { n: rule.decimals ?? 2 });
  }
}

/**
 * A money or quantity box (Ben's live test, 25 Nov 2026: "1,500" and "10" must work the same in every form). A text box, never
 * type="number" (a browser number box empties itself on "1,500" or Arabic digits); read with `parseAmount`; letters can not be typed;
 * a red line shows at once when the value can not be saved. Without `label` it is a bare box for a table cell (give `ariaLabel`).
 * The form keeps Save off with `fieldOk.amount(value, rule)`.
 */
export function AmountField({
  label,
  ariaLabel,
  value,
  onChange,
  min,
  above,
  max,
  decimals,
  className,
  ...rest
}: Omit<Base, 'label'> & AmountRule & { label?: ReactNode; ariaLabel?: string; className?: string }) {
  const id = useId();
  const rule: AmountRule = { min, above, max, decimals };
  const problem = amountProblem(value, rule);
  const box = (
    <input
      {...rest}
      className={className}
      aria-label={ariaLabel}
      inputMode="decimal"
      dir="ltr"
      maxLength={24}
      value={value}
      aria-invalid={problem !== null}
      aria-describedby={problem ? id : undefined}
      onChange={(e) => onChange(amountCharsOnly(e.target.value, (min ?? 0) < 0).slice(0, 24))}
    />
  );
  const line = <Problem id={id} show={problem !== null} text={problem ? amountText(problem, rule) : ''} />;
  if (label === undefined)
    return (
      <>
        {box}
        {line}
      </>
    );
  return (
    <label>
      {label}
      {box}
      {line}
    </label>
  );
}

/** A bank account number or IBAN. */
export function BankAccountField({ label, value, onChange, ...rest }: Base) {
  const id = useId();
  const [left, setLeft] = useState(false);
  const bad = left && !bankAccountOk(value);
  return (
    <label>
      {label}
      <input
        {...rest}
        dir="ltr"
        maxLength={FIELD_MAX.bankAccount}
        value={value}
        aria-invalid={bad}
        aria-describedby={bad ? id : undefined}
        onChange={(e) => onChange(bankAccountCharsOnly(e.target.value).toUpperCase().slice(0, FIELD_MAX.bankAccount))}
        onBlur={() => setLeft(true)}
      />
      <Problem id={id} show={bad} text={tr(BANK_HELP)} />
    </label>
  );
}
