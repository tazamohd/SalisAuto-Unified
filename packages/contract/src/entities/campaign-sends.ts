/** Campaigns sent by the background job, and the ones that send themselves
 *  (BOARD-030). The older `POST /crm/campaigns/:id/send` stays in `crm.ts`. */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
import {
  CAMPAIGN_AUDIENCE_GROUPS,
  CAMPAIGN_MESSAGE_MAX,
  unknownCampaignBlanks,
  type CampaignAudienceGroup,
  type CampaignAutomation,
} from '../rules/campaigns'

export const campaignSendChannel = z.enum(['whatsapp', 'sms'])
export type CampaignSendChannel = z.infer<typeof campaignSendChannel>

/** Customers in any of the groups; a customer in two is counted once. */
export const campaignAudience = z
  .object({
    groups: z
      .array(z.enum(CAMPAIGN_AUDIENCE_GROUPS))
      .min(1, 'Choose who the campaign is for.')
      .max(CAMPAIGN_AUDIENCE_GROUPS.length)
      .transform((groups) => [...new Set(groups)]),
    /** The make the `make` group is about. */
    make: nonEmpty.max(60).optional(),
  })
  .strict()
  .refine((audience) => !audience.groups.includes('make') || audience.make !== undefined, {
    message: 'Name the make of car.',
    path: ['make'],
  })
export type CampaignAudience = z.infer<typeof campaignAudience>

/** `GET /crm/campaign-audience?groups=service_due,make&make=Toyota` */
export const campaignAudienceQuery = z
  .object({ groups: z.string().transform((value) => value.split(',').filter(Boolean)), make: z.string().optional() })
  .pipe(campaignAudience)

export interface CampaignAudienceCount {
  /** Customers in any of the groups. */
  matched: number
  /** Of those, how many agreed to offers on each channel and have a number. */
  agreed: Record<CampaignSendChannel, number>
}

/** When to send. `sunday` is the next Sunday at 09:00, and `at` a local date
 *  and time; both are on the workshop's own clock. */
export const campaignWhen = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('now') }).strict(),
  z.object({ kind: z.literal('sunday') }).strict(),
  z
    .object({
      kind: z.literal('at'),
      at: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Choose a date and a time.')
        .refine((at) => {
          const time = Date.parse(`${at}:00Z`)
          return !Number.isNaN(time) && new Date(time).toISOString().startsWith(at)
        }, 'Choose a date and a time.'),
    })
    .strict(),
])
export type CampaignWhen = z.infer<typeof campaignWhen>

/** `POST /crm/campaign-sends` */
export const campaignSchedule = z
  .object({
    name: nonEmpty.max(200),
    channel: campaignSendChannel,
    audience: campaignAudience,
    message: nonEmpty.max(CAMPAIGN_MESSAGE_MAX).superRefine((text, ctx) => {
      const [unknown] = unknownCampaignBlanks(text)
      if (unknown !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `A campaign has nothing to put in {{${unknown}}}.` })
      }
    }),
    when: campaignWhen,
  })
  .strict()
export type CampaignSchedule = z.input<typeof campaignSchedule>
export type CampaignScheduleInput = z.output<typeof campaignSchedule>

export interface CampaignScheduled {
  id: string
  scheduledAt: string
  /** Who would get it if it went now. It is worked out again when it goes. */
  agreed: number
}

/** `PUT /crm/campaign-automations/:kind` */
export const campaignAutomationSwitch = z.object({ enabled: z.boolean() }).strict()

export interface CampaignResult {
  sent: number
  booked: number
  revenueHalalas: number
}

export interface CampaignSendRow extends CampaignResult {
  id: string
  name: string
  channel: string
  status: string
  scheduledAt: string | null
  /** Messages still to go. */
  waiting: number
  /** Messages the provider or this system refused. */
  refused: number
  /** The provider had no such channel when it was due. */
  unavailable: boolean
  cancellable: boolean
}

export interface CampaignAutomationRow {
  kind: CampaignAutomation
  enabled: boolean
  sent: number
  /** Null for the booking reminder: the booking came before it. */
  booked: number | null
  revenueHalalas: number | null
  /** Of the reminded bookings whose day has passed, the share not kept. */
  noShowPercent: number | null
}

export interface CampaignTemplateOption {
  id: string
  name: string
  channel: CampaignSendChannel
  body: string
}

export interface CampaignOverview {
  /** Channels a message can go out on here. */
  channels: CampaignSendChannel[]
  /** Nothing leaves: messages are simulated in this environment. */
  simulated: boolean
  timeZone: string
  figures: {
    bookings: number
    revenueHalalas: number
    /** Null with no active customer to take a share of. */
    optInPercent: number | null
    optOutPercent: number | null
  }
  audiences: Array<{ group: CampaignAudienceGroup; count: number }>
  /** The make most customers drive; null when no car is on record. */
  make: string | null
  automations: CampaignAutomationRow[]
  /** Switches act for every branch, so only someone who sees them all may. */
  mayAutomate: boolean
  campaigns: CampaignSendRow[]
  templates: CampaignTemplateOption[]
}
