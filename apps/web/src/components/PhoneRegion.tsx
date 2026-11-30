import { PHONE_REGIONS } from '@erp/shared';
import { countryName } from './Fields';
import { tr, trf } from '../lib/i18n';

// Where the company works (sql/117; Ben, 30 Nov 2026: the phone rule belongs "under a more general customization for the company in
// the intro of the signup"). One question with the other company basics (language, currency, time zone, date format), asked at
// sign-up, in the setup intro and in Settings. Its answer is the company's phone region: a country code, or "none" for a company that
// works in several countries (then every phone number starts with + or 00). Choosing a country also suggests its usual currency and
// time zone; both stay editable.

/** A country's usual currency and time zone, to fill in when the country is chosen. */
export const COUNTRY_DEFAULTS: Record<string, { currency: string; timezone: string }> = {
  EG: { currency: 'EGP', timezone: 'Africa/Cairo' },
  SA: { currency: 'SAR', timezone: 'Asia/Riyadh' },
  AE: { currency: 'AED', timezone: 'Asia/Dubai' },
  KW: { currency: 'KWD', timezone: 'Asia/Kuwait' },
  QA: { currency: 'QAR', timezone: 'Asia/Qatar' },
  BH: { currency: 'BHD', timezone: 'Asia/Bahrain' },
  OM: { currency: 'OMR', timezone: 'Asia/Muscat' },
  JO: { currency: 'JOD', timezone: 'Asia/Amman' },
  LB: { currency: 'LBP', timezone: 'Asia/Beirut' },
  IQ: { currency: 'IQD', timezone: 'Asia/Baghdad' },
  LY: { currency: 'LYD', timezone: 'Africa/Tripoli' },
  SD: { currency: 'SDG', timezone: 'Africa/Khartoum' },
  MA: { currency: 'MAD', timezone: 'Africa/Casablanca' },
  TN: { currency: 'TND', timezone: 'Africa/Tunis' },
  DZ: { currency: 'DZD', timezone: 'Africa/Algiers' },
  TR: { currency: 'TRY', timezone: 'Europe/Istanbul' },
  GB: { currency: 'GBP', timezone: 'Europe/London' },
  US: { currency: 'USD', timezone: 'America/New_York' },
};

/**
 * "Where does your company work?": a country, or several countries. `value` is the phone region ("EG", "AE"... or "none").
 * `onPicked` gets the country's usual currency and time zone when a country is chosen, so the form can fill them in.
 */
export function CountrySelect({
  value,
  onChange,
  onPicked,
  disabled,
  className,
}: {
  value: string;
  onChange: (region: string) => void;
  onPicked?: (defaults: { currency: string; timezone: string }) => void;
  disabled?: boolean;
  className?: string;
}) {
  const countries = (PHONE_REGIONS as readonly string[]).includes(value) || value === 'none' ? [...PHONE_REGIONS] : [value, ...PHONE_REGIONS];
  return (
    <label>
      {tr('Where does your company work?')}
      <select
        className={className}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value);
          const d = COUNTRY_DEFAULTS[e.target.value];
          if (d) onPicked?.(d);
        }}
      >
        {countries.map((c) => (
          <option key={c} value={c}>
            {trf('Only in {country}', { country: countryName(c) })}
          </option>
        ))}
        <option value="none">{tr('In several countries')}</option>
      </select>
      <span className="hint muted">
        {value === 'none'
          ? tr('Every phone number then starts with + or 00 and the country code.')
          : tr('Phone numbers that start with 0 are read as numbers of this country; numbers abroad start with + or 00.')}
      </span>
    </label>
  );
}

