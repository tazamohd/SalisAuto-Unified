/** Notifications and messaging: in-app notifications, push devices and
 *  preferences, portal messages, customer notifications, chat and message
 *  deliveries. */
import { boolean, check, index, pgTable, text, timestamp, uniqueIndex, varchar,
  foreignKey,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'
import { jobCards } from './jobs'
import { customers } from './customers-vehicles'
import { users } from './tenancy'
import { customerFeedback } from './crm'

/** Notifications (BLK-004) — a per-tenant feed of job, appointment, invoice
 *  and stock alerts a staff member can view, mark read and dismiss.
 *  `NotificationCenter.tsx` rendered an honest GAP state because this
 *  collection did not exist; this is it. Writable through the generic
 *  router — same shape as `equipment_warranties`: a flat directory with no
 *  lines, no derived money and one lifecycle move (unread -> read).
 *  `readAt` is never accepted as raw input, only derived server-side from a
 *  `read` boolean on the write (`writers.ts`), the same discipline
 *  `equipment_warranties.claimedAt` uses — so a read timestamp always
 *  reflects when the row was actually marked read, and clears if it is ever
 *  marked unread again. */
export const notifications = pgTable(
  'notifications',
  {
    ...tenant,
    /** `job` · `appointment` · `invoice` · `stock` · `system`. */
    category: varchar('category', { length: 16 }).notNull().default('system'),
    /** `info` · `warning` · `critical`. */
    severity: varchar('severity', { length: 16 }).notNull().default('info'),
    title: varchar('title', { length: 200 }).notNull(),
    message: text('message').notNull(),
    /** A loose reference to the source record (a job code, an invoice
     *  number, a part SKU) — not a foreign key, since a notification can
     *  point at any table in the system. Null when there is nothing to
     *  link to. */
    link: varchar('link', { length: 300 }),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => ({
    byOrg: index('notifications_org_idx').on(t.orgId, t.branchId, t.readAt),
    byCreated: index('notifications_org_created_idx').on(t.orgId, t.createdAt),
  }),
)

/** Device tokens (MB2) — the push address of one user's phone.
 *
 *  **Own-scope, for every role.** `drizzle/0071` narrows both tables below to
 *  `user_id = app_user()` with no platform or owner exception: a push token is
 *  a way to put text on one person's lock screen, and nobody else needs to
 *  read it. The dispatcher (`src/notifications/notify.ts`) reads a recipient's tokens
 *  *as that recipient*, never with a wider principal.
 *
 *  The token is stored as given because it is what the provider needs to
 *  deliver; it is an address, not a credential — sending to it still takes the
 *  server's FCM/APNs key. It is never echoed in a response. */
export const deviceTokens = pgTable(
  'device_tokens',
  {
    ...tenant,
    /* The reference is the composite `(org_id, user_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    /** `ios` · `android`. */
    platform: varchar('platform', { length: 16 }).notNull(),
    /** `apns` · `fcm` — derived from the platform, never accepted. */
    provider: varchar('provider', { length: 16 }).notNull(),
    token: text('token').notNull(),
    /** `ar` · `en` — which template the payload is written in. */
    locale: varchar('locale', { length: 8 }).notNull().default('ar'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose device receives pushes.
     *  A single-column key until `0189`. */
    user: foreignKey({
      name: 'device_tokens_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
    /** One row per device per tenant — a handed-over phone is claimed by its
     *  new user, not duplicated (`drizzle/0071`, `r_user`). */
    orgToken: uniqueIndex('device_tokens_org_token_idx').on(t.orgId, t.token),
    byUser: index('device_tokens_user_idx').on(t.orgId, t.userId),
  }),
)

/** Push preference per user per notification category (MB2). A category with
 *  no row pushes; a row with `push = false` is the opt-out. The inbox row is
 *  written regardless — this governs the push only. Own-scope, as above. */
export const notificationPreferences = pgTable(
  'notification_preferences',
  {
    ...tenant,
    /* The reference is the composite `(org_id, user_id)` key in the table
     *  config below: a single-column `.references()` cannot carry the tenant
     *  column, and declaring both would re-assert the shape `0189` removed. */
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    category: varchar('category', { length: 16 }).notNull(),
    push: boolean('push').notNull().default(true),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose notification preferences.
     *  A single-column key until `0189`. */
    user: foreignKey({
      name: 'notification_preferences_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
    userCategory: uniqueIndex('notification_preferences_user_category_idx').on(t.orgId, t.userId, t.category),
  }),
)

/** Each portal person's self-editable contact preferences (0032): the one
 *  row a customer, technician or supplier login may change about how the
 *  workshop reaches them. Narrowed to `user_id = app_user()` under every
 *  portal scope by `r_self` / `r_own` / `r_external`. A customer's phone is not
 *  here — it lives on their `customers` row, which is the number the workshop
 *  actually calls — so `phone` is used by the other portal personas, whose
 *  records carry no phone of their own. */
export const portalContactPrefs = pgTable(
  'portal_contact_prefs',
  {
    ...tenant,
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    phone: varchar('phone', { length: 32 }),
    /** `ar` · `en`, or null for "not stated". */
    preferredLanguage: varchar('preferred_language', { length: 2 }),
    notifySms: boolean('notify_sms').notNull().default(false),
    notifyEmail: boolean('notify_email').notNull().default(false),
    notifyWhatsapp: boolean('notify_whatsapp').notNull().default(false),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose contact preferences.
     *  A single-column key until `0189`. */
    user: foreignKey({
      name: 'portal_contact_prefs_user_fk',
      columns: [t.orgId, t.userId],
      foreignColumns: [users.orgId, users.id],
    }).onDelete('restrict'),
    userPerOrg: uniqueIndex('portal_contact_prefs_org_user_idx').on(t.orgId, t.userId),
  }),
)

/** A customer <-> workshop message thread (0032), optionally about one of the
 *  customer's reviews (`customer_feedback`) or job cards. `customer_id` is
 *  stamped from the principal on a customer's message and from the review or
 *  job on a staff reply — never read from a request body — and `r_self`
 *  narrows every read and write to `customer_id = app_customer()`. */
export const portalMessages = pgTable(
  'portal_messages',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    feedbackId: varchar('feedback_id', { length: ULID_LENGTH }),
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    /** `customer` · `staff`. */
    authorKind: varchar('author_kind', { length: 16 }).notNull(),
    authorUserId: varchar('author_user_id', { length: ULID_LENGTH }).notNull(),
    authorName: varchar('author_name', { length: 200 }).notNull(),
    body: text('body').notNull(),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `feedback_id`. */
    feedback: foreignKey({
      name: 'portal_messages_feedback_fk',
      columns: [t.orgId, t.feedbackId],
      foreignColumns: [customerFeedback.orgId, customerFeedback.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): who the message is to and from.
     *  A single-column key until `0189`. */
    customer: foreignKey({
      name: 'portal_messages_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    /** ADR-009 Tier 2 (`drizzle/0189`): which job the message concerns.
     *  A single-column key until `0189`. */
    jobCard: foreignKey({
      name: 'portal_messages_job_card_fk',
      columns: [t.orgId, t.jobCardId],
      foreignColumns: [jobCards.orgId, jobCards.id],
    }).onDelete('restrict'),
    byCustomer: index('portal_messages_customer_idx').on(t.orgId, t.customerId, t.createdAt),
    byFeedback: index('portal_messages_feedback_idx').on(t.orgId, t.feedbackId),
  }),
)

/** One outbound SMS / WhatsApp / email, from reservation to delivery report.
 *
 *  Doubles as the per-number rate limiter: the count of rows for a recipient
 *  in the last hour is the budget check. The number itself is not stored —
 *  `recipient_hash` is a SHA-256 of the normalised address, enough to count
 *  and to match a delivery report, and `recipient_masked` is what a human
 *  reading the table sees.
 *
 *  Not tenant-owned, like `otp_challenges`: a sign-in code goes out before
 *  there is a tenant, so the table carries no tenant column at all. A
 *  campaign's messages are attributed through `campaign_id`, which is only
 *  ever read after the campaign itself was resolved under RLS.
 *
 *  **That last sentence is an invariant this table cannot enforce.** With no
 *  org_id there is no policy to fall back on, and `scripts/migrate.ts` grants
 *  the application role blanket SELECT, so a query keyed on `campaign_id`,
 *  `recipient_masked` or `purpose` that has *not* already resolved the campaign
 *  under RLS reads every tenant's rows and the database will not object. The
 *  campaign lookup is the fence — see `GET /crm/campaigns/:id/deliveries` in
 *  `routes/messaging.ts`, which does it in that order on purpose. Note also
 *  that a campaign row's tenant *is* known when the row is written
 *  (`integrations/messaging.ts` passes the caller's `campaignId`), so the
 *  "before there is a tenant" reasoning above covers the sign-in and receipt
 *  rows, not these. */
export const messageDeliveries = pgTable(
  'message_deliveries',
  {
    id: varchar('id', { length: ULID_LENGTH }).primaryKey(),
    /** `sms` · `whatsapp` · `email`. */
    channel: varchar('channel', { length: 12 }).notNull(),
    /** `otp` · `approval` · `campaign` · `invite` · `reset` · `receipt`. */
    purpose: varchar('purpose', { length: 24 }).notNull(),
    recipientHash: varchar('recipient_hash', { length: 64 }).notNull(),
    recipientMasked: varchar('recipient_masked', { length: 64 }).notNull(),
    provider: varchar('provider', { length: 24 }).notNull(),
    providerMessageId: varchar('provider_message_id', { length: 120 }),
    /** `queued` · `sent` · `delivered` · `failed`. */
    status: varchar('status', { length: 16 }).notNull().default('queued'),
    campaignId: varchar('campaign_id', { length: ULID_LENGTH }),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  },
  (t) => ({
    byRecipient: index('message_deliveries_recipient_idx').on(t.recipientHash, t.createdAt),
    byProviderId: uniqueIndex('message_deliveries_provider_msg_idx').on(t.provider, t.providerMessageId),
  }),
)

/** The customer's in-app inbox — separate from the staff `notifications` feed
 *  (see `drizzle/0045_customer_app.sql` for why). `r_self` narrows a customer
 *  to their own rows. Push is not implemented; the seam is
 *  `src/notifications/customer-inbox.ts`. */
export const customerNotifications = pgTable(
  'customer_notifications',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    /** `service` · `estimate` · `invoice` · `appointment` · `message`. */
    category: varchar('category', { length: 16 }).notNull().default('message'),
    title: varchar('title', { length: 200 }).notNull(),
    body: text('body').notNull(),
    link: varchar('link', { length: 300 }),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => ({
    inbox: index('customer_notifications_inbox_idx').on(t.orgId, t.customerId, t.readAt, t.createdAt),
  }),
)

/** What a customer may be told, and how (MM-08). One row per customer ×
 * channel × event; the row is the preference, and its absence means the
 * event's default — which is on for everything except marketing.
 *
 *  **Marketing cannot be enabled here without a consent grant.** The
 *  `customer_notification_preferences_guard` trigger in
 *  `drizzle/0088_customer_notification_preferences.sql` refuses any INSERT or
 *  UPDATE that makes a marketing row `enabled` unless the newest
 *  `marketing_consent_records` row for that customer and channel is a grant, so
 *  the opt-in and its evidence are written in one transaction and neither can
 *  exist alone. `r_self` narrows a customer to their own rows. */
export const customerNotificationPreferences = pgTable(
  'customer_notification_preferences',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    /** `email` · `sms` · `whatsapp`. */
    channel: varchar('channel', { length: 16 }).notNull(),
    /** `service` · `estimate` · `invoice` · `appointment` · `message` ·
     *  `marketing` — the customer inbox's categories plus marketing. */
    event: varchar('event', { length: 24 }).notNull(),
    enabled: boolean('enabled').notNull(),
  },
  (t) => ({
    /** ADR-009 Tier 2 (`drizzle/0189`): whose contact preferences.
     *  A single-column key until `0189`. */
    customer: foreignKey({
      name: 'customer_notification_preferences_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    scope: uniqueIndex('customer_notification_preferences_scope_idx').on(
      t.orgId,
      t.customerId,
      t.channel,
      t.event,
    ),
    byChannelEvent: index('customer_notification_preferences_org_idx').on(t.orgId, t.channel, t.event, t.enabled),
  }),
)

export const chatThreads = pgTable(
  'chat_threads',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    subject: varchar('subject', { length: 200 }).notNull(),
    /** `open` · `closed`. */
    status: varchar('status', { length: 16 }).notNull().default('open'),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('chat_threads_org_id_key').on(t.orgId, t.id),
    /** ADR-009 Tier 2 (`drizzle/0189`): whose conversation the portal shows.
     *  A single-column key until `0189`. */
    customer: foreignKey({
      name: 'chat_threads_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'), byOrg: index('chat_threads_org_idx').on(t.orgId, t.status, t.lastMessageAt) }),
)

/** One chat message. Append-only; the author is the authenticated principal
 *  that posted it and the timestamp is the server's. */
export const chatMessages = pgTable(
  'chat_messages',
  {
    ...tenant,
    threadId: varchar('thread_id', { length: ULID_LENGTH }).notNull(),
    authorUserId: varchar('author_user_id', { length: ULID_LENGTH }).notNull(),
    authorName: varchar('author_name', { length: 200 }).notNull(),
    authorRole: varchar('author_role', { length: 24 }).notNull(),
    body: text('body').notNull(),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `thread_id`. */
    thread: foreignKey({
      name: 'chat_messages_thread_fk',
      columns: [t.orgId, t.threadId],
      foreignColumns: [chatThreads.orgId, chatThreads.id],
    }).onDelete('restrict'), byThread: index('chat_messages_thread_idx').on(t.orgId, t.threadId, t.createdAt) }),
)

/** Who holds a chat or portal conversation, and how far a portal one was
 *  closed (`drizzle/0231`). No row until somebody replies, takes it over or
 *  closes it. Closed means no customer message is newer than `closedThrough`,
 *  so a new one reopens it; a chat keeps `chatThreads.status`. */
export const inboxConversations = pgTable(
  'inbox_conversations',
  {
    ...tenant,
    /** `chat` · `portal`. */
    channel: varchar('channel', { length: 16 }).notNull(),
    /** The chat thread's id, or the customer's for the portal. */
    subjectId: varchar('subject_id', { length: ULID_LENGTH }).notNull(),
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    ownerId: varchar('owner_id', { length: ULID_LENGTH }),
    closedThrough: timestamp('closed_through', { withTimezone: true }),
  },
  (t) => ({
    customer: foreignKey({
      name: 'inbox_conversations_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    bySubject: uniqueIndex('inbox_conversations_subject_key').on(t.orgId, t.channel, t.subjectId),
    channelKnown: check('inbox_conversations_channel', sql`${t.channel} in ('chat','portal')`),
    portalOnly: check('inbox_conversations_portal_only', sql`${t.channel} = 'portal' or ${t.closedThrough} is null`),
    portalSubject: check('inbox_conversations_portal_subject', sql`${t.channel} <> 'portal' or ${t.subjectId} = ${t.customerId}`),
  }),
)

/** How far one member of staff has read one customer's portal messages
 *  (`drizzle/0231`). Readable by that member of staff alone. */
export const inboxReads = pgTable(
  'inbox_reads',
  {
    ...tenant,
    customerId: varchar('customer_id', { length: ULID_LENGTH }).notNull(),
    userId: varchar('user_id', { length: ULID_LENGTH }).notNull(),
    readThrough: timestamp('read_through', { withTimezone: true }).notNull(),
  },
  (t) => ({
    customer: foreignKey({
      name: 'inbox_reads_customer_fk',
      columns: [t.orgId, t.customerId],
      foreignColumns: [customers.orgId, customers.id],
    }).onDelete('restrict'),
    byReader: uniqueIndex('inbox_reads_reader_key').on(t.orgId, t.userId, t.customerId),
  }),
)

/** The workshop's own ready-made replies, in both languages (`drizzle/0231`). */
export const inboxQuickReplies = pgTable(
  'inbox_quick_replies',
  {
    ...tenant,
    textAr: varchar('text_ar', { length: 300 }).notNull(),
    textEn: varchar('text_en', { length: 300 }).notNull(),
  },
  (t) => ({
    byOrg: index('inbox_quick_replies_org_idx').on(t.orgId, t.createdAt),
    written: check('inbox_quick_replies_text', sql`btrim(${t.textAr}) <> '' and btrim(${t.textEn}) <> ''`),
  }),
)
