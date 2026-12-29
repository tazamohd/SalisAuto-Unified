// Design: project/workshop-flow/VehicleProfile.dc.html
import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { isLive, maintenanceApi, type DeclinedJobRow } from '@/data/repository'
import {
  fetchVehicleReminders,
  remindOfDeclinedWork,
  vehicleRemindersKey,
  type VehicleReminderRow,
} from '@/data/vehicle-profile'
import { DATE, dateLocale, formatDate } from '@/lib/format'
import { todayIso } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { serviceForecast, type OdometerPoint } from './service-forecast'
import { repositoryMessage, serverFieldError } from './writes'

/** What the board suggests: "at 49,200 km or in 30 days" on a car reading
 *  48,200. The advisor may change either before saving. */
const REMIND_AFTER_KM = 1000
const REMIND_AFTER_DAYS = 30
/** The contract's ceiling for what a reminder is for. */
const SERVICE_TYPE_MAX = 80

const OPEN = new Set(['pending', 'due', 'sent'])

/** The car's service reminders; live builds only. */
export function useVehicleReminders(vehicleId: string | undefined) {
  return useQuery({
    queryKey: vehicleRemindersKey(vehicleId ?? ''),
    queryFn: () => fetchVehicleReminders(vehicleId!),
    enabled: isLive && Boolean(vehicleId),
  })
}

const grouped = (km: number, language: 'ar' | 'en') => new Intl.NumberFormat(dateLocale(language)).format(km)

/** The board's reminder line under one deferred item: the reminder that is
 *  set, or the button that sets one. */
export function DeferredReminder({
  row,
  vehicleId,
  currentKm,
  reminders,
  failed,
  canAdd,
}: {
  row: DeclinedJobRow
  vehicleId: string
  currentKm: number | undefined
  /** `undefined` until the car's reminders have been read. */
  reminders: readonly VehicleReminderRow[] | undefined
  /** They could not be read, so whether one is set is not known. */
  failed: boolean
  canAdd: boolean
}) {
  const { t, language } = usePreferences()
  const [setting, setSetting] = useState(false)
  if (failed) return <span className="text-xs text-muted">{t('The reminders could not be read.')}</span>
  if (!reminders || !row._id) return null
  const open = reminders.find(
    (reminder) => reminder.createdFrom === 'declined_job' && reminder.sourceId === row._id && OPEN.has(reminder.status),
  )
  if (open) {
    const at = open.dueKm === null ? null : `${grouped(open.dueKm, language)} ${t('km')}`
    const on = open.dueDate === null ? null : formatDate(open.dueDate, language, DATE)
    const key = at && on ? 'Reminder at {km} or on {date}' : at ? 'Reminder at {km}' : 'Reminder on {date}'
    return (
      <span className="flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
        <Icon name="Bell" size={12} />
        {t(key).replace('{km}', at ?? '').replace('{date}', on ?? '')}
      </span>
    )
  }
  if (!canAdd) return null
  return (
    <>
      <Button
        variant="secondary"
        className="mt-1 min-h-11 self-start"
        aria-label={`${t('Set reminder')}: ${row.description}`}
        onClick={() => setSetting(true)}
      >
        <Icon name="Bell" size={14} />
        {t('Set reminder')}
      </Button>
      {setting ? (
        <DeferredReminderModal
          row={row}
          sourceId={row._id}
          vehicleId={vehicleId}
          currentKm={currentKm}
          onClose={() => setSetting(false)}
        />
      ) : null}
    </>
  )
}

const reminderForm = z
  .object({ dueKm: z.string(), dueDate: z.string() })
  .refine((values) => values.dueKm.trim() !== '' || values.dueDate !== '', {
    message: 'Enter a mileage, a date, or both.',
    path: ['dueKm'],
  })
  .refine((values) => values.dueKm.trim() === '' || /^\d{1,8}$/.test(values.dueKm.trim()), {
    message: 'not a whole number of kilometres',
    path: ['dueKm'],
  })

function DeferredReminderModal({
  row,
  sourceId,
  vehicleId,
  currentKm,
  onClose,
}: {
  row: DeclinedJobRow
  sourceId: string
  vehicleId: string
  currentKm: number | undefined
  onClose: () => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const form = useZodForm({
    schema: reminderForm,
    initial: {
      dueKm: currentKm ? String(currentKm + REMIND_AFTER_KM) : '',
      dueDate: todayIso(new Date(Date.now() + REMIND_AFTER_DAYS * 86_400_000)),
    },
    async onSubmit(values) {
      try {
        await remindOfDeclinedWork({
          vehicleId,
          sourceId,
          serviceType: row.description.trim().slice(0, SERVICE_TYPE_MAX).trim(),
          ...(values.dueKm.trim() ? { dueKm: Number(values.dueKm) } : {}),
          ...(values.dueDate ? { dueDate: values.dueDate } : {}),
        })
      } catch (cause) {
        throw serverFieldError(cause) ?? new Error(repositoryMessage(cause, t, rtl) ?? String(cause))
      }
      void client.invalidateQueries({ queryKey: vehicleRemindersKey(vehicleId) })
      toast.show({ title: t('Reminder set'), description: row.description })
      onClose()
    },
  })
  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (!form.pending && (await confirmDiscard())) onClose()
  }
  return (
    <Modal
      open
      onClose={() => void close()}
      variant="crud"
      icon="Bell"
      title={t('Set reminder')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Set reminder')}
          </Button>
        </>
      }
    >
      <Form form={form}>
        <p className="m-0 text-sm font-semibold text-heading">{row.description}</p>
        <p className="m-0 text-[13px] text-muted">
          {t('Due at the mileage or on the date, whichever comes first. Your team is told then; nothing is sent to the customer by itself.')}
        </p>
        <FormErrorSummary />
        <Field name="dueKm" label="At mileage" kind="number" unit="km" />
        <Field name="dueDate" label="On date" kind="date" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Set reminder')}
        </button>
      </Form>
    </Modal>
  )
}

/** The month a forecast lands in, in both calendars the design pairs. */
function dualMonth(at: Date): { hijri: string; gregorian: string } {
  const month = { month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' } as const
  const parts = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', month).formatToParts(at)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? ''
  return {
    hijri: `${part('month')} ${part('year')}هـ`,
    gregorian: new Intl.DateTimeFormat('en-GB', { ...month, month: 'short' }).format(at),
  }
}

/** The board's blue «اقتراح فقط · Suggestion only» card. Drawn only when the
 *  car's own readings and a mileage it is due at support it. */
export function ServiceSuggestion({
  vehicleId,
  points,
  reminders,
}: {
  vehicleId: string
  points: readonly OdometerPoint[]
  reminders: readonly VehicleReminderRow[] | undefined
}) {
  const { t, language } = usePreferences()
  /* The same read, under the same key, as the "Next service due" panel. */
  const schedule = useQuery({
    queryKey: ['vehicle-maintenance', vehicleId],
    queryFn: () => maintenanceApi!.forVehicle(vehicleId),
    enabled: maintenanceApi !== null,
  })
  const forecast = useMemo(
    () =>
      serviceForecast(points, [
        ...(schedule.data?.rows ?? []).map((row) => row.dueKm),
        /* Work the customer declined is not the car's next service. */
        ...(reminders ?? [])
          .filter((row) => row.createdFrom !== 'declined_job' && OPEN.has(row.status))
          .map((row) => row.dueKm),
      ]),
    [points, schedule.data, reminders],
  )
  if (!forecast) return null
  const month = dualMonth(forecast.at)
  return (
    <Card tint="blue" className="flex flex-col gap-1 px-4 py-3.5">
      <span className="text-xs font-semibold text-salis-blue-ink">{t('Suggestion only')}</span>
      <p className="m-0 text-sm text-heading">
        {t('At about {rate} km a month, the next service ({due} km) is expected around {month}.')
          .replace('{rate}', grouped(forecast.kmPerMonth, language))
          .replace('{due}', grouped(forecast.dueKm, language))
          .replace('{month}', language === 'ar' ? `${month.hijri} (${formatDate(forecast.at, 'ar', { month: 'long', year: 'numeric' })})` : `${month.gregorian} (${month.hijri})`)}
      </p>
    </Card>
  )
}
