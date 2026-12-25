// Design: project/workshop-flow/BookAppointment.dc.html
import { reminderSendAt } from '@contract'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { AutomationChannel } from '@/data/repository'
import { Pair } from './BookingPageLayout'

/** The two reminders the board offers with a booking. */
export const BOOKING_REMINDERS: readonly { channel: AutomationChannel; offsetMinutes: number; label: string }[] = [
  { channel: 'whatsapp', offsetMinutes: 24 * 60, label: 'WhatsApp 1 day before' },
  { channel: 'sms', offsetMinutes: 2 * 60, label: 'SMS 2 hours before' },
]

export type ReminderChoice = Record<AutomationChannel, boolean>

/** Whether a reminder's moment is still ahead for this booking. */
export function reminderAhead(date: string, startMinute: number, offsetMinutes: number, now = new Date()): boolean {
  return reminderSendAt(date, startMinute, offsetMinutes).getTime() > now.getTime()
}

/** The reminder ticks in the booking's summary (BookAppointment.dc.html).
 *
 *  A tick puts a reminder on the workshop's reminder list once the server has
 *  taken the booking. Nothing sends one by itself: staff send it from the
 *  reminders screen when it falls due, and the line underneath says so. */
export function BookingReminders({
  value,
  onChange,
  date,
  startMinute,
  linked,
}: {
  value: ReminderChoice
  onChange: (next: ReminderChoice) => void
  date: string
  startMinute: number | null
  /** The booking names a customer on record. A reminder needs one. */
  linked: boolean
}) {
  const { t } = usePreferences()
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
      <legend className="float-start mb-1 w-full p-0 text-[13px] font-semibold text-heading"><Pair source="Reminders" /></legend>
      {BOOKING_REMINDERS.map(({ channel, offsetMinutes, label }) => {
        const late = Boolean(date) && startMinute !== null && !reminderAhead(date, startMinute, offsetMinutes)
        const off = !linked || late
        return (
          <label key={channel} className="flex min-h-11 items-center gap-2.5 text-sm font-normal text-body">
            <input
              type="checkbox"
              name={`reminder-${channel}`}
              checked={value[channel] && !off}
              disabled={off}
              onChange={(event) => onChange({ ...value, [channel]: event.target.checked })}
              className="m-0 size-5 flex-shrink-0 accent-[var(--salis-blue)]"
            />
            <span>
              <Pair source={label} />
              {late ? <span className="block text-xs text-muted">{t('Too late for this booking')}</span> : null}
            </span>
          </label>
        )
      })}
      <p className="m-0 text-xs text-muted">
        {t(
          linked
            ? 'Added to the reminder list. Staff send them when they fall due.'
            : 'Pick a customer on record to add reminders.',
        )}
      </p>
    </fieldset>
  )
}
