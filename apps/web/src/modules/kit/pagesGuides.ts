import { T, listScreen } from './ListKit';

// The tutorial and the guide in the list kit (new UI, Design Lab 2): sample steps and articles in the Lab only.

type Step = { id: string; title: string; minutes: number; done: boolean; area: string };
export const TutorialNew = listScreen<Step>({
  key: 'tutorial', section: T('Set up'), title: T('Tutorial'), load: () => Promise.resolve([]),
  sample: [
    { id: 's1', title: T('Add your first warehouse'), minutes: 2, done: true, area: T('Stock') },
    { id: 's2', title: T('Add or import your items'), minutes: 5, done: true, area: T('Stock') },
    { id: 's3', title: T('Invite your team'), minutes: 2, done: false, area: T('Settings') },
    { id: 's4', title: T('Make your first sales order'), minutes: 3, done: false, area: T('Sell') },
    { id: 's5', title: T('Connect WhatsApp for approvals'), minutes: 2, done: false, area: T('People') },
  ],
  id: (r) => r.id, name: (r) => r.title, nameLabel: T('Step'), sub: (r) => r.area,
  cols: [{ key: 'min', label: T('Minutes'), get: (r) => r.minutes, kind: 'num' }],
  state: { get: (r) => (r.done ? 'done' : 'todo'), label: { done: T('Done'), todo: T('To do') }, tone: { done: 'good', todo: 'watch' } },
});
type Article = { id: string; title: string; area: string; minutes: number };
export const GuideNew = listScreen<Article>({
  key: 'guide', section: T('Help'), title: T('Guide'), load: () => Promise.resolve([]),
  sample: [
    { id: 'g1', title: T('How approvals work'), area: T('Stock'), minutes: 3 },
    { id: 'g2', title: T('Sending goods out'), area: T('Stock'), minutes: 2 },
    { id: 'g3', title: T('Invoices and VAT'), area: T('Sell'), minutes: 4 },
    { id: 'g4', title: T('Closing a VAT month'), area: T('Money'), minutes: 4 },
    { id: 'g5', title: T('Approving on WhatsApp'), area: T('People'), minutes: 2 },
  ],
  id: (r) => r.id, name: (r) => r.title, nameLabel: T('Article'), sub: (r) => r.area,
  cols: [{ key: 'min', label: T('Minutes'), get: (r) => r.minutes, kind: 'num' }],
  group: (r) => r.area,
});
