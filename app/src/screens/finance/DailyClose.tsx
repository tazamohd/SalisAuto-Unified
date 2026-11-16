import { Fragment, useRef, useState, type ReactNode } from 'react'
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
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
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
import { AccountingMenu } from '@/screens/accounting/AccountingMenu'
import { newIdempotencyKey, writeFailureMessage } from './api'
import { BillingPhoneFrame } from './billing-phone-parts'
import { fromHalalas, toHalalas } from './money'

// Design: project/workshop-flow/DailyClose.dc.html
// Design (phone): project/workshop-flow/DailyClose.Mobile.dc.html
/** Also drawn on project/finance-flow/CashBox.dc.html
 *
 *  Daily close — the branch cash box, one session per business day.
 *
 *  Four tiles are the server's sums of the day's payments for this branch
 *  (`GET /daily-close`): cash, card, transfer, and the invoices paid. The
 *  cashier types only what is in the drawer — as one figure, or note by note
 *  in the denomination count, which fills that figure in; the variance shown
 *  while typing is `counted − expected` against the server's figure, and the
 *  server works it out again when the count is saved. A non-zero variance
 *  turns the card to the attention tone and needs a note before the day can be
 *  closed. A closed day is read-only.
 *
 *  The session rail is derived from the record and nothing else (`stageOf`).
 *  What the board draws and the API does not hold is left out rather than
 *  invented: the opening float, the per-receipt movement list with times and
 *  sources, petty-cash expenses, a session number, the posting of the
 *  difference to a cash-difference account, and the bank deposit — which is
 *  why the rail's last step is never marked done.
 *
 *  Live only: with no API there are no payments to sum, and the screen says
 *  so instead of showing zeros that would read as a quiet day. */

const COUNT_FIELD = 'daily-close-counted'
const NOTE_FIELD = 'daily-close-note'
const COINS_FIELD = 'daily-close-coins'

/** The session rail of the board, as `WorkflowStepper` stage keys. */
const SESSION_STAGES = ['Session open', 'Collecting', 'Count cash', 'Close session', 'Deposited'] as const
type SessionStage = (typeof SESSION_STAGES)[number]

/** Saudi riyal notes counted one by one; everything smaller is entered as a
 *  coin amount. */
const NOTES = [500, 200, 100, 50, 10, 5, 1] as const

/** Where the day's session is, from what the server holds:
 *
 *  - no record and no payment yet — the session has not started;
 *  - payments taken, or a record with no count — collecting;
 *  - a provisional count saved — counting, waiting for the close;
 *  - closed — the close is done and the bank deposit is the step left, which
 *    this system does not record. */
export function stageOf(view: DailyCloseView): SessionStage {
  const record = view.close
  if (record?.status === 'closed') return 'Deposited'
  if (record?.countedCashHalalas != null) return 'Count cash'
  if (record || view.expected.paymentCount > 0) return 'Collecting'
  return 'Session open'
}

/** Halalas → the plain decimal the counted field takes (`2743.50`), with
 *  integer arithmetic only. */
function halalasInput(halalas: number): string {
  return `${Math.trunc(halalas / 100)}.${String(halalas % 100).padStart(2, '0')}`
}

/** Today as `YYYY-MM-DD` on this device, the upper bound of the day picker. */
function localToday(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

type Header = (meta?: string, primary?: ReactNode) => ReactNode

export function DailyClose() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [date, setDate] = useState<string | undefined>(undefined)

  const day = useQuery({
    queryKey: dailyCloseKey(date ?? 'today'),
    queryFn: () => dailyCloseApi!.get(date),
    enabled: dailyCloseApi !== null,
  })

  const header: Header = (meta, primary) => (
    <>
      <AccountingMenu active="accounting" />
      <PageHeader
        title="Daily close"
        titleEn="Daily close"
        subtitle="One session per business day: count the drawer against the day's payments, then close it."
        breadcrumb={[{ label: 'Invoices', to: '/invoices' }, { label: 'Daily close' }]}
        primaryAction={primary}
      >
        <DatePill date={meta ? `${meta}T12:00:00` : undefined} />
      </PageHeader>
    </>
  )

  /* The phone draws its own sub-header and one scroller (DailyClose.Mobile). */
  const framed = (body: ReactNode, meta?: string) =>
    isMobile ? (
      <BillingPhoneFrame backTo="/invoices" title="Daily close" subtitle={meta}>
        {body}
      </BillingPhoneFrame>
    ) : (
      <div className="flex flex-col gap-6">
        {header(meta)}
        {body}
      </div>
    )

  if (!dailyCloseApi) {
    return framed(
        <Card padded>
          <p className="m-0 flex items-start gap-2 text-sm text-body">
            <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0 text-muted" />
            {t("The daily close sums the day's payments on the server. Set VITE_API_URL to run it against the API.")}
          </p>
        </Card>,
    )
  }

  if (day.isLoading) {
    return framed(
      <Card padded>
        <Loading label={t("Loading the day's payments...")} />
      </Card>,
      date,
    )
  }

  if (day.error || !day.data) {
    return framed(
        <Card padded>
          <ErrorState
            title={t("Couldn't load this")}
            description={day.error ? writeFailureMessage(day.error, t("The day's payments could not be read.")) : undefined}
            onRetry={() => void day.refetch()}
          />
        </Card>,
      date,
    )
  }

  /* Keyed by day, so switching days starts a fresh count. */
  return (
    <DailyCloseBody
      key={day.data.businessDate}
      view={day.data}
      header={header}
      picker={<DayPicker value={day.data.businessDate} onChange={setDate} />}
    />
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

function DailyCloseBody({ view, header, picker }: { view: DailyCloseView; header: Header; picker: ReactNode }) {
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
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [coins, setCoins] = useState('')
  const [note, setNote] = useState(record?.note ?? '')
  const [issues, setIssues] = useState<ValidationIssue[]>([])
  const [saving, setSaving] = useState<DailyCloseBody['action'] | null>(null)
  /* One key per attempt: a retry of the same count is a replay on the server. */
  const attempt = useRef<{ signature: string; key: string } | null>(null)

  const expected = closed && record ? record.expectedCashHalalas : view.expected.cashHalalas
  const countedHalalas = counted.trim() === '' ? null : toHalalas(counted)
  const variance = closed && record ? record.varianceHalalas : countedHalalas === null ? null : countedHalalas - expected
  const balanced = variance === 0
  const shownCounted = closed && record ? record.countedCashHalalas : countedHalalas

  const cardTotal = closed && record ? record.cardTotalHalalas : view.expected.cardHalalas
  const transferTotal = closed && record ? record.transferTotalHalalas : view.expected.transferHalalas
  const invoiceCount = closed && record ? record.invoiceCount : view.expected.invoiceCount
  const stage = stageOf(view)

  const noteValid = (raw: string) => raw.trim() === '' || /^\d+$/.test(raw.trim())
  const coinsHalalas = coins.trim() === '' ? 0 : toHalalas(coins)
  const coinsValid = coinsHalalas !== null && coinsHalalas >= 0

  /** A denomination edit fills the counted figure in, once every entry is a
   *  whole count and the coins an amount; clearing them all clears it. */
  function recount(nextNotes: Record<number, string>, nextCoins: string) {
    const coinPart = nextCoins.trim() === '' ? 0 : toHalalas(nextCoins)
    if (coinPart === null || coinPart < 0) return
    if (!NOTES.every((value) => noteValid(nextNotes[value] ?? ''))) return
    const empty = nextCoins.trim() === '' && NOTES.every((value) => (nextNotes[value] ?? '').trim() === '')
    if (empty) {
      setCounted('')
      return
    }
    const total = NOTES.reduce(
      (sum, value) => sum + Number((nextNotes[value] ?? '').trim() || 0) * value * 100,
      coinPart,
    )
    setCounted(halalasInput(total))
  }

  function validate(action: DailyCloseBody['action']): ValidationIssue[] {
    const found: ValidationIssue[] = []
    /* An invalid recount leaves the earlier total in place, so it must block. */
    const badNote = NOTES.find((value) => !noteValid(notes[value] ?? ''))
    if (badNote !== undefined) {
      found.push({ fieldId: `daily-close-note-${badNote}`, message: t('Enter the number of notes as a whole number.') })
    }
    if (!coinsValid) {
      found.push({ fieldId: COINS_FIELD, message: t('Enter the coins as an amount, e.g. 12.50.') })
    }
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
      className="flex flex-col gap-3"
    >
      <Bilingual en="Variance" as="h2" className="font-display text-lg font-bold text-heading" />
      <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        <dt className="text-body">{t('Counted cash')}</dt>
        <dd className="m-0 text-end">
          {shownCounted == null ? (
            <span className="text-muted">—</span>
          ) : (
            <Money halalas={shownCounted} className="font-semibold text-heading" />
          )}
        </dd>
        <dt className="text-body">{t('Expected in the drawer')}</dt>
        <dd className="m-0 text-end">
          <Money halalas={expected} className="text-body" />
        </dd>
      </dl>
      {variance === null ? (
        <p className="m-0 border-t border-border pt-3 text-sm text-muted">
          {t('Enter the counted cash to see the variance.')}
        </p>
      ) : (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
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
        </div>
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

  const body = (
    <>
      <section aria-label={t('Collected today')} className="flex flex-col gap-1">
        <span className="text-sm text-muted">{t('Collected today')}</span>
        <Money
          halalas={view.expected.cashHalalas + view.expected.cardHalalas + view.expected.transferHalalas + view.expected.otherHalalas}
          className="font-mono text-[32px] font-semibold text-heading"
        />
      </section>

      <div className="flex flex-col gap-2">
        <WorkflowStepper stages={SESSION_STAGES} current={stage} />
        {closed ? (
          <p className="m-0 flex items-start gap-2 text-xs text-muted">
            <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0" />
            {t("Banking a closed day's cash is not recorded in this system, so the deposit step stays open.")}
          </p>
        ) : null}
      </div>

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

      <div className="flex flex-wrap items-start gap-6">
        {!closed ? (
          <Card padded className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
            <Bilingual en="Count the drawer" as="h2" className="font-display text-xl font-bold text-heading" />
            {!mayWrite ? <ReadOnlyNotice message={t('Only a manager or an accountant can close the day.')} /> : null}
            <ValidationSummary issues={issues} />

            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-2 p-0">
                <Bilingual en="Cash count by denomination" size="sm" />
              </legend>
              <div className="grid grid-cols-3 items-center gap-x-3 gap-y-2 text-sm">
                <span aria-hidden="true" className="text-xs text-muted">{t('Note value')}</span>
                <span aria-hidden="true" className="text-xs text-muted">{t('Count')}</span>
                <span aria-hidden="true" className="text-end text-xs text-muted">{t('Amount')}</span>
                {NOTES.map((value) => {
                  const id = `daily-close-note-${value}`
                  const raw = notes[value] ?? ''
                  const valid = noteValid(raw)
                  return (
                    <Fragment key={value}>
                      <label htmlFor={id} className="font-mono text-heading">
                        <span className="sr-only">{t('Number of notes of')} </span>
                        <Money halalas={value * 100} />
                      </label>
                      <Input
                        id={id}
                        inputMode="numeric"
                        dir="ltr"
                        className="font-mono"
                        placeholder="0"
                        value={raw}
                        disabled={!mayWrite}
                        invalid={!valid}
                        onChange={(event) => {
                          const next = { ...notes, [value]: event.target.value }
                          setNotes(next)
                          recount(next, coins)
                        }}
                      />
                      <span className="text-end">
                        {valid && raw.trim() !== '' ? (
                          <Money halalas={Number(raw.trim()) * value * 100} className="text-body" />
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </span>
                    </Fragment>
                  )
                })}
                <label htmlFor={COINS_FIELD} className="text-heading">
                  {t('Coins (SAR)')}
                </label>
                <Input
                  id={COINS_FIELD}
                  inputMode="decimal"
                  dir="ltr"
                  className="font-mono"
                  placeholder="0.00"
                  value={coins}
                  disabled={!mayWrite}
                  invalid={!coinsValid}
                  onChange={(event) => {
                    setCoins(event.target.value)
                    recount(notes, event.target.value)
                  }}
                />
                <span className="text-end">
                  {coinsValid && coins.trim() !== '' ? (
                    <Money halalas={coinsHalalas} className="text-body" />
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </span>
              </div>
            </fieldset>

            <div className="flex flex-col gap-1.5 border-t border-border pt-4">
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
              </div>
            ) : null}
          </Card>
        ) : null}
        <div className="flex min-w-0 flex-[1_1_300px] flex-col">{varianceCard}</div>
      </div>

    </>
  )

  if (isMobile) {
    return (
      <BillingPhoneFrame
        backTo="/invoices"
        title="Daily close"
        subtitle={view.businessDate}
        primary={mayWrite ? primary : null}
        secondary={
          mayWrite && !closed ? (
            <Button variant="secondary" size="lg" disabled={saving !== null} loading={saving === 'open'} onClick={() => void save('open')}>
              {t('Save count')}
            </Button>
          ) : null
        }
      >
        {picker}
        {body}
      </BillingPhoneFrame>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {header(view.businessDate, primary)}
      {picker}
      {body}
    </div>
  )
}
