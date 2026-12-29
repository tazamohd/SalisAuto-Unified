/** Campaigns that the background job sends, and the three that send themselves
 *  (BOARD-030). The page is `routes/campaigns.ts`; the job that calls
 *  `prepareOrg` and `sendWaiting` is `jobs/campaign-sends.ts`.
 *
 *  **Consent is asked three times:** when staff see the count, when the list is
 *  made, and once more right before each message leaves. The last one decides.
 *
 *  **Nobody is written to twice.** A message is marked `sending` and committed
 *  before it is handed to the provider. If the job stops there, nobody knows
 *  whether it went, so it is closed as `unknown` and never tried again.
 */
import { ulid } from 'ulid'
import {
  CAMPAIGN_AUDIENCE_GROUPS,
  CAMPAIGN_AUTOMATIONS,
  CAMPAIGN_DAILY_FROM_HOUR,
  CAMPAIGN_DAILY_UNTIL_HOUR,
  CAMPAIGN_SCHEDULE_MAX_DAYS,
  renderCampaignMessage,
  unknownCampaignBlanks,
  type CampaignAutomation,
} from '@salis/contract/rules'
import {
  campaignAudience,
  type CampaignAudience,
  type CampaignAudienceCount,
  type CampaignAutomationRow,
  type CampaignOverview,
  type CampaignScheduled,
  type CampaignScheduleInput,
  type CampaignSendChannel,
  type CampaignWhen,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { dayInZone, orgTimeZone } from '../../db/org-timezone'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import {
  MESSAGING_REQUIRES,
  MessagingUnavailable,
  type MessagingTransport,
} from '../../integrations/messaging'
import { renderCampaignText } from '../../integrations/templates'
import { partitionRecipientsInTx } from '../../notifications/customer-preferences'
import { ANONYMISED_PREFIX } from '../../retention/ports/eraser'
import { hasPermission } from '../../security/permissions'
import * as repo from './campaigns.repository'
import type { ClaimedMessage, ResultRow, SettingsRecord } from './campaigns.repository'

/** What can go out here, and what is missing for what cannot. */
export interface CampaignSender {
  transport: MessagingTransport
  whatsapp: boolean
  whatsappRequires: readonly string[]
}

const RECENT = 20
const SWITCH = {
  service_due: 'serviceDueOn',
  booking_reminder: 'bookingReminderOn',
  win_back: 'winBackOn',
} as const satisfies Record<CampaignAutomation, keyof SettingsRecord>

/** WhatsApp first, as the page offers it. */
function channelsOf(sender: CampaignSender): CampaignSendChannel[] {
  if (sender.transport.name === 'mock') return ['whatsapp', 'sms']
  if (!sender.transport.configured) return []
  return sender.whatsapp ? ['whatsapp', 'sms'] : ['sms']
}

function assertChannel(sender: CampaignSender, channel: CampaignSendChannel): void {
  const available = channelsOf(sender)
  if (available.includes(channel)) return
  if (available.length === 0) throw new MessagingUnavailable(MESSAGING_REQUIRES)
  throw new MessagingUnavailable(sender.whatsappRequires, 'WhatsApp')
}

const percent = (part: number, of: number): number | null => (of === 0 ? null : Math.round((part / of) * 1000) / 10)

/* ──────────────────────────────────────────────────────────────── the page */

export async function overview(tx: Tx, principal: Principal, sender: CampaignSender): Promise<CampaignOverview> {
  const { orgId } = principal
  const timeZone = await orgTimeZone(tx, orgId)
  const make = await repo.commonMake(tx, orgId)
  const audiences: CampaignOverview['audiences'] = []
  for (const group of CAMPAIGN_AUDIENCE_GROUPS) {
    if (group === 'make' && !make) continue
    const { matched } = await repo.countAudience(tx, orgId, { groups: [group], make: make ?? undefined }, timeZone)
    audiences.push({ group, count: matched })
  }

  const window = await repo.resultsOf(tx, orgId, null)
  const consent = await repo.consentFigures(tx, orgId, timeZone)
  const reminded = await repo.remindedOutcome(tx, orgId, dayInZone(timeZone))
  const settings = await repo.readSettings(tx, orgId)
  const recent = await repo.recentCampaigns(tx, orgId, RECENT)
  const ids = recent.map((campaign) => campaign.id)
  const results = new Map((await repo.resultsOf(tx, orgId, ids)).map((row) => [row.campaign_id, row]))
  const left = new Map((await repo.leftOf(tx, ids)).map((row) => [row.campaignId, row]))
  const templates = await repo.messageTemplates(tx, orgId)

  const sum = (of: (row: ResultRow) => number) => window.reduce((total, row) => total + of(row), 0)
  const automation = (kind: CampaignAutomation): CampaignAutomationRow => {
    const row = window.find((result) => result.automation === kind)
    const reminder = kind === 'booking_reminder'
    return {
      kind,
      enabled: settings?.[SWITCH[kind]] ?? false,
      sent: row?.sent ?? 0,
      booked: reminder ? null : (row?.booked ?? 0),
      revenueHalalas: reminder ? null : Number(row?.revenue ?? 0),
      noShowPercent: reminder ? percent(reminded.missed, reminded.ended) : null,
    }
  }

  return {
    channels: channelsOf(sender),
    simulated: sender.transport.name === 'mock',
    timeZone,
    figures: {
      bookings: sum((row) => row.booked),
      revenueHalalas: sum((row) => Number(row.revenue)),
      optInPercent: percent(consent.active_agreed, consent.active),
      optOutPercent: percent(consent.stopped, consent.agreed + consent.stopped),
    },
    audiences,
    make,
    automations: CAMPAIGN_AUTOMATIONS.map(automation),
    mayAutomate: principal.scope === 'all' && hasPermission(principal, 'crm', 'e'),
    campaigns: recent.map((campaign) => ({
      id: campaign.id,
      name: campaign.name,
      channel: campaign.type,
      status: campaign.status,
      scheduledAt: campaign.scheduledAt?.toISOString() ?? null,
      sent: results.get(campaign.id)?.sent ?? 0,
      booked: results.get(campaign.id)?.booked ?? 0,
      revenueHalalas: Number(results.get(campaign.id)?.revenue ?? 0),
      waiting: left.get(campaign.id)?.waiting ?? 0,
      refused: left.get(campaign.id)?.refused ?? 0,
      unavailable: campaign.failure === 'unavailable',
      cancellable: campaign.status === 'scheduled' && hasPermission(principal, 'crm', 'e'),
    })),
    templates: templates
      .filter((template) => unknownCampaignBlanks(template.body).length === 0)
      .map((template) => ({ ...template, channel: template.channel as CampaignSendChannel })),
  }
}

export async function audienceCount(tx: Tx, principal: Principal, audience: CampaignAudience): Promise<CampaignAudienceCount> {
  const count = await repo.countAudience(tx, principal.orgId, audience, await orgTimeZone(tx, principal.orgId))
  return { matched: count.matched, agreed: { whatsapp: count.whatsapp, sms: count.sms } }
}

/** The day after `day`, both `YYYY-MM-DD`. */
const plusDays = (day: string, count: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10)

const timeRefused = (en: string, ar: string) => new ApiError('bad_request', en, { field: 'when.at', messages: { en, ar } })

async function sendTime(tx: Tx, when: CampaignWhen, timeZone: string, now: Date): Promise<Date> {
  if (when.kind === 'now') return now
  if (when.kind === 'sunday') {
    const today = dayInZone(timeZone, now)
    const untilSunday = (7 - new Date(`${today}T00:00:00Z`).getUTCDay()) % 7
    const next = await repo.instantOf(tx, `${plusDays(today, untilSunday)}T09:00`, timeZone)
    return next > now ? next : repo.instantOf(tx, `${plusDays(today, untilSunday + 7)}T09:00`, timeZone)
  }
  const at = await repo.instantOf(tx, when.at, timeZone)
  if (at <= now) {
    throw timeRefused('That time has passed. Choose a later one.', 'فات هذا الوقت. اختر وقتاً لاحقاً.')
  }
  if (at.getTime() - now.getTime() > CAMPAIGN_SCHEDULE_MAX_DAYS * 86_400_000) {
    throw timeRefused(
      `Choose a time within ${CAMPAIGN_SCHEDULE_MAX_DAYS} days.`,
      `اختر وقتاً خلال ${CAMPAIGN_SCHEDULE_MAX_DAYS} يوماً.`,
    )
  }
  return at
}

export async function schedule(
  tx: Tx,
  principal: Principal,
  sender: CampaignSender,
  input: CampaignScheduleInput,
  meta: Partial<RequestMeta> = {},
  now: Date = new Date(),
): Promise<CampaignScheduled> {
  assertChannel(sender, input.channel)
  const { orgId, userId } = principal
  const timeZone = await orgTimeZone(tx, orgId)
  const scheduledAt = await sendTime(tx, input.when, timeZone, now)
  const count = await repo.countAudience(tx, orgId, input.audience, timeZone)
  const agreed = count[input.channel]
  if (agreed === 0) {
    throw ruleViolated('Nobody in this audience has agreed to offers on this channel.', 'audience', {
      en: 'Nobody in this audience has agreed to offers on this channel.',
      ar: 'لا أحد من هؤلاء العملاء وافق على العروض عبر هذه القناة.',
    })
  }

  const id = ulid()
  await repo.insertCampaign(tx, {
    id,
    orgId,
    /* Someone who sees one branch writes to that branch's customers, and the
     * job makes the list with the same sight. */
    branchId: principal.scope === 'all' ? null : principal.branchId,
    name: input.name,
    type: input.channel,
    status: 'scheduled',
    startDate: dayInZone(timeZone, scheduledAt),
    audience: input.audience,
    message: input.message,
    scheduledAt,
    createdBy: userId,
    updatedBy: userId,
  })
  await refreshNextSend(tx, orgId, userId, now)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'campaign',
    entityId: id,
    after: {
      name: input.name,
      channel: input.channel,
      audience: input.audience,
      scheduledAt: scheduledAt.toISOString(),
      agreed,
    },
    ...meta,
  })
  return { id, scheduledAt: scheduledAt.toISOString(), agreed }
}

async function refreshNextSend(tx: Tx, orgId: string, userId: string, now: Date): Promise<void> {
  /* Locked first, then read: a campaign saved meanwhile is either seen here or
   * waits for this lock and sets the time itself. */
  await repo.lockSettings(tx, orgId, ulid(), userId)
  await repo.updateSettings(tx, orgId, { nextSendAt: await repo.nextSendAt(tx, orgId, now), updatedBy: userId })
}

/** Cancels a campaign that has not begun. */
export async function cancel(tx: Tx, principal: Principal, id: string, meta: Partial<RequestMeta> = {}): Promise<void> {
  const campaign = await repo.lockCampaign(tx, principal.orgId, id)
  if (!campaign || !campaign.scheduledAt) throw notFound('Campaign')
  if (campaign.status !== 'scheduled') {
    throw conflict('Only a campaign that has not begun can be cancelled.', {
      en: 'Only a campaign that has not begun can be cancelled.',
      ar: 'لا يمكن إلغاء حملة بدأ إرسالها.',
    })
  }
  await repo.updateCampaign(tx, id, { status: 'cancelled', updatedBy: principal.userId })
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'campaign',
    entityId: id,
    before: { status: 'scheduled' },
    after: { status: 'cancelled' },
    ...meta,
  })
}

export async function switchAutomation(
  tx: Tx,
  principal: Principal,
  sender: CampaignSender,
  kind: CampaignAutomation,
  enabled: boolean,
  meta: Partial<RequestMeta> = {},
): Promise<void> {
  if (principal.scope !== 'all') {
    throw forbidden({
      en: 'These campaigns write to customers of every branch, so only someone who sees every branch can switch them.',
      ar: 'تصل هذه الحملات إلى عملاء جميع الفروع، ولا يغيّرها إلا من يرى جميع الفروع.',
    })
  }
  if (enabled && channelsOf(sender).length === 0) throw new MessagingUnavailable(MESSAGING_REQUIRES)
  const settings = await repo.lockSettings(tx, principal.orgId, ulid(), principal.userId)
  const column = SWITCH[kind]
  if (settings[column] === enabled) return
  await repo.updateSettings(tx, principal.orgId, { [column]: enabled, updatedBy: principal.userId })
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'campaign_settings',
    entityId: settings.id,
    before: { [column]: settings[column] },
    after: { [column]: enabled },
    ...meta,
  })
}

/* ───────────────────────────────────────────────────────────────── the job */

export const CAMPAIGN_JOB_USER = 'job-campaign-sends'

const jobPrincipal = (orgId: string) => systemPrincipal(orgId, CAMPAIGN_JOB_USER)

const hourIn = (timeZone: string, at: Date): number =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(at))

/** Writes the lists: today's automated messages, once a day in the morning, and
 *  every campaign whose time has come. */
export async function prepareOrg(db: Database, orgId: string, sender: CampaignSender, now: Date): Promise<void> {
  const channels = channelsOf(sender)
  const principal = jobPrincipal(orgId)

  const { timeZone, due } = await withTenant(db, principal, async (tx) => {
    const timeZone = await orgTimeZone(tx, orgId)
    await repo.closeInterrupted(tx, orgId, CAMPAIGN_JOB_USER)
    const settings = await repo.lockSettings(tx, orgId, ulid(), CAMPAIGN_JOB_USER)
    const today = dayInZone(timeZone, now)
    const hour = hourIn(timeZone, now)
    const morning = hour >= CAMPAIGN_DAILY_FROM_HOUR && hour < CAMPAIGN_DAILY_UNTIL_HOUR
    const any = settings.serviceDueOn || settings.bookingReminderOn || settings.winBackOn
    if (any && morning && channels.length > 0 && (!settings.lastDailyOn || settings.lastDailyOn < today)) {
      if (settings.bookingReminderOn) {
        await repo.fillReminders(tx, orgId, channels, plusDays(today, 1), CAMPAIGN_JOB_USER)
      }
      if (settings.serviceDueOn) await repo.fillOffer(tx, orgId, 'service_due', channels, today, CAMPAIGN_JOB_USER)
      if (settings.winBackOn) await repo.fillOffer(tx, orgId, 'win_back', channels, today, CAMPAIGN_JOB_USER)
      await repo.updateSettings(tx, orgId, { lastDailyOn: today, updatedBy: CAMPAIGN_JOB_USER })
    }
    return { timeZone, due: await repo.dueCampaigns(tx, orgId, now) }
  })

  for (const { id, branchId } of due) {
    const sight: Principal = branchId ? { ...principal, scope: 'branch', branchId } : principal
    await withTenant(db, sight, async (tx) => {
      const campaign = await repo.lockCampaign(tx, orgId, id)
      if (!campaign || campaign.status !== 'scheduled') return
      const channel = campaign.type as CampaignSendChannel
      const audience = campaignAudience.safeParse(campaign.audience)
      if (!audience.success || !channels.includes(channel)) {
        await repo.updateCampaign(tx, id, { status: 'failed', failure: 'unavailable', updatedBy: CAMPAIGN_JOB_USER })
        return
      }
      const added = await repo.fillCampaign(
        tx,
        { id, orgId, branchId, channel, audience: audience.data },
        timeZone,
        CAMPAIGN_JOB_USER,
      )
      await repo.updateCampaign(tx, id, { status: added > 0 ? 'running' : 'completed', updatedBy: CAMPAIGN_JOB_USER })
    })
  }
}

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** The words of one message. WhatsApp takes a template's value on one line. */
function textOf(message: ClaimedMessage, workshop: string): string {
  const text =
    message.automation === null
      ? renderCampaignMessage(message.text ?? '', { 'customer.name': message.customerName, 'org.name': workshop })
      : message.automation === 'booking_reminder'
        ? renderCampaignText({
            kind: 'booking_reminder',
            workshop,
            date: message.scheduledDate ?? '',
            time: clock(message.startMinute ?? 0),
          })
        : renderCampaignText({ kind: message.automation, workshop })
  return message.channel === 'whatsapp' ? text.replace(/\s+/g, ' ').trim() : text.trim()
}

/** Which of the claimed messages may still go: the customer still agrees, the
 *  automated campaign is still on, the booking still stands. */
async function stillWanted(tx: Tx, orgId: string, claimed: readonly ClaimedMessage[], today: string): Promise<Set<string>> {
  const settings = await repo.readSettings(tx, orgId)
  const wanted = new Set<string>()
  for (const channel of ['whatsapp', 'sms'] as const) {
    for (const event of ['marketing', 'appointment'] as const) {
      const group = claimed.filter(
        (message) => message.channel === channel && (message.automation === 'booking_reminder') === (event === 'appointment'),
      )
      const { allowed } = await partitionRecipientsInTx(tx, {
        customerIds: group.map((message) => message.customerId),
        channel,
        event,
      })
      for (const message of group) {
        if (!allowed.has(message.customerId) || message.phone.startsWith(ANONYMISED_PREFIX)) continue
        if (message.automation && !settings?.[SWITCH[message.automation]]) continue
        if (event === 'appointment') {
          const open = message.bookingStatus === 'awaiting' || message.bookingStatus === 'confirmed'
          if (!open || message.scheduledDate !== plusDays(today, 1)) continue
        }
        wanted.add(message.id)
      }
    }
  }
  return wanted
}

export interface SendCount {
  sent: number
  refused: number
  skipped: number
}

/** Sends one batch of waiting messages. Zero of everything means none waited. */
export async function sendWaiting(
  db: Database,
  orgId: string,
  sender: CampaignSender,
  batch: number,
  now: Date,
): Promise<SendCount> {
  const principal = jobPrincipal(orgId)
  const { going, workshop, skipped } = await withTenant(db, principal, async (tx) => {
    const claimed = await repo.claimMessages(tx, orgId, batch, CAMPAIGN_JOB_USER)
    const wanted = await stillWanted(tx, orgId, claimed, dayInZone(await orgTimeZone(tx, orgId), now))
    const dropped = claimed.filter((message) => !wanted.has(message.id)).map((message) => message.id)
    await repo.settleMessages(tx, dropped, { status: 'skipped', updatedBy: CAMPAIGN_JOB_USER })
    const names = await repo.workshopNames(tx, orgId)
    return {
      going: claimed.filter((message) => wanted.has(message.id)),
      workshop: names.nameAr || names.name,
      skipped: dropped.length,
    }
  })

  const count: SendCount = { sent: 0, refused: 0, skipped }
  /** Campaigns whose channel turned out not to be there. */
  const stopped = new Set<string>()
  for (const message of going) {
    if (message.campaignId && stopped.has(message.campaignId)) continue
    const outcome = await handOver(sender.transport, message, textOf(message, workshop))
    await withTenant(db, principal, async (tx) => {
      if (outcome === 'unavailable' && message.campaignId) {
        stopped.add(message.campaignId)
        await repo.skipRest(tx, message.campaignId, CAMPAIGN_JOB_USER)
        await repo.updateCampaign(tx, message.campaignId, {
          status: 'failed',
          failure: 'unavailable',
          updatedBy: CAMPAIGN_JOB_USER,
        })
      } else if (outcome === 'unavailable' || outcome === 'refused') {
        await repo.settleMessages(tx, [message.id], { status: 'refused', updatedBy: CAMPAIGN_JOB_USER })
      } else {
        await repo.settleMessages(tx, [message.id], {
          status: 'sent',
          sentAt: new Date(),
          mock: outcome.mock,
          updatedBy: CAMPAIGN_JOB_USER,
        })
        if (message.campaignId) {
          await repo.updateCampaign(tx, message.campaignId, {
            lastDispatchedAt: new Date(),
            lastDispatchMock: outcome.mock,
            updatedBy: CAMPAIGN_JOB_USER,
          })
        }
      }
    })
    if (typeof outcome === 'object') count.sent += 1
    else count.refused += 1
  }
  return count
}

/** Asks the provider to take one message. A refusal is this message's alone. */
async function handOver(
  transport: MessagingTransport,
  message: ClaimedMessage,
  text: string,
): Promise<{ mock: boolean } | 'refused' | 'unavailable'> {
  try {
    const result = await transport.dispatch(
      message.campaignId
        ? {
            campaignId: message.campaignId,
            campaignName: message.campaignName ?? '',
            channel: message.channel,
            recipients: [message.phone],
            message: text,
          }
        : {
            kind: 'message',
            channel: message.channel,
            to: message.phone,
            body: text,
            reference: { entity: 'campaign_automation', id: message.id },
          },
    )
    return result.accepted === 0 ? 'refused' : { mock: result.mock }
  } catch (error) {
    return error instanceof MessagingUnavailable ? 'unavailable' : 'refused'
  }
}

/** Closes the campaigns that are through and notes when the job is needed next. */
export async function settleOrg(db: Database, orgId: string, now: Date): Promise<void> {
  await withTenant(db, jobPrincipal(orgId), async (tx) => {
    await repo.finishCampaigns(tx, orgId, CAMPAIGN_JOB_USER)
    await refreshNextSend(tx, orgId, CAMPAIGN_JOB_USER, now)
  })
}
