/** The Integration Center (V5-03, checklist P0-14) — one status model for
 *  every integration this product can be wired to.
 *
 *  Before this file the product had three unrelated answers to "is this
 *  connected": the `integrations` collection (a row with a free-text
 *  `status`, seeded `connected` for providers nobody had ever authenticated
 *  against), `GET /diagnostics/integrations` (an honest per-adapter report,
 *  but deployment-wide and wired to no screen), and the ZATCA onboarding
 *  state (per organization, and correct). This is the one model, and it
 *  answers with four words and nothing else:
 *
 *   - **Not connected** — no credentials on record. Every catalog entry
 *     starts here, including the ones a sales deck would call available.
 *   - **Needs credentials** — something is on record but the integration
 *     cannot be used: a field is missing, or the last health check failed.
 *   - **Sandbox** — reachable, and talking to a provider's test environment.
 *     Labelled, always: a sandbox that renders as live is the bug this file
 *     exists to make impossible.
 *   - **Live** — credentials complete *and* a health check that succeeded.
 *
 *  `integrationStatusFor` is the only thing that may compute a status, and
 *  the rule it encodes is one sentence: **nothing reaches `live` without
 *  credentials and a health check that passed in live mode.** No route, no
 *  screen and no seed may write the column directly, and
 *  `tests/integration-center.test.ts` holds the table of inputs that proves
 *  it.
 *
 *  What counts as "credentials on record" depends on whose credentials they
 *  are, and the server resolves that before calling in here (see `scope`
 *  below). For a `tenant` entry it is the sealed set the workshop saved, so a
 *  set with a field missing reads `needs_credentials`. For a `deployment` or
 *  `onboarding` entry there is no sealed set to point at — the credentials are
 *  the environment's, or ZATCA's own key material — so the health check is the
 *  only evidence there is: it passes and the entry is `sandbox` or `live`, or
 *  it does not and the entry is `not_connected` with the reason and the
 *  outstanding requirements named beside it.
 *
 *  **The catalog is a catalog.** Every entry below is a provider a workshop
 *  might plausibly want; none of them is a claim that this build can talk to
 *  it. An entry with no adapter carries no credential fields either — the
 *  repository does not know that provider's field names, and guessing a
 *  credential's name is how a screen comes to ask for something no provider
 *  ever issues. Those entries stay `not_connected` and connecting one is
 *  refused with a reason, in both languages.
 */
import { z } from 'zod'
import { isoDateTime, nonEmpty } from '../primitives'
import { localizedMessage, type LocalizedMessage } from './document-verification'

/* ------------------------------------------------------------ the status */

/** The four words. There is no fifth, and no `connected`: "connected" was the
 *  value the old seed used for integrations nobody had authenticated against,
 *  and it cannot say whether it means a sandbox or a live account. */
export const integrationStatus = z.enum(['not_connected', 'needs_credentials', 'sandbox', 'live'])
export type IntegrationStatusValue = z.infer<typeof integrationStatus>

/** Which environment an integration is talking to. A health check reports it;
 *  it is never taken from a request body, because the provider decides which
 *  of its environments a credential belongs to, not the person typing it in. */
export const integrationMode = z.enum(['sandbox', 'live'])
export type IntegrationMode = z.infer<typeof integrationMode>

/** The outcome of one health check.
 *
 *  `ok` is the whole gate: an adapter that cannot tell whether it is
 *  reachable returns `ok: false` with a reason rather than a hopeful true.
 *  `mode` is meaningless when `ok` is false, so it is null there. */
export const integrationHealth = z.object({
  ok: z.boolean(),
  mode: integrationMode.nullable(),
  checkedAt: isoDateTime,
  /** Why, in both languages — rendered beside the status, so a status nobody
   *  can explain cannot appear on screen. */
  detail: localizedMessage,
})

export type IntegrationHealth = z.infer<typeof integrationHealth>

/** The inputs a status is computed from. Deliberately small: anything that is
 *  not one of these three cannot influence the answer. */
export interface IntegrationStatusInput {
  /** Missing implementations cannot become connected from restored evidence. */
  hasAdapter?: boolean
  /** Is there a credential set on record at all? */
  credentialsPresent: boolean
  /** Credential fields the entry declares and the record does not hold.
   *  Names only — a missing-credential report never carries a value. */
  missingCredentialKeys: readonly string[]
  /** The most recent health check, or null when none has been run. */
  health: Pick<IntegrationHealth, 'ok' | 'mode'> | null
}

/** The one place a status is decided (V5-03's "done when").
 *
 *  Read it as four refusals and one grant:
 *
 *   1. no credentials → `not_connected`;
 *   2. credentials with a field missing → `needs_credentials`;
 *   3. no health check yet → `needs_credentials` (never `sandbox`: nothing
 *      has observed the provider answering, so there is nothing to label);
 *   4. a health check that failed → `needs_credentials`;
 *   5. otherwise the mode the *check* reported — and `live` only when the
 *      check itself was live.
 */
export function integrationStatusFor(input: IntegrationStatusInput): IntegrationStatusValue {
  if (input.hasAdapter === false) return 'not_connected'
  if (!input.credentialsPresent) return 'not_connected'
  if (input.missingCredentialKeys.length > 0) return 'needs_credentials'
  if (!input.health || !input.health.ok) return 'needs_credentials'
  return input.health.mode === 'live' ? 'live' : 'sandbox'
}

/* ----------------------------------------------------------- the catalog */

/** The groups the Integration Center lists, in the order it lists them.
 *
 *  `automotive` covers OEM diagnostic tools and telematics; `insurance` is
 *  separate because an insurer is a counterparty and a tool is not.
 *  `logistics` is maps, routing and delivery. */
export const integrationCategory = z.enum([
  'government',
  'automotive',
  'insurance',
  'payments',
  'communications',
  'accounting',
  'crm',
  'callcentre',
  'marketing',
  'logistics',
])

export type IntegrationCategory = z.infer<typeof integrationCategory>

/** Where an integration's credentials live.
 *
 *  - `deployment` — in this deployment's environment, one account for every
 *    tenant on it (how the three shipped adapters are configured today). The
 *    Center reports their status and refuses to store a credential for them:
 *    a per-tenant secret that the adapter would not read is a secret stored
 *    for nothing.
 *  - `tenant` — the workshop's own account, sealed per organization.
 *  - `onboarding` — per organization, but issued by a flow of its own rather
 *    than typed in (ZATCA's EGS onboarding, which mints and seals its own
 *    key material). The Center reads that state and never writes it.
 */
export const integrationCredentialScope = z.enum(['deployment', 'tenant', 'onboarding'])
export type IntegrationCredentialScope = z.infer<typeof integrationCredentialScope>

/** One entry in the catalog. */
export interface IntegrationCatalogEntry {
  /** Stable key — the id in the URL, the row's `provider_key`, and what an
   *  adapter registers itself under. Never shown to a person. */
  key: string
  nameEn: string
  nameAr: string
  category: IntegrationCategory
  /** A lucide icon name the app already ships. */
  icon: string
  scope: IntegrationCredentialScope
  /** The credential fields this entry asks for, by name.
   *
   *  **Empty unless the repository knows them.** The three shipped adapters
   *  name the environment keys they already read; every other entry declares
   *  none, because asking a workshop for "API key" when the provider issues a
   *  merchant id and a pair of certificates is a form that cannot be filled
   *  in. The task that builds an adapter fills this in from that provider's
   *  own documentation. */
  credentialKeys: readonly string[]
  /** True when this build ships an adapter that can answer a health check.
   *  False is the honest answer for most of the catalog. */
  hasAdapter: boolean
}

/** Why an entry with no adapter cannot be connected. One wording, so the API
 *  refusal and the disabled button cannot drift apart. */
export const INTEGRATION_NOT_AVAILABLE_MESSAGE: LocalizedMessage = {
  en: 'This integration is listed so you can see it is planned. This build ships no adapter for it, so it cannot be connected yet and nothing has been sent to the provider.',
  ar: 'هذا التكامل مُدرج لتعرف أنه مخطط له. لا يتضمن هذا الإصدار مهايئًا له، لذلك لا يمكن ربطه بعد ولم يُرسل أي شيء إلى المزوّد.',
}

/** Why a deployment-scoped entry refuses a credential. */
export const INTEGRATION_DEPLOYMENT_SCOPED_MESSAGE: LocalizedMessage = {
  en: 'This integration is configured once for the whole deployment, in the server environment. Your administrator sets it there; a key saved here would be stored and never used.',
  ar: 'يُهيّأ هذا التكامل مرة واحدة لكل النظام من بيئة الخادم. يضبطه مسؤول النظام هناك؛ وأي مفتاح يُحفظ هنا سيُخزَّن دون أن يُستخدم.',
}

/** Why an onboarding-scoped entry refuses a credential. */
export const INTEGRATION_ONBOARDING_SCOPED_MESSAGE: LocalizedMessage = {
  en: 'This integration issues its own credentials during onboarding, so there is nothing to type in here. Run its onboarding screen instead.',
  ar: 'يُصدر هذا التكامل بيانات اعتماده بنفسه خلال التسجيل، فلا شيء يُكتب هنا. استخدم شاشة التسجيل الخاصة به.',
}

/** The keys the three shipped adapters read from the environment. They are
 *  named here so the Center can report *what is missing* without importing
 *  the server's config module into the contract. Names, never values. */
const ZATCA_CREDENTIAL_KEYS = [
  'ZATCA_MODE',
  'ZATCA_KEY_ENCRYPTION_KEY',
  'ZATCA_API_BASE',
  /* Not an environment key but a requirement all the same: the organization's
   * own EGS unit, minted and sealed by ZATCA onboarding (`routes/zatca.ts`).
   * A deployment configured for production whose workshop has not onboarded
   * cannot clear an invoice, and naming the outstanding act here is what lets
   * the screen say so instead of showing a deployment-wide "connected". */
  'zatca_egs_onboarding',
] as const
const PAYMENT_CREDENTIAL_KEYS = [
  'MOYASAR_SECRET_KEY',
  'MOYASAR_PUBLISHABLE_KEY',
  'MOYASAR_WEBHOOK_SECRET',
  'PAYMENT_CALLBACK_URL',
] as const
const MESSAGING_CREDENTIAL_KEYS = [
  'MESSAGING_PROVIDER_URL',
  'MESSAGING_PROVIDER_TOKEN',
  'MESSAGING_SENDER_ID',
  'MESSAGING_WEBHOOK_SECRET',
] as const
const OBD_BRIDGE_CREDENTIAL_KEYS = ['OBD_BRIDGE_URL', 'OBD_BRIDGE_TOKEN'] as const
/** The fields a TecAlliance (TecDoc) catalogue subscription issues, by name.
 *  Tenant-scoped: the subscription is the workshop's, not the deployment's,
 *  so the Center seals these per organization. Shared with the parts
 *  catalogue entity (`parts-catalog.ts`) so the form and the port cannot
 *  disagree on a field name. What exactly a subscription is issued, and for
 *  which TecAlliance environment, is an open question in
 *  `docs/gov-access/tecdoc.md` — these are the two names every published
 *  description of the catalogue web service agrees on, and nothing more. */
export const TECDOC_CREDENTIAL_KEYS = ['TECDOC_API_KEY', 'TECDOC_PROVIDER_ID'] as const

/** The fields the Odoo adapter reads — the workshop's own Odoo server, so
 *  the set is tenant-scoped and sealed per organization. These are the four
 *  things Odoo's documented external API needs to authenticate: the server's
 *  URL, the database name, the login, and an API key (Odoo issues one under
 *  Settings → Users → API Keys; a password also works but a key is revocable
 *  on its own). Exported so the server's adapter and its tests name the same
 *  fields instead of retyping them. */
export const ODOO_CREDENTIAL_KEYS = ['base_url', 'database', 'username', 'api_key'] as const

/** The catalog.
 *
 *  Four entries carry an adapter — the ZATCA e-invoicing service
 *  (`server/src/zatca`), the card gateway (`server/src/integrations/
 *  payments.ts`), the SMS/WhatsApp provider (`server/src/integrations/
 *  messaging.ts`), the OBD scan-tool bridge (`server/src/integrations/
 *  obd.ts`, whose live adapter shipped with MVP-16 §5.1), the TecDoc parts
 *  catalogue (`server/src/integrations/tecdoc.ts`) and Odoo ERP
 *  (`server/src/integrations/odoo/`). The first
 *  four are the reference shape: the Center reports what those modules
 *  already decide, and changes nothing about how they behave. TecDoc is the
 *  tenant-scoped shape: it reports on the workshop's sealed credential set and
 *  on the deployment's transport, and reaches no provider, because no live
 *  catalogue adapter ships. Odoo is the tenant-scoped adapter that does reach
 *  a server: its credentials are the workshop's own sealed set, its health
 *  check is a real authenticated ping to the workshop's own server, and its
 *  sync pushes issued invoices as drafts.
 *
 *  The rest are listed and not connected. Where an authority is involved the
 *  boundary is `docs/gov-access/REGISTER.md`, and the entry's `hasAdapter` is
 *  false for the same reason the register's rows read "Not started": nobody
 *  has been granted access.
 */
export const INTEGRATION_CATALOG: readonly IntegrationCatalogEntry[] = [
  /* ------------------------------------------------------- government */
  {
    key: 'zatca',
    nameEn: 'ZATCA e-invoicing (Fatoora)',
    nameAr: 'الفاتورة الإلكترونية (زاتكا)',
    category: 'government',
    icon: 'Receipt',
    /* Onboarding mints and seals the EGS unit's key material per
     * organization (`server/src/zatca/keys.ts`); the Center reads that. */
    scope: 'onboarding',
    credentialKeys: ZATCA_CREDENTIAL_KEYS,
    hasAdapter: true,
  },
  {
    key: 'identity_verification',
    nameEn: 'National identity verification',
    nameAr: 'التحقق من الهوية الوطنية',
    category: 'government',
    icon: 'BadgeCheck',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'vehicle_driver_documents',
    nameEn: 'Vehicle and driver document checks',
    nameAr: 'التحقق من وثائق المركبة والسائق',
    category: 'government',
    icon: 'FileCheck',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'labour_systems',
    nameEn: 'Labour and payroll authorities',
    nameAr: 'أنظمة العمل والرواتب',
    category: 'government',
    icon: 'Users',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'commercial_registry',
    nameEn: 'Commercial registry and licence check',
    nameAr: 'السجل التجاري والتحقق من الرخصة',
    category: 'government',
    icon: 'Building2',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  /* ------------------------------------------- automotive and insurance */
  {
    key: 'oem_diagnostic_tools',
    nameEn: 'OEM diagnostic tools',
    nameAr: 'أدوات التشخيص من المُصنّع',
    category: 'automotive',
    icon: 'Wrench',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'obd_bridge',
    nameEn: 'OBD scan-tool bridge',
    nameAr: 'جسر أجهزة فحص OBD',
    category: 'automotive',
    icon: 'Plug',
    scope: 'deployment',
    credentialKeys: OBD_BRIDGE_CREDENTIAL_KEYS,
    hasAdapter: true,
  },
  {
    key: 'telematics',
    nameEn: 'Fleet telematics',
    nameAr: 'تتبّع الأسطول',
    category: 'automotive',
    icon: 'Satellite',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'vin_decoder',
    nameEn: 'VIN decoding service',
    nameAr: 'خدمة فك رقم الهيكل',
    category: 'automotive',
    icon: 'ScanLine',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'tecdoc',
    nameEn: 'TecDoc parts catalogue (TecAlliance)',
    nameAr: 'كتالوج قطع الغيار TecDoc (تيك أليانس)',
    category: 'automotive',
    icon: 'PackageSearch',
    /* The workshop's own subscription, sealed per organization. The adapter
     * reports on the sealed set and the deployment's transport; no live
     * provider call ships (`server/src/integrations/tecdoc.ts`). */
    scope: 'tenant',
    credentialKeys: TECDOC_CREDENTIAL_KEYS,
    hasAdapter: true,
  },
  {
    key: 'insurer_claims',
    nameEn: 'Insurer claims and pre-approval',
    nameAr: 'مطالبات التأمين والموافقة المسبقة',
    category: 'insurance',
    icon: 'Shield',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'accident_reports',
    nameEn: 'Accident and fault reports',
    nameAr: 'تقارير الحوادث والمسؤولية',
    category: 'insurance',
    icon: 'ShieldAlert',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  /* --------------------------------------------------------- payments */
  {
    key: 'card_gateway',
    nameEn: 'Card payment gateway',
    nameAr: 'بوابة الدفع بالبطاقات',
    category: 'payments',
    icon: 'CreditCard',
    scope: 'deployment',
    credentialKeys: PAYMENT_CREDENTIAL_KEYS,
    hasAdapter: true,
  },
  {
    key: 'bank_transfer',
    nameEn: 'Bank transfer and bill payment',
    nameAr: 'الحوالات البنكية وسداد الفواتير',
    category: 'payments',
    icon: 'Landmark',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'card_tokeniser',
    nameEn: 'Saved-card tokenisation',
    nameAr: 'ترميز البطاقات المحفوظة',
    category: 'payments',
    icon: 'Wallet',
    scope: 'deployment',
    credentialKeys: [],
    hasAdapter: false,
  },
  /* ---------------------------------------------------- communications */
  {
    key: 'sms_whatsapp',
    nameEn: 'SMS and WhatsApp messaging',
    nameAr: 'الرسائل النصية وواتساب',
    category: 'communications',
    icon: 'MessageSquare',
    scope: 'deployment',
    credentialKeys: MESSAGING_CREDENTIAL_KEYS,
    hasAdapter: true,
  },
  {
    key: 'transactional_email',
    nameEn: 'Transactional email',
    nameAr: 'البريد الإلكتروني للمعاملات',
    category: 'communications',
    icon: 'Mail',
    scope: 'deployment',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'mobile_push',
    nameEn: 'Mobile push notifications',
    nameAr: 'إشعارات الهاتف',
    category: 'communications',
    icon: 'Bell',
    scope: 'deployment',
    credentialKeys: [],
    hasAdapter: false,
  },
  /* ------------------------------------------------- accounting / ERP */
  {
    key: 'accounting_ledger',
    nameEn: 'Accounting ledger export',
    nameAr: 'تصدير القيود المحاسبية',
    category: 'accounting',
    icon: 'Calculator',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    /** Odoo ERP (`server/src/integrations/odoo/`). The one ERP this build
     *  ships an adapter for: the health check authenticates against the
     *  workshop's own Odoo server over Odoo's documented JSON-RPC external
     *  API, and the sync pushes issued invoices into it as *draft* customer
     *  invoices for an accountant to review — it never posts one. */
    key: 'odoo',
    nameEn: 'Odoo ERP',
    nameAr: 'نظام أودو لتخطيط الموارد',
    category: 'accounting',
    icon: 'Database',
    scope: 'tenant',
    credentialKeys: ODOO_CREDENTIAL_KEYS,
    hasAdapter: true,
  },
  {
    key: 'erp_suite',
    nameEn: 'ERP suite',
    nameAr: 'نظام تخطيط الموارد',
    category: 'accounting',
    icon: 'Database',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'payroll_service',
    nameEn: 'Payroll service',
    nameAr: 'خدمة الرواتب',
    category: 'accounting',
    icon: 'Banknote',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  /* -------------------------------------------------------------- CRM */
  {
    key: 'crm_suite',
    nameEn: 'CRM suite',
    nameAr: 'نظام إدارة العلاقات',
    category: 'crm',
    icon: 'Contact',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'ecommerce_storefront',
    nameEn: 'Online storefront',
    nameAr: 'المتجر الإلكتروني',
    category: 'crm',
    icon: 'ShoppingBag',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  /* ------------------------------------------------------- call centre */
  {
    key: 'cloud_telephony',
    nameEn: 'Cloud telephony',
    nameAr: 'الهاتف السحابي',
    category: 'callcentre',
    icon: 'PhoneCall',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'call_recording',
    nameEn: 'Call recording archive',
    nameAr: 'أرشيف تسجيل المكالمات',
    category: 'callcentre',
    icon: 'Mic',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  /* -------------------------------------------------------- marketing */
  {
    key: 'email_marketing',
    nameEn: 'Email marketing',
    nameAr: 'التسويق بالبريد الإلكتروني',
    category: 'marketing',
    icon: 'Megaphone',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'ad_platforms',
    nameEn: 'Advertising platforms',
    nameAr: 'منصات الإعلانات',
    category: 'marketing',
    icon: 'Target',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'review_platforms',
    nameEn: 'Review and reputation platforms',
    nameAr: 'منصات التقييم والسمعة',
    category: 'marketing',
    icon: 'Star',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  /* ------------------------------------------------ maps and logistics */
  {
    key: 'maps_geocoding',
    nameEn: 'Maps and geocoding',
    nameAr: 'الخرائط وتحديد المواقع',
    category: 'logistics',
    icon: 'Map',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'delivery_courier',
    nameEn: 'Delivery and courier',
    nameAr: 'التوصيل والشحن',
    category: 'logistics',
    icon: 'Truck',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
  {
    key: 'towing_dispatch',
    nameEn: 'Towing dispatch',
    nameAr: 'إرسال سيارات السحب',
    category: 'logistics',
    icon: 'Truck',
    scope: 'tenant',
    credentialKeys: [],
    hasAdapter: false,
  },
] as const

/** The entry for a key, or undefined. The route turns undefined into a 404 —
 *  an integration the catalog does not list is not a thing to connect. */
export function integrationCatalogEntry(key: string): IntegrationCatalogEntry | undefined {
  return INTEGRATION_CATALOG.find((entry) => entry.key === key)
}

/* ------------------------------------------------------- the audit trail */

/** What happened to an integration. Append-only: an integration's history is
 *  the evidence for its status, so nothing in it is editable. */
export const integrationEventKind = z.enum([
  'credentials_saved',
  'credentials_cleared',
  'health_check',
  'sync_enabled',
  'sync_disabled',
  'sync_run',
])

export type IntegrationEventKind = z.infer<typeof integrationEventKind>

/** How it went. `refused` is its own outcome, and the common one: an
 *  integration with no adapter refuses every action, and that refusal is
 *  recorded rather than swallowed. */
export const integrationEventOutcome = z.enum(['ok', 'refused', 'failed'])
export type IntegrationEventOutcome = z.infer<typeof integrationEventOutcome>

export const integrationEventRow = z.object({
  id: nonEmpty,
  providerKey: nonEmpty,
  kind: integrationEventKind,
  outcome: integrationEventOutcome,
  /** The status before and after. Equal when the act changed nothing, which
   *  is itself worth recording — a failed health check that left the status
   *  where it was is not a status that was never checked. */
  statusBefore: integrationStatus.nullable(),
  statusAfter: integrationStatus,
  detail: localizedMessage,
  /** Who did it. Null for a scheduled run. */
  actorId: nonEmpty.nullable(),
  occurredAt: isoDateTime,
})

export type IntegrationEventRow = z.infer<typeof integrationEventRow>

/* ------------------------------------------------------------- the reads */

/** One integration as the Center presents it: the catalog entry, the
 *  tenant's record of it, and the evidence behind its status. */
export const integrationCenterRow = z.object({
  providerKey: nonEmpty,
  nameEn: nonEmpty,
  nameAr: nonEmpty,
  category: integrationCategory,
  icon: nonEmpty,
  scope: integrationCredentialScope,
  status: integrationStatus,
  /** False for most of the catalog. A screen keeps its connect button
   *  disabled on this and shows `unavailableReason` beside it. */
  hasAdapter: z.boolean(),
  unavailableReason: localizedMessage.nullable(),
  /** The fields this entry asks for, and the ones not on record. Names
   *  only — no credential value crosses this boundary, ever. */
  credentialKeys: z.array(nonEmpty),
  missingCredentialKeys: z.array(nonEmpty),
  credentialsPresent: z.boolean(),
  credentialsUpdatedAt: isoDateTime.nullable(),
  /** The last health check, or null when none has run. */
  health: integrationHealth.nullable(),
  /** Whether the workshop has asked for this integration to sync, and when
   *  it last did. `syncEnabled` is a request, not a promise: an integration
   *  that is not live syncs nothing however the toggle is set, and the row
   *  says so through its status. */
  syncEnabled: z.boolean(),
  lastSyncAt: isoDateTime.nullable(),
  lastSyncOutcome: integrationEventOutcome.nullable(),
})

export type IntegrationCenterRow = z.infer<typeof integrationCenterRow>

/** `GET /integration-center` — every catalog entry, with this tenant's state
 *  on each, plus the counts a header renders. */
export const integrationCenterList = z.object({
  integrations: z.array(integrationCenterRow),
  byStatus: z.object({
    not_connected: z.number().int().min(0),
    needs_credentials: z.number().int().min(0),
    sandbox: z.number().int().min(0),
    live: z.number().int().min(0),
  }),
  /** How many entries this build ships an adapter for. The honest headline:
   *  a catalog of thirty with four adapters is four. */
  withAdapter: z.number().int().min(0),
})

export type IntegrationCenterList = z.infer<typeof integrationCenterList>

/* ------------------------------------------------------------ the writes */

/** Saving a credential set.
 *
 *  **A save replaces the whole set**, as a PUT should: the sealed value is
 *  rewritten from this body, so a field left out of it is a field no longer on
 *  record. Sending one field to change one field would silently drop the rest,
 *  which is why the screen sends every field it has.
 *
 *  Keys are the entry's declared `credentialKeys` and nothing else: a body
 *  naming a field the catalog does not declare is refused rather than sealed,
 *  because a field no adapter reads is a secret kept for no reason. Values
 *  are opaque strings — this schema never inspects, formats or validates a
 *  secret's shape, since every provider's differs and a regex that guesses
 *  one rejects the real thing. */
export const integrationCredentialsInput = z.object({
  values: z.record(nonEmpty, z.string().min(1).max(8192)),
})

export type IntegrationCredentialsInput = z.infer<typeof integrationCredentialsInput>

/** Turning sync on or off. */
export const integrationSyncInput = z.object({
  enabled: z.boolean(),
})

export type IntegrationSyncInput = z.infer<typeof integrationSyncInput>

/** What a write answers with: the row as it now stands, and the event the
 *  write recorded. One response, so a screen never has to re-read to find out
 *  what its own action did. */
export const integrationCenterWriteResult = z.object({
  integration: integrationCenterRow,
  event: integrationEventRow,
})

export type IntegrationCenterWriteResult = z.infer<typeof integrationCenterWriteResult>

/** `GET /integration-center/:key/events` — the trail behind one integration,
 *  newest first. */
export const integrationEventList = z.object({
  providerKey: nonEmpty,
  events: z.array(integrationEventRow),
})

export type IntegrationEventList = z.infer<typeof integrationEventList>
