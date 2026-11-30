// Design Lab 2 (plan: .temp/2026-11-30-design-lab-2-plan.md, Ben's go 30 Nov 2026). The screens that are in Lab 2 and their named
// parts. A part's name is fixed: it is written in the screen as data-part="<screen>.<part>", and comments, pins and choices are
// stored against it, so they stay on the same part when the screen is rebuilt or the part moves. lab2/parts.test.ts checks that
// every name listed here is on its screen and that the screen has no unlisted name.
// Renaming a part: add the old name to `moved` so its comments follow. Removing one: its comments show under "Parts that no longer exist".

export type Lab2Part = { id: string; label: string };
export type Lab2Screen = {
  /** The Design Lab key: the screen reads its version from data-d-<key> (lib/labChoice.ts). */
  key: string;
  label: string;
  /** The question on the team page that this screen answers. */
  question: string;
  /** The page to open, and the pages that show this screen. */
  open: string;
  match: RegExp;
  versions: { value: string; label: string }[];
  /** The screen's source files (for the check in parts.test.ts). */
  files: string[];
  parts: Lab2Part[];
  /** Old part name -> new part name. */
  moved?: Record<string, string>;
};

export const LAB2_SCREENS: Lab2Screen[] = [
  {
    key: 'rbuild',
    label: 'Report builder',
    question: 'repbuild',
    open: '/reports/demo-report-r1',
    match: /^\/reports\/(new|template\/[^/]+|(?!forecast$|schedules$)[^/]+)$/,
    versions: [
      { value: 'A', label: 'A: Sentence and command bar' },
      { value: 'B', label: 'B: Sentence and a Refine pane' },
      { value: 'C', label: 'C: Answer first' },
    ],
    files: ['modules/reports/BuilderNew.tsx'],
    parts: [
      { id: 'back', label: 'Back link' },
      { id: 'title', label: 'Title' },
      { id: 'actions', label: 'Actions' },
      { id: 'actions.save', label: 'Save button' },
      { id: 'actions.excel', label: 'Excel button' },
      { id: 'actions.pdf', label: 'PDF button' },
      { id: 'actions.print', label: 'Print button' },
      { id: 'actions.alert', label: '"Alert me when" button' },
      { id: 'data', label: 'Data picker' },
      { id: 'sentence', label: 'The sentence (Show … by … for …)' },
      { id: 'dates', label: 'From and to dates' },
      { id: 'chips', label: 'Chips (filters and extras)' },
      { id: 'editor', label: 'Open chip editor' },
      { id: 'chart-type', label: 'Chart type switch' },
      { id: 'chart', label: 'Chart' },
      { id: 'period', label: 'Period line' },
      { id: 'figures', label: 'Big totals' },
      { id: 'table', label: 'Table' },
      { id: 'table.col.*', label: 'Table column' },
      { id: 'totals', label: 'Totals table' },
      { id: 'empty', label: '"No rows" help' },
      { id: 'save-form', label: 'Save form' },
      { id: 'refine', label: 'Refine pane' },
      { id: 'refine.filters', label: 'Refine: Only include' },
      { id: 'refine.also', label: 'Refine: Also show' },
      { id: 'refine.split2', label: 'Refine: Split again' },
      { id: 'refine.order', label: 'Refine: Order and rows' },
    ],
  },
  {
    key: 'rlib',
    label: 'Report library',
    question: 'replib',
    open: '/reports',
    match: /^\/reports\/?$/,
    versions: [
      { value: 'A', label: 'A: Dynamics explorer' },
      { value: 'B', label: 'B: One list' },
      { value: 'C', label: 'C: Columns' },
    ],
    files: ['modules/reports/LibraryNew.tsx'],
    parts: [
      { id: 'title', label: 'Title' },
      { id: 'new', label: '"New report" button' },
      { id: 'search', label: 'Search box' },
      { id: 'count', label: 'Report count' },
      { id: 'areas', label: 'Areas list' },
      { id: 'list', label: 'Report list' },
      { id: 'group.*', label: 'An area of reports' },
      { id: 'side', label: 'Side panel' },
      { id: 'legend', label: 'Legend' },
      { id: 'empty', label: '"No reports" help' },
      { id: 'hint', label: '"No saved reports" hint' },
    ],
  },
  {
    key: 'rfc',
    label: 'Sales forecast',
    question: 'repfc',
    open: '/reports/forecast',
    match: /^\/reports\/forecast\/?$/,
    versions: [
      { value: 'A', label: 'A: Dynamics report' },
      { value: 'B', label: 'B: Read first' },
      { value: 'C', label: 'C: Chart first' },
    ],
    files: ['modules/reports/ForecastNew.tsx'],
    parts: [
      { id: 'back', label: 'Back link' },
      { id: 'title', label: 'Title' },
      { id: 'choices', label: 'Choices bar' },
      { id: 'choices.by', label: '"By" choice' },
      { id: 'choices.horizon', label: '"Forecast for" choice' },
      { id: 'actions.excel', label: 'Excel button' },
      { id: 'actions.print', label: 'Print button' },
      { id: 'figures', label: 'Big figures' },
      { id: 'summary', label: 'Plain-words summary' },
      { id: 'legend', label: 'Chart legend' },
      { id: 'bars', label: 'Bars' },
      { id: 'table', label: 'Table' },
      { id: 'how', label: '"How this is worked out"' },
    ],
  },
];

export const screenForPath = (path: string): Lab2Screen | null => LAB2_SCREENS.find((s) => s.match.test(path)) ?? null;
export const screenByKey = (key: string): Lab2Screen | null => LAB2_SCREENS.find((s) => s.key === key) ?? null;

/** "rbuild.table.col.customer" -> the part's label ("Table column: customer"), or the raw name when it is not listed. */
export function partLabel(screen: Lab2Screen, full: string): string {
  const id = full.startsWith(`${screen.key}.`) ? full.slice(screen.key.length + 1) : full;
  const exact = screen.parts.find((p) => p.id === id);
  if (exact) return exact.label;
  const wild = screen.parts.find((p) => p.id.endsWith('.*') && id.startsWith(p.id.slice(0, -1)));
  return wild ? `${wild.label}: ${id.slice(wild.id.length - 1)}` : id;
}

/** Follows renames (screen.moved) so an old comment lands on the part's current name. */
export const currentPart = (screen: Lab2Screen, part: string): string => {
  const id = part.slice(screen.key.length + 1);
  const to = screen.moved?.[id];
  return to ? `${screen.key}.${to}` : part;
};
