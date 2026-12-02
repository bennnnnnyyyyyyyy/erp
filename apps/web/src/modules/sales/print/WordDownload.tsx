import type { DocLanguage, PrintDocType, WordTemplateList } from '@erp/shared';
import { useState } from 'react';
import { Button } from '../../../components/ui/button';
import { api, apiDownload } from '../../../lib/api';
import { demoMode } from '../../../lib/demo';
import { tr } from '../../../lib/i18n';
import { useLoad } from '../../../lib/useLoad';

// The company's Word template, filled for this document (phase 1e, sql/122). Function only (old UI rule): a template choice and
// "Download Word"; "Download PDF (Word)" only where this server converts Word to PDF (on-prem for now, Ben 1 Dec Q1 = C). Shown only
// when the company has a template for this kind of document.
// `onDownloaded`: after a download, the page writes the send record with the template (sql/126).
export function WordDownload({ type, id, language, fileBase, onDownloaded }: { type: PrintDocType; id: string; language: DocLanguage; fileBase: string; onDownloaded?: (templateId: string, language: DocLanguage) => void }) {
  const list = useLoad(() => (demoMode ? Promise.resolve({ templates: [], pdfAvailable: false }) : api<WordTemplateList>('/v1/core/templates').catch(() => ({ templates: [], pdfAvailable: false }))));
  const docType = type === 'note' ? 'note' : 'invoice';
  const templates = (list.data?.templates ?? []).filter((t) => t.docType === docType);
  const preferred = templates.find((t) => t.isDefault && t.language === language) ?? templates.find((t) => t.isDefault) ?? templates[0];
  const [chosen, setChosen] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (templates.length === 0) return null;
  const templateId = templates.some((t) => t.id === chosen) ? chosen : (preferred?.id ?? '');

  async function download(as: 'docx' | 'pdf') {
    setBusy(true);
    setError(null);
    try {
      await apiDownload(`/v1/sales/print/${type}/${id}/word?template=${templateId}&as=${as}`, `${fileBase}.${as}`);
      const used = templates.find((t) => t.id === templateId);
      if (used) onDownloaded?.(used.id, used.language);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <label>
        {tr('Word template')}
        <select value={templateId} onChange={(e) => setChosen(e.target.value)}>
          {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <Button variant="outline" disabled={busy || !templateId} onClick={() => void download('docx')}>{tr('Download Word')}</Button>
      {list.data?.pdfAvailable ? <Button variant="outline" disabled={busy || !templateId} onClick={() => void download('pdf')}>{tr('Download PDF (Word)')}</Button> : null}
      {error ? <span className="error small" role="alert">{error}</span> : null}
    </>
  );
}
