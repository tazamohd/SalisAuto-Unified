/** The Fastify application.
 *
 *  Order matters here: security headers, then rate limiting, then
 *  authentication, then routes. Authentication is an `onRequest` hook applied
 *  to everything except the two probes, so a route cannot be added later that
 *  quietly skips it — a new route is authenticated by default and has to be
 *  named explicitly to be public.
 */
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import multipart from '@fastify/multipart'
import rateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyInstance } from 'fastify'
import { and, eq, isNull } from 'drizzle-orm'
import { INSPECTION_MEDIA_MAX_BYTES, accountExpired } from '@salis/contract'
import { ApiError, accountExpired as accountExpiredError, unauthenticated } from './http/errors'
import { translateDbError } from './platform/http/db-errors'
import { impersonationSessions, users } from './db/schema'
import { withTenant } from './db/tenant'
import { loggerOptions } from './logger'
import { registerApprovalRoutes } from './routes/approvals'
import { registerApprovalLinkRoutes } from './routes/approval-links'
import { registerJobWorkLineRoutes } from './routes/job-work-lines'
import { registerJobNoteRoutes } from './routes/job-notes'
import { registerRepairGuideRoutes } from './routes/repair-guides'
import { registerTechnicianSkillsRoutes } from './routes/technician-skills'
import { registerQcResultRoutes } from './routes/qc-results'
import { registerVehicleHistoryShareRoutes } from './routes/vehicle-history-shares'
import { registerPublicVehicleHistoryRoutes } from './routes/public-vehicle-history'
import { registerAuditLogRoutes } from './routes/audit-log'
import { registerBankRoutes } from './routes/bank'
import { registerCollectionRoutes } from './routes/collections'
import { registerCrmRoutes } from './routes/crm'
import { registerEstimateRoutes } from './routes/estimates'
import { registerExpenseRoutes } from './routes/expenses'
import { registerEquipmentWarrantyRoutes } from './routes/equipment-warranties'
import { registerEstimateOtpRoutes } from './routes/estimate-otp'
import { registerEstimateSigningRoutes } from './routes/estimate-signing'
import { registerObdRoutes } from './routes/obd'
import { registerAiReportRoutes } from './routes/ai-reports'
import { registerCrmReportRoutes } from './routes/crm-reports'
import { registerHrReportRoutes } from './routes/hr-reports'
import { registerFinanceReportRoutes } from './routes/finance-reports'
import { registerLedgerReportRoutes } from './routes/ledger-reports'
import { registerFinanceStatementRoutes } from './routes/finance-statements'
/* -- MVP-27: opening balances for a pilot tenant -- */
import { registerOpeningBalanceRoutes } from './routes/opening-balances'
/* -- end MVP-27 -- */
import { registerAccountingSettingsRoutes } from './routes/accounting-settings'
import { registerLedgerRoutes } from './routes/ledger'
import { registerYearEndCloseRoutes } from './routes/year-end-close'
import { registerAccountingPaymentRoutes } from './routes/accounting-payments'
import { registerBudgetRoutes } from './routes/budgets'
import { registerSalesTargetRoutes } from './routes/sales-targets'
import { registerBiReportRoutes } from './routes/bi-reports'
import { registerOrganizationRoutes } from './routes/organization'
import { registerSecurityRoutes } from './routes/security'
import { registerSubscriptionRoutes } from './routes/subscription'
import { registerPortalRoutes } from './routes/portal'
import { registerReviewRoutes } from './routes/reviews'
import { registerCampaignRoutes } from './routes/campaigns'
import { startCampaignScheduler } from './jobs/campaign-sends'
import { registerPartRequestRoutes } from './routes/part-requests'
import { registerOrgDecisionsRoutes } from './routes/org-decisions'
import { registerOrgAdminRoutes } from './routes/org-admin'
import { registerSupportReportRoutes } from './routes/support-reports'
import { registerComplianceReportRoutes } from './routes/compliance-reports'
import { registerFleetRoutes } from './routes/fleets'
import { registerFleetPortalRoutes } from './routes/fleet-portal'
import { registerFleetAccountRoutes } from './routes/fleet-account'
import { registerInboxRoutes } from './routes/inbox'
import { registerHealthRoutes } from './routes/health'
import { registerHistoryRoutes } from './routes/history'
import { registerMetrics } from './observability/plugin'
import { registerInsuranceClaimRoutes } from './routes/insurance-claims'
import { registerInsuranceCaseRoutes } from './routes/insurance-incidents'
import { registerRepairCaseRoutes } from './routes/repair-cases'
import { registerInspectionRoutes } from './routes/inspection'
import { registerDiagnosticsRoutes } from './routes/diagnostics'
import { registerInventoryRoutes } from './routes/inventory'
import { registerInvoiceRoutes } from './routes/invoices'
import { registerLeaveRoutes } from './routes/leave'
import { registerPayrollRoutes } from './routes/payroll'
/* ── HR: employee cost breakdown (`drizzle/0182`) ── */
import { registerEmployeeCostRoutes } from './routes/employee-cost'
import { registerCommissionRoutes } from './routes/commissions'
import { registerReorderRoutes } from './routes/reorder'
import { registerProcurementReportRoutes } from './routes/procurement-reports'
import { registerPredictiveRoutes } from './routes/predictive'
import { registerProcurementRoutes } from './routes/procurement'
import { registerProductReportRoutes } from './routes/product-reports'
import { registerPublicApprovalRoutes } from './routes/public-approval'
import { registerPublicWaitingRoomRoutes } from './routes/public-waiting-room'
/* ── V5-04: data retention ── */
import { registerRetentionRoutes } from './routes/retention'
/* ── OC-03: consent and data-subject erasure ── */
import { registerErasureRequestRoutes } from './routes/erasure-requests'
/* ── MM-05: per-vehicle cost of ownership ── */
import { registerVehicleCostRoutes } from './routes/vehicle-costs'
/* ── MM-04: fuel log writes and reconciliation ── */
import { registerFuelLogRoutes } from './routes/fuel-logs'
import { registerPublicRoutes } from './routes/public'
import { registerPublicLeadRoutes } from './routes/public-leads'
import { registerWorkshopRoutes } from './routes/workshop'
/* ── CC-03: the technician answers an assignment ── */
import { registerJobAssignmentRoutes } from './routes/job-assignment'
import { registerJobTotalsRoutes } from './routes/job-totals'
/* ── end CC-03 ── */

/* CC-02: expected duration advice and the comeback link. */
import { registerExpectedDurationRoutes } from './routes/expected-duration'
import { registerTechnicianLeaderboardRoutes } from './routes/technician-leaderboard'
import { registerTechnicianKpiRoutes } from './routes/technician-kpis'
import { registerWorkshopReportRoutes } from './routes/workshop-reports'
import { registerDeclinedJobsReportRoutes } from './routes/declined-jobs-report'
import { registerDeliveryRoutes } from './routes/delivery'
import { registerGatePassRoutes } from './routes/gate-pass'
import { registerWorkshopFloorRoutes } from './routes/workshop-floor'
import { registerPartWarrantyRoutes } from './routes/part-warranties'
import { registerCannedJobRoutes } from './routes/canned-jobs'
import { registerPartsNetworkRoutes } from './routes/parts-network'
import { registerDashboardWidgetRoutes } from './routes/dashboard-widgets'
// ── BLK-013 wave 2 · pack AD ──
import { registerVinRoutes } from './routes/vin'
import { registerTowingRoutes } from './routes/towing'
import { registerCustomerRegisterRoutes } from './routes/customer-register'
import { registerCustomerNoteRoutes } from './routes/customer-notes'
import { registerVehicleRegisterRoutes } from './routes/vehicle-register'
import { registerVehicleTransferRoutes } from './routes/vehicle-transfer'
import { registerVehicleHealthRoutes } from './routes/vehicle-health'
/* ── MM-02: the expiry engine's own routes — a vehicle's papers, the alerts
 *  raised from them, and the tenant's lead times ── */
import { registerDocumentExpiryRoutes } from './routes/document-expiry'
/* ── GV-02: vehicle and driver document verification ── */
import { registerDocumentVerificationRoutes } from './routes/document-verification'
/* ── V5-03: the Integration Center ── */
import { registerIntegrationCenterRoutes } from './routes/integration-center'
import { registerPartsCatalogRoutes } from './routes/parts-catalog'
import { registerEstimateVideoRoutes } from './routes/estimate-videos'
import { registerDiagnosticsHubRoutes } from './routes/diagnostics-hub'
import { registerOemSubscriptionRoutes } from './routes/oem-subscriptions'
/* ── BLK-013 pack P: settings ── */
import { registerOrgSettingsRoutes } from './routes/org-settings'
/* ── end pack P ── */
/* ── CAP-PLATFORM: branch creation ── */
import { registerBranchRoutes } from './routes/branches'
/* ── end CAP-PLATFORM ── */
/* ── BLK-013 pack Q: platform administration ── */
import { registerPlatformRoutes } from './routes/platform'
/* ── OC-07: support impersonation ── */
import { registerImpersonationRoutes } from './routes/platform-impersonation'
/* ── end OC-07 ── */
/* ── end pack Q ── */
/* ── BLK-013 pack S: accounts payable & refunds ── */
import { registerPayablesRoutes } from './routes/payables'
import { registerReceivablesRoutes } from './routes/receivables'
/* ── end pack S ── */
/* ── The ledger behind a document: the "Journal Items" tab ── */
import { registerJournalItemsRoutes } from './routes/journal-items'
/* ── end ── */
/* ── BLK-013 pack T: time & attendance ── */
import { registerTimeClockRoutes } from './routes/time-clock'
import { registerTechnicianProfileRoutes } from './routes/technician-profile'
import { registerUserPreferencesRoutes } from './routes/user-preferences'
/* ── end pack T ── */
/* ── CC-01: per-job timer with pause reasons ── */
import { registerJobTimerRoutes } from './routes/job-timer'
/* ── end CC-01 ── */
import { registerAiRoutes } from './routes/ai'
import { AutomationEngine } from './ai/automation'
import { triggerFor } from './ai/triggers'
import { loadAiConfig, type AiConfig } from './ai/config'
import { anthropicModelClient, type ModelClient } from './ai/model-client'
import type { AutomationEvent } from '@salis/contract'
import { bearerToken, createVerifier } from './security/principal'
import { assertNotImpersonating } from './security/impersonation'
import { loadPermissionMatrix } from './security/permission-matrix'
import {
  applyUserGrants,
  confineScope,
  loadAccessPolicy,
  loadUserGrants,
} from './security/user-access'
import type { Principal } from './db/tenant'
/* ── BLK-013 pack U: staff scheduling & reviews ── */
import { registerRotationRoutes } from './routes/rotation'
import { registerPerformanceReviewRoutes } from './routes/performance-reviews'
import { registerCertificationRoutes } from './routes/certifications'
import { registerTrainingSessionRoutes } from './routes/training-sessions'
/* ── end pack U ── */
/* ── a6-defects/DEF-010 ── */
import { registerPlatformReadAudit } from './audit/platform-reads'
/* ── end ── */
import {
  buildAuth,
  isPublicAuthPath,
  loadAuthConfig,
  registerAuth,
  type AuthModule,
  type SecurityAlertSink,
} from './auth'
import type { OtpTransport } from './auth'
import { EMAIL_KEYS, WHATSAPP_KEYS, loadIntegrationConfig, type IntegrationConfig } from './integrations/config'
import type { FatooraClient } from './zatca/fatoora'
import { ZatcaService } from './zatca/service'
import { registerZatcaRoutes } from './routes/zatca'
import { debitReversalHandlers, registerDebitNoteRoutes, registerDebitReversalRoutes } from './routes/debit-notes'
import { obdBridgeFor, type ObdBridge } from './integrations/obd'
import {
  createMessageLedger,
  createSmsSender,
  assertMessagingTransportAllowed,
  messagingTransportFor,
  recipientScope,
  type MessagingTransport,
} from './integrations/messaging'
import { recipientPolicyFor, smsClientFor, whatsappCodeClientFor } from './integrations/test-recipients'
import { emailSenderFor, emailStatus, type EmailSender } from './integrations/email'
import { emailSecurityAlerts } from './integrations/security-alerts'
import { liveOtpTransport } from './integrations/otp-delivery'
import { registerMessagingRoutes, registerMessagingWebhooks } from './routes/messaging'
import { assertPaymentGatewayAllowed, fixedGateways, paymentsStatus, type PaymentGateway } from './integrations/payments'
import type { FetchLike } from './integrations/http'
import { workshopGateways, type CardAccountDeps } from './modules/payments/card-account.service'
import { registerCardAccountRoutes } from './routes/card-accounts'
import { credentialSealer } from './integrations/center/service'
import { captureRawBody, ledgerFor, registerPaymentRoutes, registerPaymentWebhooks } from './routes/payments'
import { registerCustomerPaymentRoutes } from './routes/customer-payments'
import { startCardReconcileScheduler } from './jobs/card-payments'
// ── Workshop Flow · finance ──
import { registerDailyCloseRoutes } from './routes/daily-close'
import { mediaStoreFor, storageStatus } from './storage/media'
import { pushTransportFor, type PushTransport } from './notifications/push'
import { registerPushRoutes } from './routes/push'
import { createNotifier } from './notifications/events'
// ── BLK-013 wave 2 · pack AC ──
import { registerWorkshopOpsRoutes } from './routes/workshop-ops'
// ── MVP-12 · Quality Control (F-045) ──
import { registerQualityControlRoutes } from './routes/quality-control'
import { visionScorerFor, type VisionScorer } from './integrations/vision'
import { partsCatalogFor, partsCatalogStatus, type PartsCatalog } from './integrations/tecdoc'
import { vinServiceFor, vinServiceStatus, type VinService } from './integrations/vin-service'
import {
  startApprovalReminderScheduler,
  type ApprovalReminderScheduler,
} from './jobs/approval-link-reminders'
import { startRetentionScheduler, type RetentionScheduler } from './jobs/retention'
import { startExpiryScheduler, type ExpiryScheduler } from './jobs/document-expiry'
import { startStuckJobScheduler, type StuckJobScheduler } from './jobs/stuck-jobs'
import { startZatcaWarningScheduler } from './jobs/zatca-warnings'
import { startZatcaDrainScheduler, type ZatcaDrainTiming } from './jobs/zatca-drain'
import type { Database } from './db/client'
import type { Env } from './env'
// ── BLK-013 wave 2 · pack AH1 ──
import { paymentTokeniserFor, type PaymentTokeniser } from './integrations/payments'
import { registerCustomerAppRoutes } from './routes/customer-app'
import { registerCustomerWorkRoutes } from './routes/customer-work'
import { registerCustomerBookingRoutes } from './routes/customer-booking'
import { registerCustomerNotificationPreferenceRoutes } from './routes/customer-notification-preferences'
/* ── OC-03: PDPL consent register, data-subject requests, erasure ── */
import { registerPdplRoutes } from './routes/pdpl'
/* ── end OC-03 ── */
import { registerBackupDrillRoutes } from './routes/backup-drills'
/* MVP-26 · C050: the observability posture read. */
import { registerObservabilityRoutes } from './routes/observability'
// ── Workshop Flow · settings & HR ──
import { registerSystemStatusRoutes } from './routes/system-status'
import { registerDataImportRoutes } from './routes/data-import'
// ── BLK-013 wave 2 · pack AG ──
import { registerLoyaltyRoutes } from './routes/loyalty'
import { registerReferralRoutes } from './routes/referrals'
import { registerPromotionRoutes } from './routes/promotions'
import { registerMarketingAutomationRoutes } from './routes/marketing-automation'
import { registerAppointmentReminderRoutes } from './routes/appointment-reminders'
import { registerServiceReminderRoutes } from './routes/service-reminders'
/* ── MM-10: recurring appointments ── */
import { registerAppointmentSeriesRoutes } from './routes/appointment-series'
import { registerAppointmentListRoutes } from './routes/appointment-list'
import { registerMaintenanceScheduleRoutes } from './routes/maintenance-schedules'
import { registerChatRoutes } from './routes/chat'
// ── BLK-013 wave 2 · pack AH2 ──
import { createLocalDocumentStore } from './storage/documents'
import { registerDocumentRoutes } from './routes/documents'
import { registerBrandProfileRoutes } from './routes/brand-profile'
import { registerBrandedDocumentRoutes } from './routes/branded-documents'
import { registerCustomerSegmentRoutes } from './routes/customer-segments'
import { registerDocumentTemplateRoutes } from './routes/document-templates'
import { registerFranchiseRoutes } from './routes/franchise'
import { registerWorkshopToolRoutes } from './routes/workshop-tools'
/* ── BLK-013 pack R: call center ── */
import { registerCallCenterRoutes } from './routes/call-center'
import { registerRbacMatrixRoutes } from './routes/rbac-matrix'
import { registerAccessPolicyRoutes } from './routes/access-policy'
import { registerFeatureFlagRoutes, registerFeatureGate } from './routes/feature-flags'
/* ── V5-01: business registration and verification states ── */
import { registerActivityGate, registerRegistrationRoutes } from './routes/registration'
/* ── end V5-01 ── */
/* ── end pack R ── */

/** Paths served without an access token. Anything not listed is authenticated.
 *
 *  The authentication routes are the other entry: `isPublicAuthPath` keeps that
 *  list beside the handlers it describes rather than duplicating it here, where
 *  the two copies would drift. Everything else — including `/auth/me` and the
 *  device list — is authenticated by default.
 *
 *  `/metrics` is listed but is not public: it authenticates itself against
 *  `METRICS_TOKEN` (src/observability/plugin.ts) and answers the not-found
 *  envelope to anyone without it — including when metrics are disabled — so
 *  its existence is not disclosed. Without the entry the JWT hook would answer
 *  401 first, which both confirms the endpoint and rejects the scraper's
 *  non-JWT bearer. */
const PUBLIC_PATHS = new Set([
  '/health',
  '/ready',
  '/metrics',
  '/api/v1/public/leads',
  /* Provider webhooks. The provider has no access token; each handler
   * authenticates the delivery by its signature over the raw body instead,
   * and refuses before parsing when it does not verify. */
  '/api/v1/webhooks/payments/moyasar/:workshop/:account',
  '/api/v1/webhooks/messaging/unifonic',
])

/** Prefixes that are public whatever path follows.
 *
 *  Customer-approval links live under `/public/estimates/:token/*` —
 *  `request-otp`, `verify-otp` and `sign` all share the prefix. The token is
 *  itself the authentication surface: 256 bits of bearer entropy, and the RLS
 *  policy on `approval_links` narrows the table to a lookup by hash. Skipping
 *  the prefix here only avoids a 401 before the route runs; the route still
 *  validates the token and answers 404 for one it cannot find.
 *
 *  The waiting-room board (CC-10) is the same arrangement: a display token,
 *  hashed in `waiting_room_displays`, revocable, 404 when unknown or revoked.
 *
 *  The shared vehicle service history (Brief 4) is the same again: a 256-bit
 *  share token, hashed in `vehicle_history_shares`, revocable and expiring,
 *  resolved by the route under its own lookup principal. Without it here the
 *  page every share link opens answered 401 to the customer it was sent to. */
const PUBLIC_PREFIXES = ['/api/v1/public/estimates/', '/api/v1/public/waiting-room/', '/api/v1/public/vehicle-history/']

const API_PREFIX = '/api/v1'

interface ZodLike {
  name: string
  issues: { message: string; path: PropertyKey[] }[]
}

function isZodError(error: unknown): error is ZodLike {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as ZodLike).name === 'ZodError' &&
    Array.isArray((error as ZodLike).issues)
  )
}

/** The shared taxonomy's code for a framework-raised 4xx (F-018). */
function errorCodeForStatus(status: number): string {
  switch (status) {
    case 401:
      return 'unauthenticated'
    case 403:
      return 'forbidden'
    case 404:
      return 'not_found'
    case 409:
      return 'conflict'
    case 422:
      return 'validation_failed'
    case 429:
      return 'rate_limited'
    default:
      return 'bad_request'
  }
}

export interface AppDeps {
  db: Database
  env: Env
  /** Overrides the OTP transport. Only the test suite passes one; in every
   *  other environment the transport comes from `OTP_TRANSPORT`, whose default
   *  refuses rather than pretending a code was delivered. */
  otpTransport?: OtpTransport
  /** Overrides the OBD bridge. Only the test suite passes one; otherwise the
   *  bridge comes from `OBD_TRANSPORT`, whose default refuses rather than
   *  faking a device scan (§40). */
  obdBridge?: ObdBridge
  /** Overrides the messaging transport. Only the test suite passes one;
   *  otherwise it comes from `MESSAGING_TRANSPORT`, whose default refuses
   *  rather than pretending a campaign was dispatched. */
  messagingTransport?: MessagingTransport
  /** Overrides the push transport. Only the test suite passes one; otherwise
   *  it comes from `PUSH_TRANSPORT`, whose default writes the inbox row and
   *  reports every push as skipped. */
  pushTransport?: PushTransport
  /** Overrides the integration environment (`integrations/config.ts`). Only
   *  the test suite passes one, to switch ZATCA to the local Fatoora mock
   *  without mutating `process.env` under other suites. */
  integrationConfig?: IntegrationConfig
  /** Overrides the Fatoora client. Only the test suite passes one. */
  fatooraClient?: FatooraClient
  /** When the ZATCA queue worker runs. Only the test suite passes one. */
  zatcaDrainTiming?: ZatcaDrainTiming
  /** One gateway for every workshop. Only the test suite passes one; otherwise
   *  `PAYMENT_GATEWAY` decides (its default refuses with 503) and each workshop
   *  uses its own account. */
  paymentGateway?: PaymentGateway
  /** The HTTP client the per-workshop Moyasar gateways use. Tests pass a fake. */
  paymentFetch?: FetchLike
  /** Overrides the transactional email sender. Only the test suite passes
   *  one; otherwise it comes from `EMAIL_TRANSPORT`, default refusing. */
  emailSender?: EmailSender
  /** Where new-device sign-in alerts go (OC-05/T22). A test passes
   *  `memoryAlerts()`; omitted, it is built from `emailSender`. */
  securityAlerts?: SecurityAlertSink
  // ── BLK-013 wave 2 · pack AH1 ──
  /** Overrides the payment tokeniser. Only the test suite passes one;
   *  otherwise it comes from `PAYMENT_TOKENISER_TRANSPORT`, whose default
   *  refuses rather than pretending a card was saved. */
  paymentTokeniser?: PaymentTokeniser
  // ── BLK-013 wave 2 · pack AC ──
  /** Overrides the QC vision scorer. Only the test suite passes one; otherwise
   *  it comes from `VISION_QC_TRANSPORT`, whose default refuses rather than
   *  inventing a defect score (§40). */
  visionScorer?: VisionScorer
  /** The TecDoc parts catalogue transport. Defaults to `TECDOC_TRANSPORT`'s
   *  choice — `unconfigured` refuses, `mock` lists nothing and says so. */
  partsCatalog?: PartsCatalog
  /** The external VIN service. Defaults to `VIN_SERVICE_TRANSPORT`'s choice —
   *  `unconfigured` sends no VIN anywhere and decodes offline only. */
  vinService?: VinService
  /** Overrides the model provider. Only the test suite passes one (a scripted
   *  mock); otherwise the client is built from `ANTHROPIC_API_KEY`, and with
   *  no key every model call answers 503 (docs/AI_GOVERNANCE.md §3.5). */
  modelClient?: ModelClient
  /** Overrides the AI configuration read from the environment. */
  aiConfig?: AiConfig
}

/** How soon after boot the outbox recovery runs once, and how often after
 *  that. Short enough that a restart recovers promptly; long enough that the
 *  tick is not the database's busiest client. */
const OUTBOX_RECOVERY_FIRST_PASS_MS = 5_000
const OUTBOX_RECOVERY_INTERVAL_MS = 30_000

declare module 'fastify' {
  interface FastifyInstance {
    /** The assembled authentication module, so an administrative caller or a
     *  test can use the same service the routes use rather than a second one
     *  built from different configuration. */
    auth: AuthModule
    /** The automation engine, so a test or a graceful shutdown can `drain()`
     *  the evaluations queued after responses. */
    automation: AutomationEngine
  }
  interface FastifyRequest {
    /** Set by a triggering handler that wrote its own outbox row inside its
     *  own transaction (AI3 atomicity), so `onSend` queues that event's
     *  evaluation instead of inserting a second row in a later transaction.
     *  Absent means the handler has not been threaded through, and `onSend`
     *  falls back to `emit`. */
    automationEvent?: { eventId: string; event: AutomationEvent; subjectId: string }
  }
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({
    logger: loggerOptions(deps.env.LOG_LEVEL),
    /** Whose `X-Forwarded-For` to believe — `env.TRUST_PROXY`, false unless
     *  configured. With false, `request.ip` is the socket peer, so a spoofed
     *  header can neither mint a fresh rate-limit bucket per request nor forge
     *  the IP the audit log and session rows record. A deployment behind a
     *  reverse proxy MUST set it to the proxy's address(es)/CIDR(s) (a hop
     *  count is refused at boot — see `env.ts`); otherwise every client shares the proxy's IP, and with it one
     *  rate-limit bucket per organization. */
    trustProxy: deps.env.TRUST_PROXY,
  })

  /** This process serves JSON and nothing else — no HTML, no static files, no
   *  view engine — so the strictest policy is also the cheapest: deny every
   *  fetch directive outright. `useDefaults` is off because helmet's defaults
   *  are written for a page that loads scripts and styles; an API needs none of
   *  them. `frameguard: deny` over the SAMEORIGIN default for the same reason:
   *  nothing here is ever meant to be framed. */
  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
  })
  await app.register(cors, {
    origin: deps.env.corsOrigins.length > 0 ? deps.env.corsOrigins : false,
    credentials: true,
    /** A header the browser cannot read is a header the client does not have.
     *  `retry-after` and the rate-limit trio are answers to the caller — how
     *  long to wait, how much budget is left — and the resend countdown on the
     *  verification screens already reads `retry-after`; unlisted here, every
     *  cross-origin read of them is `null`. */
    exposedHeaders: [
      'x-request-id',
      'retry-after',
      'ratelimit-limit',
      'ratelimit-remaining',
      'ratelimit-reset',
    ],
  })
  /** DVHC evidence uploads. One file per request, capped at the larger of the
   *  two per-kind ceilings (`INSPECTION_MEDIA_MAX_BYTES`) — the route itself
   *  re-checks the size against the *kind-specific* ceiling once it knows
   *  which one the upload is, so this bound is only the outer guard against an
   *  oversized request body reaching a handler at all. */
  await app.register(multipart, {
    limits: {
      fileSize: Math.max(...Object.values(INSPECTION_MEDIA_MAX_BYTES)),
      files: 1,
    },
  })
  await app.register(rateLimit, {
    /** Emit `RateLimit-Limit` / `-Remaining` / `-Reset`: the names
     *  `docs/security-report.md` documents this API as returning, and the ones
     *  the IETF draft defines. Left off, `@fastify/rate-limit` emits its legacy
     *  `X-RateLimit-*` spelling instead, so a client following the documented
     *  contract saw no budget headers at all. Nothing reads the `x-` names. */
    enableDraftSpec: true,
    max: deps.env.RATE_LIMIT_MAX,
    timeWindow: '1 minute',
    /** The tenant, not just the address — one noisy branch behind a NAT must
     *  not exhaust the budget for the whole organization's office. */
    keyGenerator: (request) => `${request.principal?.orgId ?? 'anon'}:${request.ip}`,
  })

  if (!deps.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not set: the API cannot verify access tokens')
  }
  const verifier = createVerifier({
    secret: deps.env.JWT_SECRET,
    issuer: deps.env.JWT_ISSUER,
    audience: deps.env.JWT_AUDIENCE,
  })

  /* The external-integration adapters. All default to refusing (§40): the OBD
   * bridge, the OTP/estimate-signature transport (`auth.transport`, below),
   * campaign messaging, email and the payment gateway are
   * EXTERNAL_DEPENDENCY, live only with every credential present, and a test
   * overrides them with a mock rather than the app pretending they are live. */
  const integrationConfig = deps.integrationConfig ?? loadIntegrationConfig()
  assertMessagingTransportAllowed(integrationConfig, deps.env.APP_ENV)
  const obdBridge = deps.obdBridge ?? obdBridgeFor(integrationConfig)
  const partsCatalog = deps.partsCatalog ?? partsCatalogFor(integrationConfig)
  const vinService = deps.vinService ?? vinServiceFor(integrationConfig)
  const messageLedger = createMessageLedger(deps.db, integrationConfig.MESSAGING_PER_NUMBER_PER_HOUR)
  /* The SMS client behind `MESSAGING_TRANSPORT`: Unifonic (SMS and WhatsApp),
   * Twilio or Msegat (SMS only), or the SMSGate test gateway (SMS only). All are
   * live-only and refuse with 503 when their credentials are missing, never a
   * simulated send. Outside production it reaches approved test numbers only. */
  const recipientPolicy = recipientPolicyFor(integrationConfig, deps.env.APP_ENV)
  const unifonic = smsClientFor(integrationConfig, recipientPolicy)
  if (unifonic) {
    app.log.info(
      { appEnv: deps.env.APP_ENV, transport: integrationConfig.MESSAGING_TRANSPORT },
      `live messaging provider connected; ${recipientScope(unifonic.testRecipients)}`,
    )
  }
  /* WhatsApp one-time codes have their own selector, so Twilio can carry them
   * while another provider carries SMS (`WHATSAPP_CODES_TRANSPORT`). Held to
   * the same recipient policy. */
  const whatsappCodes = whatsappCodeClientFor(integrationConfig, recipientPolicy)
  const messagingTransport =
    deps.messagingTransport ??
    messagingTransportFor(integrationConfig, unifonic ? { client: unifonic, ledger: messageLedger } : undefined)
  const campaignSender = {
    transport: messagingTransport,
    whatsapp: integrationConfig.whatsappConfigured,
    whatsappRequires: integrationConfig.missing.whatsapp.length ? integrationConfig.missing.whatsapp : WHATSAPP_KEYS,
  }
  const emailSender = deps.emailSender ?? emailSenderFor(integrationConfig, messageLedger)
  const pushTransport = deps.pushTransport ?? pushTransportFor(integrationConfig)

  /* `OTP_TRANSPORT=live` delivers through the providers above — phone codes by
   * Unifonic, email codes and recovery links by SMTP — each only when its own
   * provider is configured. */
  const liveTransport = liveOtpTransport({
    sms: unifonic ? createSmsSender(integrationConfig, unifonic, messageLedger, whatsappCodes) : null,
    email: emailSender,
    integration: integrationConfig,
    auth: loadAuthConfig(),
  })
  /* New-device sign-in alerts (OC-05/T22) ride the same SMTP sender, ledger and
   * per-recipient budget as every other transactional mail. Unconfigured, it
   * refuses and the sign-in is audited as unalerted rather than claiming a
   * mail nobody sent — `integrations/security-alerts.ts`. */
  const securityAlerts =
    deps.securityAlerts ?? emailSecurityAlerts({ email: emailSender, integration: integrationConfig })
  const auth = buildAuth({
    db: deps.db,
    env: deps.env,
    transport: deps.otpTransport,
    liveTransport,
    alerts: securityAlerts,
  })
  app.decorate('auth', auth)

  /* Card payment: `PAYMENT_GATEWAY` is the switch; each workshop's accounts are
   * its own, and the invoice's branch picks one. */
  const cardAccounts: CardAccountDeps = {
    db: deps.db,
    config: integrationConfig,
    appEnv: deps.env.APP_ENV,
    sealer: credentialSealer(auth.config.AUTH_ENCRYPTION_KEY, auth.config.encryptionConfigured),
    fetchImpl: deps.paymentFetch,
  }
  const paymentGateways = deps.paymentGateway ? fixedGateways(deps.paymentGateway) : workshopGateways(cardAccounts)
  assertPaymentGatewayAllowed(paymentGateways, deps.env.APP_ENV)
  const mediaStore = mediaStoreFor(integrationConfig, deps.env.MEDIA_STORAGE_DIR)
  const notifier = createNotifier({ db: deps.db, push: pushTransport }, app.log)
  /* ZATCA Phase 2. Constructed in every deployment; with ZATCA_MODE=off (the
   * default) it signs nothing and every onboarding route answers 503. */
  const zatca = new ZatcaService(integrationConfig, deps.db, app.log, deps.fatooraClient)
  app.addHook('onClose', async () => zatca.close())

  /** Resolves this tenant's access decisions onto the principal — all of them.
   *
   *  Three questions, settled here so that no route has to know any of these
   *  features exist: the tenant's edited permission matrix
   *  (`security/permission-matrix.ts`), how much authority this user's own
   *  grants carry, and whether their role is confined to its branch
   *  (`security/user-access.ts`). Each is a cached, RLS-scoped read per org.
   *
   *  Every one of them degrades to the shipped behaviour on a failed read —
   *  static `PERMS`, no grants, no confinement — rather than to deny-all or
   *  allow-all, so a database blip narrows nobody's product and widens nobody's
   *  authority. The one exception is stated where it lives: under the
   *  `assigned` model, no grants means no access, which is the honest
   *  consequence of a model where silence is denial. */
  /** Refuses a request from an account that has passed its expiry (OC-07).
   *
   *  This is the "enforced on live sessions" half of time-limited accounts.
   *  `auth/service.ts` stops an expired account at login and at every refresh,
   *  which bounds a lapsed account to the lifetime of the access token it was
   *  already holding — up to `ACCESS_TOKEN_TTL_MINUTES`. For an account whose
   *  end date was decided in advance that bound is invisible, because
   *  `signAccessToken` caps the token's own `exp` to the expiry. What is left
   *  is the case an administrator actually cares about: an expiry moved to
   *  *now*, mid-shift, on a session already open. This closes it.
   *
   *  One indexed primary-key read per authenticated request, and deliberately
   *  **not** cached: a cached expiry is an expiry that keeps working after it
   *  was brought forward, which is the one thing this check exists to prevent.
   *  Nor is it caught and degraded the way the three reads below are — a
   *  failed read here propagates as a 500. Degrading to "allow" would make the
   *  check optional in exactly the conditions an attacker would arrange, and
   *  degrading to "deny" would take a whole deployment down over one query;
   *  since every handler downstream needs the same database anyway, failing
   *  loudly costs nothing real and says what happened.
   *
   *  `organizations.status` is deliberately not read here. A suspended
   *  tenant's live access tokens staying valid until they expire is pack Q's
   *  own recorded decision, left open rather than changed in passing by this
   *  task. */
  const assertAccountLive = async (principal: Principal): Promise<void> => {
    const [row] = await withTenant(deps.db, principal, (tx) =>
      tx
        .select({ expiresAt: users.expiresAt })
        .from(users)
        .where(eq(users.id, principal.userId))
        .limit(1),
    )
    /* A deleted account's end date still counts: a customer login the retention
     * engine ended is deleted when a new one is granted, and a token it was
     * holding must not start working again.
     *
     * No row is not this check's business: a token whose user is gone is
     * handled where it always was — `/auth/me` answers "not signed in" and a
     * tenant read returns nothing — and inventing a refusal here would change
     * the behaviour of an unrelated case. */
    if (row && accountExpired(row.expiresAt)) {
      throw accountExpiredError(
        'This account has reached its end date. Ask an administrator to extend it.',
      )
    }
  }

  /** Is the impersonation this request claims still live, and is the operator
   *  behind it still an operator? (OC-07; two reviewer findings on #154.)
   *
   *  The signed `imp_exp` claim closes the window on time with no read at all,
   *  and that is still the common path. It cannot answer two things:
   *
   *   1. **Ended early.** Ending an impersonation marks the row and revokes
   *      the refresh family, but an access token already issued keeps its
   *      signature and its deadline. Without this read, an operator who ends a
   *      session they have become suspicious of leaves whoever holds that token
   *      up to a full access-token lifetime of permitted tenant requests — the
   *      one window a one-click control exists to shut.
   *   2. **The operator themselves revoked.** The actor is reconstructed
   *      entirely from claims, and every other check here reads the *subject*.
   *      So disabling, expiring or deleting the operator's own account left the
   *      subject-owned refresh family rotating happily until the four-hour
   *      deadline.
   *
   *  Both reads run under the operator's own identity rather than the
   *  subject's, because the operator's `users` row is normally in another
   *  organization and the subject's context cannot see it — the same reason
   *  the row snapshots their name. The impersonation row itself is read under
   *  the subject's context, which `p_subject_read` admits.
   *
   *  Two extra reads, on impersonated requests only. Every ordinary request
   *  pays nothing: the whole function is behind `principal.impersonation`. */
  const assertImpersonationLive = async (principal: Principal): Promise<void> => {
    const active = principal.impersonation
    if (!active) return

    const [row] = await withTenant(deps.db, principal, (tx) =>
      tx
        .select({ endedAt: impersonationSessions.endedAt, expiresAt: impersonationSessions.expiresAt })
        .from(impersonationSessions)
        .where(eq(impersonationSessions.id, active.id))
        .limit(1),
    )
    /* A missing row fails closed, unlike the account check above. There the
     * absence is an unrelated case with its own handling; here the row *is*
     * the authority, and a token naming an authority that cannot be found is
     * not one this server would honour. */
    if (!row || row.endedAt || row.expiresAt.getTime() <= Date.now()) {
      throw unauthenticated('That impersonation has ended.')
    }

    const [operator] = await withTenant(
      deps.db,
      { ...principal, userId: active.actorUserId, orgId: active.actorOrgId, role: active.actorRole, scope: 'platform' },
      (tx) =>
        tx
          .select({ status: users.status, expiresAt: users.expiresAt })
          .from(users)
          .where(and(eq(users.id, active.actorUserId), isNull(users.deletedAt)))
          .limit(1),
    )
    if (!operator || operator.status !== 'active' || accountExpired(operator.expiresAt)) {
      throw unauthenticated('The operator account behind this impersonation is no longer active.')
    }
  }

  const withAccessContext = async (principal: Principal): Promise<Principal> => {
    const matrix = await loadPermissionMatrix(deps.db, principal)
    /* The tenant's access policy decides two things that have to be settled
     * before any handler runs: how much authority this user's own grants carry,
     * and whether their role is confined to its branch. Both are resolved here,
     * once, for the same reason the matrix is — so that every
     * `requirePermission` and every RLS transaction downstream is already
     * operating on the answer, and no route has to know the feature exists. */
    const policy = await loadAccessPolicy(deps.db, principal)
    const grants =
      policy.accessModel === 'role' ? {} : await loadUserGrants(deps.db, principal)
    return {
      ...principal,
      /* Narrowed before the matrix is applied: `withTenant` sets `app.scope`
       * from this field, so this is the value row-level security will enforce
       * with for the rest of the request. */
      scope: confineScope(principal.scope, principal.role, policy.branchConfinement, principal.branchId),
      permissionMatrix: applyUserGrants(matrix, principal.role, grants, policy.accessModel),
    }
  }

  /** The routes an account whose password an administrator reset may still
   *  reach (OC-05/T13).
   *
   *  Exactly two, and both are needed for the flag to be escapable:
   *
   *  - **`POST /auth/change-password`** is the way out. Refusing it would lock
   *    the account out permanently, which is a worse outcome than the shared
   *    credential the flag exists to end.
   *  - **`GET /auth/me`** is how the client learns who it is after a reload.
   *    Without it the app cannot render the change-password screen's own
   *    chrome, and the user sees a spinner instead of a form.
   *
   *  `POST /auth/logout` and `POST /auth/refresh` are not listed because they
   *  never reach this hook at all — `isPublicAuthPath` returns before it, so
   *  signing out always works. Everything else is refused: a temporary
   *  password somebody else chose buys the chance to replace it and nothing
   *  more.
   *
   *  Keyed on method **and** path, not path alone: `/auth/me` is a GET that
   *  reads and a PATCH that renames the account, and a credential two people
   *  hold has no business editing a profile. */
  const PASSWORD_CHANGE_ALLOWED = new Set([
    `POST ${API_PREFIX}/auth/change-password`,
    `GET ${API_PREFIX}/auth/me`,
  ])

  app.addHook('onRequest', async (request) => {
    const path = request.url.split('?')[0] ?? ''
    /* The route pattern too, for the one public path with a parameter. */
    if (PUBLIC_PATHS.has(path) || PUBLIC_PATHS.has(request.routeOptions.url ?? '')) return
    if (PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix))) return
    if (isPublicAuthPath(path, API_PREFIX)) {
      /* Public, but a signed-in caller is still recognised: enrolling a second
       * factor is public-listed so an unconfigured deployment can answer 503
       * first, and then needs to know who is enrolling. A bad token here is
       * simply no principal — never a failure of a public route. */
      if (request.headers.authorization) {
        request.principal = await verifier.verify(bearerToken(request.headers.authorization)).catch(() => undefined)
        if (request.principal) request.principal = await withAccessContext(request.principal)
      }
      return
    }
    request.principal = await verifier.verify(bearerToken(request.headers.authorization))
    /* OC-07, before the access context rather than after: an expired account
     * must not have a permission matrix resolved for it, and the refusal must
     * not depend on three cached reads having succeeded first. */
    await assertAccountLive(request.principal)
    await assertImpersonationLive(request.principal)
    request.principal = await withAccessContext(request.principal)

    /* OC-07: no deletes while acting as somebody else — centrally, on the
     * verb, rather than route by route (reviewer finding on #154).
     *
     * The first pass guarded the generic collection router, which left every
     * bespoke `app.delete` reachable: automation rules, per-user access
     * grants, RBAC overrides, branch settings, push tokens, saved cards. A
     * list of those is a list somebody forgets to add the next one to, and the
     * contract promises "records cannot be deleted" without qualification.
     *
     * It deliberately over-reaches in two places rather than under-reach: a
     * couple of routes spell an *edit* as a DELETE (removing a discount code
     * from an estimate, releasing an inventory reservation). Refusing those
     * while impersonating costs support a round trip and protects the
     * invariant; the reverse trade would not. */
    if (request.method === 'DELETE') {
      assertNotImpersonating(request.principal, 'delete')
    }

    /* Authenticated, and confined to replacing the password (OC-05/T13).
     *
     * Here rather than in each route for the reason every other decision in
     * this hook is: a route that had to remember to check would be a route
     * that one day forgot. A distinct error code rather than a plain 403, so
     * the client sends the user to the change-password screen instead of
     * showing "you may not open this page" — see `password_change_required` in
     * the contract's error taxonomy.
     *
     * `GET` is not exempt: the credential is shared, and a shared credential
     * reading the customer list is the disclosure, not the write that might
     * follow it. */
    if (
      request.principal.mustChangePassword &&
      !PASSWORD_CHANGE_ALLOWED.has(`${request.method} ${path}`)
    ) {
      throw new ApiError(
        'password_change_required',
        'Your password was reset by an administrator. Choose a new password before continuing.',
      )
    }
  })

  const aiConfig = deps.aiConfig ?? loadAiConfig()
  const modelClient = deps.modelClient ?? anthropicModelClient(aiConfig.apiKey)
  const automation = new AutomationEngine(deps.db, app.log)
  app.decorate('automation', automation)
  /* Evaluations queued after a response must finish before the pool closes,
   * or they die on a closed connection. Since 0178 the event itself is
   * already durable — the outbox row is committed before the response — so
   * this drain is about latency, not loss: whatever it cannot finish, the
   * recovery tick picks up once its lease expires. Recovery is deliberately
   * not run here: closing is not the moment to start new work. */
  app.addHook('onClose', async () => {
    await automation.drain()
  })

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-request-id', request.id)
    /* AI3: a successful write that is an automation event has its evaluation
     * queued after this response.
     *
     * The outbox row itself is written by the handler, inside the same
     * transaction as the write it describes, and arrives here on
     * `request.automationEvent`. That is what makes the two atomic: a
     * database failure between them rolls back both, so the client is never
     * told 500 for a write that in fact landed. All this hook does for such
     * a request is queue the evaluation, which stays fire-and-forget — a slow
     * rule must not hold the response.
     *
     * A trigger that matched the route without leaving an event behind is a
     * handler that has not been threaded through. Rather than lose the event,
     * it falls back to `emit`, which records in a transaction of its own:
     * durable, but not atomic with the write, and logged so the gap is
     * visible rather than silent. */
    if (reply.statusCode >= 200 && reply.statusCode < 300 && request.principal) {
      const recorded = request.automationEvent
      if (recorded) {
        automation.queue(request.principal, recorded.event, recorded.subjectId, recorded.eventId)
      } else {
        const trigger = triggerFor(request.method, request.routeOptions.url)
        if (trigger && (trigger.status ?? reply.statusCode) === reply.statusCode) {
          let subjectId: string | undefined
          if (trigger.subject === 'param') {
            subjectId = (request.params as { id?: string } | undefined)?.id
          } else if (typeof payload === 'string') {
            try {
              /* Presented rows carry the ULID as `_id`; `id` is often the
               * human code (`EST-0001`). */
              const body = JSON.parse(payload) as { _id?: string; id?: string }
              subjectId = body._id ?? body.id
            } catch {
              subjectId = undefined
            }
          }
          if (subjectId) {
            /* A portal caller (`self`, `external`) always arrives here: the
             * outbox's restrictive policies refuse its context, so its row
             * cannot join its own transaction and this is the designed path,
             * not a gap. Only a staff write reaching here means a handler has
             * not been threaded through, and that is what is worth a warning. */
            if (request.principal.scope !== 'self' && request.principal.scope !== 'external') {
              request.log.warn(
                { event: trigger.event, url: trigger.url },
                'automation outbox: handler did not record in its own transaction; falling back to a separate one',
              )
            }
            await automation.emit(request.principal, trigger.event, subjectId)
          }
        }
      }
    }
    return payload
  })

  /* ── a6-defects/DEF-010 ── */
  /* A superadmin's reads through tenant endpoints are recorded in the audit
   * log of each organization whose rows they returned. Here, on the root
   * instance and before the API context is registered, so every route
   * inherits it. */
  registerPlatformReadAudit(app, deps.db)
  /* ── end ── */

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      /* 4xx from a rule or a permission is expected traffic, not an incident:
       * logged at warn with its detail, never with a stack trace. */
      request.log.warn(
        { code: error.code, field: error.field, detail: error.detail },
        error.message,
      )
      reply.code(error.status)
      return reply.send(error.toBody(request.id))
    }

    /* Matched by name rather than `instanceof`: the contract package carries
     * its own Zod instance, and an `instanceof` check across the two would
     * miss the very errors this branch exists for. */
    /* 400, not 422, and the distinction is the one `docs/api.md` draws: a Zod
     * failure means the body never matched the schema, so no domain rule was
     * ever consulted. Every route that parses a body explicitly answers 400
     * here; this fallback answered 422, so the same malformed request got two
     * different codes depending on whether the route remembered to catch. */
    if (isZodError(error)) {
      const issue = error.issues[0]
      reply.code(400)
      return reply.send({
        error: {
          code: 'bad_request',
          message: issue?.message ?? 'The request failed validation.',
          ...(issue?.path.length ? { field: issue.path.join('.') } : {}),
          requestId: request.id,
        },
      })
    }

    /* Postgres constraint and privilege errors: 409, 422 or 403 (see
     * platform/http/db-errors.ts). Anything else falls through. */
    const dbReply = translateDbError(error)
    if (dbReply) {
      reply.code(dbReply.status)
      return reply.send({ error: { ...dbReply.error, requestId: request.id } })
    }
    /* F-018: Fastify itself raises 4xx errors — an empty or malformed JSON
     * body, an oversized payload, an unsupported media type, the rate
     * limiter's 429. Only 429 used to be honoured; everything else fell
     * through to the 500 branch, so a client's malformed request read as a
     * server fault. Any framework 4xx now passes through with its own status
     * and a code from the shared taxonomy. Framework messages are template
     * text ("Body cannot be empty…"), not stack traces, so they are safe to
     * forward — and useful, because they say what to fix. */
    const statusCode = (error as { statusCode?: number }).statusCode
    if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
      reply.code(statusCode)
      return reply.send({
        error: {
          code: errorCodeForStatus(statusCode),
          message:
            statusCode === 429
              ? 'Too many requests.'
              : (error as { message?: string }).message || 'The request could not be processed.',
          requestId: request.id,
        },
      })
    }

    /* Anything else is ours. The client gets an id, never a driver message or
     * a stack — those name tables, columns and file paths. */
    request.log.error({ err: error }, 'unhandled error')
    reply.code(500)
    return reply.send({
      error: {
        code: 'internal',
        message: 'Something went wrong. Quote the request id when reporting this.',
        requestId: request.id,
      },
    })
  })

  app.setNotFoundHandler((request, reply) => {
    reply.code(404)
    return reply.send({
      error: { code: 'not_found', message: 'No such endpoint.', requestId: request.id },
    })
  })

  registerHealthRoutes(app, { db: deps.db })
  /* Before the prefixed API registration below: the metrics `onResponse` hook
   * lives on the root instance, and the child context only inherits root hooks
   * that exist when it is registered. METRICS_TOKEN comes from the validated
   * environment like every other setting. The same boolean feeds the observability posture read
   * (MVP-26): `enabled` must say what the plugin actually did with the token,
   * not what a second reading of the environment guesses. */
  const metricsToken = deps.env.METRICS_TOKEN
  registerMetrics(app, { token: metricsToken, production: deps.env.NODE_ENV === 'production' })
  /* MVP-26: the honest posture read. `pagingRequires` mirrors emailStatus's
   * rule — the specific missing keys when EMAIL_TRANSPORT=smtp, the full set
   * when the transport is not even selected — so the route, the diagnostics
   * integrations read and the drill all name the same keys. */
  const observabilityDeps = {
    metricsEnabled: Boolean(metricsToken?.trim()),
    pagingTransport: emailSender.name,
    pagingConfigured: emailSender.configured,
    pagingRequires: emailSender.configured
      ? []
      : integrationConfig.missing.email.length > 0
        ? integrationConfig.missing.email
        : EMAIL_KEYS,
  }
  await app.register(
    async (api) => {
      /* First, so every route below sits behind it. */
      registerFeatureGate(api, { db: deps.db }, API_PREFIX)
      /* Beside it, and for the same reason: a hook only covers the routes
       * registered after it. This one refuses a restricted activity
       * (`BUSINESS_ACTIVITIES`) the organization has not had approved — and
       * nothing else, so a workspace works while its registration is read. */
      registerActivityGate(api, { db: deps.db }, API_PREFIX)
      registerAuth(api, auth)
      registerCollectionRoutes(api, { db: deps.db })
      /* A credit note is issued and refunded at one URL whichever document it
       * corrects; one that reverses a debit note is served by the debit-note
       * router's handlers. */
      registerInvoiceRoutes(api, { db: deps.db, notifier, zatca, debitReversal: debitReversalHandlers({ db: deps.db, zatca }) })
      registerZatcaRoutes(api, { db: deps.db, zatca })
      registerDebitNoteRoutes(api, { db: deps.db, zatca })
      registerDebitReversalRoutes(api, { db: deps.db, zatca })
      registerFinanceReportRoutes(api, { db: deps.db, env: deps.env })
      registerLedgerReportRoutes(api, { db: deps.db })
      registerFinanceStatementRoutes(api, { db: deps.db })
      /* -- MVP-27: open a pilot's books (base chart + one opening entry) -- */
      registerOpeningBalanceRoutes(api, { db: deps.db })
      /* -- end MVP-27 -- */
      registerAccountingSettingsRoutes(api, { db: deps.db })
      registerLedgerRoutes(api, { db: deps.db })
      registerYearEndCloseRoutes(api, { db: deps.db })
      registerAccountingPaymentRoutes(api, { db: deps.db })
      registerBudgetRoutes(api, { db: deps.db })
      registerSalesTargetRoutes(api, { db: deps.db })
      registerBiReportRoutes(api, { db: deps.db })
      registerCrmReportRoutes(api, { db: deps.db })
      registerHrReportRoutes(api, { db: deps.db })
      registerAiReportRoutes(api, { db: deps.db })
      registerSupportReportRoutes(api, { db: deps.db })
      registerComplianceReportRoutes(api, { db: deps.db })
      registerOrganizationRoutes(api, { db: deps.db, env: deps.env })
      registerSecurityRoutes(api, { db: deps.db, authConfig: auth.config })
      registerSubscriptionRoutes(api, { db: deps.db })
      registerOrgDecisionsRoutes(api, { db: deps.db })
      /* Administration (BLK-013 wave 2, pack AH). */
      registerOrgAdminRoutes(api, { db: deps.db, env: deps.env })
      registerPortalRoutes(api, { db: deps.db, notifier })
      registerReviewRoutes(api, { db: deps.db })
      registerCampaignRoutes(api, { db: deps.db, sender: campaignSender })
      registerEstimateRoutes(api, { db: deps.db })
      registerApprovalLinkRoutes(api, {
        db: deps.db,
        publicUrlBase: deps.env.APPROVAL_LINK_URL_BASE,
        messaging: messagingTransport,
      })
      /* ── Brief 4: shareable vehicle service history ── */
      registerVehicleHistoryShareRoutes(api, {
        db: deps.db,
        historyUrlBase: deps.env.VEHICLE_HISTORY_URL_BASE,
      })
      registerPublicVehicleHistoryRoutes(api, { db: deps.db, env: deps.env })
      /* ── end Brief 4 ── */
      registerWorkshopRoutes(api, { db: deps.db, notifier, messaging: messagingTransport })
      registerJobWorkLineRoutes(api, { db: deps.db })
      registerJobNoteRoutes(api, { db: deps.db })
      registerRepairGuideRoutes(api, { db: deps.db })
      registerQcResultRoutes(api, { db: deps.db })
      /* CC-03: accept, reject or ask for a change on an assigned job. */
      registerJobAssignmentRoutes(api, { db: deps.db, notifier })
      /* FIX-009: each job card's total, for the list, by the caller's grants. */
      registerJobTotalsRoutes(api, { db: deps.db })

      /* ── CC-02: expected duration and the comeback link ── */
      registerExpectedDurationRoutes(api, { db: deps.db })
      /* ── end CC-02 ── */
      registerInspectionRoutes(api, { db: deps.db, mediaStore })
      /* D-DiagnosticReport: records written against the job card the report is about. */
      registerDiagnosticsRoutes(api, { db: deps.db })
      registerDeliveryRoutes(api, { db: deps.db, mediaStore })
      /* MM-09: the gate pass — issued at the desk, spent at the barrier. */
      registerGatePassRoutes(api, { db: deps.db })
      registerWorkshopFloorRoutes(api, { db: deps.db })
      /* GL-07: customer part warranties, part photos and supplier/OEM claims. */
      registerPartWarrantyRoutes(api, { db: deps.db, mediaStore })
      registerCannedJobRoutes(api, { db: deps.db })
      registerHistoryRoutes(api, { db: deps.db })
      registerAuditLogRoutes(api, { db: deps.db })
      registerApprovalRoutes(api, { db: deps.db })
      registerWorkshopReportRoutes(api, { db: deps.db, env: deps.env })
      registerTechnicianLeaderboardRoutes(api, { db: deps.db })
      registerTechnicianKpiRoutes(api, { db: deps.db })
      registerTechnicianSkillsRoutes(api, { db: deps.db })
      registerDeclinedJobsReportRoutes(api, { db: deps.db, env: deps.env })
      registerObdRoutes(api, {
        db: deps.db,
        bridge: obdBridge,
        messaging: messagingTransport,
        push: pushTransport,
        config: integrationConfig,
        extraStatuses: () => [
          paymentsStatus(integrationConfig, paymentGateways),
          emailStatus(integrationConfig, emailSender),
          storageStatus(integrationConfig, mediaStore),
          partsCatalogStatus(partsCatalog),
          vinServiceStatus(integrationConfig, vinService),
        ],
      })
      registerPaymentRoutes(api, { db: deps.db, gateways: paymentGateways, currency: integrationConfig.PAYMENT_CURRENCY })
      // ── Workshop Flow · finance ──
      registerDailyCloseRoutes(api, { db: deps.db })
      const messagingDeps = { db: deps.db, config: integrationConfig, ledger: messageLedger, email: emailSender }
      registerMessagingRoutes(api, messagingDeps)
      /* Webhooks in their own encapsulated scope: the raw-body parser they
       * need for signature checks must not replace the JSON parser anywhere
       * else. */
      await api.register(async (hooks) => {
        captureRawBody(hooks)
        registerPaymentWebhooks(hooks, { db: deps.db, gateways: paymentGateways, currency: integrationConfig.PAYMENT_CURRENCY })
        registerMessagingWebhooks(hooks, messagingDeps)
      })
      registerEstimateOtpRoutes(api, { db: deps.db, notifier })
      /* Passkey, PIN and staff-on-behalf signatures — beside the OTP, never
       * instead of it (owner request 2026-12-05). */
      registerEstimateSigningRoutes(api, { db: deps.db, notifier })
      registerInventoryRoutes(api, { db: deps.db, notifier })
      registerPartRequestRoutes(api, { db: deps.db, notifier })
      registerCrmRoutes(api, { db: deps.db, messaging: messagingTransport })
      /* ── V5-SEG: saved customer segments ── */
      registerCustomerSegmentRoutes(api, { db: deps.db })
      registerBankRoutes(api, { db: deps.db })
      registerFleetRoutes(api, { db: deps.db })
      registerFleetAccountRoutes(api, { db: deps.db })
      registerInboxRoutes(api, { db: deps.db })
      registerFleetPortalRoutes(api, { db: deps.db, notifier, mediaStore })
      registerInsuranceClaimRoutes(api, { db: deps.db })
      /* ── NS7 insurance cases ── */
      registerInsuranceCaseRoutes(api, { db: deps.db })
      /* ── end NS7 ── */
      /* ── repair authorization workspace ── */
      registerRepairCaseRoutes(api, { db: deps.db, mediaStore })
      /* ── end repair authorization ── */
      registerPayrollRoutes(api, { db: deps.db })
      registerEmployeeCostRoutes(api, { db: deps.db })
      registerCommissionRoutes(api, { db: deps.db })
      registerExpenseRoutes(api, { db: deps.db })
      registerEquipmentWarrantyRoutes(api, { db: deps.db })
      registerLeaveRoutes(api, { db: deps.db })
      registerProcurementRoutes(api, { db: deps.db })
      registerPartsNetworkRoutes(api, { db: deps.db })
      registerReorderRoutes(api, { db: deps.db })
      registerProcurementReportRoutes(api, { db: deps.db })
      registerPredictiveRoutes(api, { db: deps.db })
      registerDashboardWidgetRoutes(api, { db: deps.db })
      registerPushRoutes(api, { db: deps.db, push: pushTransport })
      registerAiRoutes(api, { db: deps.db, config: aiConfig, model: modelClient, automation, root: app })
      registerProductReportRoutes(api, { db: deps.db })
      /* ── BLK-013 pack S: accounts payable & refunds ── */
      registerPayablesRoutes(api, { db: deps.db })
      /* ── end pack S ── */
      /* The ledger behind a document — a customer invoice's or a supplier
       * bill's journal items, with the lines that make them up. */
      registerJournalItemsRoutes(api, { db: deps.db })
      /* ── finance F2-09: aging and the partner ledger ── */
      registerReceivablesRoutes(api, { db: deps.db })
      /* ── end F2-09 ── */
      registerPublicRoutes(api, { db: deps.db, env: deps.env })
      /* CAP-WEBSITE: the staff side of the public intake — read it, and
       * promote a triaged lead into the CRM pipeline. */
      registerPublicLeadRoutes(api, { db: deps.db })
      // ── BLK-013 wave 2 · pack AH1 ──
      registerCustomerAppRoutes(api, {
        db: deps.db,
        tokeniser: deps.paymentTokeniser ?? paymentTokeniserFor(integrationConfig),
        config: integrationConfig,
      })
      registerCustomerWorkRoutes(api, { db: deps.db })
      registerCustomerBookingRoutes(api, { db: deps.db, env: deps.env })
      registerCustomerPaymentRoutes(api, {
        db: deps.db,
        gateways: paymentGateways,
        currency: integrationConfig.PAYMENT_CURRENCY,
      })
      registerBackupDrillRoutes(api, { db: deps.db })
      /* MVP-26: process-state read; no db dependency on purpose (see the
       * route header). */
      registerObservabilityRoutes(api, observabilityDeps)
      // ── Workshop Flow · settings & HR ──
      registerSystemStatusRoutes(api, { db: deps.db })
      registerDataImportRoutes(api, { db: deps.db })
      registerCustomerNotificationPreferenceRoutes(api, { db: deps.db })
      /* ── OC-03: PDPL consent register, data-subject requests, erasure ── */
      registerPdplRoutes(api, { db: deps.db })
      // ── BLK-013 wave 2 · pack AG ──
      registerLoyaltyRoutes(api, { db: deps.db })
      registerReferralRoutes(api, { db: deps.db })
      registerPromotionRoutes(api, { db: deps.db })
      registerMarketingAutomationRoutes(api, { db: deps.db, messaging: messagingTransport, config: integrationConfig })
      registerAppointmentReminderRoutes(api, { db: deps.db, messaging: messagingTransport, config: integrationConfig })
      /* ── km-based service reminders (Brief 3) ── */
      registerServiceReminderRoutes(api, {
        db: deps.db,
        messaging: messagingTransport,
        config: integrationConfig,
        notifier,
      })
      /* ── MM-10: recurring appointments ── */
      registerAppointmentSeriesRoutes(api, { db: deps.db })
      registerAppointmentListRoutes(api, { db: deps.db })
      registerChatRoutes(api, { db: deps.db })
      // ── BLK-013 wave 2 · pack AD ──
      registerVinRoutes(api, { db: deps.db, vinService })
      registerTowingRoutes(api, { db: deps.db })
      registerCustomerRegisterRoutes(api, {
        db: deps.db,
        messaging: messagingTransport,
        config: integrationConfig,
        notifier,
      })
      registerCustomerNoteRoutes(api, { db: deps.db })
      registerVehicleRegisterRoutes(api, { db: deps.db, notifier })
      registerVehicleTransferRoutes(api, { db: deps.db })
      registerVehicleHealthRoutes(api, { db: deps.db })
      /* ── MM-03: maintenance schedules and service-due reminders ── */
      registerMaintenanceScheduleRoutes(api, { db: deps.db, notifier })
      /* ── MM-02: a vehicle's papers, and the alerts raised from them ── */
      registerDocumentExpiryRoutes(api, { db: deps.db, notifier, messaging: messagingTransport })
      /* ── GV-02: vehicle and driver document verification ── */
      registerDocumentVerificationRoutes(api, { db: deps.db })
      /* ── V5-03: the Integration Center — one status model for every
       * integration. Reads the same config, gateway and transport the rest of
       * the app already uses; it reports on them and changes nothing. */
      registerIntegrationCenterRoutes(api, {
        db: deps.db,
        config: integrationConfig,
        authConfig: auth.config,
        messaging: messagingTransport,
      })
      registerCardAccountRoutes(api, cardAccounts)
      /* ── TecDoc parts catalogue: the port's boundary, the lookup log and a
       * part's catalogue references. The workshop's credentials live in the
       * Center (key `tecdoc`); no live adapter ships. */
      registerPartsCatalogRoutes(api, { db: deps.db, catalog: partsCatalog, config: integrationConfig })
      registerEstimateVideoRoutes(api, { db: deps.db, mediaStore })
      registerDiagnosticsHubRoutes(api, { db: deps.db, bridge: obdBridge, config: integrationConfig })
      registerOemSubscriptionRoutes(api, { db: deps.db })
      // ── BLK-013 wave 2 · pack AH2 ──
      registerDocumentTemplateRoutes(api)
      registerDocumentRoutes(api, {
        db: deps.db,
        documentStore: createLocalDocumentStore(deps.env.DOCUMENT_STORAGE_DIR),
      })
      /* ── V5-02: brand identity and the branded document engine ── */
      const brandDocumentStore = createLocalDocumentStore(deps.env.DOCUMENT_STORAGE_DIR)
      registerBrandProfileRoutes(api, { db: deps.db })
      registerBrandedDocumentRoutes(api, { db: deps.db, documentStore: brandDocumentStore, email: emailSender, env: deps.env })
      /* ── end V5-02 ── */
      registerFranchiseRoutes(api, { db: deps.db })
      registerWorkshopToolRoutes(api, { db: deps.db })
      // ── BLK-013 wave 2 · pack AC ──
      registerWorkshopOpsRoutes(api, {
        db: deps.db,
        mediaStore,
        vision: deps.visionScorer ?? visionScorerFor(integrationConfig),
        config: integrationConfig,
      })
      // ── MVP-12 · Quality Control (F-045) ──
      registerQualityControlRoutes(api, { db: deps.db })
      /* ── BLK-013 pack P: settings ── */
      registerOrgSettingsRoutes(api, { db: deps.db })
      /* ── end pack P ── */
      /* ── CAP-PLATFORM: the branch create the generic router cannot own ── */
      registerBranchRoutes(api, { db: deps.db })
      /* ── end CAP-PLATFORM ── */
      /* ── BLK-013 pack Q: platform administration ── */
      registerPlatformRoutes(api, { db: deps.db })
      /* ── end pack Q ── */
      /* ── OC-07: support impersonation and time-limited accounts ── */
      registerImpersonationRoutes(api, {
        db: deps.db,
        service: auth.service,
        config: auth.config,
        production: auth.production,
      })
      /* ── end OC-07 ── */
      /* ── BLK-013 pack R: call center ── */
      registerCallCenterRoutes(api, { db: deps.db })
      /* ── end pack R ── */
      /* ── BLK-013 pack T: time & attendance ── */
      registerTimeClockRoutes(api, { db: deps.db, webauthn: auth.webauthn })
      registerTechnicianProfileRoutes(api, { db: deps.db })
      /* ── end pack T ── */
      /* ── F-226: per-user language/theme following the account ── */
      registerUserPreferencesRoutes(api, { db: deps.db })
      /* ── CC-01: per-job timer with pause reasons ── */
      registerJobTimerRoutes(api, { db: deps.db, messaging: messagingTransport })
      /* ── end CC-01 ── */
      /* ── BLK-013 pack U: staff scheduling & reviews ── */
      registerPerformanceReviewRoutes(api, { db: deps.db })
      registerRotationRoutes(api, { db: deps.db })
      registerCertificationRoutes(api, {
        db: deps.db,
        documentStore: createLocalDocumentStore(deps.env.DOCUMENT_STORAGE_DIR),
      })
      registerTrainingSessionRoutes(api, { db: deps.db })
      /* ── end pack U ── */
      /* ── RBAC matrix (admin) ── */
      registerRbacMatrixRoutes(api, { db: deps.db })
      registerAccessPolicyRoutes(api, { db: deps.db })
      registerFeatureFlagRoutes(api, { db: deps.db })
      /* ── end RBAC matrix ── */
      /* ── V5-01: business registration and verification states ── */
      registerRegistrationRoutes(api, { db: deps.db, crClaimPolicy: deps.env.CR_CLAIM_POLICY })
      /* ── end V5-01 ── */
      registerPublicApprovalRoutes(api, { db: deps.db, mediaStore })
      registerPublicWaitingRoomRoutes(api, { db: deps.db })
      /* ── V5-04: data retention ── */
      registerRetentionRoutes(api, { db: deps.db, mediaStore })
      /* ── OC-03: consent and data-subject erasure ── */
      registerErasureRequestRoutes(api, { db: deps.db, mediaStore })
      /* ── MM-05: per-vehicle cost of ownership ── */
      registerVehicleCostRoutes(api, { db: deps.db })
      /* ── MM-04: fuel log writes and reconciliation ── */
      registerFuelLogRoutes(api, { db: deps.db })
    },
    { prefix: '/api/v1' },
  )

  /* Customer-approval link reminders. Started only when the transport can
   *  actually deliver an informational message: the unconfigured default has
   *  no `notify`, and skipping the schedule is the honest response to that —
   *  a worker that logged "reminder sent" for a message no provider carried
   *  would be worse than no worker. The handle is closed on shutdown so a
   *  graceful exit does not leave an interval running. */
  if (typeof auth.transport.notify === 'function') {
    const reminders: ApprovalReminderScheduler = startApprovalReminderScheduler({
      db: deps.db,
      transport: auth.transport,
      log: app.log,
      publicUrlBase: deps.env.APPROVAL_LINK_URL_BASE,
    })
    app.addHook('onClose', async () => {
      reminders.stop()
    })
  }

  /* Data retention (V5-04). Started unconditionally, unlike the reminder
   *  worker above: that one needs a message transport it may not have, while
   *  this one needs only this database and the media store. It erases nothing for a
   *  tenant that has set no policy — discovery visits only tenants with a
   *  policy row, and a policy acts only once it carries a period, is enabled
   *  and has counsel's confirmation recorded. The handle is closed on
   *  shutdown so a graceful exit does not leave a worker anonymising rows. */
  const retention: RetentionScheduler = startRetentionScheduler({ db: deps.db, log: app.log, mediaStore })
  app.addHook('onClose', async () => {
    retention.stop()
  })

  /* The expiry sweep (MM-02). Started unconditionally, like the retention
   * worker above: it only reads and writes this database. The tick is hourly
   * and each tenant is swept at most once a day — the `last_swept_on` column
   * says which tenants have already been swept today, and the unique index on
   * `expiry_alerts` makes a second sweep of the same tenant raise nothing.
   * The handle is closed on shutdown so a graceful exit does not leave an
   * interval running. */
  const expiry: ExpiryScheduler = startExpiryScheduler({ db: deps.db, log: app.log, notifier })
  app.addHook('onClose', async () => {
    expiry.stop()
  })

  /* Stuck-job escalation (MVP fix list item 8). Started unconditionally like
   * the expiry sweep: it only reads and writes this database and files inbox
   * rows. Every five minutes, under its lease, it marks each job card that has
   * stayed at one stage past the garage's threshold and tells managers once
   * per stay (`jobs/stuck-jobs.ts`). */
  const stuckJobs: StuckJobScheduler = startStuckJobScheduler({ db: deps.db, log: app.log, notifier })
  app.addHook('onClose', async () => {
    stuckJobs.stop()
  })

  /* Campaigns whose time has come (BOARD-030). Started unconditionally: a
   * campaign due while messaging is not configured is marked as not sent, and
   * says why, instead of waiting without a word. */
  const campaignSends = startCampaignScheduler({ db: deps.db, log: app.log, sender: campaignSender })
  app.addHook('onClose', async () => {
    campaignSends.stop()
  })

  /* ZATCA documents a restart left unsent (`jobs/zatca-drain.ts`). Started
   * only when ZATCA is configured; null otherwise. The service is closed
   * first, so a pass in flight ends after the submission it is on. */
  const zatcaDrain = startZatcaDrainScheduler({ db: deps.db, zatca, log: app.log }, deps.zatcaDrainTiming)
  app.addHook('onClose', async () => {
    zatca.close()
    await zatcaDrain?.stop()
  })

  /* ZATCA time-limit and certificate warnings (`jobs/zatca-warnings.ts`).
   * Started whenever the mode is on, even with a setting missing: that is when
   * nothing is sending the documents that wait. */
  if (integrationConfig.ZATCA_MODE !== 'off') {
    const zatcaWarnings = startZatcaWarningScheduler({ db: deps.db, log: app.log, notifier })
    app.addHook('onClose', async () => zatcaWarnings.stop())
  }

  /* Card checkouts nobody came back from (`jobs/card-payments.ts`). Not
   * started without a real gateway to re-read them from. */
  if (paymentGateways.name !== 'unconfigured' && paymentGateways.name !== 'mock') {
    const cardReconcile = startCardReconcileScheduler({
      db: deps.db,
      gateways: paymentGateways,
      ledger: ledgerFor(null),
      log: app.log,
    })
    app.addHook('onClose', async () => {
      cardReconcile.stop()
    })
  }

  /* The automation outbox recovery tick (AI3 durability, 0178). Started
   * unconditionally like the retention and expiry workers: it only reads and
   * writes this database. No job lease (`jobs/lease.ts`) because the claim
   * itself is `FOR UPDATE SKIP LOCKED` with a committed `claimed_until` — two
   * replicas take disjoint rows, and a process that dies mid-evaluation
   * leaves only an expiring lease for the next tick to take over. A first
   * pass runs shortly after boot, so a restart recovers what the previous
   * process dropped without waiting a whole interval. Redelivery cannot act
   * twice: the unique `(event_id, rule_id)` index on `automation_runs` is the
   * refusal. One failure does not stop the tick; the next one runs anyway. */
  const recoverOutbox = (): void => {
    void automation
      .recoverPending()
      .catch((error: unknown) => app.log.error({ err: error }, 'automation outbox recovery tick failed'))
  }
  const outboxFirstPass = setTimeout(recoverOutbox, OUTBOX_RECOVERY_FIRST_PASS_MS)
  const outboxRecovery = setInterval(recoverOutbox, OUTBOX_RECOVERY_INTERVAL_MS)
  outboxFirstPass.unref?.()
  outboxRecovery.unref?.()
  app.addHook('onClose', async () => {
    clearTimeout(outboxFirstPass)
    clearInterval(outboxRecovery)
  })

  return app
}
