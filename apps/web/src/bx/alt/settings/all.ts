import { SAMPLE } from '../../data';
import { LiveSettings } from '../../live/pages';
import type { AltPage } from '../kit';
import { LETTERS } from '../kit';
import { PAGES as BASE } from './pages';
import { SettingsG, SettingsH, SettingsI } from './settingsS2';

// Settings: D, E, F (pages.tsx) and round 2's G, H, I (settingsS2.tsx, which builds on pages.tsx; merged here to keep imports one-way).
// On real data (bellvox-app) every version shows the REAL settings (live/pages.tsx: the session's values, each group opening the page
// that changes it), because these versions read and write nothing real. The sample build keeps them as Ben voted on them.
const LIVE: Record<string, AltPage> = Object.fromEntries(LETTERS.map((l) => [l, LiveSettings as AltPage]));
export const PAGES: Record<string, Record<string, AltPage>> = { bxsettings: SAMPLE ? { ...BASE.bxsettings, G: SettingsG, H: SettingsH, I: SettingsI } : LIVE };
