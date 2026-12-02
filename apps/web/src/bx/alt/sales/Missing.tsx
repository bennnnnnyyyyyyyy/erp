import { Icon } from '../../icons';
import type { Go } from '../../Shell';
import { useW } from '../kit';
import { SW } from './words';

/** A record that is not there (a wrong address): says so and offers the list. */
export function Missing({ go, to, list }: { go: Go; to: string; list: 'salesOrders' | 'customers' | 'invoices' }) {
  const { t } = useW(SW);
  return (
    <div className="bx-page xsl-ci">
      <p className="bx-empty">{t('notFound')}</p>
      <p className="xsl-center"><button type="button" className="bx-btn" onClick={() => go(to)}><Icon name="list" size={16} />{t('backTo', { list: t(list) })}</button></p>
    </div>
  );
}
