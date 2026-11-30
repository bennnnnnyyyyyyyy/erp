import type { Lab2Tweak } from './api';
import type { Lab2Screen } from './parts';

// Design Lab 2, steps 2 and 3 (Ben's go, 30 Nov 2026): the screen as Ben assembles it, shown live on the real page.
//   Mixing: a part taken from another version. That version is opened once in a hidden frame of the same width and language; the
//   part's finished HTML is copied and shown in place of this version's part (the original stays in the page, hidden, so React
//   keeps working). The copy shows the look; its buttons do nothing until the mixed screen is built for real (step 4).
//   Tweaks: set as data-lab-* attributes and CSS on the part (show/hide, spacing, variant), CSS `order` on its items, and a label
//   drawn by CSS from an attribute. No text or element that React owns is changed, so the app keeps working.

export type Draft = { base: string; parts: Record<string, string>; tweaks: Record<string, Lab2Tweak> };
export const emptyDraft = (base: string): Draft => ({ base, parts: {}, tweaks: {} });

// ------------------------------------------------------------------------------------------- probing the other versions

/** full part name -> its finished HTML, and the classes of its ancestors in that version (for styles scoped to the version, such as .hm-b). */
type Probe = Map<string, { html: string; cls: string[] }>;
const ancestorClasses = (el: Element) => { const out = new Set<string>(); for (let a = el.parentElement; a && a.tagName !== 'BODY'; a = a.parentElement) for (const c of a.classList) out.add(c); return out; };
const probes = new Map<string, Promise<Probe>>();
const probeKey = (screen: Lab2Screen, v: string) => `${screen.key}|${v}|${document.documentElement.lang}|${document.documentElement.clientWidth}|${location.pathname}`;

/** The parts of one version of the screen, read from a hidden frame (once per version, width and language). */
export function probe(screen: Lab2Screen, v: string): Promise<Probe> {
  const key = probeKey(screen, v);
  const hit = probes.get(key);
  if (hit) return hit;
  const run = new Promise<Probe>((resolve) => {
    const frame = document.createElement('iframe');
    const q = new URLSearchParams(location.search);
    q.set('lab2frame', '1'); q.set('lab2probe', '1'); q.set('lab2screen', screen.key); q.set('lab2v', v);
    frame.src = `${location.pathname}?${q.toString()}`;
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = `position:fixed;inset-inline-start:-20000px;inset-block-start:0;width:${document.documentElement.clientWidth}px;height:${window.innerHeight}px;border:0;visibility:hidden;pointer-events:none`;
    const done = (out: Probe) => { frame.remove(); resolve(out); };
    let tries = 0;
    let lastCount = -1;
    let stable = 0;
    const read = () => {
      const doc = frame.contentDocument;
      const out: Probe = new Map();
      if (doc) {
        for (const p of screen.parts) {
          const full = `${screen.key}.${p.id}`;
          const el = doc.querySelector<HTMLElement>(`[data-part="${CSS.escape(full)}"]`);
          if (el) out.set(full, { html: el.outerHTML, cls: [...ancestorClasses(el)] });
        }
        // The other version may need styles this page has not loaded yet (lazy page chunks).
        for (const l of doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
          if (!document.querySelector(`link[rel="stylesheet"][href="${CSS.escape(l.getAttribute('href') ?? '')}"]`)) document.head.appendChild(l.cloneNode(true));
        }
      }
      return out;
    };
    const tick = () => {
      tries += 1;
      const out = read();
      // Wait until the parts stop changing (the page has rendered and its data arrived), at most about 10 seconds.
      if (out.size === lastCount && out.size > 0) stable += 1; else stable = 0;
      lastCount = out.size;
      if (stable >= 3 || tries > 40) done(out); else window.setTimeout(tick, 250);
    };
    frame.addEventListener('load', () => window.setTimeout(tick, 400));
    document.body.appendChild(frame);
  });
  probes.set(key, run);
  return run;
}

/** Which versions have this part (for greying out the mix buttons). */
export async function versionsWith(screen: Lab2Screen, full: string): Promise<Record<string, boolean>> {
  const out: Record<string, boolean> = {};
  for (const v of screen.versions) out[v.value] = (await probe(screen, v.value)).has(full); // one frame at a time: easy on memory
  return out;
}

// ------------------------------------------------------------------------------------------- applying the draft to the page

const ORIG = (full: string) => document.querySelector<HTMLElement>(`[data-part="${CSS.escape(full)}"]:not([data-lab-clone])`);
const CLONE = (full: string) => document.querySelector<HTMLElement>(`[data-lab-clone="${CSS.escape(full)}"]`);
/** The element that shows the part now: the copy from another version if there is one, else the page's own. */
export const shownPart = (full: string) => CLONE(full) ?? ORIG(full);

/** True when `e` belongs to the part `el` itself, not to another part inside it (Home A: "Start something" sits inside "Things that need you"). */
const ownedBy = (el: HTMLElement, e: Element) => e.closest('[data-part]') === el;

/** The part's items that can be put in another order: the first container (the part or inside it) laid out as flex or grid with 2+ items.
 *  Another part inside it is not looked into. */
export function itemsOf(el: HTMLElement): HTMLElement[] {
  const queue: { e: HTMLElement; d: number }[] = [{ e: el, d: 0 }];
  while (queue.length) {
    const { e, d } = queue.shift() as { e: HTMLElement; d: number };
    const kids = [...e.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !c.hasAttribute('data-lab-clone') && getComputedStyle(c).display !== 'none');
    const disp = getComputedStyle(e).display;
    if (kids.length >= 2 && /flex|grid/.test(disp)) return kids;
    if (d < 4) for (const k of kids) if (!k.hasAttribute('data-part')) queue.push({ e: k, d: d + 1 });
  }
  return [];
}
/** An item's name for the Order list: its first line only ("Customers owe you", not the amounts under it). */
export const itemText = (el: HTMLElement) => ((el.innerText || el.getAttribute('aria-label') || '').split(/\n/).map((x) => x.trim()).find(Boolean) ?? '').slice(0, 40) || '(no text)';

/** The heading or label of a part (for the label knob), if it has one. */
export function labelOf(el: HTMLElement): HTMLElement | null {
  const h = [...el.querySelectorAll<HTMLElement>('h1, h2, h3, legend, summary, .pk-h2, .hm-h2, .pk-kind, .fr-lhead')].find((x) => ownedBy(el, x));
  if (h) return h;
  return el.children.length === 0 && (el.textContent ?? '').trim().length <= 60 ? el : null;
}

/** Puts the draft on the page: copies for mixed parts, attributes for the tweaks. Safe to call often (every half second). */
export function applyDraft(screen: Lab2Screen, d: Draft, editing: boolean) {
  document.documentElement.toggleAttribute('data-lab-editing', editing);
  const lang = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  for (const p of screen.parts) {
    const full = `${screen.key}.${p.id}`;
    const orig = ORIG(full);
    const from = d.parts[p.id];
    let shown = orig;
    // Mixing
    const want = from && from !== d.base ? from : null;
    let clone = CLONE(full);
    const wrapOf = (c: HTMLElement) => (c.parentElement?.hasAttribute('data-lab-wrap') ? c.parentElement : c);
    if (clone && (!want || clone.dataset.labFrom !== want || !orig || wrapOf(clone).previousElementSibling !== orig)) { wrapOf(clone).remove(); clone = null; }
    if (orig) orig.toggleAttribute('data-lab-hide-orig', false);
    if (orig && want) {
      const src = cachedPart(screen, want, full);
      if (src) {
        if (!clone) {
          const box = document.createElement('div');
          box.innerHTML = src.html;
          const c = box.firstElementChild as HTMLElement | null;
          if (c) {
            c.setAttribute('data-lab-clone', full);
            c.dataset.labFrom = want;
            for (const inner of c.querySelectorAll('[data-lab-hidden],[data-lab-space],[data-lab-variant],[data-lab-label]')) {
              for (const a of ['data-lab-hidden', 'data-lab-space', 'data-lab-variant', 'data-lab-label']) inner.removeAttribute(a);
            }
            // Styles scoped to the other version (".hm-b .hm-box") need its page classes: an invisible wrapper (display: contents)
            // carries the classes that version has and this page does not, so the copy keeps its own padding and layout.
            const here = ancestorClasses(orig);
            const extra = src.cls.filter((k) => !here.has(k));
            if (extra.length) {
              const wrap = document.createElement('div');
              wrap.setAttribute('data-lab-wrap', full);
              wrap.className = extra.join(' ');
              wrap.style.display = 'contents';
              wrap.appendChild(c);
              orig.after(wrap);
            } else orig.after(c);
            clone = c;
          }
        }
        if (clone) { orig.setAttribute('data-lab-hide-orig', ''); shown = clone; }
      }
    }
    if (!shown) continue;
    const other = shown === orig ? clone : orig;
    if (other) for (const a of ['data-lab-hidden', 'data-lab-space', 'data-lab-variant']) other.removeAttribute(a);
    // Tweaks
    const t = d.tweaks[p.id] ?? {};
    shown.toggleAttribute('data-lab-hidden', !!t.hidden);
    if (t.space) shown.setAttribute('data-lab-space', t.space); else shown.removeAttribute('data-lab-space');
    if (t.variant) shown.setAttribute('data-lab-variant', t.variant); else shown.removeAttribute('data-lab-variant');
    const items = itemsOf(shown);
    items.forEach((it, i) => { const pos = t.order ? t.order.indexOf(i) : -1; it.style.order = pos >= 0 ? String(pos) : ''; });
    const label = labelOf(shown);
    const text = t.label ? (lang === 'ar' ? t.label.ar || t.label.en : t.label.en) : '';
    for (const old of shown.querySelectorAll<HTMLElement>('[data-lab-label]')) if (old !== label && ownedBy(shown, old)) old.removeAttribute('data-lab-label');
    if (label) {
      if (text) {
        if (!label.style.getPropertyValue('--lab-fs')) label.style.setProperty('--lab-fs', getComputedStyle(label).fontSize);
        label.setAttribute('data-lab-label', text);
      } else label.removeAttribute('data-lab-label');
    }
  }
}

/** Takes the draft off the page (another screen is chosen). */
export function clearDraft() {
  for (const c of document.querySelectorAll('[data-lab-wrap], [data-lab-clone]')) c.remove();
  for (const a of ['data-lab-hide-orig', 'data-lab-hidden', 'data-lab-space', 'data-lab-variant', 'data-lab-label']) for (const e of document.querySelectorAll(`[${a}]`)) e.removeAttribute(a);
}

const ready = new Map<string, Probe>();
/** Remembers finished probes so applyDraft can use them without waiting. */
export async function warm(screen: Lab2Screen, v: string) { ready.set(probeKey(screen, v), await probe(screen, v)); }
function cachedPart(screen: Lab2Screen, v: string, full: string): { html: string; cls: string[] } | null {
  const p = ready.get(probeKey(screen, v));
  if (!p) { void warm(screen, v); return null; }
  return p.get(full) ?? null;
}

export const ASSEMBLE_CSS = `
[data-lab-hide-orig],[data-lab-hidden]{display:none!important}
html[data-lab-editing] [data-lab-clone]{outline:1px dashed #8a6fd1;outline-offset:8px}
[data-lab-space=tight]{row-gap:.3rem!important;column-gap:.5rem!important}
[data-lab-space=tight] :is(ul,ol,div,section,nav,dl,tbody){row-gap:.3rem!important}
[data-lab-space=tight] :is(li,td,th,.hm-fig,.hm-todo,.hm-qbtn,.fr-li,.fr-lsec-btn,.pk-card,.hm-rlink){padding-block:.25rem!important}
[data-lab-space=roomy]{row-gap:1.4rem!important;column-gap:1.4rem!important}
[data-lab-space=roomy] :is(ul,ol,div,section,nav,dl){row-gap:1rem!important}
[data-lab-space=roomy] :is(li,td,th,.hm-fig,.hm-todo,.hm-qbtn,.fr-li,.fr-lsec-btn,.pk-card,.hm-rlink){padding-block:.9rem!important}
[data-lab-variant=card]{background:var(--card)!important;border:1px solid var(--border)!important;border-radius:16px!important;padding:1rem!important;box-shadow:var(--shadow-sm,0 1px 2px rgb(0 0 0/.05))!important}
[data-lab-variant=plain]{background:none!important;border:0!important;box-shadow:none!important;border-radius:0!important}
[data-lab-variant=plain] :is(.hm-fig,.pk-card){background:none!important;border:0!important;box-shadow:none!important}
[data-lab-variant=highlight]{background:color-mix(in srgb,#f0b456 16%,var(--card,#fff))!important;border-radius:14px!important;padding:.85rem 1rem!important}
[data-lab-label]{font-size:0!important}
[data-lab-label]>*{display:none!important}
[data-lab-label]::after{content:attr(data-lab-label);font-size:var(--lab-fs,1rem)}
`;
