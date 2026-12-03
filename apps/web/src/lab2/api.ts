// Design Lab 2: talks to the Lab's own small API (/lab2api/*), which the hosted Lab serves next to this build and keeps in the team
// page's store. Nothing here touches the ERP API or real data. People's names come from the API, never from this code.

export type Lab2Pin = { x: number; y: number };
export type Lab2Comment = {
  id: string;
  person: string;
  screen: string;
  part: string;
  ver: string;
  text: string;
  at: string;
  pin?: Lab2Pin;
  hint?: string;
  replyTo?: string;
  del?: boolean;
  resolved?: boolean;
};
/** One part's tweaks (the five knobs, Lab 2 step 3). Keys of parts and tweaks are the part ids without the screen ('figures'). */
export type Lab2Tweak = { hidden?: boolean; space?: 'tight' | 'roomy'; order?: number[]; label?: { en?: string; ar?: string }; variant?: 'plain' | 'card' | 'highlight' };
export type Lab2Spec = { screen: string; base: string; parts: Record<string, string>; tweaks: Record<string, Lab2Tweak>; saved: string; rev: number; by: string };
export type Lab2Feed = {
  people: string[];
  /** The one person whose pick decides (Ben, 30 Nov 2026). */
  decider: string;
  comments: Lab2Comment[];
  specs: Record<string, Lab2Spec>;
  advice: Record<string, Record<string, { base: string; parts?: Record<string, string>; tweaks?: Record<string, Lab2Tweak>; saved: string }>>;
  /** person -> screen -> version -> what they like and dislike in it (Ben, 30 Nov 2026). */
  notes: Record<string, Record<string, Record<string, Lab2Note>>>;
  /** person -> votes, ranks, screen status and design rules (plan of 2 Dec 2026, pieces 1, 3, 5). Missing on an older API. */
  taste?: Record<string, Lab2Taste>;
};
export type Lab2Note = { like: string; dislike: string; at: string };
/** Where a screen stands. Final (Ben, 2 Dec 2026): the screen is decided; its parts (tiles, tables) get their own versions next. */
export type Lab2Status = 'exploring' | 'leaning' | 'picked' | 'final';
export type Lab2Rule = { id: string; kind: 'keep' | 'never'; text: string; why: string; on: boolean; at: string; screen?: string; part?: string; ver?: string };
export type Lab2Taste = {
  votes?: Record<string, Record<string, { v: 1 | -1; at: string }>>;
  ranks?: Record<string, { order: string[]; at: string }>;
  status?: Record<string, { s: Lab2Status; at: string }>;
  rules?: Lab2Rule[];
};

async function call<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(`/lab2api/${path}`, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}

export const loadFeed = () => call<Lab2Feed>('feed');
export const addComment = (c: { person: string; screen: string; part: string; ver: string; text: string; pin?: Lab2Pin; hint?: string; replyTo?: string }) =>
  call<{ feed: Lab2Feed }>('comment', { action: 'add', ...c });
export const deleteComment = (person: string, id: string) => call<{ feed: Lab2Feed }>('comment', { action: 'delete', person, id });
export const resolveComment = (person: string, id: string, value: boolean) => call<{ feed: Lab2Feed }>('comment', { action: 'resolve', person, id, value });
export const saveSpec = (person: string, screen: string, question: string, base: string, parts: Record<string, string> = {}, tweaks: Record<string, Lab2Tweak> = {}) =>
  call<{ feed: Lab2Feed }>('spec', { person, screen, question, base, parts, tweaks });
export const saveNote = (person: string, screen: string, ver: string, like: string, dislike: string) => call<{ feed: Lab2Feed }>('notes', { person, screen, ver, like, dislike });

/** The pick for a screen. A pick saved while the question was still a card (under the question's id) still counts after the screen
 *  moved into Lab 2 (empty start, 30 Nov 2026), so nothing in the store has to be moved. */
export const pickOf = (feed: Lab2Feed | null, key: string, question?: string): Lab2Spec | undefined =>
  feed?.specs[key] ?? (question && question !== key ? feed?.specs[question] : undefined);

type Fed = { feed: Lab2Feed };
export const vote = (person: string, screen: string, ver: string, v: 1 | -1 | 0) => call<Fed>('taste', { person, action: 'vote', screen, ver, v });
export const rank = (person: string, screen: string, order: string[]) => call<Fed>('taste', { person, action: 'rank', screen, order });
export const setStatus = (person: string, screen: string, status: Lab2Status) => call<Fed>('taste', { person, action: 'status', screen, status });
export const addRule = (person: string, r: { kind: 'keep' | 'never'; text: string; why?: string; screen?: string; part?: string; ver?: string }) =>
  call<Fed>('taste', { person, action: 'rule', op: 'add', ...r });
export const ruleOp = (person: string, op: 'toggle' | 'delete', id: string) => call<Fed>('taste', { person, action: 'rule', op, id });

/** A screen's status: the decider's own mark, else what the Lab knows (a pick: Picked; a rank: Leaning; nothing: Exploring). */
export function statusOf(feed: Lab2Feed | null, key: string, question?: string): Lab2Status {
  const t = feed?.taste?.[feed.decider];
  const own = t?.status?.[key]?.s;
  if (own) return own;
  if (pickOf(feed, key, question)) return 'picked';
  if (t?.ranks?.[key]?.order.length) return 'leaning';
  return 'exploring';
}
/** The leading version: the decider's first-ranked, else the pick. */
export const leadOf = (feed: Lab2Feed | null, key: string, question?: string) =>
  feed?.taste?.[feed.decider]?.ranks?.[key]?.order[0] ?? pickOf(feed, key, question)?.base ?? null;
/** Thumbs per version from everyone: { ver: { up, down } }. */
export function votesOf(feed: Lab2Feed | null, key: string): Record<string, { up: number; down: number }> {
  const out: Record<string, { up: number; down: number }> = {};
  for (const t of Object.values(feed?.taste ?? {})) for (const [v, x] of Object.entries(t.votes?.[key] ?? {})) {
    const o = (out[v] ??= { up: 0, down: 0 });
    if (x.v > 0) o.up += 1; else o.down += 1;
  }
  return out;
}
