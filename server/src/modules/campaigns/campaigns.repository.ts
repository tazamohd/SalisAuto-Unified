/** Queries behind the campaigns page and the job that sends them (BOARD-030).
 *
 *  Every function takes the caller's `tx` (opened by `withTenant()`), so a
 *  manager of one branch counts, and writes to, that branch's customers. The
 *  explicit `org_id` predicates narrow what row-level security already admits.
 */
import { and, desc, eq, inArray, isNotNull, isNull, sql, type SQL } from 'drizzle-orm'
import {
  CAMPAIGN_ACTIVE_MONTHS,
  CAMPAIGN_ATTRIBUTION_DAYS,
  CAMPAIGN_AUTOMATION_GAP_DAYS,
  CAMPAIGN_AUTOMATION_REPEAT_DAYS,
  CAMPAIGN_LAPSED_MONTHS,
  CAMPAIGN_WINDOW_DAYS,
  type CampaignAudienceGroup,
  type CampaignAutomation,
} from '@salis/contract/rules'
import type { CampaignAudience, CampaignSendChannel } from '@salis/contract'
import { marketingOn } from '../../crm/segments'
import {
  appointments,
  campaignMessages,
  campaigns,
  campaignSettings,
  customers,
  documentTemplates,
  organizations,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { ANONYMISED_PREFIX } from '../../retention/ports/eraser'
import { IN_SHOP, REMINDER_DUE } from '../customer-register/customer-register.repository'

export type CampaignRecord = typeof campaigns.$inferSelect
export type SettingsRecord = typeof campaignSettings.$inferSelect

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

const months = (count: number) => sql`make_interval(months => ${count}::int)`
const days = (count: number) => sql`make_interval(days => ${count}::int)`

/** A 26-character id made in the database, for a list written in one statement. */
const NEW_ID = sql`upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 26))`

/* ─────────────────────────────────────────────────────────────── audiences */

/** A car's make: its own field, or the first word of the older one-line text. */
const MAKE = sql`coalesce(nullif(btrim(v.vehicle_brand), ''), nullif(split_part(btrim(v.make_model), ' ', 1), ''))`

const ownsCar = (condition: SQL = sql`true`) => sql`exists (
  select 1 from vehicles v
   where v.org_id = c.org_id and v.customer_id = c.id and v.deleted_at is null and ${condition})`

const SERVICE_DUE = sql`exists (
  select 1 from service_reminders r
    join vehicles v on v.org_id = r.org_id and v.id = r.vehicle_id and v.deleted_at is null
   where v.org_id = c.org_id and v.customer_id = c.id and ${REMINDER_DUE})`

const NOT_SEEN = sql`c.last_visit_at < now() - ${months(CAMPAIGN_LAPSED_MONTHS)}`

/** An invoice line that names the air conditioning, in either language. */
const AC_WORDS = '(تكييف|مكيف|مكيّف|فريون|freon|air.?con|\\ma/?c\\M)'

/** The condition for one group, over `customers c`. */
function groupCondition(group: CampaignAudienceGroup, make: string | undefined, timeZone: string): SQL {
  switch (group) {
    case 'service_due':
      return SERVICE_DUE
    case 'not_seen':
      return NOT_SEEN
    case 'make':
      return ownsCar(sql`lower(${MAKE}) = lower(${make ?? ''})`)
    case 'no_ac_service':
      return sql`(${ownsCar()} and not exists (
        select 1 from invoices i
          join invoice_lines l on l.org_id = i.org_id and l.invoice_id = i.id and l.deleted_at is null
         where i.org_id = c.org_id and i.customer_id = c.id and i.deleted_at is null
           and i.status not in ('draft', 'cancelled', 'rejected')
           and coalesce(i.issued_at, i.created_at) at time zone ${timeZone} >= date_trunc('year', now() at time zone ${timeZone})
           and (l.description ~* ${AC_WORDS} or l.description_ar ~* ${AC_WORDS})))`
  }
}

const inAudience = (audience: CampaignAudience, timeZone: string) =>
  sql`(${sql.join(audience.groups.map((group) => groupCondition(group, audience.make, timeZone)), sql` or `)})`

const live = (orgId: string) => sql`c.org_id = ${orgId} and c.deleted_at is null`
/** A number to write to; an erased customer has a placeholder in its place. */
const HAS_PHONE = sql`(btrim(c.phone) <> '' and c.phone not like ${`${ANONYMISED_PREFIX}%`})`
/** Two old records can share one number; it is written to once. */
const NUMBER = sql`coalesce(c.phone_key, c.phone)`

export async function countAudience(
  tx: Tx,
  orgId: string,
  audience: CampaignAudience,
  timeZone: string,
): Promise<{ matched: number; whatsapp: number; sms: number }> {
  const [row] = await rows<{ matched: number; whatsapp: number; sms: number }>(tx, sql`
    select count(*)::int as matched,
           count(distinct ${NUMBER}) filter (where ${HAS_PHONE} and ${marketingOn('whatsapp')})::int as whatsapp,
           count(distinct ${NUMBER}) filter (where ${HAS_PHONE} and ${marketingOn('sms')})::int as sms
      from customers c
     where ${live(orgId)} and ${inAudience(audience, timeZone)}`)
  return row!
}

/** The make most customers drive, as it is most often written. */
export async function commonMake(tx: Tx, orgId: string): Promise<string | null> {
  const [row] = await rows<{ make: string | null }>(tx, sql`
    select mode() within group (order by ${MAKE}) as make
      from vehicles v
     where v.org_id = ${orgId} and v.deleted_at is null and v.customer_id is not null and ${MAKE} is not null
     group by lower(${MAKE})
     order by count(distinct v.customer_id) desc, lower(${MAKE})
     limit 1`)
  return row?.make ?? null
}

/* ───────────────────────────────────────────────────────────────── figures */

/** Messages that can bring a booking in: a reminder follows its booking. */
const CAN_BRING = sql`m.automation is distinct from 'booking_reminder'`

/** Each booking made within 14 days of a message, against the latest one. */
const BOOKED = sql`
  select distinct on (a.id) a.id as appointment_id, m.id as message_id, m.campaign_id, m.automation, m.sent_at
    from campaign_messages m
    join appointments a on a.org_id = m.org_id and a.customer_id = m.customer_id
     and a.created_at >= m.sent_at and a.created_at < m.sent_at + ${days(CAMPAIGN_ATTRIBUTION_DAYS)}
   where m.status = 'sent' and m.deleted_at is null and ${CAN_BRING}
     and a.deleted_at is null and a.status <> 'cancelled'`

/** What was invoiced, less what was credited, on the visit a booking became. */
const REVENUE = sql`
  coalesce((select sum(i.total_halalas - i.credited_halalas)
     from job_cards j
     join invoices i on i.org_id = j.org_id and i.job_card_id = j.id and i.deleted_at is null
      and i.status not in ('draft', 'cancelled', 'rejected')
    where j.org_id = m.org_id and j.appointment_id = b.appointment_id and j.deleted_at is null), 0)`

export interface ResultRow {
  campaign_id: string | null
  automation: CampaignAutomation | null
  sent: number
  booked: number
  revenue: string
}

/** What each campaign's messages of the last 90 days led to; for `campaignIds`,
 *  all of their messages, however old. */
export async function resultsOf(tx: Tx, orgId: string, campaignIds: readonly string[] | null): Promise<ResultRow[]> {
  const chosen =
    campaignIds === null
      ? sql`m.sent_at >= now() - ${days(CAMPAIGN_WINDOW_DAYS)}`
      : sql`m.campaign_id in (${sql.join([...campaignIds, ''].map((id) => sql`${id}`), sql`, `)})`
  return rows<ResultRow>(tx, sql`
    with booked as (${BOOKED} and m.org_id = ${orgId} order by a.id, m.sent_at desc),
    paid as (
      select b.message_id, ${REVENUE} as revenue from booked b join campaign_messages m on m.id = b.message_id
    ),
    earned as (select message_id, count(*)::int as booked, sum(revenue) as revenue from paid group by message_id)
    select m.campaign_id, m.automation, count(*)::int as sent,
           coalesce(sum(e.booked), 0)::int as booked, coalesce(sum(e.revenue), 0)::text as revenue
      from campaign_messages m left join earned e on e.message_id = m.id
     where m.org_id = ${orgId} and m.status = 'sent' and m.deleted_at is null and ${chosen}
     group by m.campaign_id, m.automation`)
}

/** Of the reminded bookings whose day has passed and that ended one way or the
 *  other, how many were not kept. */
export async function remindedOutcome(tx: Tx, orgId: string, today: string): Promise<{ missed: number; ended: number }> {
  const [row] = await rows<{ missed: number; ended: number }>(tx, sql`
    select count(*) filter (where a.status = 'no-show')::int as missed, count(*)::int as ended
      from campaign_messages m join appointments a on a.org_id = m.org_id and a.id = m.appointment_id
     where m.org_id = ${orgId} and m.automation = 'booking_reminder' and m.status = 'sent'
       and m.sent_at >= now() - ${days(CAMPAIGN_WINDOW_DAYS)}
       and a.deleted_at is null and a.scheduled_date < ${today} and a.status in ('no-show', 'completed')`)
  return row!
}

const AGREED = sql`(${marketingOn('sms')} or ${marketingOn('whatsapp')})`

export async function consentFigures(tx: Tx, orgId: string, timeZone: string) {
  const [row] = await rows<{ active: number; active_agreed: number; agreed: number; stopped: number }>(tx, sql`
    select count(*) filter (where c.last_visit_at >= now() - ${months(CAMPAIGN_ACTIVE_MONTHS)})::int as active,
           count(*) filter (where c.last_visit_at >= now() - ${months(CAMPAIGN_ACTIVE_MONTHS)} and ${AGREED})::int as active_agreed,
           count(*) filter (where ${AGREED})::int as agreed,
           count(*) filter (where not ${AGREED} and exists (
             select 1 from marketing_consent_records w
              where w.org_id = c.org_id and w.customer_id = c.id and w.channel in ('sms', 'whatsapp')
                and w.decision = 'withdrawn' and w.deleted_at is null
                and w.created_at at time zone ${timeZone} >= date_trunc('month', now() at time zone ${timeZone})))::int as stopped
      from customers c where ${live(orgId)}`)
  return row!
}

/* ─────────────────────────────────────────────────────────────── campaigns */

/** The latest campaigns the job sends, newest first. */
export async function recentCampaigns(tx: Tx, orgId: string, limit: number): Promise<CampaignRecord[]> {
  return tx
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.orgId, orgId), isNull(campaigns.deletedAt), isNotNull(campaigns.scheduledAt)))
    .orderBy(desc(campaigns.createdAt), desc(campaigns.id))
    .limit(limit)
}

export async function leftOf(tx: Tx, ids: readonly string[]) {
  if (ids.length === 0) return []
  return tx
    .select({
      campaignId: campaignMessages.campaignId,
      waiting: sql<number>`count(*) filter (where ${campaignMessages.status} in ('waiting', 'sending'))::int`,
      refused: sql<number>`count(*) filter (where ${campaignMessages.status} in ('refused', 'unknown'))::int`,
    })
    .from(campaignMessages)
    .where(inArray(campaignMessages.campaignId, [...ids]))
    .groupBy(campaignMessages.campaignId)
}

export async function insertCampaign(tx: Tx, values: typeof campaigns.$inferInsert): Promise<void> {
  await tx.insert(campaigns).values(values)
}

export async function lockCampaign(tx: Tx, orgId: string, id: string): Promise<CampaignRecord | undefined> {
  const [row] = await tx
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.orgId, orgId), eq(campaigns.id, id), isNull(campaigns.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export async function updateCampaign(
  tx: Tx,
  id: string,
  values: Partial<Pick<CampaignRecord, 'status' | 'failure' | 'lastDispatchedAt' | 'lastDispatchMock'>> & { updatedBy: string },
): Promise<void> {
  await tx.update(campaigns).set(values).where(eq(campaigns.id, id))
}

export async function messageTemplates(tx: Tx, orgId: string) {
  return tx
    .select({
      id: documentTemplates.id,
      name: documentTemplates.name,
      channel: documentTemplates.kind,
      body: documentTemplates.body,
    })
    .from(documentTemplates)
    .where(
      and(
        eq(documentTemplates.orgId, orgId),
        isNull(documentTemplates.deletedAt),
        eq(documentTemplates.status, 'active'),
        inArray(documentTemplates.kind, ['sms', 'whatsapp']),
      ),
    )
    .orderBy(documentTemplates.name)
    .limit(100)
}

/* ──────────────────────────────────────────────────────────────── settings */

/** The organization's row, made the first time and locked for the caller. */
export async function lockSettings(tx: Tx, orgId: string, id: string, userId: string): Promise<SettingsRecord> {
  await tx.insert(campaignSettings).values({ id, orgId, createdBy: userId, updatedBy: userId }).onConflictDoNothing()
  const [row] = await tx.select().from(campaignSettings).where(eq(campaignSettings.orgId, orgId)).for('update')
  return row!
}

export async function readSettings(tx: Tx, orgId: string): Promise<SettingsRecord | undefined> {
  const [row] = await tx.select().from(campaignSettings).where(eq(campaignSettings.orgId, orgId))
  return row
}

export async function updateSettings(
  tx: Tx,
  orgId: string,
  values: Partial<Pick<SettingsRecord, 'serviceDueOn' | 'bookingReminderOn' | 'winBackOn' | 'lastDailyOn' | 'nextSendAt'>> & {
    updatedBy: string
  },
): Promise<void> {
  await tx.update(campaignSettings).set(values).where(eq(campaignSettings.orgId, orgId))
}

/** Organizations with something due at `now`, or a campaign that sends itself
 *  and has not run on `day` yet. Read across organizations by the job alone. */
export async function findDueOrgs(tx: Tx, now: Date, day: string): Promise<string[]> {
  const found = await tx
    .select({ orgId: campaignSettings.orgId })
    .from(campaignSettings)
    .where(
      sql`${campaignSettings.deletedAt} is null and (
        ${campaignSettings.nextSendAt} <= ${now.toISOString()}::timestamptz
        or ((${campaignSettings.serviceDueOn} or ${campaignSettings.bookingReminderOn} or ${campaignSettings.winBackOn})
            and (${campaignSettings.lastDailyOn} is null or ${campaignSettings.lastDailyOn} < ${day})))`,
    )
    .orderBy(campaignSettings.orgId)
  return found.map((row) => row.orgId)
}

/** When the job is next needed: now while messages wait, else the next campaign. */
export async function nextSendAt(tx: Tx, orgId: string, now: Date): Promise<Date | null> {
  const [row] = await rows<{ waiting: boolean; next: string | Date | null }>(tx, sql`
    select exists (select 1 from campaign_messages m
                    where m.org_id = ${orgId} and m.status in ('waiting', 'sending')) as waiting,
           (select min(k.scheduled_at) from campaigns k
             where k.org_id = ${orgId} and k.status = 'scheduled' and k.deleted_at is null) as next`)
  if (row!.waiting) return now
  return row!.next ? new Date(row!.next) : null
}

/* ───────────────────────────────────────────────────────── the job's writes */

export async function dueCampaigns(tx: Tx, orgId: string, now: Date) {
  return tx
    .select({ id: campaigns.id, branchId: campaigns.branchId })
    .from(campaigns)
    .where(
      and(
        eq(campaigns.orgId, orgId),
        isNull(campaigns.deletedAt),
        eq(campaigns.status, 'scheduled'),
        sql`${campaigns.scheduledAt} <= ${now.toISOString()}::timestamptz`,
      ),
    )
    .orderBy(campaigns.scheduledAt)
}

/** One waiting message per customer who is in the audience and agrees now. */
export async function fillCampaign(
  tx: Tx,
  campaign: { id: string; orgId: string; branchId: string | null; channel: CampaignSendChannel; audience: CampaignAudience },
  timeZone: string,
  userId: string,
): Promise<number> {
  const added = await rows<{ id: string }>(tx, sql`
    insert into campaign_messages (id, org_id, branch_id, campaign_id, customer_id, channel, created_by, updated_by)
    select ${NEW_ID}, ${campaign.orgId}, ${campaign.branchId}, ${campaign.id}, picked.id, ${campaign.channel}, ${userId}, ${userId}
      from (select distinct on (${NUMBER}) c.id
              from customers c
             where ${live(campaign.orgId)} and ${HAS_PHONE} and ${marketingOn(campaign.channel)}
               and ${inAudience(campaign.audience, timeZone)}
             order by ${NUMBER}, c.created_at desc, c.id) picked
    on conflict do nothing
    returning id`)
  return added.length
}

/** The first channel, of those available, that a customer may be written to on. */
function channelFor(available: readonly CampaignSendChannel[], allows: (channel: CampaignSendChannel) => SQL): SQL {
  return sql`case ${sql.join(available.map((channel) => sql`when ${allows(channel)} then ${channel}`), sql` `)} end`
}

const NOT_REFUSED = (channel: CampaignSendChannel) => sql`not exists (
  select 1 from customer_notification_preferences p
   where p.org_id = c.org_id and p.customer_id = c.id and p.channel = ${channel}
     and p.event = 'appointment' and p.enabled = false and p.deleted_at is null)`

/** Today's messages of an automated campaign to customers who agreed to offers:
 *  nobody who is booked in or whose car is here, nobody who had this one in 90
 *  days or the other one in 14. */
export async function fillOffer(
  tx: Tx,
  orgId: string,
  kind: 'service_due' | 'win_back',
  available: readonly CampaignSendChannel[],
  today: string,
  userId: string,
): Promise<number> {
  const added = await rows<{ id: string }>(tx, sql`
    insert into campaign_messages (id, org_id, automation, customer_id, channel, created_by, updated_by)
    select ${NEW_ID}, ${orgId}, ${kind}, picked.id, picked.channel, ${userId}, ${userId}
      from (select distinct on (${NUMBER}) c.id, ${channelFor(available, marketingOn)} as channel
              from customers c
             where ${live(orgId)} and ${HAS_PHONE}
               and ${kind === 'service_due' ? SERVICE_DUE : NOT_SEEN}
               and not exists (select 1 from appointments a
                     where a.org_id = c.org_id and a.customer_id = c.id and a.deleted_at is null
                       and a.scheduled_date >= ${today} and a.status in ('awaiting', 'confirmed'))
               and not exists (select 1 from job_cards j
                     where j.org_id = c.org_id and j.customer_id = c.id and j.deleted_at is null and j.status in ${IN_SHOP})
               and not exists (select 1 from campaign_messages m
                     where m.org_id = c.org_id and m.customer_id = c.id
                       and m.automation in ('service_due', 'win_back') and m.status not in ('refused', 'skipped')
                       and m.created_at > now() - case when m.automation = ${kind}
                             then ${days(CAMPAIGN_AUTOMATION_REPEAT_DAYS)} else ${days(CAMPAIGN_AUTOMATION_GAP_DAYS)} end)
               and (${sql.join(available.map((channel) => marketingOn(channel)), sql` or `)})
             order by ${NUMBER}, c.created_at desc, c.id) picked
    returning id`)
  return added.length
}

/** A reminder for every booking of `day` that has had none, sent by hand or by
 *  the job, to a customer who has not turned booking messages off. */
export async function fillReminders(
  tx: Tx,
  orgId: string,
  available: readonly CampaignSendChannel[],
  day: string,
  userId: string,
): Promise<number> {
  const added = await rows<{ id: string }>(tx, sql`
    insert into campaign_messages (id, org_id, branch_id, automation, customer_id, appointment_id, channel, created_by, updated_by)
    select ${NEW_ID}, ${orgId}, a.branch_id, 'booking_reminder', c.id, a.id, ${channelFor(available, NOT_REFUSED)}, ${userId}, ${userId}
      from appointments a join customers c on c.org_id = a.org_id and c.id = a.customer_id
     where a.org_id = ${orgId} and a.deleted_at is null and a.scheduled_date = ${day}
       and a.status in ('awaiting', 'confirmed') and c.deleted_at is null and ${HAS_PHONE}
       and (${sql.join(available.map((channel) => NOT_REFUSED(channel)), sql` or `)})
       and not exists (select 1 from appointment_reminders r
             where r.org_id = a.org_id and r.appointment_id = a.id and r.deleted_at is null
               and r.status in ('accepted', 'sent_mock'))
    on conflict do nothing
    returning id`)
  return added.length
}

export interface ClaimedMessage {
  id: string
  campaignId: string | null
  automation: CampaignAutomation | null
  customerId: string
  channel: CampaignSendChannel
  customerName: string
  phone: string
  campaignName: string | null
  text: string | null
  scheduledDate: string | null
  startMinute: number | null
  bookingStatus: string | null
  /** The customer, the booking or the campaign was deleted meanwhile. */
  removed: boolean
}

/** Takes the next waiting message: from here to its result it is
 *  `sending`, and nothing sends a `sending` message again. */
export async function claimNext(tx: Tx, orgId: string, userId: string): Promise<ClaimedMessage | undefined> {
  const [taken] = await tx
    .select({
      id: campaignMessages.id,
      campaignId: campaignMessages.campaignId,
      automation: campaignMessages.automation,
      customerId: campaignMessages.customerId,
      channel: campaignMessages.channel,
      customerName: customers.name,
      phone: customers.phone,
      campaignName: campaigns.name,
      text: campaigns.message,
      scheduledDate: appointments.scheduledDate,
      startMinute: appointments.startMinute,
      bookingStatus: appointments.status,
      removed: sql<boolean>`(${customers.deletedAt} is not null or ${appointments.deletedAt} is not null or ${campaigns.deletedAt} is not null)`,
    })
    .from(campaignMessages)
    .innerJoin(customers, and(eq(customers.orgId, campaignMessages.orgId), eq(customers.id, campaignMessages.customerId)))
    .leftJoin(campaigns, and(eq(campaigns.orgId, campaignMessages.orgId), eq(campaigns.id, campaignMessages.campaignId)))
    .leftJoin(
      appointments,
      and(eq(appointments.orgId, campaignMessages.orgId), eq(appointments.id, campaignMessages.appointmentId)),
    )
    .where(and(eq(campaignMessages.orgId, orgId), eq(campaignMessages.status, 'waiting')))
    /* A reminder is worth something today only; an offer can wait its turn. */
    .orderBy(sql`(${campaignMessages.automation} is not distinct from 'booking_reminder') desc`, campaignMessages.createdAt, campaignMessages.id)
    .limit(1)
    .for('update', { of: campaignMessages, skipLocked: true })
  if (!taken) return undefined
  await tx.update(campaignMessages).set({ status: 'sending', updatedBy: userId }).where(eq(campaignMessages.id, taken.id))
  return taken as ClaimedMessage
}

export async function settleMessage(
  tx: Tx,
  id: string,
  values: { status: 'sent' | 'refused' | 'skipped' | 'unknown'; sentAt?: Date; mock?: boolean; updatedBy: string },
): Promise<void> {
  await tx.update(campaignMessages).set(values).where(eq(campaignMessages.id, id))
}

/** Messages a stopped job left between handing over and hearing back. */
export async function closeInterrupted(tx: Tx, orgId: string, userId: string): Promise<number> {
  const closed = await tx
    .update(campaignMessages)
    .set({ status: 'unknown', updatedBy: userId })
    .where(and(eq(campaignMessages.orgId, orgId), eq(campaignMessages.status, 'sending')))
    .returning({ id: campaignMessages.id })
  return closed.length
}

/** Everything still waiting in one campaign is given up. */
export async function skipRest(tx: Tx, campaignId: string, userId: string): Promise<void> {
  await tx
    .update(campaignMessages)
    .set({ status: 'skipped', updatedBy: userId })
    .where(and(eq(campaignMessages.campaignId, campaignId), inArray(campaignMessages.status, ['waiting', 'sending'])))
}

/** Marks every running campaign with nothing left to send as finished. */
export async function finishCampaigns(tx: Tx, orgId: string, userId: string): Promise<void> {
  await tx.execute(sql`
    update campaigns k set status = 'completed', updated_by = ${userId}
     where k.org_id = ${orgId} and k.status = 'running' and k.scheduled_at is not null and k.deleted_at is null
       and not exists (select 1 from campaign_messages m
             where m.org_id = k.org_id and m.campaign_id = k.id and m.status in ('waiting', 'sending'))`)
}

/** The instant a wall-clock time falls on in the organization's zone. */
export async function instantOf(tx: Tx, wallTime: string, timeZone: string): Promise<Date> {
  const [row] = await rows<{ at: string | Date }>(tx, sql`select (${wallTime}::timestamp at time zone ${timeZone}) as at`)
  return new Date(row!.at)
}

export async function workshopNames(tx: Tx, orgId: string): Promise<{ name: string; nameAr: string | null }> {
  const [row] = await tx
    .select({ name: organizations.name, nameAr: organizations.nameAr })
    .from(organizations)
    .where(eq(organizations.id, orgId))
  return row!
}
