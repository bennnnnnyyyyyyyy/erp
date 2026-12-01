import { ASSEMBLE_CSS, type Draft, applyDraft, clearDraft } from './assemble';
import { LAB2_SCREENS, screensFor } from './parts';

// The live new UI (bellvox-app, erp-master's points 3 and 4, 1 Dec 2026): the new UI with no Lab panel, each screen as Ben decided it.
// At every load it reads Ben's saved picks (version, parts taken from other versions, tweaks) from the app site's own /specs (read-only,
// the Lab's store), so "Save as my pick" in the Lab shows here on the next load. If that fails, the copy baked into the build
// (/specs.json) is used. A screen with no pick shows the recommended version below until Ben picks.

type Spec = Pick<Draft, 'base' | 'parts' | 'tweaks'>;

/** Until Ben picks: his archived 30 Nov picks for screens he has not saved again, then the first version (A, the Dynamics way). */
export const RECOMMENDED: Record<string, string> = {
  sample: 'offer', // archived pick, 30 Nov
  emptypage: 'B', // archived pick, 30 Nov
};

async function loadSpecs(): Promise<Record<string, Spec>> {
  for (const url of ['/specs', '/specs.json']) {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      const got = r.ok ? ((await r.json()) as Record<string, Spec>) : null;
      if (got && Object.keys(got).length) return got; // an empty answer falls back to the copy in the build
    } catch { /* try the next */ }
  }
  return {};
}

const has = (s: Spec | undefined) => !!s && (Object.keys(s.parts ?? {}).length > 0 || Object.keys(s.tweaks ?? {}).length > 0);

export async function runSpecs() {
  const q = new URLSearchParams(location.search);
  const specs = await loadSpecs();
  for (const s of LAB2_SCREENS) {
    const v = specs[s.key]?.base ?? RECOMMENDED[s.key] ?? s.versions[0]?.value;
    if (v && s.versions.some((x) => x.value === v)) document.documentElement.setAttribute(`data-d-${s.key}`, v);
  }
  // A hidden copy opened by the mixing step (assemble.ts probe): the screen in the asked version only.
  if (q.has('lab2probe')) {
    const k = q.get('lab2screen'); const v = q.get('lab2v');
    if (k && v && /^[A-Za-z0-9-]{1,30}$/.test(k) && /^[A-Za-z0-9-]{1,12}$/.test(v)) document.documentElement.setAttribute(`data-d-${k}`, v);
    return;
  }
  if (!Object.values(specs).some(has)) return; // no mixes or tweaks yet: the versions above are all there is
  const css = document.createElement('style');
  css.id = 'lab2-assemble';
  css.textContent = ASSEMBLE_CSS;
  document.head.appendChild(css);
  // Mixes and tweaks: applied to the screen on show, again as the page re-renders (the app's router changes the address without a reload).
  let at = '';
  setInterval(() => {
    const here = location.pathname + location.search;
    if (here !== at) { clearDraft(); at = here; }
    for (const s of screensFor(location.pathname, location.search)) {
      const sp = specs[s.key];
      if (has(sp)) applyDraft(s, { base: sp!.base, parts: sp!.parts ?? {}, tweaks: sp!.tweaks ?? {} }, false);
    }
  }, 400);
}
