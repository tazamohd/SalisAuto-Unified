import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobileFilterDrawer, MobilePageHeader, MobileTotals } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { formatSar } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { can, canApprove } from '@/data/rbac'
import { RepositoryError, budgetsApi, type BudgetRow, type BudgetStatus } from '@/data/repository'
import { fromHalalas, typedHalalas } from '@/screens/finance/money'
import { AmountError, isUnreadableAmount } from '@/screens/finance/AmountError'
import { bilingualReason } from '@/lib/refusal-text'
import { NotTrackedNote, PeriodNote, PeriodPicker, ReportState, usePeriodChoice } from './PeriodControls'
import { ReportGap, ServerTotalsNote } from './ReportControls'
import { HalalasCell } from './StatementViews'
import { useBudgets, useFinancialStatements } from './useFinanceStatements'

/** Budget Management (BLK-013 wave 2, pack AA).
 *
 *  A budget is a planned amount for one chart-of-accounts account over one
 *  period — the only thing on the finance screens the ledger cannot answer, so
 *  it is the one thing stored (`budgets`, `drizzle/0030`). Its actual is not
 *  stored: `GET /budgets` derives it from the posted journal lines on that
 *  account over the budget's own dates, and the variance is actual − budget.
 *
 *  The lifecycle is enforced by the server (`BUDGET_TRANSITIONS`): a draft is
 *  submitted, a submitted budget is approved or returned to draft, an approved
 *  one is closed. Approval runs through the existing approval authority — the
 *  `accounting:a` grant, the role's SAR ceiling against the amount, and the
 *  rule that whoever submitted it may not approve it. The buttons here only
 *  hide what the server would refuse; the server decides. */
export function BudgetManagement() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { role, user } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useBudgets(query)
  const data = report.data
  const [creating, setCreating] = useState(false)
  const [returning, setReturning] = useState<BudgetRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const mayCreate = can('accounting', 'c', role)
  const mayEdit = can('accounting', 'e', role)
  const mayDecide = can('accounting', 'a', role)

  const periodPicker = budgetsApi ? (
    <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} />
  ) : null
  const newBudget =
    budgetsApi && mayCreate ? (
      <Button size={isMobile ? 'lg' : 'md'} onClick={() => setCreating(true)}>
        <Icon name="Plus" size={15} />
        {t('New Budget')}
      </Button>
    ) : null

  /* On a phone the period picker goes behind the header's filter trigger
   * and New Budget becomes a full-width control under the totals, where a
   * thumb reaches it; both beside a 34/40 title do not fit 390px. */
  const header = isMobile ? (
    <MobilePageHeader
      icon="Target"
      title="Budget Management"
      subtitle={t('Planned amounts per account, against the posted ledger')}
      actions={periodPicker ? <MobileFilterDrawer label="Filters">{periodPicker}</MobileFilterDrawer> : null}
    />
  ) : (
    <FeatureHeader
      icon="Target"
      title="Budget Management"
      subtitle="Planned amounts per account, against the posted ledger"
      actions={
        budgetsApi ? (
          <>
            {periodPicker}
            {newBudget}
          </>
        ) : null
      }
    />
  )

  if (budgetsApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="Target"
          title="Budget Management"
          collection="GET /budgets"
          detail="Budgets are stored by the server and compared with the posted ledger there. This build has no API configured, so no budget is shown and none can be recorded."
        />
      </div>
    )
  }

  async function move(row: BudgetRow, to: BudgetStatus, reason?: string) {
    setBusy(row.id)
    try {
      await budgetsApi!.transition(row.id, to, reason)
      await client.invalidateQueries({ queryKey: ['budgets'] })
      toast.show({ title: t(TRANSITION_DONE[to]), description: row.code })
    } catch (cause) {
      toast.show({
        title: t('The budget was not changed'),
        description: bilingualReason(cause, rtl) ?? (cause instanceof RepositoryError ? cause.message : String(cause)),
        error: true,
      })
    } finally {
      setBusy(null)
    }
  }

  const byStatus = (status: string) => data?.totals.byStatus.find((s) => s.status === status)?.count ?? 0
  const stats: Stat[] = data
    ? [
        {
          label: 'Approved Budget',
          value: formatSar(fromHalalas(data.totals.approvedBudgetHalalas)),
          caption: 'Approved and closed budgets',
          highlight: true,
        },
        {
          label: 'Actual Against Them',
          value: formatSar(fromHalalas(data.totals.approvedActualHalalas)),
          caption: 'Posted on the same accounts and dates',
          tone: 'info',
        },
        { label: 'Awaiting Approval', value: byStatus('submitted'), caption: 'Submitted', tone: 'warning' },
        { label: 'Drafts', value: byStatus('draft'), caption: 'Not yet submitted' },
      ]
    : []

  const actions = (row: BudgetRow) => {
    const pending = busy === row.id
    const iSubmitted = Boolean(user?.id) && row.submittedBy === user?.id
    const buttons = []
    if (row.status === 'draft' && mayEdit) {
      buttons.push(
        <Button key="submit" size="sm" variant="outline" disabled={pending} onClick={() => void move(row, 'submitted')}>
          {t('Submit')}
        </Button>,
      )
    }
    if (row.status === 'submitted' && mayDecide) {
      const withinCeiling = canApprove(role, fromHalalas(row.amountHalalas), 'accounting')
      buttons.push(
        <Button
          key="approve"
          size="sm"
          disabled={pending || iSubmitted || !withinCeiling}
          title={iSubmitted ? t('You submitted this budget, so it needs a different approver.') : !withinCeiling ? t('Above your approval ceiling') : undefined}
          onClick={() => void move(row, 'approved')}
        >
          {t('Approve')}
        </Button>,
        <Button key="return" size="sm" variant="subtle" disabled={pending} onClick={() => setReturning(row)}>
          {t('Return')}
        </Button>,
      )
    }
    if (row.status === 'approved' && mayEdit) {
      buttons.push(
        <Button key="close" size="sm" variant="outline" disabled={pending} onClick={() => void move(row, 'closed')}>
          {t('Close')}
        </Button>,
      )
    }
    return buttons.length ? <div className="flex flex-wrap justify-end gap-1.5">{buttons}</div> : null
  }

  const columns: Column<BudgetRow>[] = [
    { header: 'Code', cell: (b) => b.code, code: true },
    {
      header: 'Account',
      cell: (b) => (
        <span className="font-medium text-heading">
          <span dir="ltr" className="font-mono">{b.accountCode}</span> {b.accountName ?? ''}
        </span>
      ),
    },
    { header: 'Period', cell: (b) => `${b.periodStart} → ${b.periodEnd}`, code: true },
    { header: 'Budget', cell: (b) => <HalalasCell value={b.amountHalalas} strong />, className: 'text-end' },
    { header: 'Actual', cell: (b) => <HalalasCell value={b.actualHalalas ?? 0} />, className: 'text-end' },
    { header: 'Variance', cell: (b) => <HalalasCell value={b.varianceHalalas ?? 0} />, className: 'text-end' },
    { header: 'Status', cell: (b) => <StatusTag status={b.status} /> },
    { header: 'Actions', cell: (b) => actions(b), className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading budgets..."
      />
      {data ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /budgets" />
          {isMobile ? (
            <MobileTotals
              label="Totals"
              items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
            />
          ) : (
            <StatRow stats={stats} />
          )}
          {isMobile && newBudget ? <div className="flex flex-col">{newBudget}</div> : null}
          {data.actualsScope === 'branch' ? (
            <NotTrackedNote title="Your branch's postings only">
              {t('Budgets are organization-wide, but your access covers one branch, so the actuals beside them are the journal lines posted in your branch.')}
            </NotTrackedNote>
          ) : null}
          <DataTable
            caption="Budgets"
            columns={columns}
            rows={data.rows}
            rowKey={(b) => b.id}
            empty={
              <p className="m-0 p-4 text-center text-[13px] text-muted">
                {t('No budget covers this period yet.')}
              </p>
            }
            mobileCard={(b) => (
              <>
                <MobileCardHeader title={`${b.code} · ${b.accountCode} ${b.accountName ?? ''}`} trailing={<StatusTag status={b.status} />} />
                <MobileCardRow label={t('Period')} value={`${b.periodStart} → ${b.periodEnd}`} />
                <MobileCardRow label={t('Budget')}>
                  <HalalasCell value={b.amountHalalas} strong />
                </MobileCardRow>
                <MobileCardRow label={t('Actual')}>
                  <HalalasCell value={b.actualHalalas ?? 0} />
                </MobileCardRow>
                <MobileCardRow label={t('Variance')}>
                  <HalalasCell value={b.varianceHalalas ?? 0} />
                </MobileCardRow>
                {actions(b)}
              </>
            )}
          />
          <p className="m-0 text-[12.5px] text-muted">
            {t('Variance is the actual less the budget. The actual is the posted movement on the account over the budget’s own dates, on the side the account grows.')}
          </p>
        </>
      ) : null}
      {creating ? <NewBudgetModal onClose={() => setCreating(false)} /> : null}
      {returning ? (
        <ReturnModal
          row={returning}
          onClose={() => setReturning(null)}
          onReturn={async (reason) => {
            await move(returning, 'draft', reason)
            setReturning(null)
          }}
        />
      ) : null}
    </div>
  )
}

const TRANSITION_DONE: Record<BudgetStatus, string> = {
  draft: 'Budget returned to draft',
  submitted: 'Budget submitted',
  approved: 'Budget approved',
  closed: 'Budget closed',
}

const STATUS_LABEL: Record<BudgetStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  approved: 'Approved',
  closed: 'Closed',
}

function StatusTag({ status }: { status: BudgetStatus }) {
  const { t } = usePreferences()
  const tone =
    status === 'submitted'
      ? 'bg-tint-orange text-salis-orange'
      : status === 'approved'
        ? 'bg-tint-blue text-salis-blue'
        : 'bg-inset text-muted'
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
      {t(STATUS_LABEL[status] ?? status)}
    </span>
  )
}

function NewBudgetModal({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  /* The accounts to budget against, from the chart itself. */
  const chart = useFinancialStatements({})
  const [accountCode, setAccountCode] = useState('')
  const [periodStart, setPeriodStart] = useState('')
  const [periodEnd, setPeriodEnd] = useState('')
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const amountHalalas = typedHalalas(amount)
  const valid =
    accountCode !== '' &&
    periodStart !== '' &&
    periodEnd !== '' &&
    periodStart <= periodEnd &&
    amountHalalas !== null &&
    amountHalalas > 0

  async function save() {
    if (!valid || amountHalalas === null) return
    setSaving(true)
    setError(null)
    try {
      const row = await budgetsApi!.create({
        accountCode,
        periodStart,
        periodEnd,
        amountHalalas,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      })
      await client.invalidateQueries({ queryKey: ['budgets'] })
      toast.show({ title: t('Budget recorded'), description: row.code })
      onClose()
    } catch (cause) {
      setError(cause instanceof RepositoryError ? cause.message : String(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="Target"
      title={t('New Budget')}
      dismissible={!saving}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void save()} disabled={!valid || saving}>
            {t('Save draft')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1" htmlFor="budget-account">
          <span className="text-[12px] font-medium text-muted">{t('Account')}</span>
          <Select
            id="budget-account"
            size="md"
            value={accountCode}
            onChange={(event) => setAccountCode(event.target.value)}
          >
            <option value="">{t('Choose an account')}</option>
            {(chart.data?.accounts ?? []).map((a) => (
              <option key={a.code} value={a.code}>
                {a.code} · {a.name}
              </option>
            ))}
          </Select>
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1" htmlFor="budget-start">
            <span className="text-[12px] font-medium text-muted">{t('Period start')}</span>
            <Input id="budget-start" type="date" inputSize="md" dir="ltr" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1" htmlFor="budget-end">
            <span className="text-[12px] font-medium text-muted">{t('Period end')}</span>
            <Input id="budget-end" type="date" inputSize="md" dir="ltr" value={periodEnd} min={periodStart || undefined} onChange={(e) => setPeriodEnd(e.target.value)} />
          </label>
        </div>
        <label className="flex flex-col gap-1" htmlFor="budget-amount">
          <span className="text-[12px] font-medium text-muted">{t('Amount (SAR)')}</span>
          <Input
            id="budget-amount"
            inputSize="md"
            inputMode="decimal"
            dir="ltr"
            value={amount}
            aria-describedby={isUnreadableAmount(amount) ? 'budget-amount-error' : undefined}
            invalid={amount !== '' && (amountHalalas === null || amountHalalas <= 0)}
            onChange={(e) => setAmount(e.target.value)}
          />
          <AmountError id="budget-amount-error" text={amount} />
        </label>
        <label className="flex flex-col gap-1" htmlFor="budget-notes">
          <span className="text-[12px] font-medium text-muted">{t('Notes')}</span>
          <Input id="budget-notes" inputSize="md" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {error ? (
          <p role="alert" className="m-0 text-[12.5px] text-salis-orange">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}

function ReturnModal({
  row,
  onClose,
  onReturn,
}: {
  row: BudgetRow
  onClose: () => void
  onReturn: (reason: string) => Promise<void>
}) {
  const { t } = usePreferences()
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="RotateCcw"
      title={`${t('Return to draft')} · ${row.code}`}
      dismissible={!saving}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button
            size="lg"
            disabled={!reason.trim() || saving}
            onClick={async () => {
              setSaving(true)
              await onReturn(reason.trim())
              setSaving(false)
            }}
          >
            {t('Return')}
          </Button>
        </>
      }
    >
      <label className="flex flex-col gap-1" htmlFor="budget-return-reason">
        <span className="text-[12px] font-medium text-muted">{t('Why is it being returned?')}</span>
        <Input id="budget-return-reason" inputSize="md" value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
    </Modal>
  )
}
