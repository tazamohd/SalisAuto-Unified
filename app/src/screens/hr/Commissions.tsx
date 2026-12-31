/** Technician and advisor commissions (CC-07) on the payroll workspace.
 *
 *  Two surfaces, both reading the server:
 *
 *   - `CommissionRulesCard` — the garage's configuration. A rule says who earns
 *     (technician or advisor), which invoices qualify (every one, one service,
 *     or one canned job), how much (a percentage in basis points, or a fixed
 *     amount), on what base (labour, parts, or the invoice net of discount), and
 *     at which invoice state it is earned (delivered, or paid). Create and the
 *     pause/resume toggle go through `POST`/`PATCH /commissions/rules`.
 *   - `CommissionStatementCard` — one period's net commission per employee, from
 *     `GET /commissions/statement`. This is the figure an operator enters as the
 *     employee's allowances on that period's payroll run, so it sits inside the
 *     run detail where that entry is made.
 *
 *  **Commission lines are never written here.** The server derives them inside
 *  the transaction that earns them — the invoice reaching its trigger state, the
 *  job being delivered — and reverses them from the credit note, so a line and
 *  the money event behind it commit or roll back together. The statement is a
 *  read of that derivation and the UI has no way to author an earning.
 *
 *  A garage with no rules sees an empty rules list and an empty statement, and
 *  its payroll totals are untouched: with nothing to match, the server accrues
 *  nothing. That is the acceptance fact, not a UI behaviour.
 */
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { typedHalalas } from '../finance/money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useWholeCollection } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { isLive, type CannedJobRow, type EmployeeRow } from '@/data/repository'
import {
  actionFailureMessage,
  commissionStatement,
  createCommissionRule,
  listCommissionRules,
  updateCommissionRule,
  type CommissionRule,
  type CommissionRuleInput,
  type CommissionStatement,
} from './api'
import { Pay, StatusPill } from './bits'
import { NotAvailable } from '@/components/shell/NotAvailable'

const RULES_KEY = ['commissions', 'rules'] as const
const statementKey = (period: string) => ['commissions', 'statement', period] as const

/** The eight services a `service`-scoped rule can name — the contract's own
 *  enum, so a value the server would refuse is not offerable. */
const SERVICES = [
  'maintenance',
  'repair',
  'diagnostic',
  'inspection',
  'tire_service',
  'body_paint',
  'ac_service',
  'oil_change',
] as const

/** English labels for the enums. Each is a `t()` key with Arabic in the
 *  supplement, so the label is translated and the wire value never is. */
const SERVICE_LABEL: Record<(typeof SERVICES)[number], string> = {
  maintenance: 'Maintenance',
  repair: 'Repair',
  diagnostic: 'Diagnostic',
  inspection: 'Inspection',
  tire_service: 'Tyre service',
  body_paint: 'Body and paint',
  ac_service: 'A/C service',
  oil_change: 'Oil change',
}

const SCOPE_LABEL: Record<CommissionRule['scope'], string> = {
  role: 'Every invoice',
  service: 'One service',
  canned_job: 'One canned job',
}

const BASE_LABEL: Record<CommissionRule['base'], string> = {
  labour: 'Labour',
  parts: 'Parts',
  total: 'Invoice net',
}

const TRIGGER_LABEL: Record<CommissionRule['trigger'], string> = {
  delivered: 'When delivered',
  paid: 'When paid',
}

const ROLE_LABEL: Record<CommissionRule['earnerRole'], string> = {
  technician: 'Technician',
  advisor: 'Service advisor',
}

/** Basis points as a person reads them: 1000 is `10%`, 1050 is `10.5%`, 1005 is
 *  `10.05%`. Exact in hundredths of a percent, with no float in the arithmetic —
 *  the integer is split rather than divided. */
function percentText(bps: number): string {
  const whole = Math.trunc(bps / 100)
  const fraction = bps % 100
  return fraction === 0 ? `${whole}%` : `${whole}.${String(fraction).padStart(2, '0').replace(/0$/, '')}%`
}

// ── Rules ────────────────────────────────────────────────────────────────────

export function CommissionRulesCard() {
  const { t } = usePreferences()
  const { role } = useSession()
  const [creating, setCreating] = useState(false)
  const canCreate = can('hr', 'c', role)

  const rules = useQuery({
    queryKey: RULES_KEY,
    queryFn: listCommissionRules,
    enabled: isLive,
  })
  const rows = rules.data?.rows ?? []

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-black text-heading">{t('Commission rules')}</h2>
          <p className="mt-0.5 text-sm text-muted">
            {t('What technicians and advisors earn, and when it is earned')}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setCreating(true)}
          disabled={!canCreate || !isLive}
          title={
            !isLive
              ? t("Adding a rule needs the workshop's server, which this build is not connected to.")
              : canCreate
                ? undefined
                : t('Your role cannot add a commission rule')
          }
        >
          <Icon name="Plus" size={14} />
          {t('New rule')}
        </Button>
      </div>

      {!isLive ? (
        <NotAvailable
          level={3}
          title="Rules"
          reason="Commission rules are kept on the workshop's server, which this build is not connected to."
        />
      ) : rules.isLoading ? (
        <Loading label="Loading commission rules..." />
      ) : rules.isError ? (
        <ErrorState description={rules.error?.message} onRetry={() => void rules.refetch()} />
      ) : rows.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon="Percent"
            title={t('No commission rules yet')}
            description={t('With no rules, no commission is accrued and payroll totals are unaffected.')}
          />
        </Card>
      ) : (
        <RulesTable rows={rows} />
      )}

      {creating ? <CreateRule onClose={() => setCreating(false)} /> : null}
    </section>
  )
}

function RulesTable({ rows }: { rows: readonly CommissionRule[] }) {
  const { t } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const canEdit = can('hr', 'e', role)
  const [busyId, setBusyId] = useState<string | null>(null)

  /* Loaded so a canned-job rule names the job it is for rather than the bare
   * word "canned job". Absent on a build whose collection is empty, which the
   * fallback below covers. */
  const cannedJobs = useWholeCollection('cannedJobs', { sort: 'name:asc' })
  const cannedRows = (cannedJobs.data ?? []) as readonly CannedJobRow[]

  async function toggleActive(rule: CommissionRule) {
    const ref = rule._id
    if (!ref) return
    setBusyId(ref)
    try {
      await updateCommissionRule(ref, { active: !rule.active })
      void client.invalidateQueries({ queryKey: RULES_KEY })
      toast.show({ title: t(rule.active ? 'Rule paused' : 'Rule resumed'), description: rule.name })
    } catch (cause) {
      toast.show({
        title: t('Could not change the rule'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  const amountOf = (rule: CommissionRule) =>
    /* Either figure is null for a role that is not given this employee's pay. */
    rule.type === 'fixed' || rule.rateBps === null ? (
      <Pay halalas={rule.fixedHalalas} bare />
    ) : (
      <span dir="ltr">{percentText(rule.rateBps)}</span>
    )

  const qualifier = (rule: CommissionRule) => {
    if (rule.scope === 'service' && rule.service) {
      /* `service` is constrained by the contract, not by a column CHECK, so a
       * value this build has no label for is possible. Shown raw rather than
       * blank — a rule the operator cannot read is worse than an untranslated
       * word. */
      const label = SERVICE_LABEL[rule.service as (typeof SERVICES)[number]]
      return label ? t(label) : rule.service
    }
    if (rule.scope === 'canned_job') {
      return cannedRows.find((job) => job._id === rule.cannedJobId)?.name ?? t('One canned job')
    }
    return t('Every invoice')
  }

  const toggleButton = (rule: CommissionRule) => (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void toggleActive(rule)}
      disabled={!canEdit || busyId === rule._id}
      title={canEdit ? undefined : t('Your role cannot edit a commission rule')}
    >
      {t(rule.active ? 'Pause' : 'Resume')}
    </Button>
  )

  const columns: Column<CommissionRule>[] = [
    { header: 'Rule', cell: (rule) => rule.name },
    { header: 'Earned by', cell: (rule) => t(ROLE_LABEL[rule.earnerRole]) },
    { header: 'Applies to', cell: (rule) => qualifier(rule) },
    { header: 'Amount', cell: amountOf, code: true },
    { header: 'Base', cell: (rule) => t(BASE_LABEL[rule.base]) },
    { header: 'Earned', cell: (rule) => t(TRIGGER_LABEL[rule.trigger]) },
    { header: 'Status', cell: (rule) => <StatusPill value={rule.active ? 'active' : 'paused'} /> },
    { header: 'Action', cell: toggleButton },
  ]

  return (
    <DataTable
      caption="Commission rules"
      columns={columns}
      rows={[...rows]}
      rowKey={(rule, index) => rule._id ?? `${rule.name}-${index}`}
      mobileCard={(rule) => (
        <>
          <MobileCardHeader
            leading={<span className="text-[13px] font-medium text-body">{rule.name}</span>}
            trailing={<StatusPill value={rule.active ? 'active' : 'paused'} />}
          />
          <MobileCardRow label={t('Earned by')} value={t(ROLE_LABEL[rule.earnerRole])} />
          <MobileCardRow label={t('Applies to')} value={qualifier(rule)} />
          <MobileCardRow label={t('Amount')} value={<span className="font-mono">{amountOf(rule)}</span>} />
          <MobileCardRow label={t('Base')} value={t(BASE_LABEL[rule.base])} />
          <MobileCardRow label={t('Earned')} value={t(TRIGGER_LABEL[rule.trigger])} />
          <MobileCardRow label={t('Action')} value={toggleButton(rule)} />
        </>
      )}
    />
  )
}

/** The create form. The scope and type selections decide which further field is
 *  required, exactly as the server's CHECK constraints do, so an impossible
 *  combination cannot be submitted rather than being refused after a round trip.
 *  A percentage is typed as a percentage and converted to basis points here;
 *  a fixed amount is typed in SAR and converted to halalas. */
function CreateRule({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()

  const [name, setName] = useState('')
  const [earnerRole, setEarnerRole] = useState<CommissionRule['earnerRole']>('technician')
  const [scope, setScope] = useState<CommissionRule['scope']>('role')
  const [service, setService] = useState('')
  const [cannedJobId, setCannedJobId] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [type, setType] = useState<CommissionRule['type']>('percentage')
  const [percent, setPercent] = useState('')
  const [fixed, setFixed] = useState('')
  const [base, setBase] = useState<CommissionRule['base']>('labour')
  const [trigger, setTrigger] = useState<CommissionRule['trigger']>('paid')
  const [busy, setBusy] = useState(false)

  const cannedJobs = useWholeCollection('cannedJobs', { sort: 'name:asc' })
  const cannedRows = (cannedJobs.data ?? []) as readonly CannedJobRow[]
  const employees = useWholeCollection('employees', { sort: 'name:asc' })
  const empRows = (employees.data ?? []) as readonly EmployeeRow[]

  /* A percentage is stored in basis points: 10.5 % is 1050. Typed as a
   * percentage because that is how a garage states it, with two decimals at
   * most, so a fraction of a basis point cannot land in the column.
   * Read whole, not as far as it parses: `10,5` is refused, never taken as 10. */
  const typedPercent = Number(percent)
  const percentValid = /^\d{1,3}(\.\d{1,2})?$/.test(percent.trim()) && typedPercent <= 100
  const percentUnreadable = percent.trim().length > 0 && !percentValid
  const rateBps = percentValid ? Math.round(typedPercent * 100) : 0
  const fixedHalalas = typedHalalas(fixed)

  const amountValid = type === 'percentage' ? percentValid : fixedHalalas !== null
  const scopeValid = scope === 'service' ? Boolean(service) : scope === 'canned_job' ? Boolean(cannedJobId) : true
  const valid = name.trim().length > 0 && amountValid && scopeValid

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      const input: CommissionRuleInput = {
        name: name.trim(),
        earnerRole,
        scope,
        ...(scope === 'service' ? { service } : {}),
        ...(scope === 'canned_job' ? { cannedJobId } : {}),
        ...(employeeId ? { employeeId } : {}),
        type,
        ...(type === 'percentage' ? { rateBps } : { fixedHalalas: fixedHalalas ?? undefined }),
        base,
        trigger,
      }
      const created = await createCommissionRule(input)
      void client.invalidateQueries({ queryKey: RULES_KEY })
      toast.show({ title: t('Commission rule added'), description: created.name })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not add the rule'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const labelClass = 'text-[11px] font-semibold uppercase tracking-[.04em] text-muted'
  const selectClass =
    'h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60'

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="Percent"
      title={t('New commission rule')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Adding...' : 'Add rule')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="rule-name" className={labelClass}>
          {t('Rule name')}
        </label>
        <Input
          id="rule-name"
          inputSize="md"
          value={name}
          disabled={busy}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('10% of labour to the technician')}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="rule-role" className={labelClass}>
          {t('Earned by')}
        </label>
        <Select
          id="rule-role"
          value={earnerRole}
          disabled={busy}
          onChange={(e) => setEarnerRole(e.target.value as CommissionRule['earnerRole'])}
          aria-label={t('Earned by')}
          className={selectClass}
        >
          {(Object.keys(ROLE_LABEL) as CommissionRule['earnerRole'][]).map((value) => (
            <option key={value} value={value}>
              {t(ROLE_LABEL[value])}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="rule-scope" className={labelClass}>
          {t('Applies to')}
        </label>
        <Select
          id="rule-scope"
          value={scope}
          disabled={busy}
          onChange={(e) => setScope(e.target.value as CommissionRule['scope'])}
          aria-label={t('Applies to')}
          className={selectClass}
        >
          {(Object.keys(SCOPE_LABEL) as CommissionRule['scope'][]).map((value) => (
            <option key={value} value={value}>
              {t(SCOPE_LABEL[value])}
            </option>
          ))}
        </Select>
      </div>

      {scope === 'service' ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rule-service" className={labelClass}>
            {t('Service')}
          </label>
          <Select
            id="rule-service"
            value={service}
            disabled={busy}
            onChange={(e) => setService(e.target.value)}
            aria-label={t('Service')}
            className={selectClass}
          >
            <option value="">{t('Select a service')}</option>
            {SERVICES.map((value) => (
              <option key={value} value={value}>
                {t(SERVICE_LABEL[value])}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      {scope === 'canned_job' ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rule-canned" className={labelClass}>
            {t('Canned job')}
          </label>
          <Select
            id="rule-canned"
            value={cannedJobId}
            disabled={busy || cannedRows.length === 0}
            onChange={(e) => setCannedJobId(e.target.value)}
            aria-label={t('Canned job')}
            className={selectClass}
          >
            <option value="">{t('Select a canned job')}</option>
            {cannedRows.map((job) => (
              <option key={job._id ?? job.name} value={job._id ?? ''}>
                {job.name}
              </option>
            ))}
          </Select>
          {cannedRows.length === 0 ? (
            <span className="text-[11px] text-muted">{t('No canned jobs are loaded to choose from.')}</span>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="rule-type" className={labelClass}>
          {t('Amount')}
        </label>
        <Select
          id="rule-type"
          value={type}
          disabled={busy}
          onChange={(e) => setType(e.target.value as CommissionRule['type'])}
          aria-label={t('Amount')}
          className={selectClass}
        >
          <option value="percentage">{t('A percentage of the base')}</option>
          <option value="fixed">{t('A fixed amount')}</option>
        </Select>
      </div>

      {type === 'percentage' ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rule-percent" className={labelClass}>
            {t('Percentage')}
          </label>
          <Input
            id="rule-percent"
            inputSize="md"
            inputMode="decimal"
            dir="ltr"
            value={percent}
            invalid={percentUnreadable}
            disabled={busy}
            onChange={(e) => setPercent(e.target.value)}
            aria-describedby={percentUnreadable ? 'rule-percent-error' : undefined}
            placeholder="10"
          />
          {percentUnreadable ? (
            <span id="rule-percent-error" role="alert" className="text-[11px] text-salis-orange-ink">
              {t('Enter a percentage from 0 to 100, with at most two decimals.')}
            </span>
          ) : null}
          <span className="text-[11px] text-muted">
            {t('Stored in basis points, so a half percent is exact.')}
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rule-fixed" className={labelClass}>
            {t('Fixed amount (SAR)')}
          </label>
          <Input
            id="rule-fixed"
            inputSize="md"
            inputMode="decimal"
            dir="ltr"
            value={fixed}
            invalid={fixed.trim().length > 0 && fixedHalalas === null}
            disabled={busy}
            onChange={(e) => setFixed(e.target.value)}
            aria-describedby={fixed.trim().length > 0 && fixedHalalas === null ? 'rule-fixed-error' : undefined}
            placeholder="0.00"
          />
          {fixed.trim().length > 0 && fixedHalalas === null ? (
            <span id="rule-fixed-error" role="alert" className="text-[11px] text-salis-orange-ink">
              {t('Enter an amount such as 6500.00.')}
            </span>
          ) : null}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="rule-base" className={labelClass}>
          {t('Base')}
        </label>
        <Select
          id="rule-base"
          value={base}
          disabled={busy}
          onChange={(e) => setBase(e.target.value as CommissionRule['base'])}
          aria-label={t('Base')}
          className={selectClass}
        >
          {(Object.keys(BASE_LABEL) as CommissionRule['base'][]).map((value) => (
            <option key={value} value={value}>
              {t(BASE_LABEL[value])}
            </option>
          ))}
        </Select>
        <span className="text-[11px] text-muted">
          {t('Invoice net is the subtotal less discount, before VAT — commission is never paid on collected tax.')}
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="rule-trigger" className={labelClass}>
          {t('Earned')}
        </label>
        <Select
          id="rule-trigger"
          value={trigger}
          disabled={busy}
          onChange={(e) => setTrigger(e.target.value as CommissionRule['trigger'])}
          aria-label={t('Earned')}
          className={selectClass}
        >
          {(Object.keys(TRIGGER_LABEL) as CommissionRule['trigger'][]).map((value) => (
            <option key={value} value={value}>
              {t(TRIGGER_LABEL[value])}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="rule-employee" className={labelClass}>
          {t('Always pay this employee (optional)')}
        </label>
        <Select
          id="rule-employee"
          value={employeeId}
          disabled={busy || empRows.length === 0}
          onChange={(e) => setEmployeeId(e.target.value)}
          aria-label={t('Always pay this employee (optional)')}
          className={selectClass}
        >
          <option value="">{t('Resolve from the job or the estimate')}</option>
          {empRows.map((employee) => (
            <option key={employee._id ?? employee.employeeNumber} value={employee._id ?? ''}>
              {employee.employeeNumber} — {employee.name}
            </option>
          ))}
        </Select>
        <span className="text-[11px] text-muted">
          {t('Left unset, the server resolves the technician from the job card and the advisor from the estimate.')}
        </span>
      </div>
    </Modal>
  )
}

// ── Statement ────────────────────────────────────────────────────────────────

/** One period's net commission per employee. Shown inside a payroll run so the
 *  operator reads the figure where the allowance is entered; the amount is the
 *  server's sum of that employee's accruals less reversals. */
export function CommissionStatementCard({ period }: { period: string }) {
  const { t } = usePreferences()

  const statement = useQuery<CommissionStatement>({
    queryKey: statementKey(period),
    queryFn: () => commissionStatement(period),
    enabled: isLive && /^\d{4}-\d{2}$/.test(period),
  })
  const rows = statement.data?.rows ?? []

  const columns: Column<CommissionStatement['rows'][number]>[] = [
    { header: 'Employee', cell: (row) => row.employeeName },
    {
      header: 'Net commission',
      cell: (row) => (
        <span className="font-bold">
          <Pay halalas={row.amountHalalas} bare />
        </span>
      ),
      code: true,
    },
  ]

  return (
    <section className="flex flex-col gap-2 rounded-lg bg-inset p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-bold text-heading">{t('Commission for this period')}</span>
        <span className="font-mono text-[11px] text-muted" dir="ltr">
          {period}
        </span>
      </div>

      {!isLive ? (
        <p className="text-[11px] text-muted">
          {t("Commission is summed on the workshop's server, which this build is not connected to.")}
        </p>
      ) : statement.isLoading ? (
        <Loading label="Loading commission..." />
      ) : statement.isError ? (
        <ErrorState description={statement.error?.message} onRetry={() => void statement.refetch()} />
      ) : rows.length === 0 ? (
        <p className="text-[11px] text-muted">
          {t('No commission was earned in this period. Payroll is unaffected.')}
        </p>
      ) : (
        <>
          <DataTable
            caption="Commission statement"
            columns={columns}
            rows={[...rows]}
            rowKey={(row) => row.employeeId}
            mobileCard={(row) => (
              <MobileCardHeader
                leading={<span className="text-[13px] font-medium text-body">{row.employeeName}</span>}
                trailing={
                  <span className="font-mono text-[13px] font-bold text-heading">
                    <Pay halalas={row.amountHalalas} bare />
                  </span>
                }
              />
            )}
          />
          <p className="flex items-start gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            {t('Enter an employee’s net commission as their allowances on this run. A reversed commission lowers it.')}
          </p>
        </>
      )}
    </section>
  )
}
