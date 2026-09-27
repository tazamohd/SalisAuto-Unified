import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useCollection, useCreate, useUpdate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AbsentNote, KpiGrid, Labeled, OpsPage, Section, ServerTotalsNote, useOpsAction, when } from '@/screens/workshop-ops/OpsKit'
import { fuelLabel, liveOnly, opsApi } from '@/screens/workshop-ops/ops-api'
import { useLoanerSummary } from '@/screens/workshop-ops/useWorkshopOps'

/** Loaner Vehicles (BLK-013 wave 2 · pack AC). Showed an honest GapCard naming
 *  `loanerVehicles`, which did not exist; it does now.
 *
 *  The courtesy fleet (`loanerVehicles`) records each car's own state —
 *  available, in maintenance, retired — and the mileage and fuel its last
 *  return handed back. Whether a car is on loan is derived from its open loan
 *  agreement (`loanerAgreements`), never recorded on the car. A car cannot be
 *  handed out twice at once: the issue route locks the car, and the database
 *  allows one open agreement per car. Out-mileage is the car's recorded
 *  odometer, and a return cannot read less. Totals come from
 *  `GET /loaners/summary`.
 *
 *  Honestly absent: booking a loaner ahead of time (a loan starts at
 *  handover) and any charge for one. */
type Loaner = RowOf<'loanerVehicles'>
type Agreement = RowOf<'loanerAgreements'>

const STATUS_LABEL: Record<string, string> = { available: 'Available', maintenance: 'In Maintenance', retired: 'Retired' }

function inTwoDays(): string {
  const at = new Date(Date.now() + 2 * 86_400_000)
  at.setSeconds(0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`
}

export function LoanerVehicles() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const summary = useLoanerSummary()
  const loaners = useCollection('loanerVehicles')
  const agreements = useCollection('loanerAgreements')
  const create = useCreate('loanerVehicles')
  const update = useUpdate('loanerVehicles')
  const action = useOpsAction(['loanerVehicles', 'loanerAgreements'])
  const mayCreate = can('vehicles', 'c')
  const mayEdit = can('vehicles', 'e')

  const [adding, setAdding] = useState<{ open: boolean; plate: string; makeModel: string; mileage: string }>({ open: false, plate: '', makeModel: '', mileage: '' })
  const [issuing, setIssuing] = useState<{ open: boolean; loanerId: string; customerName: string; dueAt: string }>({ open: false, loanerId: '', customerName: '', dueAt: inTwoDays() })
  const [returning, setReturning] = useState<{ agreement: Agreement | null; mileage: string; fuel: string }>({ agreement: null, mileage: '', fuel: '8' })

  const fleet = (loaners.data ?? []) as readonly Loaner[]
  const loans = (agreements.data ?? []) as readonly Agreement[]
  const openLoanOf = (car: Loaner) => loans.find((a) => a.loanerId === car._id && a.status === 'out')
  const isOverdue = (a: Agreement) => a.status === 'out' && a.dueAt !== null && new Date(a.dueAt).getTime() < Date.now()

  const s = summary.data
  const kpis = s
    ? [
        { label: t('Fleet Size'), value: String(s.fleet), icon: 'Car' },
        { label: t('On Loan'), value: String(s.onLoan), icon: 'KeyRound' },
        { label: t('Available'), value: String(s.available), icon: 'CheckCircle' },
        { label: t('Overdue'), value: String(s.overdue), icon: 'Clock', attention: s.overdue > 0 },
      ]
    : []

  const addLoaner = async () => {
    const mileage = adding.mileage.trim() === '' ? 0 : Number.parseInt(adding.mileage, 10)
    await action.run(
      () => create.mutateAsync({ input: { plate: adding.plate.trim(), makeModel: adding.makeModel.trim(), mileageKm: mileage } }),
      'Loaner added',
    )
    setAdding({ open: false, plate: '', makeModel: '', mileage: '' })
  }

  const issue = async () => {
    const due = new Date(issuing.dueAt)
    const done = await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.issueLoaner({ loanerId: issuing.loanerId, customerName: issuing.customerName.trim(), dueAt: due.toISOString() })
    }, 'Loaner issued')
    if (done) setIssuing({ open: false, loanerId: '', customerName: '', dueAt: inTwoDays() })
  }

  const giveBack = async () => {
    const agreement = returning.agreement
    if (!agreement?._id) return
    const id = agreement._id
    const done = await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.returnLoaner(id, { inMileageKm: Number.parseInt(returning.mileage, 10), inFuelEighths: Number(returning.fuel) })
    }, 'Loaner returned')
    if (done) setReturning({ agreement: null, mileage: '', fuel: '8' })
  }

  const setStatus = (car: Loaner, status: Loaner['status']) =>
    void action.run(() => update.mutateAsync({ id: car._id ?? car.plate, patch: { status } }), 'Loaner updated')

  const carBadge = (car: Loaner) => {
    if (openLoanOf(car)) return <Badge background="var(--salis-blue)" color="white">{t('On Loan')}</Badge>
    if (car.status === 'available') return <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Available')}</Badge>
    return <Badge background="var(--tint-orange)" color="var(--salis-orange)">{t(STATUS_LABEL[car.status] ?? car.status)}</Badge>
  }

  const fleetColumns: Column<Loaner>[] = [
    { header: 'Vehicle', cell: (car) => <span className="font-medium text-heading">{car.makeModel}</span> },
    { header: 'Plate', cell: (car) => car.plate, code: true },
    { header: 'Mileage', cell: (car) => `${car.mileageKm} km`, code: true },
    { header: 'Fuel', cell: (car) => fuelLabel(car.fuelEighths), code: true },
    { header: 'Status', cell: carBadge },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (car: Loaner) =>
              openLoanOf(car) ? null : car.status === 'available' ? (
                <Button size="sm" variant="ghost" onClick={() => setStatus(car, 'maintenance')} disabled={action.busy}>
                  <Icon name="Wrench" size={13} />
                  {t('Under Maintenance')}
                </Button>
              ) : car.status === 'maintenance' ? (
                <Button size="sm" variant="ghost" onClick={() => setStatus(car, 'available')} disabled={action.busy}>
                  <Icon name="CheckCircle" size={13} />
                  {t('Return to Service')}
                </Button>
              ) : null,
          },
        ]
      : []),
  ]

  const loanBadge = (a: Agreement) => {
    if (a.status === 'returned') return <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Returned')}</Badge>
    if (isOverdue(a)) return <Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Overdue')}</Badge>
    return <Badge background="var(--salis-blue)" color="white">{t('Out')}</Badge>
  }

  const loanColumns: Column<Agreement>[] = [
    { header: 'Vehicle', cell: (a) => a.loanerLabel },
    { header: 'Issued To', cell: (a) => a.customerName },
    { header: 'Out', cell: (a) => when(a.outAt, language) },
    { header: 'Due Back', cell: (a) => when(a.dueAt, language) },
    { header: 'Mileage', cell: (a) => (a.inMileageKm === null ? `${a.outMileageKm} km` : `${a.outMileageKm} → ${a.inMileageKm} km`), code: true },
    { header: 'Status', cell: loanBadge },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (a: Agreement) =>
              a.status === 'out' ? (
                <Button
                  size="sm"
                  variant="subtle"
                  onClick={() => setReturning({ agreement: a, mileage: String(a.outMileageKm), fuel: String(a.outFuelEighths) })}
                  disabled={!opsApi}
                >
                  <Icon name="Undo2" size={13} />
                  {t('Return')}
                </Button>
              ) : null,
          },
        ]
      : []),
  ]

  const issuable = fleet.filter((car) => car.status === 'available' && !openLoanOf(car) && car._id)
  const returnMileage = Number.parseInt(returning.mileage, 10)
  const returnValid =
    returning.agreement !== null && Number.isInteger(returnMileage) && returnMileage >= returning.agreement.outMileageKm

  return (
    <OpsPage
      icon="Car"
      title={t('Loaner Vehicles')}
      subtitle={t('Courtesy cars issued while a customer vehicle is in the workshop')}
      action={
        <>
          {mayCreate ? (
            <Button size="sm" variant="outline" onClick={() => setAdding({ ...adding, open: true })}>
              <Icon name="Plus" size={14} />
              {t('Add Loaner')}
            </Button>
          ) : null}
          {mayCreate ? (
            <Button size="sm" onClick={() => setIssuing({ ...issuing, open: true })} disabled={!opsApi}>
              <Icon name="KeyRound" size={14} />
              {t('Issue Loaner')}
            </Button>
          ) : null}
        </>
      }
    >
      {opsApi === null ? <ServerTotalsNote endpoint="loaners/summary" /> : null}
      <KpiGrid kpis={kpis} />
      <AbsentNote>{t('A loan starts when the car is handed over; booking a loaner ahead of time is not recorded.')}</AbsentNote>

      <Section title={t('Loaner Register')}>
        {loaners.isError ? (
          <ErrorState description={loaners.error?.message} onRetry={() => void loaners.refetch()} />
        ) : (
          <DataTable
            caption="Loaner register"
            columns={fleetColumns}
            rows={fleet}
            loading={loaners.isLoading}
            rowKey={(car) => car._id ?? car.plate}
            empty={<EmptyState icon="Car" title={t('No loaner vehicles')} description={t('Add a courtesy car to start issuing loaners.')} />}
            mobileCard={(car) => (
              <>
                <MobileCardHeader title={car.makeModel} trailing={carBadge(car)} />
                <MobileCardRow label={t('Plate')} value={car.plate} />
                <MobileCardRow label={t('Mileage')} value={`${car.mileageKm} km`} />
                <MobileCardRow label={t('Fuel')} value={fuelLabel(car.fuelEighths)} />
              </>
            )}
          />
        )}
      </Section>

      <Section title={t('Loan Agreements')}>
        {agreements.isError ? (
          <ErrorState description={agreements.error?.message} onRetry={() => void agreements.refetch()} />
        ) : (
          <DataTable
            caption="Loan agreements"
            columns={loanColumns}
            rows={loans}
            loading={agreements.isLoading}
            rowKey={(a, index) => a._id ?? `${a.loanerId}-${index}`}
            empty={<EmptyState icon="KeyRound" title={t('No loans yet')} description={t('A loan appears here when a courtesy car is handed over.')} />}
            mobileCard={(a) => (
              <>
                <MobileCardHeader title={a.loanerLabel} trailing={loanBadge(a)} />
                <MobileCardRow label={t('Issued To')} value={a.customerName} />
                <MobileCardRow label={t('Due Back')} value={when(a.dueAt, language)} />
                {mayEdit && a.status === 'out' ? (
                  <div className="pt-2">
                    <Button
                      size="sm"
                      variant="subtle"
                      onClick={() => setReturning({ agreement: a, mileage: String(a.outMileageKm), fuel: String(a.outFuelEighths) })}
                      disabled={!opsApi}
                    >
                      {t('Return')}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          />
        )}
      </Section>

      <Modal
        open={adding.open}
        onClose={() => setAdding({ ...adding, open: false })}
        title="Add Loaner"
        icon="Car"
        footer={
          <Button onClick={() => void addLoaner()} disabled={action.busy || adding.plate.trim().length < 3 || !adding.makeModel.trim()}>
            {t('Save')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Plate')}>
            <Input value={adding.plate} dir="ltr" onChange={(e) => setAdding({ ...adding, plate: e.target.value })} aria-label={t('Plate')} />
          </Labeled>
          <Labeled label={t('Make & Model')}>
            <Input value={adding.makeModel} onChange={(e) => setAdding({ ...adding, makeModel: e.target.value })} aria-label={t('Make & Model')} />
          </Labeled>
          <Labeled label={t('Odometer (km)')}>
            <Input value={adding.mileage} dir="ltr" inputMode="numeric" onChange={(e) => setAdding({ ...adding, mileage: e.target.value.replace(/\D/g, '') })} aria-label={t('Odometer (km)')} />
          </Labeled>
        </div>
      </Modal>

      <Modal
        open={issuing.open}
        onClose={() => setIssuing({ ...issuing, open: false })}
        title="Issue Loaner"
        icon="KeyRound"
        footer={
          <Button onClick={() => void issue()} disabled={action.busy || !issuing.loanerId || !issuing.customerName.trim() || !issuing.dueAt}>
            {t('Issue')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Loaner')}>
            <Select value={issuing.loanerId} onChange={(e) => setIssuing({ ...issuing, loanerId: e.target.value })} aria-label={t('Loaner')}>
              <option value="">{t('Choose an available car')}</option>
              {issuable.map((car) => (
                <option key={car._id} value={car._id}>
                  {`${car.plate} · ${car.makeModel}`}
                </option>
              ))}
            </Select>
          </Labeled>
          <Labeled label={t('Customer')}>
            <Input value={issuing.customerName} onChange={(e) => setIssuing({ ...issuing, customerName: e.target.value })} aria-label={t('Customer')} />
          </Labeled>
          <Labeled label={t('Due Back')}>
            <Input type="datetime-local" dir="ltr" value={issuing.dueAt} onChange={(e) => setIssuing({ ...issuing, dueAt: e.target.value })} aria-label={t('Due Back')} />
          </Labeled>
          <AbsentNote>{t('Out-mileage and fuel are taken from the car’s record, as its last return left them.')}</AbsentNote>
        </div>
      </Modal>

      <Modal
        open={returning.agreement !== null}
        onClose={() => setReturning({ agreement: null, mileage: '', fuel: '8' })}
        title="Return Loaner"
        icon="Undo2"
        footer={
          <Button onClick={() => void giveBack()} disabled={action.busy || !returnValid}>
            {t('Return')}
          </Button>
        }
      >
        {returning.agreement ? (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-[13px] text-muted">{`${returning.agreement.loanerLabel} · ${t('Out')}: ${returning.agreement.outMileageKm} km`}</p>
            <Labeled label={t('Odometer (km)')}>
              <Input value={returning.mileage} dir="ltr" inputMode="numeric" onChange={(e) => setReturning({ ...returning, mileage: e.target.value.replace(/\D/g, '') })} aria-label={t('Odometer (km)')} />
            </Labeled>
            <Labeled label={t('Fuel (eighths)')}>
              <Select value={returning.fuel} onChange={(e) => setReturning({ ...returning, fuel: e.target.value })} aria-label={t('Fuel (eighths)')}>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={String(n)}>
                    {`${n}/8`}
                  </option>
                ))}
              </Select>
            </Labeled>
          </div>
        ) : null}
      </Modal>
    </OpsPage>
  )
}
