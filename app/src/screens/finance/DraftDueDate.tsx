import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { queryKeys } from '@/data/useCollection'
import { bilingualReason } from '@/lib/refusal-text'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { updateInvoice, writeFailureMessage } from './api'

/** A new due date for a draft whose own has gone by.
 *
 *  The server refuses to issue an invoice that is due before its issue date
 *  (`checkInvoiceDueDate`), and never picks another date itself. This is where
 *  the person who agreed the terms does. Nothing is drawn while the draft's
 *  date is still good: the invoice form is where a date is chosen. */
export function DraftDueDate({ invoiceRef, dueDate }: { invoiceRef: string; dueDate: string }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const today = workshopToday(useWorkshopTimeZone())
  const [day, setDay] = useState('')
  const [saving, setSaving] = useState(false)

  if (dueDate >= today) return null

  async function save() {
    setSaving(true)
    try {
      await updateInvoice(invoiceRef, { dueDate: day })
      await client.invalidateQueries({ queryKey: queryKeys.all('invoices') })
      toast.show({ title: t('Due date changed') })
    } catch (error) {
      toast.show({
        title: t('Due date not changed'),
        description: bilingualReason(error, rtl) ?? t(writeFailureMessage(error, 'The due date could not be changed.')),
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <span className="mt-1.5 flex flex-col gap-1.5">
      <span className="text-xs font-normal text-orange-ink">
        {t('This date has passed. Choose a new due date before issuing the invoice.')}
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          min={today}
          value={day}
          onChange={(event) => setDay(event.target.value)}
          aria-label={t('New due date')}
          inputSize="sm"
        />
        <Button size="sm" variant="secondary" disabled={!day || saving} onClick={() => void save()}>
          {t('Change due date')}
        </Button>
      </span>
    </span>
  )
}
