import { api } from '../../lib/api';
import { docScreen } from './DocKit';
import { T, listScreen } from './ListKit';

// Reports, settings, people, tasks and messages: their list pages (and a task) in the page kits (new UI, Design Lab 2). The sample build
// has none of this data, so these show their own sample rows there, marked "Sample rows". Field names follow the old pages' API.

// ---------------------------------------------------------------- scheduled reports and alert rules
type Schedule = { id: string; reportName: string; every: string; nextRunAt: string; recipients: number; active: boolean };
export const SchedulesNew = listScreen<Schedule>({
  key: 'schedules', section: T('Reports'), title: T('Scheduled reports'), load: () => api<Schedule[]>('/v1/reports/schedules'),
  sample: [
    { id: 'sc1', reportName: 'Sales by customer, this month', every: 'Every Monday', nextRunAt: '2026-12-07', recipients: 3, active: true },
    { id: 'sc2', reportName: 'Stock below reorder level', every: 'Every day', nextRunAt: '2026-12-02', recipients: 1, active: true },
    { id: 'sc3', reportName: 'Money owed, by age', every: 'First of the month', nextRunAt: '2027-01-01', recipients: 2, active: false },
  ],
  id: (r) => r.id, name: (r) => r.reportName, nameLabel: T('Report'), sub: (r) => r.every,
  cols: [{ key: 'next', label: T('Next run'), get: (r) => r.nextRunAt, kind: 'date' }, { key: 'to', label: T('Recipients'), get: (r) => r.recipients, kind: 'num' }],
  state: { get: (r) => (r.active ? 'on' : 'off'), label: { on: T('Active'), off: T('Paused') }, tone: { on: 'good', off: 'plain' } },
  newTo: '/reports', newLabel: T('Schedule a report'),
});
type Rule = { id: string; name: string; when: string; channel: string; lastFiredAt: string | null; active: boolean };
export const AlertsNew = listScreen<Rule>({
  key: 'alerts', section: T('Reports'), title: T('Alert rules'), load: () => api<Rule[]>('/v1/alerts/rules'),
  sample: [
    { id: 'al1', name: 'Stock low', when: 'An item falls below its reorder level', channel: 'WhatsApp', lastFiredAt: '2026-11-30', active: true },
    { id: 'al2', name: 'Big sale', when: 'A sales order is over EGP 250,000', channel: 'Email', lastFiredAt: '2026-11-12', active: true },
    { id: 'al3', name: 'Late payer', when: 'A customer is 30 days late', channel: 'In the app', lastFiredAt: null, active: false },
  ],
  id: (r) => r.id, name: (r) => r.name, nameLabel: T('Rule'), sub: (r) => r.when,
  cols: [{ key: 'ch', label: T('Sent by'), get: (r) => r.channel }, { key: 'last', label: T('Last sent'), get: (r) => r.lastFiredAt ?? '', kind: 'date' }],
  state: { get: (r) => (r.active ? 'on' : 'off'), label: { on: T('Active'), off: T('Paused') }, tone: { on: 'good', off: 'plain' } },
});

// ---------------------------------------------------------------- settings lists
type Member = { id: string; userId?: string; name: string | null; email: string; role: string; status: string; lastSignInAt?: string | null };
const ROLE = { owner: T('Owner'), admin: T('Admin'), member: T('Member'), viewer: T('Viewer') };
export const UsersNew = listScreen<Member>({
  key: 'users', section: T('Settings'), title: T('Users'), load: () => api<Member[]>('/v1/core/members'),
  sample: [
    { id: 'u1', name: 'Layla Hassan', email: 'layla@example.com', role: 'owner', status: 'active', lastSignInAt: '2026-11-30' },
    { id: 'u2', name: 'Karim Adel', email: 'karim@example.com', role: 'admin', status: 'active', lastSignInAt: '2026-11-30' },
    { id: 'u3', name: 'Mona Saeed', email: 'mona@example.com', role: 'member', status: 'active', lastSignInAt: '2026-11-29' },
    { id: 'u4', name: null, email: 'hany@example.com', role: 'viewer', status: 'invited', lastSignInAt: null },
  ],
  id: (r) => r.id, name: (r) => r.name ?? r.email, nameLabel: T('Name'), sub: (r) => r.email,
  cols: [{ key: 'role', label: T('Role'), get: (r) => ROLE[r.role as keyof typeof ROLE] ?? r.role }, { key: 'seen', label: T('Last seen'), get: (r) => r.lastSignInAt?.slice(0, 10) ?? '', kind: 'date' }],
  state: { get: (r) => r.status, label: { active: T('Active'), invited: T('Invited'), disabled: T('Disabled') }, tone: { active: 'good', invited: 'watch', disabled: 'plain' } },
  newTo: '/settings/users', newLabel: T('Invite someone'),
});
type Branch = { id: string; code: string; name: string; city?: string | null; warehouses?: number };
export const BranchesNew = listScreen<Branch>({
  key: 'branches', section: T('Settings'), title: T('Branches'), load: () => api<Branch[]>('/v1/core/branches'),
  sample: [{ id: 'b1', code: 'CAI', name: 'Head office', city: 'Cairo', warehouses: 1 }, { id: 'b2', code: 'ALX', name: 'Alexandria branch', city: 'Alexandria', warehouses: 1 }],
  id: (r) => r.id, name: (r) => r.name, nameLabel: T('Branch'), sub: (r) => r.city ?? '',
  cols: [{ key: 'code', label: T('Code'), get: (r) => r.code, kind: 'code' }, { key: 'wh', label: T('Warehouses'), get: (r) => r.warehouses ?? null, kind: 'num' }],
});
type Mod = { key: string; name: string; description: string; enabled: boolean };
export const AppsNew = listScreen<Mod>({
  key: 'apps', section: T('Settings'), title: T('Apps'), load: () => api<Mod[]>('/v1/core/modules'),
  sample: [
    { key: 'inventory', name: 'Inventory', description: 'Stock, requests, approvals, transfers and the stock ledger', enabled: true },
    { key: 'sales', name: 'Sales', description: 'Customers, sales orders and invoices', enabled: true },
    { key: 'accounting', name: 'Accounting', description: 'Chart of accounts, journal, manual entries and trial balance', enabled: true },
    { key: 'hr', name: 'People', description: 'Your staff from the HR and payroll app', enabled: false },
  ],
  id: (r) => r.key, name: (r) => r.name, nameLabel: T('App'), sub: (r) => r.description, cols: [],
  state: { get: (r) => (r.enabled ? 'on' : 'off'), label: { on: T('On'), off: T('Off') }, tone: { on: 'good', off: 'plain' } },
});
type Audit = { id: string | number; occurred_at: string; actor_user_id: string | null; actorName?: string; action: string; summary: string };
export const AuditNew = listScreen<Audit>({
  key: 'audit', section: T('Settings'), title: T('Audit log'),
  load: async () => {
    const [rows, members] = await Promise.all([api<Audit[]>('/v1/core/audit'), api<Member[]>('/v1/core/members').catch(() => [] as Member[])]);
    return rows.map((a) => { const m = members.find((x) => x.userId === a.actor_user_id || x.id === a.actor_user_id); return { ...a, actorName: m ? m.name ?? m.email : '' }; });
  },
  sample: [
    { id: 'au3', occurred_at: '2026-11-30T09:12:00Z', actor_user_id: 'u1', actorName: 'Layla Hassan', action: 'inventory.request.approved', summary: 'Approved OUT-0341' },
    { id: 'au2', occurred_at: '2026-11-30T08:40:00Z', actor_user_id: 'u2', actorName: 'Karim Adel', action: 'sales.order.created', summary: 'Sales order SO-0002 created' },
    { id: 'au1', occurred_at: '2026-11-29T16:05:00Z', actor_user_id: 'u3', actorName: 'Mona Saeed', action: 'inventory.request.issued', summary: 'Sent out OUT-0340' },
  ],
  id: (r) => String(r.id), name: (r) => r.summary, nameLabel: T('What happened'), sub: (r) => r.action,
  cols: [{ key: 'who', label: T('Who'), get: (r) => r.actorName ?? '' }, { key: 'when', label: T('Date'), get: (r) => (r.occurred_at ?? '').slice(0, 10), kind: 'date' }],
  group: (r) => r.actorName ?? '',
});

// ---------------------------------------------------------------- people, tasks, messages
type Person = { id: string; name: string; jobTitle?: string | null; branch?: string | null; phone?: string | null; status?: string };
export const PeopleNew = listScreen<Person>({
  key: 'people', section: T('People'), title: T('People'), load: () => api<Person[]>('/v1/hr/employees'),
  sample: [
    { id: 'pe1', name: 'Mona Saeed', jobTitle: 'Storekeeper', branch: 'Head office', phone: '+20 100 123 4567', status: 'active' },
    { id: 'pe2', name: 'Karim Adel', jobTitle: 'Sales lead', branch: 'Head office', phone: '+20 101 234 5678', status: 'active' },
    { id: 'pe3', name: 'Omar Gamal', jobTitle: 'Driver', branch: 'Alexandria branch', phone: '+20 102 345 6789', status: 'leave' },
  ],
  id: (r) => r.id, name: (r) => r.name, nameLabel: T('Name'), sub: (r) => r.jobTitle ?? '',
  cols: [{ key: 'branch', label: T('Branch'), get: (r) => r.branch ?? '' }, { key: 'phone', label: T('Phone'), get: (r) => r.phone ?? '' }],
  state: { get: (r) => r.status ?? 'active', label: { active: T('Working'), leave: T('On leave') }, tone: { active: 'good', leave: 'watch' } },
  group: (r) => r.branch ?? '',
});
type Task = { id: string; title: string; assigneeName: string; dueOn: string | null; status: 'open' | 'done' | 'cancelled'; createdAt: string; note?: string | null };
const TASK = { open: T('Open'), done: T('Done'), cancelled: T('Cancelled') };
const sampleTasks: Task[] = [
  { id: 'tk1', title: 'Call Delta Pharmacies about the late invoice', assigneeName: 'Karim Adel', dueOn: '2026-12-02', status: 'open', createdAt: '2026-11-30T10:00:00Z', note: 'INV-1110, 45 days' },
  { id: 'tk2', title: 'Count the gloves shelf', assigneeName: 'Mona Saeed', dueOn: '2026-11-29', status: 'done', createdAt: '2026-11-27T10:00:00Z' },
  { id: 'tk3', title: 'Renew the warehouse insurance', assigneeName: 'Layla Hassan', dueOn: '2026-11-25', status: 'open', createdAt: '2026-11-10T10:00:00Z' },
];
const today = new Date().toISOString().slice(0, 10);
const taskState = (r: Task) => (r.status === 'open' && r.dueOn && r.dueOn < today ? 'late' : r.status);
export const TasksNew = listScreen<Task>({
  key: 'tasks', section: T('People'), title: T('Tasks'), load: () => api<Task[]>('/v1/tasks'), sample: sampleTasks,
  id: (r) => r.id, open: (r) => `/tasks/${r.id}`, name: (r) => r.title, nameLabel: T('Task'), sub: (r) => r.assigneeName,
  cols: [{ key: 'due', label: T('Due date'), get: (r) => r.dueOn ?? '', kind: 'date' }],
  state: { get: taskState, label: { ...TASK, late: T('Late') }, tone: { open: 'watch', done: 'good', cancelled: 'plain', late: 'bad' } },
});
export const TaskDocNew = docScreen<Task>({
  key: 'task', section: T('People'), kind: T('Task'), load: (id) => api<Task>(`/v1/tasks/${id}`), sample: sampleTasks[0] as Task,
  title: (d) => d.title, sub: (d) => d.assigneeName, back: { to: '/tasks', label: T('Tasks') },
  fields: [{ key: 'who', label: T('For'), get: (d) => d.assigneeName }, { key: 'due', label: T('Due date'), get: (d) => d.dueOn ?? '', kind: 'date' }, { key: 'note', label: T('Note'), get: (d) => d.note ?? '' }],
  key3: [{ key: 'due', label: T('Due date'), get: (d) => d.dueOn ?? '', kind: 'date' }],
  state: { get: (d) => d.status, label: TASK, tone: { open: 'watch', done: 'good', cancelled: 'plain' }, path: ['open', 'done'] },
  history: (d) => [{ at: d.createdAt, text: T('Task made') }],
  next: (d) => (d.status === 'open' ? { label: T('Mark as done') } : null),
});
type Note = { id: string; title: string; body: string; createdAt: string; read: boolean };
export const NotificationsNew = listScreen<Note>({
  key: 'notifications', section: T('People'), title: T('Notifications'), load: () => api<Note[]>('/v1/messaging/notifications'),
  sample: [
    { id: 'n1', title: 'Stock request waiting', body: 'OUT-0341 waits for your approval.', createdAt: '2026-11-30T09:10:00Z', read: false },
    { id: 'n2', title: 'Item low', body: 'Packing tape is at 14 rolls (reorder level 20).', createdAt: '2026-11-30T08:00:00Z', read: false },
    { id: 'n3', title: 'Invoice paid', body: 'Sphinx Retail Group paid INV-1111.', createdAt: '2026-11-29T15:00:00Z', read: true },
  ],
  id: (r) => r.id, name: (r) => r.title, nameLabel: T('Notification'), sub: (r) => r.body,
  cols: [{ key: 'when', label: T('Date'), get: (r) => r.createdAt.slice(0, 10), kind: 'date' }],
  state: { get: (r) => (r.read ? 'read' : 'new'), label: { new: T('New'), read: T('Read') }, tone: { new: 'watch', read: 'plain' } },
});
type Out = { id: string; to: string; channel: string; subject: string; status: 'queued' | 'sent' | 'failed'; createdAt: string };
export const OutboxNew = listScreen<Out>({
  key: 'outbox', section: T('People'), title: T('Message outbox'), load: () => api<Out[]>('/v1/messaging/outbox'),
  sample: [
    { id: 'o1', to: 'Karim Adel', channel: 'WhatsApp', subject: 'Approve OUT-0341', status: 'sent', createdAt: '2026-11-30T09:10:00Z' },
    { id: 'o2', to: 'Delta Pharmacies', channel: 'Email', subject: 'Invoice INV-1110', status: 'failed', createdAt: '2026-11-29T11:00:00Z' },
    { id: 'o3', to: 'Mona Saeed', channel: 'Telegram', subject: 'Count the gloves shelf', status: 'queued', createdAt: '2026-11-30T09:30:00Z' },
  ],
  id: (r) => r.id, name: (r) => r.subject, nameLabel: T('Message'), sub: (r) => r.to,
  cols: [{ key: 'ch', label: T('Sent by'), get: (r) => r.channel }, { key: 'when', label: T('Date'), get: (r) => r.createdAt.slice(0, 10), kind: 'date' }],
  state: { get: (r) => r.status, label: { queued: T('Waiting'), sent: T('Sent'), failed: T('Failed') }, tone: { queued: 'watch', sent: 'good', failed: 'bad' } },
});
