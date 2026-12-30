import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FLEET_STAGE_LABELS, type FleetServiceType, type FleetVehicleInService, type FleetVehicleStage } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { DatePill } from '@/components/ui/DatePill'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusVariant } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { fleetFlowApi, fleetRefusal } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { toHalalas } from '@/screens/finance/money'
import { CheckRow, Field, FleetFlowUnavailable, FleetRefusalAlert, ReadError, WriteError, fleetRetry, stackedCard, useErrorText, useLocalized } from './fleetFlowBits'

/** F1 · Fleet dashboard (`/fleet-manager`) — the fleet manager's portal home
 *  (HANDOFF §5, `screens/fleet/Fleet-Portal.html`).
 *
 *  The counts, the owed balance and every row's stage come from the server
 *  (`GET /portal/fleet/home`); nothing is totalled here but the "all garages"
 *  filter chip, which is the length of the list it filters. A walk-in is
 *  confirmed or declined by the fleet; a declined one is treated as retail.
 *
 *  The same page holds the fleet's own terms (`PUT /portal/fleet/settings`):
 *  auto-approval is off until the manager turns it on with a limit that is
 *  compared with the estimate total including VAT, and it never applies to a
 *  supplement. Garage staff cannot change it. The pickup code is set here and
 *  is never shown back. */

const STAGE_VARIANT: Record<FleetVehicleStage, StatusVariant> = {
  awaiting_fleet_confirmation: 'attention',
  checked_in: 'neutral',
  awaiting_approval: 'attention',
  in_repair: 'positive',
  waiting_part: 'attention',
  qc: 'positive',
  ready_for_pickup: 'final',
}

export function FleetManagerHome() {
  if (!fleetFlowApi) return <FleetFlowUnavailable />
  return <Dashboard />
}

function Dashboard() {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['fleet-home'], retry: fleetRetry, queryFn: () => fleetFlowApi!.home() })
  const [garage, setGarage] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const settingsRef = useRef<HTMLDivElement | null>(null)

  if (query.isLoading) return <Loading label="Loading the fleet dashboard" />
  if (query.isError || !query.data) {
    return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the fleet dashboard" />
  }
  const home = query.data
  const rows = garage ? home.vehicles.filter((vehicle) => vehicle.branchId === garage) : home.vehicles

  return (
    <div className="flex flex-col gap-4" data-testid="fleet-home">
      <PageHeader
        title="Fleet dashboard"
        titleEn="Fleet dashboard"
        subtitle={home.fleet.name}
        primaryAction={
          <Button onClick={() => setShowForm((open) => !open)} aria-expanded={showForm}>
            <BiLabel label="New service request" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        }
      >
        <DatePill />
      </PageHeader>

      <section aria-label={t('Fleet figures')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="In a garage now" value={<span dir="ltr" className="font-mono">{home.kpis.inGarage}</span>} />
        <Kpi
          label="Awaiting your approval"
          value={<span dir="ltr" className="font-mono">{home.kpis.awaitingApproval}</span>}
          attention={home.kpis.awaitingApproval > 0}
          to="/fleet-manager/approvals"
        />
        <Kpi label="Ready for pickup" value={<span dir="ltr" className="font-mono">{home.kpis.readyForPickup}</span>} />
        <Kpi
          label="Owed on account"
          value={<Money halalas={home.kpis.owedHalalas} />}
          note={
            home.kpis.creditLimitHalalas === null ? undefined : (
              <span className="flex flex-wrap items-center gap-1">
                {t('Credit limit')} <Money halalas={home.kpis.creditLimitHalalas} />
              </span>
            )
          }
          to="/fleet-manager/statement"
        />
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
          <BiLabel label="Vehicles in service · all garages" size="md" />
          <div role="group" aria-label={t('Filter by garage')} className="flex flex-wrap gap-2">
            <FilterChip active={garage === null} onClick={() => setGarage(null)} label={t('All garages')} count={home.vehicles.length} />
            {home.garages.map((entry) => (
              <FilterChip
                key={entry.branchId}
                active={garage === entry.branchId}
                onClick={() => setGarage(entry.branchId)}
                label={entry.name}
                count={entry.count}
              />
            ))}
          </div>
        </div>
        <VehiclesTable rows={rows} onPickupCode={() => settingsRef.current?.scrollIntoView({ block: 'start' })} />
      </Card>

      {showForm ? <NewRequest onDone={() => setShowForm(false)} /> : null}
      <Requests />
      <div ref={settingsRef}>
        <Settings />
      </div>
    </div>
  )
}

function Kpi({
  label,
  value,
  note,
  attention,
  to,
}: {
  label: string
  value: ReactNode
  note?: ReactNode
  attention?: boolean
  to?: string
}) {
  const body = (
    <>
      <BiLabel label={label} size="sm" />
      <span className="text-[28px] font-bold leading-9 text-heading">{value}</span>
      {note ? <span className="text-xs text-muted">{note}</span> : null}
    </>
  )
  const cls = `flex min-h-11 flex-col gap-1 rounded-lg border p-4 no-underline ${
    attention ? 'border-orange-tint-border bg-orange-tint' : 'border-border bg-card'
  }`
  return to ? (
    <Link
      to={to}
      className={`${cls} focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue`}
    >
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

function FilterChip({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue ${
        active ? 'border-salis-blue bg-salis-blue text-white' : 'border-border-strong bg-card text-body'
      }`}
    >
      {label}
      <span dir="ltr" className="font-mono">{count}</span>
    </button>
  )
}

/* ─────────────────────────────────────────────── vehicles in service */

function VehiclesTable({ rows, onPickupCode }: { rows: readonly FleetVehicleInService[]; onPickupCode: () => void }) {
  const { t } = usePreferences()
  const local = useLocalized()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const [needPo, setNeedPo] = useState<string | null>(null)
  const [po, setPo] = useState('')
  const [error, setError] = useState<unknown>(null)

  const decide = useMutation({
    mutationFn: (args: { jobCardId: string; decision: 'confirm' | 'decline' }) =>
      fleetFlowApi!.decideWalkIn(args.jobCardId, {
        decision: args.decision,
        ...(args.decision === 'confirm' && po.trim() ? { poNumber: po.trim() } : {}),
      }),
    onSuccess: (_result, args) => {
      setError(null)
      setNeedPo(null)
      setPo('')
      toast.show({ title: t(args.decision === 'confirm' ? 'Walk-in confirmed' : 'Walk-in declined') })
      void client.invalidateQueries({ queryKey: ['fleet-home'] })
    },
    onError: (cause, args) => {
      setError(cause)
      if (fleetRefusal(cause)?.kind === 'poRequired') setNeedPo(args.jobCardId)
      void client.invalidateQueries({ queryKey: ['fleet-home'] })
    },
  })

  const columns: Column<FleetVehicleInService>[] = [
    { header: 'Plate', key: 'plate', cell: (row) => <span dir="ltr" className="font-mono font-semibold">{row.plate}</span> },
    { header: 'Vehicle', key: 'vehicle', cell: (row) => row.vehicleLabel },
    { header: 'Garage', key: 'garage', cell: (row) => row.garageName },
    {
      header: 'Stage',
      key: 'stage',
      cell: (row) => <StatusChip variant={STAGE_VARIANT[row.stage]}>{local(FLEET_STAGE_LABELS[row.stage])}</StatusChip>,
    },
    { header: 'Job card', key: 'job', cell: (row) => <MonoId id={row.jobCode} /> },
    {
      header: 'Action',
      key: 'action',
      cell: (row) => {
        if (row.action === 'review_approval' && row.versionId) {
          return (
            <Link
              to={`/fleet-manager/approvals?id=${encodeURIComponent(row.versionId)}`}
              className="inline-flex h-11 items-center rounded-md bg-salis-orange px-4 text-sm font-semibold text-on-orange no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
            >
              {t('Review')}
            </Link>
          )
        }
        if (row.action === 'confirm_walk_in') {
          return (
            <div className="flex flex-wrap gap-2">
              <Button loading={decide.isPending} onClick={() => decide.mutate({ jobCardId: row.jobCardId, decision: 'confirm' })}>
                <BiLabel label="Confirm" size="sm" inline className="[&>span]:text-inherit" />
              </Button>
              <Button variant="secondary" loading={decide.isPending} onClick={() => decide.mutate({ jobCardId: row.jobCardId, decision: 'decline' })}>
                <BiLabel label="Not ours" size="sm" inline className="[&>span]:text-inherit" />
              </Button>
            </div>
          )
        }
        if (row.action === 'pickup') {
          return (
            <Button variant="secondary" onClick={onPickupCode}>
              <BiLabel label="Pickup code" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
          )
        }
        return <span className="text-muted">—</span>
      },
    },
  ]

  return (
    <>
      {error && !fleetRefusal(error) ? (
        <div className="px-6 pt-4">
          <WriteError error={error} title="Couldn't answer the walk-in" text={errorText} />
        </div>
      ) : null}
      {error && fleetRefusal(error) ? (
        <div className="px-6 pt-4">
          <FleetRefusalAlert error={error} />
        </div>
      ) : null}
      {needPo ? (
        <div className="flex flex-wrap items-end gap-3 px-6 pt-4">
          <Field label="PO number">
            <Input dir="ltr" className="font-mono" value={po} onChange={(event) => setPo(event.target.value)} maxLength={40} />
          </Field>
          <Button disabled={po.trim() === ''} loading={decide.isPending} onClick={() => decide.mutate({ jobCardId: needPo, decision: 'confirm' })}>
            <BiLabel label="Confirm with this PO" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        </div>
      ) : null}
      <DataTable
        caption="Vehicles in service"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.jobCardId}
        minWidth={760}
        mobileCard={stackedCard(columns, t)}
        empty={<EmptyState icon="Truck" title="No vehicles in service" description="Vehicles appear here once a garage checks them in." />}
      />
    </>
  )
}

/* ──────────────────────────────────────────── service requests */

const SERVICE_TYPES: readonly FleetServiceType[] = ['periodic', 'repair']
const SERVICE_LABEL: Record<FleetServiceType, string> = { periodic: 'Periodic service', repair: 'Repair a fault' }

function NewRequest({ onDone }: { onDone: () => void }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const vehicles = useQuery({ queryKey: ['fleet-vehicles'], retry: fleetRetry, queryFn: () => fleetFlowApi!.vehicles() })
  const garages = useQuery({ queryKey: ['fleet-garages'], retry: fleetRetry, queryFn: () => fleetFlowApi!.garages() })
  const { rtl } = usePreferences()
  const [vehicleId, setVehicleId] = useState('')
  const [branchId, setBranchId] = useState('')
  const [serviceType, setServiceType] = useState<FleetServiceType>('periodic')
  const [complaint, setComplaint] = useState('')
  const [preferredDate, setPreferredDate] = useState('')
  const [poNumber, setPoNumber] = useState('')
  const [driverName, setDriverName] = useState('')
  const [error, setError] = useState<unknown>(null)

  const create = useMutation({
    mutationFn: () =>
      fleetFlowApi!.createServiceRequest({
        vehicleId,
        branchId,
        serviceType,
        complaint: complaint.trim(),
        preferredDate,
        ...(poNumber.trim() ? { poNumber: poNumber.trim() } : {}),
        driverName: driverName.trim(),
      }),
    onSuccess: () => {
      setError(null)
      toast.show({ title: t('Service request sent') })
      void client.invalidateQueries({ queryKey: ['fleet-requests'] })
      void client.invalidateQueries({ queryKey: ['fleet-home'] })
      onDone()
    },
    onError: setError,
  })
  const complete = vehicleId !== '' && branchId !== '' && complaint.trim() !== '' && preferredDate !== '' && driverName.trim() !== ''

  if (vehicles.isLoading || garages.isLoading) return <Loading label="Loading the request form" />
  if (vehicles.isError || garages.isError) {
    return (
      <ReadError
        error={vehicles.error ?? garages.error}
        onRetry={() => {
          void vehicles.refetch()
          void garages.refetch()
        }}
        title="Couldn't load the request form"
      />
    )
  }
  return (
    <Card padded>
      <form
        className="flex flex-col gap-4"
        aria-label={t('New service request')}
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          if (complete) create.mutate()
        }}
      >
        <BiLabel label="New service request" size="lg" />
        <WriteError error={error} title="Couldn't send the request" text={errorText} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Vehicle">
            <Select value={vehicleId} onChange={(event) => setVehicleId(event.target.value)}>
              <option value="">{t('Choose a vehicle')}</option>
              {(vehicles.data ?? []).map((vehicle) => (
                <option key={vehicle.vehicleId} value={vehicle.vehicleId}>
                  {vehicle.plate} · {vehicle.vehicleLabel}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Garage">
            <Select value={branchId} onChange={(event) => setBranchId(event.target.value)}>
              <option value="">{t('Choose a garage')}</option>
              {(garages.data ?? []).map((garage) => (
                <option key={garage.branchId} value={garage.branchId}>
                  {rtl && garage.nameAr ? garage.nameAr : garage.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Service type">
            <Select value={serviceType} onChange={(event) => setServiceType(event.target.value as FleetServiceType)}>
              {SERVICE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(SERVICE_LABEL[type])}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Preferred date">
            <Input type="date" dir="ltr" value={preferredDate} onChange={(event) => setPreferredDate(event.target.value)} />
          </Field>
          <Field label="PO number">
            <Input dir="ltr" className="font-mono" value={poNumber} maxLength={40} onChange={(event) => setPoNumber(event.target.value)} />
          </Field>
          <Field label="Driver">
            <Input value={driverName} maxLength={120} onChange={(event) => setDriverName(event.target.value)} />
          </Field>
        </div>
        <Field label="Describe the problem" hint="You can cancel until the garage checks the vehicle in.">
          <Textarea value={complaint} maxLength={2000} onChange={(event) => setComplaint(event.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={create.isPending} disabled={!complete}>
            <BiLabel label="Send request" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
          <Button variant="secondary" onClick={onDone}>
            {t('Cancel')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function Requests() {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const query = useQuery({ queryKey: ['fleet-requests'], retry: fleetRetry, queryFn: () => fleetFlowApi!.serviceRequests('requested') })
  const [error, setError] = useState<unknown>(null)
  const cancel = useMutation({
    mutationFn: (id: string) => fleetFlowApi!.cancelServiceRequest(id, {}),
    onSuccess: () => {
      setError(null)
      toast.show({ title: t('Request cancelled') })
      void client.invalidateQueries({ queryKey: ['fleet-requests'] })
      void client.invalidateQueries({ queryKey: ['fleet-home'] })
    },
    onError: (cause) => {
      setError(cause)
      void client.invalidateQueries({ queryKey: ['fleet-requests'] })
    },
  })
  if (query.isLoading) return <Loading label="Loading your requests" />
  if (query.isError) return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load your requests" />
  const rows = query.data ?? []
  if (rows.length === 0) return null
  return (
    <Card padded className="flex flex-col gap-3">
      <BiLabel label="Requests waiting for the garage" size="md" />
      <WriteError error={error} title="Couldn't cancel the request" text={errorText} />
      <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Requests waiting for the garage')}>
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-4 py-2">
            <span className="flex min-w-0 flex-wrap items-center gap-3">
              <MonoId id={row.code} />
              <span dir="ltr" className="font-mono text-sm">{row.plate}</span>
              <span className="text-sm text-muted">{row.garageName}</span>
              <DatePill date={row.preferredDate} className="px-3 py-1" />
            </span>
            {row.cancellable ? (
              <Button variant="secondary" loading={cancel.isPending} onClick={() => cancel.mutate(row.id)}>
                <BiLabel label="Cancel request" size="sm" inline className="[&>span]:text-inherit" />
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  )
}

/* ─────────────────────────────────────────── terms and pickup code */

function Settings() {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const client = useQueryClient()
  const toast = useToast()
  const query = useQuery({ queryKey: ['fleet-settings'], retry: fleetRetry, queryFn: () => fleetFlowApi!.settings() })
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [limit, setLimit] = useState<string | null>(null)
  const [poRequired, setPoRequired] = useState<boolean | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [codeError, setCodeError] = useState<unknown>(null)

  const save = useMutation({
    mutationFn: (body: Parameters<NonNullable<typeof fleetFlowApi>['saveSettings']>[0]) => fleetFlowApi!.saveSettings(body),
    onSuccess: () => {
      setError(null)
      toast.show({ title: t('Settings saved') })
      void client.invalidateQueries({ queryKey: ['fleet-settings'] })
    },
    onError: setError,
  })
  const setPickup = useMutation({
    mutationFn: () => fleetFlowApi!.setPickupCode({ code }),
    onSuccess: () => {
      setCodeError(null)
      setCode('')
      toast.show({ title: t('Pickup code saved') })
      void client.invalidateQueries({ queryKey: ['fleet-settings'] })
    },
    onError: setCodeError,
  })

  if (query.isLoading) return <Loading label="Loading your settings" />
  if (query.isError || !query.data) {
    return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load your settings" />
  }
  const terms = query.data
  const isOn = enabled ?? terms.autoApprovalEnabled
  const poOn = poRequired ?? terms.poRequired
  const limitText = limit ?? (terms.autoApprovalLimitHalalas === null ? '' : (terms.autoApprovalLimitHalalas / 100).toFixed(2))
  const limitHalalas = limitText.trim() === '' ? null : toHalalas(limitText)
  const limitOk = !isOn || (limitHalalas !== null && limitHalalas > 0)

  return (
    <Card padded className="flex flex-col gap-4" data-testid="fleet-settings">
      <BiLabel label="Approval and pickup settings" size="lg" />
      <form
        className="flex flex-col gap-3"
        aria-label={t('Approval settings')}
        onSubmit={(event) => {
          event.preventDefault()
          if (!limitOk) return
          save.mutate({
            autoApprovalEnabled: isOn,
            autoApprovalLimitHalalas: isOn ? limitHalalas : limitHalalas !== null && limitHalalas > 0 ? limitHalalas : null,
            poRequired: poOn,
          })
        }}
      >
        <WriteError error={error} title="Couldn't save the settings" text={errorText} />
        <CheckRow checked={isOn} onChange={setEnabled} label="Approve estimates automatically up to my limit" />
        <p className="m-0 text-xs text-muted">
          {t('Off until you turn it on. The limit is compared with the estimate total including VAT. Extra work during repair always needs your approval.')}
        </p>
        <Field label="Auto-approval limit (SAR, including VAT)">
          <Input
            dir="ltr"
            inputMode="decimal"
            className="font-mono"
            value={limitText}
            invalid={!limitOk}
            onChange={(event) => setLimit(event.target.value)}
          />
        </Field>
        {!limitOk ? <p role="alert" className="m-0 text-sm text-orange-ink">{t('Enter a limit above zero.')}</p> : null}
        <CheckRow checked={poOn} onChange={setPoRequired} label="A purchase order number is required" />
        {terms.updatedBy ? (
          <p className="m-0 text-xs text-muted">
            {t('Last changed by')} {terms.updatedBy}
          </p>
        ) : null}
        <div>
          <Button type="submit" loading={save.isPending} disabled={!limitOk}>
            <BiLabel label="Save settings" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        </div>
      </form>

      <form
        className="flex flex-col gap-3 border-t border-border pt-4"
        aria-label={t('Pickup code')}
        onSubmit={(event) => {
          event.preventDefault()
          if (/^\d{6}$/.test(code)) setPickup.mutate()
        }}
      >
        <BiLabel label="Pickup code" size="md" />
        <p className="m-0 text-sm text-muted">
          {terms.pickupCodeSet
            ? t('A pickup code is set. The garage asks the driver for it, and it is never shown here again.')
            : t('No pickup code is set. The garage cannot release a vehicle to your driver until you set one.')}
        </p>
        {terms.pickupCodeRotatedAt ? (
          <DatePill date={terms.pickupCodeRotatedAt} className="w-fit px-3 py-1" />
        ) : null}
        <WriteError error={codeError} title="Couldn't save the pickup code" text={errorText} />
        <Field label="New pickup code (6 digits)">
          <Input
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            className="font-mono"
            value={code}
            maxLength={6}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          />
        </Field>
        <div>
          <Button variant="secondary" type="submit" loading={setPickup.isPending} disabled={!/^\d{6}$/.test(code)}>
            <BiLabel label={terms.pickupCodeSet ? 'Change the pickup code' : 'Set the pickup code'} size="sm" inline className="[&>span]:text-inherit" />
          </Button>
        </div>
      </form>
      {terms.autoApprovalEnabled ? (
        <Alert variant="info">
          {t('Auto-approved estimates show the channel "auto" in the history.')}
        </Alert>
      ) : null}
    </Card>
  )
}
