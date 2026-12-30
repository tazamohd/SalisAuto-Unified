/** Campaigns (BOARD-030): who can be chosen, how long a visit counts as coming
 *  from a message, and which messages go out by themselves. Pure: no I/O and
 *  no clock. */

/** What the page's figures look back over. */
export const CAMPAIGN_WINDOW_DAYS = 90

/** A booking made within this many days of a message counts as coming from it;
 *  when several messages reached the customer, the latest one has it. */
export const CAMPAIGN_ATTRIBUTION_DAYS = 14

/** A customer gets the same automated campaign at most once in this many days. */
export const CAMPAIGN_AUTOMATION_REPEAT_DAYS = 90

/** How far ahead a send may be scheduled. */
export const CAMPAIGN_SCHEDULE_MAX_DAYS = 90

/** «Not in for six months», for the audience and for the win-back message. */
export const CAMPAIGN_LAPSED_MONTHS = 6

/** A customer whose last visit is within this many months is an active one. */
export const CAMPAIGN_ACTIVE_MONTHS = 12

/** The hours, on the workshop's own clock, the daily run may start in. */
export const CAMPAIGN_DAILY_FROM_HOUR = 9
export const CAMPAIGN_DAILY_UNTIL_HOUR = 12

export const CAMPAIGN_MESSAGE_MAX = 600

export const CAMPAIGN_AUDIENCE_GROUPS = ['service_due', 'not_seen', 'make', 'no_ac_service'] as const
export type CampaignAudienceGroup = (typeof CAMPAIGN_AUDIENCE_GROUPS)[number]

export const CAMPAIGN_AUTOMATIONS = ['service_due', 'booking_reminder', 'win_back'] as const
export type CampaignAutomation = (typeof CAMPAIGN_AUTOMATIONS)[number]

/** The only blanks a campaign can fill in: it knows who it is written to, not
 *  which car, booking or invoice it is about. */
export const CAMPAIGN_PLACEHOLDERS = ['customer.name', 'org.name'] as const

const BLANK = /\{\{\s*([^{}]*?)\s*\}\}/g

/** The blanks in `text` a campaign has nothing to put in. */
export function unknownCampaignBlanks(text: string): string[] {
  const names = [...text.matchAll(BLANK)].map((match) => match[1] ?? '')
  return [...new Set(names.filter((name) => !(CAMPAIGN_PLACEHOLDERS as readonly string[]).includes(name)))]
}

export function renderCampaignMessage(text: string, values: Record<(typeof CAMPAIGN_PLACEHOLDERS)[number], string>): string {
  return text.replace(BLANK, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? values[name as keyof typeof values] : whole,
  )
}

/** «Service due» and «we have missed you» never reach one customer closer
 *  together than this, whichever of the two went first. */
export const CAMPAIGN_AUTOMATION_GAP_DAYS = 14

/** How many SMS a text is billed as: 160 plain Latin characters to one, 70 of
 *  anything else, a little fewer in each once it takes more than one. */
export function smsParts(text: string): number {
  const plain = [...text].every((character) => character <= '\u007e')
  const [single, joined] = plain ? [160, 153] : [70, 67]
  return text.length <= single ? 1 : Math.ceil(text.length / joined)
}
