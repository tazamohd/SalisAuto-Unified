import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { ValidationSummary, type ValidationIssue } from '@/components/ui/ValidationSummary'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import {
  dailyCloseApi,
  dailyCloseKey,
  type DailyCloseBody,
  type DailyCloseView,
} from '@/data/repository/apis-daily-close'
import { formatDualDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { newIdempotencyKey, writeFailureMessage } from './api'
import { fromHalalas, toHalalas } from './money'

/** Daily close — the branch's end-of-day cash-up (DailyClose.dc.html).
 *
 *  Four tiles are the server's sums of the day's payments for this branch
 *  (`GET /daily-close`): cash, card, transfer, and the invoices paid. The
 *  cashier types only what is in the drawer; the variance shown while typing
 *  is `counted − expected` against the server's figure, and the server works
 *  it out again when the count is saved. A non-zero variance turns the card
 *  to the attention tone and needs a note before the day can be closed. A
 *  closed day is read-only.
 *
 *  Live only: with no API there are no payments to sum, and the screen says
 *  so instead of showing zeros that would read as a quiet day. */

const COUNT_FIELD = 'daily-close-counted'
const NOTE_FIELD = 'daily-close-note'

/** Today as `YYYY-MM-DD` on this device, the upper bound of the day picker. */
function localToday(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function DailyClose() {
  const { t } = usePreferences()
  const [date, setDate] = useState<string | undefined>(undefined)

  const day = useQuery({
    queryKey: dailyCloseKey(date ?? 'today'),
    queryFn: () => dailyCloseApi!.get(date),
    enabled: dailyCloseApi !== null,
  })

  const header = (meta?: string) => (
    <PageHeader
      title="Daily close"
      titleEn="Daily close"
      subtitle="Count the till against the day's payments, then close the day."
      breadcrumb={[{ label: t('Finance'), to: '/payments' }, { label: t('Daily close') }]}
    >
      <DatePill date={meta ? `${meta}T12:00:00` : undefined} />
    </PageHeader>
  )

  if (!dailyCloseApi) {
    return (
      <div className="flex flex-col gap-6">
        {header()}
        <Card padded>
          <p className="m-0 flex items-start gap-2 text-sm text-body">
            <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-muted" />
            {t("The daily close sums the day's payments on the server. Set VITE_API_URL to run it against the API.")}
          </p>
        </Card>
      </div>
    )
  }

  if (day.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {header(date)}
        <Card padded>
          <Loading label={t("Loading the day's payments...")} />
        </Card>
      </div>
    )
  }

  if (day.error || !day.data) {
    return (
      <div className="flex flex-col gap-6">
        {header(date)}
        <Card padded>
          <ErrorState
            title={t("Couldn't load this")}
            description={day.error ? writeFailureMessage(day.error, t("The day's payments could not be read.")) : undefined}
            onRetry={() => void day.refetch()}
          />
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {header(day.data.businessDate)}
      <DayPicker value={day.data.businessDate} onChange={setDate} />
      {/* Keyed by day, so switching days starts a fresh count. */}
      <DailyCloseBody key={day.data.businessDate} view={day.data} />
    </div>
  )
}

function DayPicker({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label htmlFor="daily-close-day" className="flex flex-col gap-1">
        <Bilingual en="Business day" size="sm" />
        <Input
          id="daily-close-day"
          type="date"
          value={value}
          max={localToday()}
          onChange={(event) => {
            if (event.target.value) onChange(event.target.value)
          }}
          className="font-mono"
          aria-label={t('Business day')}
        />
      </label>
    </div>
  )
}

function DailyCloseBody({ view }: { view: DailyCloseView }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const isMobile = useIsMobile()
  const record = view.close
  const closed = record?.status === 'closed'
  const mayWrite = can('payments', 'a')

  const [counted, setCounted] = useState(
    record?.countedCashHalalas != null ? fromHalalas(record.countedCashHalalas).toFixed(2) : '',
  )
  const [note, setNote] = useState(record?.note ?? '')
  const [issues, setIssues] = useState<ValidationIssue[]>([])
  const [saving, setSaving] = useState<DailyCloseBody['action'] | null>(null)
  /* One key per attempt: a retry of the same count is a replay on the server. */
  const attempt = useRef<{ signature: string; key: string } | null>(null)

  const expected = closed && record ? record.expectedCashHalalas : view.expected.cashHalalas
  const countedHalalas = counted.trim() === '' ? null : toHalalas(counted)
  const variance = closed && record ? record.varianceHalalas : countedHalalas === null ? null : countedHalalas - expected
  const balanced = variance === 0

  const cardTotal = closed && record ? record.cardTotalHalalas : view.expected.cardHalalas
  const transferTotal = closed && record ? record.transferTotalHalalas : view.expected.transferHalalas
  const invoiceCount = closed && record ? record.invoiceCount : view.expected.invoiceCount

  function validate(action: DailyCloseBody['action']): ValidationIssue[] {
    const found: ValidationIssue[] = []
    if (counted.trim() !== '' && countedHalalas === null) {
      found.push({ fieldId: COUNT_FIELD, message: t('Enter the counted cash as an amount, e.g. 1840.00.') })
    }
    if (action === 'close' && countedHalalas === null && counted.trim() === '') {
      found.push({ fieldId: COUNT_FIELD, message: t('Count the cash in the drawer before closing the day.') })
    }
    if (action === 'close' && variance !== null && variance !== 0 && note.trim() === '') {
      found.push({ fieldId: NOTE_FIELD, message: t('Explain the difference between the counted and the expected cash.') })
    }
    return found
  }

  async function save(action: DailyCloseBody['action']) {
    const found = validate(action)
    setIssues(found)
    if (found.length) return
    const body: DailyCloseBody =
      action === 'close'
        ? {
            action,
            businessDate: view.businessDate,
            countedCashHalalas: countedHalalas as number,
            ...(note.trim() ? { note: note.trim() } : {}),
          }
        : {
            action,
            businessDate: view.businessDate,
            ...(countedHalalas !== null ? { countedCashHalalas: countedHalalas } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
          }
    const signature = JSON.stringify(body)
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, key: newIdempotencyKey('close') }
    }
    setSaving(action)
    try {
      const next = await dailyCloseApi!.save(body, attempt.current.key)
      client.setQueryData(dailyCloseKey(view.businessDate), next)
      void client.invalidateQueries({ queryKey: ['daily-close'] })
      toast.show({
        title: action === 'close' ? t('Day closed') : t('Count saved'),
        description: view.businessDate,
      })
    } catch (error) {
      const message = writeFailureMessage(error, t('The daily close could not be saved.'))
      const field = (error as { field?: string } | null)?.field
      setIssues([{ fieldId: field === 'note' ? NOTE_FIELD : COUNT_FIELD, message }])
    } finally {
      setSaving(null)
    }
  }

  const varianceCard = (
    <Card
      padded
      tint={variance !== null && !balanced ? 'orange' : undefined}
      role="status"
      aria-label={t('Variance')}
      className="flex flex-col gap-2"
    >
      <Bilingual en="Variance" />
      {variance === null ? (
        <p className="m-0 text-sm text-muted">{t('Enter the counted cash to see the variance.')}</p>
      ) : (
        <>
          <Money
            halalas={variance}
            className={balanced ? 'text-[26px] font-semibold text-heading' : 'text-[26px] font-semibold text-orange-ink'}
          />
          <p className={balanced ? 'm-0 flex items-center gap-1.5 text-sm text-blue-ink' : 'm-0 flex items-center gap-1.5 text-sm text-orange-ink'}>
            <Icon name={balanced ? 'CircleCheck' : 'AlertTriangle'} size={16} />
            {balanced
              ? t('The drawer matches the expected cash.')
              : variance < 0
                ? t('The drawer is short of the expected cash.')
                : t('The drawer holds more than the expected cash.')}
          </p>
        </>
      )}
    </Card>
  )

  const primary =
    !closed && mayWrite ? (
      <Button
        variant="primary"
        size="lg"
        loading={saving === 'close'}
        disabled={saving !== null}
        onClick={() => void save('close')}
        className={isMobile ? 'flex-1' : undefined}
      >
        {t('Close the day')}
      </Button>
    ) : null

  return (
    <>
      <KpiGrid label="The day's payments">
        <KpiCard
          label={t('Expected in the drawer')}
          labelEn="Expected in the drawer"
          icon="Banknote"
          value={<Money halalas={expected} bare />}
          context={t('SAR, from cash payments')}
        />
        <KpiCard
          label={t('mada and cards')}
          labelEn="mada and cards"
          icon="CreditCard"
          value={<Money halalas={cardTotal} bare />}
          context={t('SAR, Mada, Visa and Mastercard')}
        />
        <KpiCard
          label={t('Transfers')}
          labelEn="Transfers"
          icon="Landmark"
          value={<Money halalas={transferTotal} bare />}
          context={t('SAR, bank transfers')}
        />
        <KpiCard
          label={t('Invoices paid')}
          labelEn="Invoices paid"
          icon="FileText"
          value={invoiceCount}
          context={`${view.expected.paymentCount} ${t('payments')}`}
        />
      </KpiGrid>

      {view.expected.otherHalalas > 0 ? (
        <p className="m-0 flex items-center gap-2 text-sm text-body">
          <Icon name="Info" size={16} className="text-muted" />
          {t('Cheques and store credit, not counted in the drawer:')}{' '}
          <Money halalas={view.expected.otherHalalas} className="font-semibold text-heading" />
        </p>
      ) : null}

      {closed && record ? (
        <Card padded className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Bilingual en="This day is closed" as="h2" className="font-display text-xl font-bold text-heading" />
            <StatusChip tone="done">{t('Closed')}</StatusChip>
          </div>
          <dl className="m-0 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted">{t('Counted cash')}</dt>
              <dd className="m-0">
                <Money halalas={record.countedCashHalalas ?? 0} className="font-semibold text-heading" />
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted">{t('Closed at')}</dt>
              <dd className="m-0 text-sm text-body">
                {record.closedAt ? formatDualDate(record.closedAt)?.gregorian ?? record.closedAt : '—'}
              </dd>
            </div>
          </dl>
          {record.note ? <p className="m-0 text-sm text-body">{record.note}</p> : null}
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-6">
        {!closed ? (
          <Card padded className="flex min-w-0 flex-[999_1_360px] flex-col gap-4">
            <Bilingual en="Count the drawer" as="h2" className="font-display text-xl font-bold text-heading" />
            {!mayWrite ? <ReadOnlyNotice message={t('Only a manager or an accountant can close the day.')} /> : null}
            <ValidationSummary issues={issues} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor={COUNT_FIELD}>
                <Bilingual en="Counted cash (SAR)" size="sm" />
              </label>
              <Input
                id={COUNT_FIELD}
                inputMode="decimal"
                dir="ltr"
                className="font-mono"
                placeholder="0.00"
                value={counted}
                disabled={!mayWrite}
                invalid={issues.some((issue) => issue.fieldId === COUNT_FIELD)}
                aria-describedby={`${COUNT_FIELD}-hint`}
                onChange={(event) => setCounted(event.target.value)}
              />
              <p id={`${COUNT_FIELD}-hint`} className="m-0 text-xs text-muted">
                {t('The notes and coins in the drawer, without the opening float.')}
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={NOTE_FIELD}>
                <Bilingual en="Variance reason (required)" size="sm" />
              </label>
              <Textarea
                id={NOTE_FIELD}
                rows={2}
                maxLength={500}
                value={note}
                disabled={!mayWrite}
                invalid={issues.some((issue) => issue.fieldId === NOTE_FIELD)}
                aria-describedby={`${NOTE_FIELD}-hint`}
                onChange={(event) => setNote(event.target.value)}
              />
              <p id={`${NOTE_FIELD}-hint`} className="m-0 text-xs text-muted">
                {t('Required when the count does not match.')}
              </p>
            </div>
            {mayWrite && !isMobile ? (
              <div className="flex flex-wrap justify-end gap-3">
                <Button
                  variant="secondary"
                  size="lg"
                  loading={saving === 'open'}
                  disabled={saving !== null}
                  onClick={() => void save('open')}
                >
                  {t('Save count')}
                </Button>
                {primary}
              </div>
            ) : null}
          </Card>
        ) : null}
        <div className="flex min-w-0 flex-[1_1_300px] flex-col">{varianceCard}</div>
      </div>

      {mayWrite && isMobile && primary ? (
        <BottomActionBar
          secondary={{ label: t('Save count'), icon: 'Save', onClick: () => void save('open'), disabled: saving !== null }}
        >
          {primary}
        </BottomActionBar>
      ) : null}
    </>
  )
}
