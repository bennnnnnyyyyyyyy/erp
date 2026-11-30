# Bellvox brand kit: colours

> **In short**
>
> - The official Bellvox colours, given by Ben on 30 Nov 2026. They replace the colours taken from bellvox.ai in [UX and brand plan](UX_BRAND_PLAN.md).
> - One background (a warm off-white) and one red in three shades: **main**, **darker** (hover) and **darkest** (pressed).
> - White text on any of the three reds passes WCAG AA (4.5:1). Black text on the reds does not, so use white.
> - Fonts, logo files and dark-mode colours are not in the kit yet.

## Colours

| Name | Hex | Use |
| --- | --- | --- |
| Background | `#F2EFE9` | Page background in light mode (warm off-white) |
| Red, main | `#C9222E` | Brand colour: main buttons, active menu item, links that act, focus ring |
| Red, darker | `#C51827` | Hover on red buttons and links |
| Red, darkest | `#C01727` | Pressed or active state |

## Contrast (WCAG 2.1, checked 30 Nov 2026)

| Pair | Ratio | Result |
| --- | --- | --- |
| White text on `#C9222E` | 5.60 : 1 | AA for normal text |
| White text on `#C51827` | 5.94 : 1 | AA for normal text |
| White text on `#C01727` | 6.19 : 1 | AA for normal text |
| `#C9222E` text on `#F2EFE9` | 4.88 : 1 | AA for normal text |
| Black (`#111111`) text on `#F2EFE9` | 16.45 : 1 | AAA |
| Black text on the reds | 3.0–3.4 : 1 | **Fails** for normal text. Do not use |

## Rules
- These are product colours: the same for every customer. Each customer adds only its own logo and name (no customer colour themes, no white-label; Ben, 20 Nov).
- Red is for action and brand, not for errors. Errors keep their own red-orange so a main button never looks like a warning. Pick it so it is clearly different from `#C9222E`.
- Set the colours once, as CSS variables (`--primary`, `--primary-hover`, `--primary-active`, `--bg`), in the new UI's theme. Screens never use the hex values directly.
- Dark mode needs its own background and a red tuned for dark backgrounds. Not set yet; check its contrast the same way before using it.

## Still missing from the kit
- Font, with an Arabic version (today: IBM Plex Sans Arabic).
- Logo files (light and dark versions).
- Secondary and neutral colours (greys, borders, success, warning, error).
- Dark-mode colours.
