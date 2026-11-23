/** Words for the insurer portal's codes.
 *
 *  Rows carry codes (`'surveyor'`, `'book_surveyor'`, `'headlamp'`); this turns
 *  each into the reader's language. Every label is a literal string passed to
 *  `t`, one per case, so the Arabic-completeness gate checks each of them — a
 *  lookup table of English strings passed to `t` would be dynamic and slip
 *  past it. The records' own names (a workshop, a customer, a claim line)
 *  arrive in both languages and are picked by direction, not translated. */
import { useMemo } from 'react'
import type { StatusTone } from '@/components/ui/StatusChip'
import type {
  InsActionCode,
  InsChipCode,
  InsDecisionChoice,
  InsLineChoice,
  InsOutcomeCode,
  InsPhotoKey,
  InsQueueRow,
  InsStaffRole,
  InsAutoRuleKey,
} from '@/data/repository/rows-insurer-portal'
import { usePreferences } from '@/providers/PreferencesProvider'

export { fill } from '@/screens/control-room/text'

/** `hot` is the solid-orange chip (a suspected claim, a declined line): the
 *  shared `StatusTone` set may or may not carry it, so the chip is a tone plus
 *  this flag and the row draws the orange itself. */
export interface InsChipView {
  label: string
  tone: Exclude<StatusTone, 'hot'>
  hot?: boolean
}

export function useInsText() {
  const { t, rtl } = usePreferences()

  return useMemo(() => {
    const chip = (code: InsChipCode): InsChipView => {
      switch (code) {
        case 'new':
          return { label: t('New'), tone: 'done' }
        case 'missing':
          return { label: t('Missing photos'), tone: 'attention' }
        case 'surveyor':
          return { label: t('Surveyor'), tone: 'attention' }
        case 'suspect':
          return { label: t('Suspected'), tone: 'attention', hot: true }
        case 'for_payment':
          return { label: t('For payment'), tone: 'progress' }
        case 'repair':
          return { label: t('Repair work'), tone: 'progress' }
        case 'extra':
          return { label: t('Extra item'), tone: 'attention' }
        case 'completed':
          return { label: t('Completed and closed'), tone: 'neutral' }
        case 'rejected':
          return { label: t('Rejected claim'), tone: 'neutral' }
        case 'accepted':
          return { label: t('Accepted'), tone: 'done' }
        case 'reduced':
          return { label: t('Reduced'), tone: 'attention' }
        case 'declined':
          return { label: t('Declined'), tone: 'attention', hot: true }
        case 'featured':
          return { label: t('Featured'), tone: 'done' }
        case 'watch':
          return { label: t('Watch'), tone: 'attention' }
        case 'invited':
          return { label: t('Invitation'), tone: 'neutral' }
        case 'ready':
          return { label: t('Ready'), tone: 'done' }
        case 'difference':
          return { label: t('Amount differs'), tone: 'attention' }
        case 'paid_out':
          return { label: t('Paid out'), tone: 'neutral' }
        case 'collecting':
          return { label: t('Being collected'), tone: 'progress' }
        case 'connected':
          return { label: t('Integrated'), tone: 'done' }
        case 'online':
          return { label: t('Online right now'), tone: 'done' }
      }
    }

    const action = (code: InsActionCode): string => {
      switch (code) {
        case 'review':
          return t('Review the claim')
        case 'request_photos':
          return t('Request photos')
        case 'book_surveyor':
          return t('Book a surveyor')
        case 'refer_investigation':
          return t('Refer for investigation')
        case 'create_payout':
          return t('Create a payout')
        case 'remind_workshop':
          return t('Remind the workshop')
        case 'review_extra':
          return t('Review the extra item')
        case 'adjust':
          return t('Adjust')
        case 'back_to_original':
          return t('Back to the original')
        case 'request_photo':
          return t('Request a photo')
        case 'schedule_review':
          return t('Schedule a review')
        case 'remind':
          return t('Remind')
        case 'request_correction':
          return t('Request a correction')
      }
    }

    const outcome = (code: InsOutcomeCode): string => {
      switch (code) {
        case 'review_opened':
          return t('Review opened')
        case 'opened':
          return t('Claim opened')
        case 'photos_requested':
          return t('Photos requested from the workshop')
        case 'surveyor_booked':
          return t('Surveyor booked for tomorrow 10 am')
        case 'referred_fraud':
          return t('Referred to the fraud team')
        case 'payout_created':
          return t('Payout PAY-26-0091 created')
        case 'reminder_sent':
          return t('Reminder sent')
        case 'extra_approved':
          return t('Extra item approved')
        case 'adjust_opened':
          return t('Adjustment opened')
        case 'back_original_done':
          return t('Returned to the original')
        case 'underside_photo_requested':
          return t('Front underside photo requested')
        case 'review_scheduled':
          return t('Review scheduled')
        case 'correction_requested':
          return t('Correction requested')
      }
    }

    const photo = (key: InsPhotoKey): string => {
      switch (key) {
        case 'front':
          return t('Front')
        case 'back':
          return t('Rear of the car')
        case 'right':
          return t('Right view')
        case 'left':
          return t('Left view')
        case 'right_side':
          return t('Right side')
        case 'bumper_close':
          return t('Bumper close-up')
        case 'headlamp':
          return t('Headlamp')
        case 'headlamp_close':
          return t('Headlamp close-up')
        case 'front_underside':
          return t('Front underside')
        case 'odometer':
          return t('Odometer reading')
        case 'vin':
          return t('Chassis number')
      }
    }

    const lineChoice = (code: InsLineChoice): string => {
      switch (code) {
        case 'accept':
          return t('Accept')
        case 'alternative':
          return t('Alternative')
        case 'reduce':
          return t('Reduce')
      }
    }

    const role = (code: InsStaffRole): string => {
      switch (code) {
        case 'reviewer':
          return t('Claims reviewer')
        case 'surveyor':
          return t('Surveyor')
        case 'finance':
          return t('Finance team')
        case 'manager':
          return t('Team manager')
      }
    }

    const decision = (code: InsDecisionChoice, amount: string): string => {
      switch (code) {
        case 'approve_adjusted':
          return t('Approve the adjusted {amount}').replace('{amount}', amount)
        case 'approve_full':
          return t('Approve in full {amount}').replace('{amount}', amount)
        case 'request_surveyor':
          return t('Request a surveyor')
        case 'reject':
          return t('Reject')
      }
    }

    const autoRule = (key: InsAutoRuleKey): string => {
      switch (key) {
        case 'under_threshold':
          return t('Under 3,000 and matching prices')
        case 'original_parts':
          return t('Original parts for vehicles under 3 years')
        case 'reject_expired':
          return t('Automatic rejection of expired policies')
      }
    }

    /** A record's own name in the reader's language, falling back to the one
     *  it has. */
    const name = (row: { name: string; nameAr: string | null }): string => (rtl ? row.nameAr || row.name : row.name)

    const rowTitle = (row: InsQueueRow): string => (rtl ? row.titleAr || row.title : row.title)
    const rowSubtitle = (row: InsQueueRow): string => (rtl ? row.subtitleAr || row.subtitle : row.subtitle)

    return { chip, action, outcome, photo, lineChoice, role, decision, autoRule, name, rowTitle, rowSubtitle }
  }, [t, rtl])
}
