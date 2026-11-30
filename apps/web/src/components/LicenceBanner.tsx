import { formatDay } from '../lib/format';
import { tr, trf } from '../lib/i18n';
import { Link } from '../lib/router';
import { useSession } from '../session';

// The licence banners (on-premises servers; documentation/plans/LICENCE_PLAN.md, sql/119). Nothing in the cloud ("not_required").
// - warning (30 days or less before the expiry date): owners and admins only.
// - grace (expired, up to 14 days): everyone.
// - read-only (missing, past grace, or a licence that is not ours): everyone.
// Owners and admins get a link to Settings, Licence.

export function LicenceBanner() {
  const session = useSession();
  const l = session.licence;
  if (!l || l.state === 'not_required' || l.state === 'ok') return null;
  const manager = session.role === 'owner' || session.role === 'admin';
  if (l.state === 'warning' && !manager) return null;
  const day = (d: string | null) => formatDay(d, session.org);
  const link = manager ? (
    <>
      {' '}
      <Link to="/settings/licence">{tr('Open Settings, Licence')}</Link>
    </>
  ) : null;
  const text =
    l.state === 'warning'
      ? trf('The licence of this server ends on {date}. Ask us for the new licence file and upload it before then.', { date: day(l.expires) })
      : l.state === 'grace'
        ? trf('The licence of this server ended on {date}. On {until} the server becomes read-only: ask your owner to upload a new licence.', {
            date: day(l.expires),
            until: day(l.graceUntil),
          })
        : l.state === 'invalid'
          ? tr('This server is read-only: its licence is not valid. You can still look, print and export. An owner can upload a valid licence.')
          : l.state === 'missing'
            ? tr('This server is read-only: it has no licence yet. You can still look, print and export. An owner can upload the licence.')
            : tr('This server is read-only: its licence has expired. You can still look, print and export. An owner can upload a new licence.');
  return (
    <div className={l.state === 'warning' ? 'licence-banner' : 'licence-banner strong'} role={l.state === 'warning' ? 'status' : 'alert'}>
      {text}
      {link}
    </div>
  );
}
