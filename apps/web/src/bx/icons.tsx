import type { ReactNode } from 'react';

// Line icons for the new ERP screens (bx). Drawn for Bellvox on a 20-unit grid, 1.6 stroke, round ends: nothing taken from any icon
// set or product. Every icon is decorative (aria-hidden); the text beside it says what it is.
const P: Record<string, ReactNode> = {
  home: <><path d="M3.5 9.2 10 4l6.5 5.2" /><path d="M5.5 8v7.5h9V8" /><path d="M8.5 15.5v-4h3v4" /></>,
  clock: <><circle cx="10" cy="10" r="6.5" /><path d="M10 6.5V10l2.5 1.6" /></>,
  pin: <><path d="M7 3.8h6l-1 4.4 2.6 2.4H5.4L8 8.2z" /><path d="M10 10.6v5.6" /></>,
  sales: <><path d="M4 15.5 8.5 11l2.8 2.6L16 8.5" /><path d="M12.5 8.5H16V12" /></>,
  cart: <><path d="M3 4.5h2l1.8 8h8.2l1.5-5.5H6" /><circle cx="8" cy="15.5" r="1" /><circle cx="14" cy="15.5" r="1" /></>,
  box: <><path d="M3.5 6.5 10 3.5l6.5 3v7L10 16.5l-6.5-3z" /><path d="M3.5 6.5 10 9.6l6.5-3.1M10 9.6v6.9" /></>,
  coin: <><rect x="3" y="5.5" width="14" height="9" rx="1.5" /><circle cx="10" cy="10" r="2" /><path d="M5.5 8v4M14.5 8v4" /></>,
  book: <><path d="M4 4.5h5.2a1.8 1.8 0 0 1 1.8 1.8v9.2a1.4 1.4 0 0 0-1.4-1.3H4z" /><path d="M16 4.5h-5" /><path d="M16 4.5v10.2h-5" /></>,
  chart: <><path d="M4 16V4M4 16h12" /><path d="M7 13v-3M10 13V7M13 13V9.5" /></>,
  gear: <><circle cx="10" cy="10" r="2.4" /><path d="M10 3.5v2M10 14.5v2M3.5 10h2M14.5 10h2M5.4 5.4l1.4 1.4M13.2 13.2l1.4 1.4M5.4 14.6l1.4-1.4M13.2 6.8l1.4-1.4" /></>,
  search: <><circle cx="8.8" cy="8.8" r="4.8" /><path d="m12.4 12.4 3.6 3.6" /></>,
  bell: <><path d="M5.5 13.5V9a4.5 4.5 0 0 1 9 0v4.5l1.2 1.5H4.3z" /><path d="M8.5 16.8a1.6 1.6 0 0 0 3 0" /></>,
  plus: <path d="M10 4.5v11M4.5 10h11" />,
  chevDown: <path d="m6 8 4 4 4-4" />,
  chevStart: <path d="m12 5-5 5 5 5" />,
  chevEnd: <path d="m8 5 5 5-5 5" />,
  filter: <path d="M3.5 5h13l-5 5.6v4.4l-3 1.5v-5.9z" />,
  list: <path d="M7 5.5h9.5M7 10h9.5M7 14.5h9.5M3.5 5.5h.5M3.5 10h.5M3.5 14.5h.5" />,
  grid: <><rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1" /><rect x="11" y="3.5" width="5.5" height="5.5" rx="1" /><rect x="3.5" y="11" width="5.5" height="5.5" rx="1" /><rect x="11" y="11" width="5.5" height="5.5" rx="1" /></>,
  phone: <path d="M5 3.5h2.5l1.2 3.2-1.6 1.2a8 8 0 0 0 4.9 4.9l1.2-1.6 3.3 1.2V15a1.5 1.5 0 0 1-1.6 1.5A12 12 0 0 1 3.5 5.1 1.5 1.5 0 0 1 5 3.5z" />,
  print: <><path d="M6 7.5V3.5h8v4" /><rect x="3.5" y="7.5" width="13" height="6" rx="1.2" /><path d="M6 11.5h8v5H6z" /></>,
  download: <><path d="M10 3.5v9M6.5 9 10 12.5 13.5 9" /><path d="M4 14.5v2h12v-2" /></>,
  x: <path d="m5.5 5.5 9 9M14.5 5.5l-9 9" />,
  check: <path d="m4.5 10.5 3.5 3.5 7.5-8" />,
  more: <><circle cx="5" cy="10" r=".9" /><circle cx="10" cy="10" r=".9" /><circle cx="15" cy="10" r=".9" /></>,
  user: <><circle cx="10" cy="7.5" r="3" /><path d="M4.5 16.5a5.5 5.5 0 0 1 11 0" /></>,
  moon: <path d="M15.5 12.3A6 6 0 1 1 7.7 4.5a4.8 4.8 0 0 0 7.8 7.8z" />,
  menu: <path d="M3.5 6h13M3.5 10h13M3.5 14h13" />,
  truck: <><path d="M2.5 5.5h9v8h-9z" /><path d="M11.5 8.5h3l2.5 2.6v2.4h-5.5" /><circle cx="6" cy="14.5" r="1.4" /><circle cx="14" cy="14.5" r="1.4" /></>,
  file: <><path d="M5.5 3.5h6l3 3v10h-9z" /><path d="M11.5 3.5v3h3M7.5 10h5M7.5 13h5" /></>,
  send: <path d="M3.5 10 16.5 4l-4 12.5-2.8-5.5z" />,
  arrowEnd: <path d="M4 10h11.5M11 5.5 15.5 10 11 14.5" />,
  alert: <><path d="M10 3.5 17 16H3z" /><path d="M10 8.5v3.2M10 13.7v.1" /></>,
  sidebar: <><rect x="3.5" y="4" width="13" height="12" rx="1.5" /><path d="M12.5 4v12" /></>,
  globe: <><circle cx="10" cy="10" r="6.5" /><path d="M3.5 10h13M10 3.5c2 2 2 11 0 13M10 3.5c-2 2-2 11 0 13" /></>,
  wallet: <><path d="M4 6.5h11.5v9H4z" /><path d="M4 6.5 13 4v2.5" /><path d="M12.5 11h3" /></>,
};
export type IconName = keyof typeof P;

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className ? `bx-ic ${className}` : 'bx-ic'} width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {P[name]}
    </svg>
  );
}
