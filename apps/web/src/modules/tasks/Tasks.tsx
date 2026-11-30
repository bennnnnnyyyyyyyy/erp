import { useState, type FormEvent } from 'react';
import { Notes } from '../../components/Notes';
import { RecordHistory } from '../../components/RecordHistory';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/Fields';
import { Loading } from '../../components/Loading';
import { hasPermission, type AuditEntry, type Member } from '@erp/shared';
import { Modal } from '../../components/Modal';
import { ConfirmButton } from '../../components/FormToggle';
import { ListView, type Column } from '../../components/views/ListView';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { usePeople } from '../../lib/people';
import { BackLink, Link, useParam } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';

import { tr, trf } from '../../lib/i18n';
/** Now in the browser's own time, as a datetime-local value (YYYY-MM-DDTHH:mm). */
function localNow(): string {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

// Tasks (documentation/plans/TASKS_AND_OUTBOX_PLAN.md): a manager assigns work with a due time; the assignee gets a
// notification, updates the status, and a reminder goes out if it is overdue. Rules live in the database.

type Task = {
  id: string; title: string; description: string; assigneeId: string; createdBy: string; dueAt: string | null;
  status: 'open' | 'in_progress' | 'done' | 'cancelled'; completedAt: string | null; createdAt: string;
};

const STATUS_LABEL: Record<Task['status'], string> = { open: 'Open', in_progress: 'Acknowledged', done: 'Done', cancelled: 'Cancelled' };

function NewTaskModal({ members, onClose, onDone }: { members: Member[]; onClose: () => void; onDone: () => void }) {
  const choices = members.filter((m) => m.status !== 'disabled');
  const [form, setForm] = useState({ title: '', assigneeId: choices[0]?.userId ?? '', dueAt: '', description: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // The box gives local time without a zone: send it as a full time (Cairo, not UTC on the server), never in the past, a sane year
      // (input and speed audit, 25 Nov 2026).
      const due = form.dueAt ? new Date(form.dueAt) : null;
      if (due && (Number.isNaN(due.getTime()) || due.getFullYear() > 2100 || due.getTime() < Date.now() - 60_000)) {
        setError(tr('Choose a due time from now on.'));
        setBusy(false);
        return;
      }
      await api('/v1/tasks', { method: 'POST', body: JSON.stringify({ ...form, dueAt: due ? due.toISOString() : '' }) });
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title={tr('New task')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <TextField label={tr('Task')} required max={200} value={form.title} onChange={(title) => setForm((f) => ({ ...f, title }))} placeholder={tr('Count aisle 4')} />
        <div className="form-row">
          <label>
            {tr('For')}
            <select required value={form.assigneeId} onChange={set('assigneeId')}>
              {choices.map((m) => <option key={m.userId} value={m.userId}>{m.name ?? m.email} ({m.role})</option>)}
            </select>
          </label>
          <label>{tr('Due')}<input type="datetime-local" value={form.dueAt} min={localNow()} max="2100-12-31T23:59" onChange={set('dueAt')} /></label>
        </div>
        <TextField label={tr('Details (optional)')} max={4000} value={form.description} onChange={(description) => setForm((f) => ({ ...f, description }))} />
        {error && <p className="error">{error}</p>}
        <div className="form-actions"><Button type="submit" disabled={busy}>{busy ? tr('Assigning…') : tr('Assign task')}</Button></div>
      </form>
    </Modal>
  );
}

export function TasksPage() {
  const session = useSession();
  const who = usePeople();
  const tasks = useLoad(() => api<Task[]>('/v1/tasks'));
  const members = useLoad(() => api<Member[]>('/v1/core/members'));
  const [view, setView] = useState<'mine' | 'all'>('mine');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canCreate = hasPermission(session.permissions, 'tasks.tasks.create');
  const isManager = session.role === 'owner' || session.role === 'admin';

  const rows = (tasks.data ?? []).filter((t) => view === 'all' || t.assigneeId === session.userId);

  async function setStatus(t: Task, status: 'in_progress' | 'done' | 'cancelled') {
    setError(null);
    try {
      await api(`/v1/tasks/${t.id}/status`, { method: 'POST', body: JSON.stringify({ status }) });
    } catch (err) {
      setError((err as Error).message);
    }
    tasks.reload();
  }

  const overdue = (t: Task) => Boolean(t.dueAt) && (t.status === 'open' || t.status === 'in_progress') && new Date(t.dueAt as string).getTime() < Date.now();

  const columns: Column<Task>[] = [
    { key: 'title', label: tr('Task'), value: (t) => t.title, render: (t) => (<><Link to={`/tasks/${t.id}`}><strong>{t.title}</strong></Link>{t.description && <div className="muted small">{t.description}</div>}</>) },
    { key: 'for', label: tr('For'), value: (t) => who(t.assigneeId) },
    { key: 'by', label: tr('Assigned by'), value: (t) => who(t.createdBy) },
    { key: 'due', label: tr('Due'), value: (t) => t.dueAt ?? '', render: (t) => (t.dueAt ? <span className={overdue(t) ? 'overdue nowrap' : 'nowrap'}>{formatDateTime(t.dueAt, session.org)}{overdue(t) ? tr(' (overdue)') : ''}</span> : <span className="muted">none</span>) },
    { key: 'status', label: tr('Status'), value: (t) => t.status, render: (t) => <span className={`pill st-${t.status}`}>{tr(STATUS_LABEL[t.status])}</span> },
  ];

  const canAct = (t: Task) => (t.status === 'open' || t.status === 'in_progress') && (t.assigneeId === session.userId || t.createdBy === session.userId || isManager);

  return (
    <section className="page">
      <h1>{tr('Tasks')}</h1>
      <p className="muted">{tr('Tasks with due dates. A late task sends a reminder.')}</p>
      {error && <p className="error notice">{error}</p>}
      {tasks.data && members.data ? (
        <ListView
          title={tr('Tasks')}
          rows={rows}
          columns={columns}
          rowKey={(t) => t.id}
          rowHref={(t) => `/tasks/${t.id}`}
          empty={view === 'mine' ? tr('Nothing assigned to you.') : tr('No tasks yet.')}
          toolbar={
            <>
              <select className="narrow-select" value={view} onChange={(e) => setView(e.target.value as 'mine' | 'all')} aria-label={tr('Show')}>
                <option value="mine">{tr('My tasks')}</option>
                <option value="all">{tr('All tasks')}</option>
              </select>
              {canCreate && <Button type="submit" onClick={() => setAdding(true)}>{tr('New task')}</Button>}
            </>
          }
          actions={(t) =>
            canAct(t) ? (
              <>
                {t.status === 'open' && <Button variant="outline" type="submit" onClick={() => setStatus(t, 'in_progress')}>{tr('Acknowledge')}</Button>}{' '}
                <Button type="submit" onClick={() => setStatus(t, 'done')}>{tr('Done')}</Button>{' '}
                <ConfirmButton size="sm" label={tr('Cancel')} confirmLabel={tr('Yes, cancel it')} question={tr('Cancel this task?')} onConfirm={() => setStatus(t, 'cancelled')} />
              </>
            ) : null
          }
        />
      ) : (
        <Loading error={tasks.error ?? members.error} />
      )}
      {adding && members.data && <NewTaskModal members={members.data} onClose={() => setAdding(false)} onDone={() => { setAdding(false); tasks.reload(); }} />}
    </section>
  );
}

// Task details: where a task notification leads. The assignee acknowledges (so the manager knows it was seen) and
// completes it here. Opening the page changes nothing; each button calls the database function with the person's rights.
export function TaskPage() {
  const id = useParam('id');
  const session = useSession();
  const who = usePeople();
  const task = useLoad(() => api<Task>(`/v1/tasks/${id}`));
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const t = task.data;
  const isManager = session.role === 'owner' || session.role === 'admin';

  async function act(status: 'in_progress' | 'done' | 'cancelled', done: string) {
    setBusy(true);
    setResult(null);
    try {
      await api(`/v1/tasks/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) });
      setResult({ ok: true, text: tr(done) });
    } catch (err) {
      setResult({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
      task.reload();
    }
  }

  if (task.error) return <section className="page"><BackLink to="/tasks" label={tr('← Tasks')} backLabel={tr('← Back')} /><p className="error">{task.error}</p></section>;
  if (!t) return <section className="page"><Loading /></section>;

  const open = t.status === 'open' || t.status === 'in_progress';
  const canAct = open && (t.assigneeId === session.userId || t.createdBy === session.userId || isManager);
  const late = Boolean(t.dueAt) && open && new Date(t.dueAt as string).getTime() < Date.now();

  return (
    <section className="page">
      <BackLink to="/tasks" label={tr('← Tasks')} backLabel={tr('← Back')} />
      <div className="page-head">
        <h1>{t.title}</h1>
        <span className={`pill st-${t.status}`}>{tr(STATUS_LABEL[t.status])}</span>
      </div>
      <p className="muted">
        {trf('For {assignee}, assigned by {creator} on {date}.', { assignee: who(t.assigneeId), creator: who(t.createdBy), date: formatDateTime(t.createdAt, session.org) })}
        {t.dueAt && <> {tr('Due')} <span className={late ? 'overdue' : undefined}>{formatDateTime(t.dueAt, session.org)}{late ? tr(' (overdue)') : ''}</span>.</>}
        {t.completedAt && <> {tr('Completed')} {formatDateTime(t.completedAt, session.org)}.</>}
      </p>
      {t.description && <p>{t.description}</p>}

      {result && <p className={result.ok ? 'notice' : 'error notice'}>{result.text}</p>}

      {canAct && (
        <div className="form-card stack">
          <strong>{t.assigneeId === session.userId ? tr('Your task') : tr('Task actions')}</strong>
          <p className="hint muted small">{trf('Acknowledge tells {name} you have seen it and are on it. Complete when it is done.', { name: who(t.createdBy) })}</p>
          <div className="form-actions">
            {t.status === 'open' && <Button variant="outline" type="submit" disabled={busy} onClick={() => act('in_progress', 'Acknowledged. The person who assigned it can see that you are on it.')}>{tr('Acknowledge')}</Button>}
            <Button type="submit" disabled={busy} onClick={() => act('done', 'Marked as done. The person who assigned it will be notified.')}>{tr('Complete')}</Button>
            <ConfirmButton label={tr('Cancel task')} confirmLabel={tr('Yes, cancel it')} question={tr('Cancel this task?')} disabled={busy} onConfirm={() => act('cancelled', 'Task cancelled.')} />
          </div>
        </div>
      )}

      <Notes entityType="task" entityId={t.id} />
      <RecordHistory key={`${t.id}:${t.status}`} id={t.id} />
    </section>
  );
}
