import type { AltPage } from '../kit';
import { PAGES as BASE } from './pages';
import { SettingsG, SettingsH, SettingsI } from './settingsS2';

// Settings: D, E, F (pages.tsx) and round 2's G, H, I (settingsS2.tsx, which builds on pages.tsx; merged here to keep imports one-way).
export const PAGES: Record<string, Record<string, AltPage>> = { bxsettings: { ...BASE.bxsettings, G: SettingsG, H: SettingsH, I: SettingsI } };
