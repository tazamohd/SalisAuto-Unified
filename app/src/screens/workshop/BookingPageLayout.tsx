// Design: project/workshop-flow/BookAppointment.dc.html
import { useId, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { Form, FormErrorSummary } from '@/components/ui/Form'
import type { ZodForm } from '@/components/ui/form/useZodForm'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { formatDate, formatDualDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The booking values the summary reads. */
type BookingValues = Record<string, unknown> & {
  serviceLabel: string
  bay: string
  scheduledDate: string
  timeLabel: string
  durationMins: string
}

/** The booking page's frame (BookAppointment.dc.html): numbered sections
 *  beside a summary with the one confirm action. On a phone the summary line
 *  and the confirm are pinned in the shell's `BottomActionBar`, inside the
 *  same `<form>` so Enter and the button submit alike.
 *
 *  The confirm stays enabled: pressing it with something missing runs the
 *  same validation as the modal and focuses the first gap, and the line under
 *  it says what is still missing before then, as the board's does. */
export function BookingPageLayout<TValues extends BookingValues>({
  form,
  compact,
  notice,
  bayLabel,
  technicianLabel,
  sections,
  extra,
  estimateHalalas,
  notes,
  reminders,
}: {
  form: ZodForm<TValues>
  compact: boolean
  notice?: ReactNode
  /** The bay as this reader sees it; empty until one is picked. */
  bayLabel: string
  technicianLabel?: string
  /** `needs`: the minutes the visit takes, said beside the heading. */
  sections: readonly { title: string; body: ReactNode; needs?: number }[]
  extra: ReactNode
  /** What the services picked come to before VAT; null when none is priced. */
  estimateHalalas: number | null
  /** The note field. */
  notes: ReactNode
  /** The reminder ticks, above the confirm. */
  reminders: ReactNode
}) {
  const { t, tPair, rtl } = usePreferences()
  const whyId = useId()
  const values = form.values
  const missing = !values.serviceLabel
    ? 'Pick a service'
    : !values.scheduledDate || !values.timeLabel
      ? 'Pick a free time'
      : !values.bay
        ? 'Pick a bay'
        : null
  const when =
    values.scheduledDate && values.timeLabel ? (
      <BookingWhen date={values.scheduledDate} time={values.timeLabel} />
    ) : (
      t('No time yet')
    )
  /* "From", as the board has it: the job may turn out to need more, and a
   * service without a price is not in the sum. */
  const estimate =
    estimateHalalas === null ? null : (
      <>
        {t('from')} <Money halalas={estimateHalalas} />
      </>
    )
  const confirm = (
    <Button
      type="submit"
      size="lg"
      className="h-auto min-h-[52px] w-full"
      loading={form.pending}
      aria-describedby={missing ? whyId : undefined}
    >
      <Pair source="Confirm booking" />
    </Button>
  )
  const why = missing ? (
    <span id={whyId} className={compact ? 'font-semibold text-orange-ink' : 'text-center text-xs text-muted'}>
      {t(missing)}
    </span>
  ) : null

  const body = sections.map((section, index) => {
    const pair = tPair(section.title)
    return (
      <section key={section.title} className="flex flex-col gap-3.5 rounded-lg border border-border bg-card p-3.5 md:p-6">
        <h2 className="m-0 font-display text-base font-bold text-heading">
          <span dir="ltr">{index + 1}</span> · {pair.primary}
          {pair.secondary ? <span lang={rtl ? 'en' : 'ar'} className="font-ui text-sm font-normal text-muted"> · {pair.secondary}</span> : null}
          {section.needs && section.needs > 0 ? (
            <span className="font-ui text-[13px] font-normal text-muted">
              {' '}
              · {t('needs')} <DurationText minutes={section.needs} />
            </span>
          ) : null}
        </h2>
        {section.body}
      </section>
    )
  })

  if (compact) {
    return (
      <Form form={form} className="flex flex-col gap-3">
        <FormErrorSummary />
        {notice}
        {body}
        {extra}
        <Card className="p-3.5">{notes}</Card>
        {reminders ? <Card className="p-3.5">{reminders}</Card> : null}
        {/* The shell pads for the bar alone; this clears its note line too. */}
        <div aria-hidden="true" className="h-6" />
        <BottomActionBar
          note={
            why ?? (
              <span className="flex flex-wrap justify-between gap-x-3 text-[13px] font-semibold text-heading">
                {when}
                {estimate ? <span>{estimate}</span> : null}
              </span>
            )
          }
        >
          {confirm}
        </BottomActionBar>
      </Form>
    )
  }

  return (
    <Form form={form}>
      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          {notice}
          {body}
          {extra}
        </div>
        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4" aria-label={t('Summary')}>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="m-0 font-display text-base font-bold text-heading">
              <Pair source="Summary" />
            </h2>
            <SummaryRow label="When">{when}</SummaryRow>
            <SummaryRow label="Duration">
              {Number(values.durationMins) > 0 ? <DurationText minutes={Number(values.durationMins)} /> : '—'}
            </SummaryRow>
            <SummaryRow label="Bay & technician">
              {[bayLabel || null, technicianLabel ?? null].filter(Boolean).join(' · ') || '—'}
            </SummaryRow>
            <SummaryRow label="Estimated cost before VAT">{estimate ?? '—'}</SummaryRow>
            {notes}
            {reminders ? <div className="border-0 border-t border-solid border-border pt-3">{reminders}</div> : null}
            <FormErrorSummary />
            {confirm}
            {why}
          </Card>
        </aside>
      </div>
    </Form>
  )
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
      <span className="text-muted">
        <Pair source={label} />
      </span>
      <span className="text-end font-semibold text-heading">{children}</span>
    </div>
  )
}

/** A label in both languages on one line, the reader's first. */
export function Pair({ source }: { source: string }) {
  const { tPair, rtl } = usePreferences()
  const { primary, secondary } = tPair(source)
  return (
    <span>
      {primary}
      {secondary ? <span lang={rtl ? 'en' : 'ar'}> · {secondary}</span> : null}
    </span>
  )
}

/** The day and time of a booking. An Arabic reader gets both calendars, as the
 *  day strip shows them; the Gregorian date is the one that is stored. */
export function BookingWhen({ date, time }: { date: string; time: string }) {
  const { language } = usePreferences()
  const day = new Date(`${date}T12:00:00Z`)
  const hijri = language === 'ar' ? formatDualDate(day)?.hijri.split(' ').slice(0, -1).join(' ') : null
  return (
    <span>
      {hijri ? <>{hijri} · </> : null}
      <span dir="ltr" lang="en" className="whitespace-nowrap font-mono">
        {formatDate(day, 'en', { ...(hijri ? {} : { weekday: 'short' }), day: 'numeric', month: 'short', timeZone: 'Asia/Riyadh' })} · {time}
      </span>
    </span>
  )
}

/** `90` as the board writes it: 1.5 h, and under an hour in minutes. */
export function DurationText({ minutes }: { minutes: number }) {
  const { t } = usePreferences()
  const hours = minutes >= 60
  return (
    /* One unit: a line break must not leave the number without its word. */
    <span className="whitespace-nowrap">
      <span dir="ltr" className="font-mono">{hours ? Math.round((minutes / 60) * 100) / 100 : minutes}</span>{' '}
      {t(hours ? 'h' : 'min')}
    </span>
  )
}
