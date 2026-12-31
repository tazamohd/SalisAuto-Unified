import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fleetStatementMessage,
  type FleetAccount,
  type FleetAccountMember,
  type FleetAccountStatement,
  type FleetPortalBudget,
  type FleetVehicleState,
} from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useModal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { PlateTag } from '@/components/ui/PlateTag'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { fleetAccountApi } from '@/data/repository/apis-fleet-account'
import { fill } from '@/lib/fill'
import { useDateFormat } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CustomerPicker } from '@/screens/marketing/crm-loyalty-ui'
import { whatsAppHref } from './customer-profile-parts'
import { AMOUNT_MESSAGE, figureIn } from './FleetTermsModal'
import { repositoryMessage } from './writes'

/** The panels of the fleet account that read `GET /fleets/:id/account`
 *  (BOARD-057): balance, vehicles, approval limit and budget, and the fleet's
 *  customers. Live only; `FleetContract` draws them. */

const accountKey = (fleetId: string | undefined) => ['fleet-account', fleetId ?? '']
const settingsKey = (fleetId: string) => ['fleet-account', fleetId, 'settings']

export function useFleetAccount(fleetId: string | undefined) {
  return useQuery({
    queryKey: accountKey(fleetId),
    queryFn: () => fleetAccountApi!.account(fleetId!),
    enabled: fleetAccountApi !== null && Boolean(fleetId),
  })
}

export function useRefreshFleetAccount(fleetId: string) {
  const client = useQueryClient()
  return () => {
    void client.invalidateQueries({ queryKey: accountKey(fleetId) })
    void client.invalidateQueries({ queryKey: ['customers'] })
  }
}

export function Panel({ title, sub, action, children }: { title: string; sub?: ReactNode; action?: ReactNode; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-2 px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
          {t(title)}
          {sub ? <span className="text-xs font-normal text-muted">{sub}</span> : null}
        </h2>
        {action}
      </div>
      {children}
    </Card>
  )
}

/** A failed change in the server's own words, where it gave any. */
function useFailure() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  return (title: string) => (cause: unknown) =>
    toast.show({ title: t(title), description: repositoryMessage(cause, t, rtl), error: true })
}

/* ─────────────────────────────────────────────────────────────── figures */

/** What was approved this month against the budget: the figures the fleet's
 *  manager sees in the app. */
export function budgetNote(budget: FleetPortalBudget, t: (source: string) => string): ReactNode {
  if (budget.monthlyBudgetHalalas === null) return t('Approved work. No monthly budget is set.')
  const share = budget.monthlyBudgetHalalas > 0 ? Math.round((budget.committedHalalas / budget.monthlyBudgetHalalas) * 100) : null
  return (
    <>
      {budget.overBudget ? t('Over this month’s budget') : t('Monthly budget')}: <Money halalas={budget.monthlyBudgetHalalas} />
      {share === null ? null : <> · <span dir="ltr">{share}%</span></>}
    </>
  )
}

/* ─────────────────────────────────────────────────────────────── balance */

/** The first manager with a mobile number, or the contact on the contract. */
function statementHref(
  fleet: { name: string; contactPhone?: string },
  members: readonly FleetAccountMember[],
  statement: FleetAccountStatement,
): string | null {
  const manager = members.find((m) => m.manager && whatsAppHref(m.phone))
  const href = whatsAppHref(manager?.phone ?? fleet.contactPhone)
  if (!href) return null
  const { body } = fleetStatementMessage(manager?.language ?? 'ar', { fleetName: fleet.name, ...statement })
  return `${href}?text=${encodeURIComponent(body)}`
}

const HOUR = 60 * 60_000

export function FleetBalance({
  fleetId,
  fleet,
  account,
  canSend,
  monthly,
}: {
  fleetId: string
  fleet: { name: string; contactPhone?: string }
  account: FleetAccount
  canSend: boolean
  monthly: ReactNode
}) {
  const { t } = usePreferences()
  const dates = useDateFormat()
  const toast = useToast()
  const failed = useFailure()
  const refresh = useRefreshFleetAccount(fleetId)
  const send = useMutation({
    mutationFn: () => fleetAccountApi!.sendStatement(fleetId),
    onSuccess: (sent) => {
      refresh()
      toast.show({ title: t('Statement sent'), description: fill(t('Managers told in the app: {count}'), { count: sent.managers }) })
    },
    onError: failed('Statement not sent'),
  })
  const statement = account.statement
  if (!statement) {
    return (
      <Card className="flex flex-col gap-2 px-5 py-4" aria-label={t('Balance due')}>
        <span className="text-sm font-bold text-heading">{t('Balance due')}</span>
        <p className="m-0 text-[13px] text-muted">{t('Your role cannot see this fleet’s spending.')}</p>
        {monthly}
      </Card>
    )
  }
  const owes = statement.totalHalalas > 0
  const late = statement.overdueHalalas > 0
  const reachable = account.members.some((m) => m.manager && m.hasLogin) || account.managersElsewhere > 0
  const recent = statement.sentAt !== null && Date.now() - Date.parse(statement.sentAt) < HOUR
  const chat = owes && canSend ? statementHref(fleet, account.members, statement) : null
  return (
    <Card tint={owes ? 'orange' : undefined} className="flex flex-col gap-2 px-5 py-4" aria-label={t('Balance due')}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-sm font-bold text-heading">{t('Balance due')}</h2>
        <Money halalas={statement.totalHalalas} className="text-[22px] font-semibold text-heading" />
      </div>
      {owes ? (
        <p className="m-0 flex items-start gap-1.5 text-[13px] text-body">
          {late ? <Icon name="AlertTriangle" size={14} className="mt-1 flex-shrink-0" /> : null}
          <span>
            {fill(t('Unpaid invoices: {count}'), { count: statement.invoices })}
            {late ? (
              <>
                {' · '}
                {t('Overdue')}: <Money halalas={statement.overdueHalalas} />
                {statement.overdueDays > 0 ? ` · ${fill(t('Days overdue: {count}'), { count: statement.overdueDays })}` : ''}
              </>
            ) : null}
          </span>
        </p>
      ) : (
        <p className="m-0 text-[13px] text-muted">{t('Nothing is owed on this fleet’s issued invoices.')}</p>
      )}
      {owes && canSend ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="min-h-11" disabled={recent || !reachable} loading={send.isPending} onClick={() => send.mutate()}>
            <Icon name={recent ? 'Check' : 'Send'} size={14} />
            {recent ? t('Statement sent') : t('Send statement')}
          </Button>
          {chat ? (
            <a
              href={chat}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:text-salis-blue"
            >
              <Icon name="MessageCircle" size={14} />
              {t('Send on WhatsApp')}
            </a>
          ) : null}
        </div>
      ) : null}
      {owes && canSend && !reachable ? (
        <p className="m-0 text-[13px] text-body">{t('To send it in the app, choose a manager who can sign in.')}</p>
      ) : null}
      {owes && canSend && !chat ? (
        <p className="m-0 text-[13px] text-body">{t('WhatsApp needs a mobile number for a manager or the fleet contact.')}</p>
      ) : null}
      {statement.sentAt ? (
        <p className="m-0 text-[13px] text-body">
          {t('Last sent in the app')}: {dates.dateTime(statement.sentAt)}
        </p>
      ) : null}
      {monthly}
    </Card>
  )
}

/* ────────────────────────────────────────────────────────────── vehicles */

/** The states of the fleet's own portal, worded for the workshop. */
const CAR_STATE: Record<FleetVehicleState, { label: string; tone: StatusTone }> = {
  awaiting_approval: { label: 'Waiting for the fleet’s approval', tone: 'attention' },
  question_open: { label: 'Fleet asked a question', tone: 'attention' },
  declined: { label: 'Fleet declined', tone: 'attention' },
  declined_ready: { label: 'Declined · ready for pickup', tone: 'attention' },
  waiting_parts: { label: 'Waiting for parts', tone: 'neutral' },
  approved_in_repair: { label: 'Approved · in repair', tone: 'done' },
  checkin: { label: 'Checked in', tone: 'neutral' },
  inspection: { label: 'Being inspected', tone: 'progress' },
  estimate: { label: 'Estimate being prepared', tone: 'progress' },
  repair: { label: 'In repair', tone: 'progress' },
  qc: { label: 'Quality check', tone: 'progress' },
  ready: { label: 'Ready for pickup', tone: 'done' },
}

const FIRST_VEHICLES = 8

export function FleetVehicles({ account }: { account: FleetAccount }) {
  const { t } = usePreferences()
  const [all, setAll] = useState(false)
  const vehicles = account.vehicles
  if (!vehicles) {
    return (
      <Panel title="Fleet vehicles">
        <p className="m-0 text-[13px] text-muted">{t('Hidden for your role')}</p>
      </Panel>
    )
  }
  const shown = all ? vehicles.rows : vehicles.rows.slice(0, FIRST_VEHICLES)
  return (
    <Panel
      title="Fleet vehicles"
      sub={
        <span>
          {shown.length < vehicles.total
            ? fill(t('{shown} of {total}'), { shown: shown.length, total: vehicles.total })
            : <span dir="ltr">{vehicles.total}</span>}
        </span>
      }
      action={
        vehicles.rows.length > FIRST_VEHICLES ? (
          <Button variant="subtle" className="min-h-11" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? t('Show less') : t('Show all')}
          </Button>
        ) : undefined
      }
    >
      {vehicles.total === 0 ? (
        <EmptyState
          icon="Car"
          title="No vehicles assigned"
          description="No vehicles are linked to this fleet through its customer accounts yet."
        />
      ) : (
        <ul aria-label={t('Fleet vehicles')} className="m-0 flex list-none flex-col p-0">
          {shown.map((v) => (
            <li key={v.vehicleId} className="border-0 border-t border-solid border-border">
              <Link
                to={`/vehicle-detail?id=${encodeURIComponent(v.vehicleId)}`}
                className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-body no-underline hover:text-salis-blue"
              >
                <PlateTag plate={v.plate} />
                <span className="flex min-w-0 flex-1 basis-40 flex-col">
                  <span className="break-words text-sm font-semibold text-heading">
                    <bdi>{v.makeModel}{v.year ? ` ${v.year}` : ''}</bdi>
                  </span>
                  <span className="text-xs text-muted">
                    {[v.city ? t(v.city) : null, v.ownerName].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {v.state ? (
                  <StatusChip tone={CAR_STATE[v.state].tone}>{t(CAR_STATE[v.state].label)}</StatusChip>
                ) : v.serviceDue ? (
                  <StatusChip tone="attention" icon={<Icon name="Wrench" size={12} />}>{t('Due for service')}</StatusChip>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/* ─────────────────────────────────────────────────────── limit and budget */

const LIMITS = [100_000, 150_000, 250_000, 500_000]
const amountField = figureIn(100, 2, AMOUNT_MESSAGE)
const asTyped = (halalas: number | null) => (halalas === null ? '' : String(halalas / 100))

export function FleetApprovalSettings({ fleetId, canEdit }: { fleetId: string; canEdit: boolean }) {
  const { t, rtl } = usePreferences()
  const settings = useQuery({ queryKey: settingsKey(fleetId), queryFn: () => fleetAccountApi!.settings(fleetId) })
  if (settings.isError) {
    return (
      <Panel title="Auto-approve up to">
        <ErrorState description={repositoryMessage(settings.error, t, rtl)} onRetry={() => void settings.refetch()} />
      </Panel>
    )
  }
  if (!settings.data) return <Panel title="Auto-approve up to"><Loading label={t('Loading...')} /></Panel>
  const { autoApprovalLimitHalalas: limit, monthlyBudgetHalalas: budget } = settings.data
  /* Keyed by what is saved, so the boxes start again from a new save. */
  return <SettingsForm key={`${limit}-${budget}`} fleetId={fleetId} limit={limit} budget={budget} canEdit={canEdit} />
}

type LimitChoice = number | 'none' | 'other'

function SettingsForm({ fleetId, limit, budget, canEdit }: { fleetId: string; limit: number | null; budget: number | null; canEdit: boolean }) {
  const { t } = usePreferences()
  const id = useId()
  const client = useQueryClient()
  const toast = useToast()
  const failed = useFailure()
  const refresh = useRefreshFleetAccount(fleetId)
  const saved: LimitChoice = limit === null ? 'none' : LIMITS.includes(limit) ? limit : 'other'
  const [choice, setChoice] = useState<LimitChoice>(saved)
  const [other, setOther] = useState(saved === 'other' ? asTyped(limit) : '')
  const [monthly, setMonthly] = useState(asTyped(budget))

  const otherRead = amountField.safeParse(other)
  const monthlyRead = amountField.safeParse(monthly)
  const otherBad = choice === 'other' && other !== '' && !otherRead.success
  const nextLimit = choice === 'none' ? null : choice === 'other' ? (otherRead.success ? otherRead.data : null) : choice
  const ready = monthlyRead.success && (choice !== 'other' || (otherRead.success && otherRead.data !== null))
  const changed = nextLimit !== limit || (monthlyRead.success && monthlyRead.data !== budget)

  const save = useMutation({
    mutationFn: () =>
      fleetAccountApi!.changeSettings(fleetId, () => ({
        autoApprovalLimitHalalas: nextLimit,
        monthlyBudgetHalalas: monthlyRead.success ? monthlyRead.data : budget,
      })),
    onSuccess: (row) => {
      client.setQueryData(settingsKey(fleetId), row)
      refresh()
      toast.show({ title: t('Limit and budget saved') })
    },
    onError: failed('Not saved. Try again.'),
  })

  const options: { value: LimitChoice; label: ReactNode }[] = [
    { value: 'none', label: t('Ask every time') },
    ...LIMITS.map((value) => ({ value, label: <Money halalas={value} className="whitespace-nowrap" /> })),
    { value: 'other', label: t('Other amount') },
  ]
  if (!canEdit) {
    return (
      <Panel title="Auto-approve up to">
        <dl className="m-0 flex flex-col">
          <Row label="Auto-approve up to">{limit === null ? t('Ask every time') : <Money halalas={limit} />}</Row>
          <Row label="Monthly budget">{budget === null ? t('Not set') : <Money halalas={budget} />}</Row>
        </dl>
      </Panel>
    )
  }
  return (
    <Panel title="Auto-approve up to" sub={t('incl. VAT')}>
      <div role="radiogroup" aria-label={t('Auto-approve up to')} className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <label
            key={String(option.value)}
            className={
              'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-[13px] font-semibold ' +
              (choice === option.value ? 'border-salis-blue bg-blue-tint text-blue-ink' : 'border-border bg-card text-heading')
            }
          >
            <input type="radio" name={`${id}-limit`} checked={choice === option.value} onChange={() => setChoice(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {choice === 'other' ? (
        <AmountBox label="Other amount" value={other} onChange={setOther} bad={otherBad} />
      ) : null}
      <p className="m-0 text-[13px] text-muted">{t('An estimate above this waits for the fleet manager’s approval.')}</p>
      <AmountBox label="Monthly budget" value={monthly} onChange={setMonthly} bad={!monthlyRead.success} hint="Leave empty for no budget." />
      <Button className="min-h-11 self-start" variant="secondary" disabled={!ready || !changed} loading={save.isPending} onClick={() => save.mutate()}>
        {t('Save')}
      </Button>
    </Panel>
  )
}

function AmountBox({ label, value, onChange, bad, hint }: { label: string; value: string; onChange: (value: string) => void; bad: boolean; hint?: string }) {
  const { t } = usePreferences()
  const id = useId()
  const note = bad ? AMOUNT_MESSAGE : hint
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-semibold text-heading">
        {t(label)} <span dir="ltr">(SAR)</span>
      </label>
      <Input
        id={id}
        dir="ltr"
        inputMode="decimal"
        value={value}
        invalid={bad}
        aria-describedby={note ? `${id}-note` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {note ? (
        <span id={`${id}-note`} className={`text-[13px] ${bad ? 'font-semibold text-orange-ink' : 'text-muted'}`}>
          {t(note)}
        </span>
      ) : null}
    </div>
  )
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 border-0 border-t border-solid border-border">
      <dt className="text-sm text-body">{t(label)}</dt>
      <dd className="m-0 text-end text-sm font-semibold text-heading">{children}</dd>
    </div>
  )
}

/* ───────────────────────────────────────────────────────── agreed terms */

/** Rows for the contract's own list. */
export function AgreedTerms({ account }: { account: FleetAccount }) {
  const { t } = usePreferences()
  const { terms, statement } = account
  const none = <span className="font-normal text-muted">{t('Not agreed')}</span>
  return (
    <>
      <Row label="Labour rate per hour, before VAT">
        {terms.labourRateHalalas === null ? none : <Money halalas={terms.labourRateHalalas} />}
      </Row>
      <Row label="Parts discount off the list price">
        {terms.partsDiscountBps === null ? none : <span dir="ltr" className="font-mono">{terms.partsDiscountBps / 100}%</span>}
      </Row>
      <Row label="Days to pay">{terms.paymentDays === null ? none : <span dir="ltr" className="font-mono">{terms.paymentDays}</span>}</Row>
      <Row label="Credit limit">
        {terms.creditLimitHalalas === null ? none : (
          <>
            <Money halalas={terms.creditLimitHalalas} />
            {statement && statement.creditUsedBps !== null ? (
              <span className={`block text-xs ${statement.creditUsedBps > 10_000 ? 'text-orange-ink' : 'font-normal text-muted'}`}>
                {statement.creditUsedBps > 10_000 ? <Icon name="AlertTriangle" size={12} className="me-1 inline" /> : null}
                {fill(t('Used: {percent}%'), { percent: Math.round(statement.creditUsedBps / 100) })}
              </span>
            ) : null}
          </>
        )}
      </Row>
    </>
  )
}

/* ───────────────────────────────────────────────────────────── customers */

export function FleetMembers({ fleetId, account, canEdit }: { fleetId: string; account: FleetAccount; canEdit: boolean }) {
  const { t } = usePreferences()
  const client = useQueryClient()
  const toast = useToast()
  const failed = useFailure()
  const { confirm } = useModal()
  const refresh = useRefreshFleetAccount(fleetId)
  const [adding, setAdding] = useState('')
  const take = (next: FleetAccount) => {
    client.setQueryData(accountKey(fleetId), next)
    refresh()
  }
  const add = useMutation({
    mutationFn: (customerId: string) => fleetAccountApi!.addCustomer(fleetId, customerId),
    onSuccess: (next) => {
      take(next)
      setAdding('')
      toast.show({ title: t('Customer added to the fleet') })
    },
    onError: failed('Customer not added'),
  })
  const remove = useMutation({
    mutationFn: (customerId: string) => fleetAccountApi!.removeCustomer(fleetId, customerId),
    onSuccess: (next) => {
      take(next)
      toast.show({ title: t('Customer taken off the fleet') })
    },
    onError: failed('Customer not taken off'),
  })
  const manage = useMutation({
    mutationFn: ({ customerId, manager }: { customerId: string; manager: boolean }) =>
      fleetAccountApi!.changeSettings(fleetId, (now) => ({
        managerCustomerIds: [...now.managerCustomerIds.filter((one) => one !== customerId), ...(manager ? [customerId] : [])],
      })),
    onSuccess: (row) => {
      client.setQueryData(settingsKey(fleetId), row)
      refresh()
      toast.show({ title: t('Fleet managers saved') })
    },
    onError: failed('Not saved. Try again.'),
  })
  const busy = add.isPending || remove.isPending || manage.isPending

  const askRemove = async (member: FleetAccountMember) => {
    const yes = await confirm({
      title: 'Take this customer off the fleet?',
      subject: member.name,
      subjectIsName: true,
      description: 'Their vehicles leave the fleet too, and a manager loses the fleet portal. The customer and their records stay.',
      confirmLabel: 'Take off the fleet',
      destructive: true,
    })
    if (yes) remove.mutate(member.customerId)
  }

  return (
    <Panel title="Customers on this fleet" sub={<span dir="ltr">{account.members.length}</span>}>
      <p className="m-0 text-[13px] text-muted">
        {t('A manager approves the fleet’s estimates in the app and sees its vehicles and invoices.')}
      </p>
      {account.members.length === 0 ? (
        <p className="m-0 text-sm text-body">{t('No customer is on this fleet yet.')}</p>
      ) : (
        <ul aria-label={t('Customers on this fleet')} className="m-0 flex list-none flex-col p-0">
          {account.members.map((member) => (
            <li key={member.customerId} className="flex flex-col gap-2 border-0 border-t border-solid border-border py-2.5">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <Link to={`/customer-detail?id=${encodeURIComponent(member.customerId)}`} className="flex min-w-0 flex-col text-sm font-semibold text-heading no-underline hover:text-salis-blue">
                  <bdi>{member.name}</bdi>
                  {member.phone ? <span dir="ltr" className="self-start font-mono text-xs font-normal text-muted">{member.phone}</span> : null}
                </Link>
                {member.manager ? <StatusChip tone="done" icon={<Icon name="Check" size={12} />}>{t('Fleet manager')}</StatusChip> : null}
              </span>
              {member.manager && !member.hasLogin ? (
                <span className="flex items-center gap-1.5 text-[13px] text-orange-ink">
                  <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
                  {t('Cannot sign in to the app yet. Invite them from their customer page.')}
                </span>
              ) : null}
              {canEdit ? (
                <span className="flex flex-wrap gap-2">
                  <Button
                    variant="subtle"
                    className="min-h-11"
                    disabled={busy}
                    aria-label={fill(t(member.manager ? 'Stop {name} managing the fleet' : 'Make {name} a fleet manager'), { name: member.name })}
                    onClick={() => manage.mutate({ customerId: member.customerId, manager: !member.manager })}
                  >
                    {member.manager ? t('Stop managing') : t('Make manager')}
                  </Button>
                  <Button
                    variant="subtle"
                    className="min-h-11"
                    disabled={busy}
                    aria-label={fill(t('Take {name} off the fleet'), { name: member.name })}
                    onClick={() => void askRemove(member)}
                  >
                    {t('Take off the fleet')}
                  </Button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {account.managersElsewhere > 0 ? (
        <p className="m-0 text-[13px] text-muted">
          {fill(t('Managers at other branches: {count}'), { count: account.managersElsewhere })}
        </p>
      ) : null}
      {canEdit ? (
        <div className="flex flex-col gap-2 border-0 border-t border-solid border-border pt-3">
          <CustomerPicker value={adding} onChange={setAdding} label="Choose a customer" />
          <Button variant="secondary" className="min-h-11 self-start" disabled={adding === '' || busy} loading={add.isPending} onClick={() => add.mutate(adding)}>
            <Icon name="Plus" size={14} />
            {t('Add to the fleet')}
          </Button>
        </div>
      ) : null}
    </Panel>
  )
}
