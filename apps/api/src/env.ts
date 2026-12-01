import type { WeekStart, WorkWeek } from '@erp/shared';
import type { Role } from '@erp/shared';

export type Bindings = {
  APP_ENV: string;
  ALLOWED_ORIGINS: string;
  /** Workers rate limiting binding (wrangler.toml [[ratelimits]]); absent in tests and local dev. See middleware/rateLimit.ts. */
  API_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** Per-IP limiter used before sign-in (higher limit than API_LIMITER). Absent in tests and local dev. */
  IP_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** Word templates as PDF (on-prem only for now, Ben 1 Dec Q1 = C): the internal Gotenberg converter, and its secret. */
  GOTENBERG_URL?: string;
  GOTENBERG_SECRET?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_JWKS_URL?: string;
  // WhatsApp (see lib/whatsapp.ts). Secrets: ACCESS_TOKEN, APP_SECRET, VERIFY_TOKEN.
  WHATSAPP_ACCESS_TOKEN?: string;
  WHATSAPP_APP_SECRET?: string;
  WHATSAPP_VERIFY_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_GRAPH_VERSION?: string;
  WHATSAPP_TEMPLATE_NAME?: string;
  WHATSAPP_TEMPLATE_LANG?: string;
  /** sql/107: the approved WhatsApp invoice template (Arabic and English under one name). Unset: no WhatsApp send from the company. */
  WHATSAPP_DOC_TEMPLATE?: string;
  // Email (lib/channels/integrations.ts, sql/053). Secret: RESEND_API_KEY. EMAIL_FROM like "ERP <notifications@example.com>" on a
  // domain verified with Resend. Without them, email works in simulated mode only.
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  // Telegram (lib/telegram.ts, sql/054). Secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET. TELEGRAM_BOT_USERNAME is the bot's name
  // (for the t.me link). Without them, Telegram works in simulated mode only and linking is unavailable.
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_BOT_USERNAME?: string;
  /** The web app's address, for "Open in the app" buttons (defaults to the first ALLOWED_ORIGINS entry). */
  APP_URL?: string;
  /** This API's own public https address (not a secret). The HR app sync (jobs/hrSync.ts) gives it to the HR app as our webhook
   * address; without it the sync still reads every 15 minutes, but no webhook is registered. */
  API_PUBLIC_URL?: string;
  // AI (lib/ai.ts, sql/056). Our keys, used for companies that accepted the AI notice and have no key of their own. Secrets:
  // OPENAI_API_KEY, ELEVENLABS_API_KEY. AI_MONTHLY_CAP_USD: the most we spend a month across all companies on our keys (default 100).
  OPENAI_API_KEY?: string;
  ELEVENLABS_API_KEY?: string;
  AI_MONTHLY_CAP_USD?: string;
  AI_COMPANY_CAP_USD?: string;
  // Fawry address override (staging: https://atfawry.fawrystaging.com). Default: the live Fawry address.
  FAWRY_BASE_URL?: string;
  /** On-premises servers (documentation/plans/LICENCE_PLAN.md): our licence public key, base64 of the 32 raw Ed25519 bytes. Not a
   * secret. Without it an on-prem server can not accept a licence (it stays read-only); the cloud does not use a licence. */
  LICENCE_PUBLIC_KEY?: string;
};

export type AuthUser = { id: string; email: string };

export type Tenant = {
  orgId: string;
  orgName: string;
  orgSlug: string;
  defaultCurrency: string;
  timezone: string;
  dateFormat: string;
  language: 'en' | 'ar';
  showTutorial: boolean;
  showTour: boolean;
  /** Blind stock counts (sql/066): staff do not see the expected quantity while counting. */
  blindCounts: boolean;
  /** Owners may approve their own requests, each flagged self-approved (sql/077, decision D1c). */
  ownerSelfApproval: boolean;
  workWeek: WorkWeek;
  /** The company's phone region (sql/117): a country code, or "none" (several countries: numbers start with + or 00). Default EG. */
  phoneRegion: string;
  /** The first day of the week (sql/121): 6 Saturday, 0 Sunday, 1 Monday. */
  weekStart: WeekStart;
  role: Role;
  permissions: string[];
  modules: string[];
};

export type Variables = {
  user: AuthUser;
  tenant: Tenant;
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };
