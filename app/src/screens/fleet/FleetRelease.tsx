import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FleetAccountPanel, FleetGatePassResult, FleetReleaseView, GateCheck } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DatePill } from '@/components/ui/DatePill'
import { GateChecklist, type Gate } from '@/components/ui/GateChecklist'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { fleetFlowApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Field, FleetFlowUnavailable, ReadError, WriteError, fleetRetry, useErrorText, useFleetMessage } from './fleetFlowBits'

/** G4 · Fleet release (`/fleet-release?job=<jobCardId>`) — the garage's gate
 *  pass for a fleet vehicle (HANDOFF §5, `screens/fleet/Garage-Release.html`).
 *
 *  One shared `GateChecklist` carries every check: the job-core ones (lines
 *  decided by the fleet, QC six of six, parts issued) and the fleet's own
 *  (credit, hold, overdue; or payment for a fleet that pays at release). The
 *  server evaluates them; this screen draws what it answers and cannot open a
 *  shut gate. The release form is the checklist's child, so it exists only
 *  when every gate is clear.
 *
 *  Who is collecting is proved with the fleet's pickup code, the driver's
 *  name and the last four digits of their ID. The client never compares the
 *  code: a wrong code is refused by the server in its own words, the fleet is
 *  told, and the vehicle stays. A blocked release is never self-granted:
 *  finance is asked for a one-time override and this screen waits for the
 *  answer. Garage staff see no approve or reject control for a fleet's
 *  estimate here or anywhere else. */

const CHECK_LABELS: Readonly<Record<string, string>> = {
  lines_decided: 'All lines decided by the fleet',
  qc_passed: 'Quality check passed, six of six',
  parts_issued: 'All parts issued and matched to the job card',
  fleet_credit: 'Credit limit not exceeded',
  fleet_hold: 'Account not on hold',
  fleet_overdue: 'No overdue statement',
  fleet_payment: 'Payment taken before release',
}

export function FleetRelease() {
  const { t } = usePreferences()
  const [params] = useSearchParams()
  const job = params.get('job')
  if (!fleetFlowApi) return <FleetFlowUnavailable />
  if (!job) {
    return (
      <EmptyState
        icon="Truck"
        title="Open a fleet release from its job card"
        description="Choose the job card of the fleet vehicle that is leaving; this screen reads its gates and its collector."
        action={
          <Link
            to="/job-cards"
            data-testid="fleet-release-job-list"
            className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg bg-salis-blue px-5 text-sm font-semibold text-white no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
          >
            {t('Open the job cards')}
          </Link>
        }
      />
    )
  }
  return <Release jobCardId={job} key={job} />
}

function Release({ jobCardId }: { jobCardId: string }) {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['fleet-release', jobCardId], retry: fleetRetry, queryFn: () => fleetFlowApi!.release(jobCardId) })
  if (query.isLoading) return <Loading label="Loading the release" />
  if (query.isError || !query.data) return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the release" backTo="/fleet-release" />
  const view = query.data
  return (
    <div className="flex flex-col gap-4" data-testid="fleet-release">
      <PageHeader
        title="Fleet release"
        titleEn="Fleet release"
        subtitle={t('Fleet job cards leave on account; every stage gate must be clear first.')}
        meta={[{ label: 'Job card', value: view.jobCode, code: true }]}
      >
        <StatusChip variant={view.canRelease ? 'final' : 'attention'}>{t(view.canRelease ? 'Can release' : 'Release blocked')}</StatusChip>
      </PageHeader>
      <AccountCard view={view} />
      <Gates view={view} jobCardId={jobCardId} />
      {!view.canRelease ? <Blocked view={view} jobCardId={jobCardId} /> : null}
    </div>
  )
}

/* ──────────────────────────────────────────── the fleet's account */

function AccountCard({ view }: { view: FleetReleaseView }) {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['fleet-account', view.fleetId], retry: fleetRetry, queryFn: () => fleetFlowApi!.account(view.fleetId) })
  if (query.isLoading) return <Loading label="Loading the fleet account" />
  if (query.isError || !query.data) return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the fleet account" backTo="/fleet-release" />
  const account: FleetAccountPanel = query.data
  const limit = view.creditLimitHalalas ?? account.creditLimitHalalas
  const available = limit === null ? null : Math.max(0, limit - view.creditUsedAfterHalalas)
  return (
    <Card padded className="flex flex-col gap-3" data-testid="fleet-account">
      <span className="flex flex-wrap items-center gap-3">
        <BiLabel label="Fleet account" size="md" />
        <span className="text-sm font-semibold text-heading">{account.name}</span>
        <StatusChip variant={account.status === 'active' ? 'positive' : 'attention'}>
          {t(account.status === 'active' ? 'Active' : account.status === 'on_hold' ? 'On hold' : account.status === 'overdue' ? 'Overdue' : 'Suspended')}
        </StatusChip>
      </span>
      <dl className="m-0 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Fact label="Credit used now" value={<Money halalas={account.creditUsedHalalas} />} />
        <Fact label="This invoice, including VAT" value={<Money halalas={view.invoiceTotalHalalas} />} />
        <Fact label="Credit used after this invoice" value={<Money halalas={view.creditUsedAfterHalalas} />} />
        <Fact label="Credit limit" value={limit === null ? <span className="text-muted">{t('No limit set')}</span> : <Money halalas={limit} />} />
        <Fact label="Credit available after this invoice" value={available === null ? <span className="text-muted">—</span> : <Money halalas={available} />} />
        <Fact
          label="Auto-approval limit"
          value={account.autoApprovalLimitHalalas === null ? <span>{t('Off')}</span> : <Money halalas={account.autoApprovalLimitHalalas} />}
        />
        <Fact label="PO required" value={t(account.poRequired ? 'Yes' : 'No')} />
        <Fact label="Release" value={t(view.releaseMode === 'on_account' ? 'On account' : 'Pay at release')} />
        <Fact label="Pickup code" value={t(account.pickupCodeSet ? 'Set by the fleet' : 'Not set yet')} />
      </dl>
    </Card>
  )
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted">
        <BiLabel label={label} size="sm" />
      </dt>
      <dd className="m-0 font-semibold text-heading">{value}</dd>
    </div>
  )
}

/* ──────────────────────────────────────────────── gates and pass */

function useGates(view: FleetReleaseView): Gate[] {
  const { rtl } = usePreferences()
  return view.checks.map((check: GateCheck) => ({
    key: check.key,
    ok: check.ok,
    label: CHECK_LABELS[check.key],
    blockingReason: rtl ? (check.blockingReasonAr ?? check.blockingReason) : check.blockingReason,
  }))
}

function Gates({ view, jobCardId }: { view: FleetReleaseView; jobCardId: string }) {
  const gates = useGates(view)
  return (
    <GateChecklist gates={gates}>
      {view.canRelease ? <Collector view={view} jobCardId={jobCardId} /> : null}
    </GateChecklist>
  )
}

function Collector({ view, jobCardId }: { view: FleetReleaseView; jobCardId: string }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const message = useFleetMessage()
  const client = useQueryClient()
  const toast = useToast()
  const [driverName, setDriverName] = useState('')
  const [driverIdLast4, setDriverIdLast4] = useState('')
  const [pickupCode, setPickupCode] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [check, setCheck] = useState<{ codeMatches: boolean; differentDriver: boolean } | null>(null)
  const [pass, setPass] = useState<FleetGatePassResult | null>(null)

  const body = { driverName: driverName.trim(), driverIdLast4, pickupCode: pickupCode.trim() }
  const complete = body.driverName !== '' && /^\d{4}$/.test(driverIdLast4) && body.pickupCode !== ''

  const verify = useMutation({
    mutationFn: () => fleetFlowApi!.collectorCheck(jobCardId, body),
    onSuccess: (result) => {
      setError(null)
      setCheck(result)
    },
    onError: (cause) => {
      setCheck(null)
      setError(cause)
    },
  })
  const issue = useMutation({
    mutationFn: () => fleetFlowApi!.gatePass(jobCardId, body),
    onSuccess: (result) => {
      setError(null)
      setPass(result)
      toast.show({ title: t('Gate pass issued') })
      void client.invalidateQueries({ queryKey: ['fleet-release', jobCardId] })
    },
    onError: (cause) => {
      setPass(null)
      setError(cause)
      void client.invalidateQueries({ queryKey: ['fleet-release', jobCardId] })
    },
  })

  if (pass) {
    return (
      <div role="status" data-testid="fleet-gate-pass" className="flex w-full flex-col gap-2 rounded-lg border border-blue-tint-border bg-blue-tint p-4 text-blue-ink">
        <span className="flex flex-wrap items-center gap-2">
          <Icon name="CheckCircle2" size={18} />
          <BiLabel label="Gate pass issued" size="sm" />
          <MonoId id={pass.gatePassCode} />
        </span>
        <p className="m-0 text-sm">
          {t('A B2B invoice was created and sent to ZATCA for clearance, added to the fleet statement, and the fleet was told.')}
          {pass.invoiceIds.length > 0 ? (
            <>
              {' '}
              (<span dir="ltr" className="font-mono">{pass.invoiceIds.length}</span> {t('invoices')})
            </>
          ) : null}
        </p>
        {pass.collector.differentDriver ? <p className="m-0 text-sm">{t('The collector is not the driver who dropped the vehicle off.')}</p> : null}
      </div>
    )
  }

  return (
    <form
      className="flex w-full flex-col gap-3"
      aria-label={t('Who is collecting')}
      onSubmit={(event) => {
        event.preventDefault()
        if (complete) issue.mutate()
      }}
    >
      <BiLabel label="Who is collecting" size="md" />
      {view.dropOffDriverName ? (
        <p className="m-0 text-sm text-muted">
          {t('Dropped off by')} {view.dropOffDriverName}
        </p>
      ) : null}
      <WriteError error={error} title="Couldn't complete the release" text={errorText} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Driver collecting">
          <Input value={driverName} maxLength={120} onChange={(event) => setDriverName(event.target.value)} />
        </Field>
        <Field label="ID, last 4 digits">
          <Input
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            className="font-mono"
            value={driverIdLast4}
            maxLength={4}
            onChange={(event) => setDriverIdLast4(event.target.value.replace(/\D/g, ''))}
          />
        </Field>
        <Field label="Fleet pickup code">
          <Input dir="ltr" autoComplete="off" className="font-mono" value={pickupCode} maxLength={12} onChange={(event) => setPickupCode(event.target.value)} />
        </Field>
      </div>
      {check ? (
        <div className="flex flex-wrap items-center gap-2" role="status">
          {check.differentDriver ? <StatusChip variant="attention">{t('Not the drop-off driver')}</StatusChip> : <StatusChip variant="positive">{t('Same driver as the drop-off')}</StatusChip>}
          {check.codeMatches ? (
            <StatusChip variant="positive">{t('Code matches')}</StatusChip>
          ) : (
            <span data-testid="fleet-code-wrong" className="flex items-center gap-2 text-sm text-orange-ink">
              <Icon name="AlertTriangle" size={16} />
              {message('pickupCodeWrong')}
            </span>
          )}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={verify.isPending} disabled={!complete} onClick={() => verify.mutate()}>
          <BiLabel label="Check the collector" size="sm" inline className="[&>span]:text-inherit" />
        </Button>
        <Button type="submit" loading={issue.isPending} disabled={!complete}>
          <BiLabel label={view.releaseMode === 'on_account' ? 'Issue gate pass on account' : 'Issue gate pass'} size="sm" inline className="[&>span]:text-inherit" />
        </Button>
      </div>
      <p className="m-0 text-xs text-muted">
        {t('On issue: a B2B invoice is created and sent to ZATCA for clearance, added to the fleet statement, and the fleet is notified.')}
      </p>
    </form>
  )
}

/* ───────────────────────────────────────────────── blocked release */

function Blocked({ view, jobCardId }: { view: FleetReleaseView; jobCardId: string }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const message = useFleetMessage()
  const client = useQueryClient()
  const toast = useToast()
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<unknown>(null)
  const ask = useMutation({
    mutationFn: () => fleetFlowApi!.requestOverride(jobCardId, { reason: reason.trim() }),
    onSuccess: () => {
      setError(null)
      setAsking(false)
      toast.show({ title: t('Override request sent to finance') })
      void client.invalidateQueries({ queryKey: ['fleet-release', jobCardId] })
    },
    onError: (cause) => {
      setError(cause)
      void client.invalidateQueries({ queryKey: ['fleet-release', jobCardId] })
    },
  })
  const override = view.override
  const pending = override?.status === 'pending'
  return (
    <Card padded tint="orange" className="flex flex-col gap-3" data-testid="fleet-blocked">
      {view.overLimitHalalas > 0 ? (
        <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-orange-ink">
          <Icon name="AlertTriangle" size={16} />
          {t('The credit limit is exceeded by')} <Money halalas={view.overLimitHalalas} /> {t('with this invoice of')} <Money halalas={view.invoiceTotalHalalas} />
        </p>
      ) : null}
      <BiLabel label="What you can do" size="md" />
      <WriteError error={error} title="Couldn't ask finance" text={errorText} />
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {view.options.includes('finance_override') ? (
          <li className="flex flex-col gap-2">
            {override ? (
              <p role="status" className="m-0 flex flex-wrap items-center gap-2 text-sm text-body">
                <StatusChip variant={override.status === 'approved' ? 'positive' : override.status === 'pending' ? 'attention' : 'neutral'}>
                  {t(override.status === 'pending' ? 'Waiting for finance' : override.status === 'approved' ? 'Finance allowed it once' : override.status === 'declined' ? 'Finance declined' : 'Override used')}
                </StatusChip>
                <MonoId id={override.code} />
                <DatePill date={override.requestedAt} className="px-3 py-1" />
              </p>
            ) : null}
            {override?.status === 'declined' && override.decisionNote ? <p className="m-0 text-sm text-muted">{override.decisionNote}</p> : null}
            {asking ? (
              <>
                <Field label="Why this release should go ahead">
                  <Textarea value={reason} maxLength={1000} onChange={(event) => setReason(event.target.value)} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button loading={ask.isPending} disabled={reason.trim() === ''} onClick={() => ask.mutate()}>
                    <BiLabel label="Send to finance" size="sm" inline className="[&>span]:text-inherit" />
                  </Button>
                  <Button variant="secondary" onClick={() => setAsking(false)}>
                    {t('Cancel')}
                  </Button>
                </div>
              </>
            ) : (
              <div>
                <Button disabled={pending} onClick={() => setAsking(true)}>
                  <BiLabel label="Ask finance to approve this release" size="sm" inline className="[&>span]:text-inherit" />
                </Button>
              </div>
            )}
          </li>
        ) : null}
        {view.options.includes('take_payment') ? (
          <li>
            <Link
              to="/invoices"
              className="inline-flex h-11 items-center rounded-md border border-border bg-card px-4 text-sm font-semibold text-link no-underline hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
            >
              <BiLabel label="Take payment now and release as paid" size="sm" inline />
            </Link>
          </li>
        ) : null}
        {view.options.includes('keep_and_notify') ? (
          <li className="flex items-start gap-2 text-sm text-body">
            <Icon name="Lock" size={16} className="mt-0.5 shrink-0" />
            <BiLabel label="Keep the vehicle and tell the fleet" size="sm" inline />
          </li>
        ) : null}
      </ul>
      <Alert variant="warning" icon="Lock">
        {message('releaseBlocked')}
      </Alert>
    </Card>
  )
}
