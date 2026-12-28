import { Field } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isPastDue } from '@contract/rules/overdue'

/** The new-invoice form's due date, with a line under it when the date has
 *  already passed (FI14): the server refuses to save an invoice due before
 *  today (`checkInvoiceDueDate`), so the line says which dates it takes. */
export function InvoiceDueDateField({ saved, failed, shown }: {
  saved: boolean
  /** The default could not be read. */
  failed: boolean
  /** The date the field holds, `YYYY-MM-DD`. */
  shown: string
}) {
  const { t } = usePreferences()
  const today = workshopToday(useWorkshopTimeZone())
  return (
    <div className="flex flex-col gap-1.5">
      <Field
        name="dueDate"
        label="Due date"
        kind="date"
        required
        hint={!saved && failed ? 'The default due date could not be read. Enter the due date.' : undefined}
        readOnly={saved}
      />
      {!saved && shown && isPastDue(shown, today) ? (
        <p role="status" className="m-0 flex items-center gap-1.5 text-xs text-salis-orange-ink">
          <Icon name="AlertTriangle" size={13} className="flex-shrink-0" />
          {t('This due date has passed.')} {t('Choose today or a later date.')}
        </p>
      ) : null}
    </div>
  )
}
