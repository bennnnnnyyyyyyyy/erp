import type { Role } from './api';

// Types for the core module's API (/v1/core/...), shared by the API and the web app.

export const ROLES: readonly Role[] = ['owner', 'admin', 'member', 'viewer'];

export const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

/** One language for the whole organization (sql/031). English reads left to right, Arabic right to left. */
export const LANGUAGES = ['en', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];

export type OrgSettings = {
  id: string;
  name: string;
  slug: string;
  defaultCurrency: string;
  timezone: string;
  dateFormat: DateFormat;
  language: Language;
  /** Closed-period lock (sql/040): nothing dated on or before it can be created or voided. ISO date, or null when unset. */
  lockDate?: string | null;
  /** Payment terms used when a customer or supplier has none (sql/041). Days after the invoice date. */
  defaultPaymentTermsDays?: number;
  /** VAT registered (sql/086). Off: new documents carry no VAT. */
  vatRegistered?: boolean;
  /** The company's default VAT rate (one of its VAT (T1) tax rates), used when neither the line nor the item names one. */
  defaultVatRateId?: string | null;
};

export type OrgSettingsUpdate = Partial<Pick<OrgSettings, 'name' | 'defaultCurrency' | 'timezone' | 'dateFormat'>>;

export type MemberStatus = 'active' | 'invited' | 'disabled';

export type Member = {
  /** Membership id; the path parameter for member routes. */
  id: string;
  userId: string;
  email: string;
  name: string | null;
  role: Role;
  status: MemberStatus;
  joinedAt: string;
  lastSignInAt: string | null;
};

export type InviteRequest = { email: string; role: Role };

/** A pending invitation for someone who already has an account. They become a member only when they accept it. */
export type Invitation = { id: string; userId: string; email: string; role: Role; invitedBy: string; createdAt: string };

/** The invited person's own view of a pending invitation (read with `core_my_invitations`, sql/025). */
export type MyInvitation = { id: string; orgId: string; orgName: string; role: Role; invitedByName: string | null; createdAt: string };

/**
 * `added`: a new account was created and added; send them `inviteLink`.
 * `invited`: the email already had an account; they see the invitation after signing in and must accept it.
 */
export type InviteResult = { kind: 'added'; member: Member; inviteLink: string } | { kind: 'invited'; invitation: Invitation };

export type ModuleStatus = {
  key: string;
  name: string;
  description: string;
  suite: string;
  core: boolean;
  enabled: boolean;
  /** Switched on only through its own set-up screen (accounting), never by the Apps toggle, and never switched off. */
  switchOnOnly?: boolean;
};

export type AuditEntry = {
  id: number;
  occurred_at: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string | null;
};

/**
 * Live updates (sql/123): the answer to "has anything in my company changed since change number `since`?". `seq` is the newest
 * number (null while the database function is not set up: the app then does not poll). `types` are the kinds of record that changed
 * (audit entity types such as stock_request or sales_order); `all` means too many changed to name, so every open screen reloads.
 */
export type LiveChanges = { seq: number | null; types: string[]; all: boolean };
