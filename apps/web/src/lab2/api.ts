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
};
export type Lab2Note = { like: string; dislike: string; at: string };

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
