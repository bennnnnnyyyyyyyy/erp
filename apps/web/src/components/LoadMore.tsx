import { tr } from '../lib/i18n';
import type { Paged } from '../lib/usePaged';
import { Button } from './ui/button';

/** "Load more" under a plain table read page by page (lib/usePaged.ts): the same button and words as ListView's (input and speed
 *  audit: lists that stopped at a fixed number of rows). Nothing when the last page was not full. */
export function LoadMore<T>({ paged }: { paged: Pick<Paged<T>, 'hasMore' | 'loading' | 'more' | 'error' | 'data'> }) {
  return (
    <>
      {paged.error && (paged.data?.length ?? 0) > 0 ? (
        <p className="error small" role="alert">
          {paged.error} <Button variant="outline" size="sm" onClick={paged.more}>{tr('Try again')}</Button>
        </p>
      ) : null}
      {paged.hasMore ? (
        <div className="form-actions list-more">
          <Button variant="outline" disabled={paged.loading} onClick={paged.more}>
            {paged.loading ? tr('Loading…') : tr('Load more')}
          </Button>
        </div>
      ) : null}
    </>
  );
}
