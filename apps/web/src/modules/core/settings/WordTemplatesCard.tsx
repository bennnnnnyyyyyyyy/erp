import { hasPermission, type DocLanguage, type WordTemplateList } from '@erp/shared';
import { type FormEvent, useState } from 'react';
import { Button } from '../../../components/ui/button';
import { api, apiDownload } from '../../../lib/api';
import { tr, trf } from '../../../lib/i18n';
import { useLoad } from '../../../lib/useLoad';
import { useSession } from '../../../session';

// Word templates (phase 1e, sql/122; Ben's answers 1 Dec 2026). Function only (old UI rule, Ben 1 Dec): a list, an upload form, make
// default, remove, and the sample file. Owners and admins change them; the API checks the file and the database checks again.

const TYPE_LABEL = { invoice: 'Invoices', note: 'Credit and debit notes' } as const;
const LANG_LABEL: Record<DocLanguage, string> = { ar: 'Arabic', en: 'English', both: 'Arabic and English' };

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(new Error(tr('The file could not be read.')));
    r.readAsDataURL(file);
  });
}

export function WordTemplatesCard() {
  const session = useSession();
  const canManage = hasPermission(session.permissions, 'core.templates.manage');
  const list = useLoad(() => api<WordTemplateList>('/v1/core/templates'));
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [docType, setDocType] = useState<'invoice' | 'note'>('invoice');
  const [language, setLanguage] = useState<DocLanguage>('ar');
  const [isDefault, setIsDefault] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(work: () => Promise<string>) {
    setBusy(true);
    setNote(null);
    try {
      setNote({ ok: true, text: await work() });
      list.reload();
    } catch (err) {
      setNote({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  function upload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    void run(async () => {
      if (file.size > 2 * 1024 * 1024) throw new Error(tr('Choose a Word file (.docx) of up to 2 MB.'));
      const r = await api<{ id: string; fonts: { font: string; replacedBy: string }[] }>('/v1/core/templates', {
        method: 'POST',
        body: JSON.stringify({ docType, name: name.trim() || file.name.replace(/\.docx$/i, ''), language, file: await readBase64(file), default: isDefault }),
      });
      setFile(null);
      setName('');
      const fonts = r.fonts.map((f) => trf('{font} will show as {replacement}', { font: f.font, replacement: f.replacedBy })).join('; ');
      return fonts ? `${tr('Template added.')} ${tr('In a PDF:')} ${fonts}.` : tr('Template added.');
    });
  }

  const templates = list.data?.templates ?? [];
  return (
    <div className="form-card stack">
      <h2>{tr('Word templates')}</h2>
      <p className="muted small">{tr('Your own Word file for invoices and notes. Write placeholders such as {customer_name} in it; the sample file lists them all.')}</p>
      <div>
        <Button variant="outline" size="sm" onClick={() => void apiDownload('/v1/core/templates/sample', 'invoice-template-sample.docx').catch((e: Error) => setNote({ ok: false, text: e.message }))}>
          {tr('Download the sample file')}
        </Button>
      </div>
      {list.error ? <p className="error small">{list.error}</p> : null}
      {templates.length === 0 ? (
        <p className="muted small">{tr('No Word templates yet.')}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">{tr('Name')}</th><th scope="col">{tr('For')}</th><th scope="col">{tr('Language')}</th><th scope="col">{tr('Default')}</th>{canManage ? <th scope="col"><span className="sr-only">{tr('Actions')}</span></th> : null}</tr></thead>
            <tbody>
              {templates.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td>{tr(TYPE_LABEL[t.docType])}</td>
                  <td>{tr(LANG_LABEL[t.language])}</td>
                  <td>{t.isDefault ? '✓' : ''}</td>
                  {canManage ? (
                    <td className="nowrap">
                      {!t.isDefault ? <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(async () => { await api(`/v1/core/templates/${t.id}`, { method: 'PUT', body: JSON.stringify({ default: true }) }); return tr('Saved.'); })}>{tr('Make default')}</Button> : null}
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(async () => { await api(`/v1/core/templates/${t.id}`, { method: 'DELETE' }); return tr('Template removed.'); })}>{tr('Remove')}</Button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canManage ? (
        <form className="stack" onSubmit={upload}>
          <div className="form-row">
            <label>{tr('Word file (.docx)')}<input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
            <label>{tr('Name')}<input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} /></label>
          </div>
          <div className="form-row">
            <label>{tr('For')}<select value={docType} onChange={(e) => setDocType(e.target.value as 'invoice' | 'note')}>{(['invoice', 'note'] as const).map((k) => <option key={k} value={k}>{tr(TYPE_LABEL[k])}</option>)}</select></label>
            <label>{tr('Language')}<select value={language} onChange={(e) => setLanguage(e.target.value as DocLanguage)}>{(['ar', 'en', 'both'] as const).map((k) => <option key={k} value={k}>{tr(LANG_LABEL[k])}</option>)}</select></label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />{tr('Make it the default')}</label>
          </div>
          <div className="form-actions"><Button type="submit" disabled={busy || !file}>{busy ? tr('Saving…') : tr('Upload template')}</Button></div>
        </form>
      ) : null}
      {note ? <p className={note.ok ? 'muted small' : 'error small'} role="status">{note.text}</p> : null}
    </div>
  );
}
