// Design: project/workshop-flow/FleetInvoice.dc.html
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PlateTag } from '@/components/ui/PlateTag'
import { EmptyState, ErrorState, Loading, PermissionDenied } from '@/components/ui/States'
import { MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { vehicleCostApi, type VehicleCostReport } from '@/data/repository'
import { useRecord } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { HalalasCell } from '@/screens/accounting/StatementViews'
import { ReportGap } from '@/screens/accounting/ReportControls'
import {
  fleetHref,
  monthOf,
  monthWindow,
  useCanReadFleetCosts,
  useFleetCosts,
  useFleetRef,
  type FleetRow,
} from './fleet-account'
import { rowId } from './writes'

/** «الكشف الشهري · Monthly statement» — one fleet's month, at
 *  `/fleet-invoice?id=`, drawn to `FleetInvoice{,.Mobile}.dc.html` and
 *  reached from the fleet account's «Statement».
 *
 *  Read-only, and every figure is the server's: `GET /vehicle-costs` with the
 *  fleet's id and the month's first and last day, which sums the fleet's
 *  issued invoices (drafts and cancelled ones are not a cost) per vehicle and
 *  over the fleet in SQL. Nothing is added up here — not the per-vehicle rows,
 *  and not the statement's total.
 *
 *  Desktop: breadcrumb back to the fleet, title and the month, then the
 *  vehicles billed that month beside the statement's totals. Phone:
 *  `MobileSubHeader` over one scroller; the board draws no action bar and
 *  this screen has no action to put in one. `/fleet-invoice` is in
 *  `OWNS_MOBILE_CHROME`.
 *
 *  What the board draws and nothing holds, so it is absent (design gaps, see
 *  the port report): the per-job-card lines (the report is per vehicle, and an
 *  invoice's vehicle is not on the invoice list's wire), grouping by cost
 *  centre (no cost-centre entity exists), the 30-day due date (payment terms
 *  are not a column), and — the board's whole action — issuing one
 *  consolidated invoice against the client's PO number and sending it to a
 *  fleet portal. There is no consolidated-invoice entity, no PO field on an
 *  invoice, and no fleet portal; each job card is invoiced, and reported to
 *  ZATCA, on its own. The screen says so in place of the button. */

/** The month picker's floor: the vehicle-cost report has no lower bound of its
 *  own, but a statement before the product existed is never what was meant. */
const EARLIEST_MONTH = '2020-01'

function Line({ label, value, strong, muted }: { label: string; value: number; strong?: boolean; muted?: boolean }) {
  const { t } = usePreferences()
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3',
        strong ? 'border-t border-border pt-2.5 text-base font-bold text-heading' : 'text-sm',
        muted ? 'text-muted' : 'text-body',
      )}
    >
      <span>{t(label)}</span>
      <span dir="ltr" className="font-mono">
        <HalalasCell value={value} strong={strong} />
      </span>
    </div>
  )
}

function VehicleRows({ report }: { report: VehicleCostReport }) {
  const { t } = usePreferences()
  const billed = report.vehicles.filter((vehicle) => vehicle.invoices > 0)
  return (
    <Card className="flex flex-col px-5 py-2">
      <h2 className="mb-1 mt-2.5 flex flex-wrap items-baseline gap-2 text-[15px] font-bold text-heading">
        {t('By vehicle')}
        <span className="text-xs font-normal text-muted">{t('Issued invoices, per vehicle')}</span>
      </h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {billed.map((vehicle) => (
          <li key={vehicle.vehicleId} className="flex min-h-[52px] items-center gap-3 border-t border-border py-1.5">
            <PlateTag plate={vehicle.plate} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span dir="ltr" className="truncate text-start text-sm font-semibold text-heading rtl:text-end">
                {vehicle.makeModel}
              </span>
              <span className="text-xs text-muted">
                {vehicle.customerName ? `${vehicle.customerName} · ` : null}
                <span dir="ltr" className="font-mono">
                  {vehicle.invoices}
                </span>{' '}
                {t('invoices')}
                {' · '}
                <span dir="ltr" className="font-mono">
                  {vehicle.jobCards}
                </span>{' '}
                {t('job cards')}
              </span>
            </span>
            <span dir="ltr" className="font-mono font-semibold">
              <HalalasCell value={vehicle.workHalalas} strong />
            </span>
          </li>
        ))}
      </ul>
      {report.vehiclesTruncated ? (
        <p className="m-0 border-t border-border py-2 text-xs text-muted">
          {t('Only the costliest vehicles are listed. The totals cover every vehicle in the fleet.')}
        </p>
      ) : null}
    </Card>
  )
}

function Totals({ report, month }: { report: VehicleCostReport; month: string }) {
  const { t } = usePreferences()
  const totals = report.totals
  return (
    <Card className="flex flex-col gap-2.5 px-5 py-4">
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
        {t('Statement total')}
        <span className="text-xs font-normal text-muted">
          <span dir="ltr" className="font-mono">
            {totals.invoices}
          </span>{' '}
          {t('invoices')} · <span dir="ltr" className="font-mono">{month}</span>
        </span>
      </h2>
      <Line label="Subtotal before VAT" value={totals.workSubtotalHalalas} />
      {totals.workDiscountHalalas !== 0 ? <Line label="Discount" value={totals.workDiscountHalalas} muted /> : null}
      <Line label="VAT" value={totals.workTaxHalalas} muted />
      <Line label="Total" value={totals.workHalalas} strong />
      <Line label="Paid" value={totals.paidHalalas} muted />
      {totals.creditAppliedHalalas !== 0 ? <Line label="Credit applied" value={totals.creditAppliedHalalas} muted /> : null}
      <Line label="Outstanding" value={totals.outstandingHalalas} strong />
      <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
        {t(
          'Each job card was invoiced, and reported to ZATCA, on its own. One consolidated invoice against the client’s purchase order cannot be issued from here: no such invoice exists in the system.',
        )}
      </p>
      <Link to="/invoices" className="self-start text-[13px] font-semibold text-salis-blue no-underline">
        {t('Invoices')}
      </Link>
    </Card>
  )
}

export function FleetInvoice() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const ref = useFleetRef()
  const [month, setMonth] = useState(() => monthOf(new Date()))
  const latestMonth = monthOf(new Date())

  const fleets = useRecord('fleets', ref, { naturalKey: (row) => row.name })
  const fleet = fleets.data as FleetRow | undefined
  const fleetId = fleet ? rowId(fleet) : undefined
  const canRead = useCanReadFleetCosts()
  const costs = useFleetCosts(fleetId, monthWindow(month), canRead)

  const title = t('Monthly statement')
  const accountHref = fleet ? fleetHref('account', fleet) : '/fleet-management'

  const monthPicker = (
    <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
      {t('Month')}
      <Input
        type="month"
        value={month}
        min={EARLIEST_MONTH}
        max={latestMonth}
        onChange={(event) => {
          if (event.target.value) setMonth(event.target.value)
        }}
        className="w-[180px]"
      />
    </label>
  )

  const frame = (content: ReactNode) =>
    isMobile ? (
      <>
        <MobileSubHeader
          backTo={accountHref}
          title={title}
          subtitle={fleet ? `${fleet.name} · ${month}` : undefined}
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route at a
                   phone width, as on the other ported screens. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : null
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          {content}
        </div>
      </>
    ) : (
      <div className="flex w-full max-w-[1240px] flex-col gap-6">
        <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-[13px] text-muted">
          <Link to={accountHref} className="text-muted no-underline hover:text-salis-blue">
            {fleet?.name ?? t('Fleet Management')}
          </Link>
          <span aria-hidden>/</span>
          <span aria-current="page" className="text-body">
            {title}
          </span>
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{title}</h1>
            {fleet ? (
              <span className="text-[15px] text-muted">
                {fleet.name} · <span dir="ltr" className="font-mono">{month}</span>
              </span>
            ) : null}
          </div>
          {fleet ? monthPicker : null}
        </div>
        {content}
      </div>
    )

  if (fleets.isLoading) return frame(<Card className="p-6"><Loading label={t('Loading...')} /></Card>)

  if (fleets.isError) {
    return frame(
      <Card className="p-6">
        <ErrorState description={fleets.error?.message} onRetry={() => void fleets.refetch()} />
      </Card>,
    )
  }

  if (!fleet) {
    return frame(
      <Card className="p-6">
        <EmptyState
          icon="Search"
          title="Fleet not found"
          description="Open the statement from a fleet account, so it knows which fleet to show."
          action={
            <Link to="/fleet-management" className="text-sm font-semibold text-salis-blue no-underline">
              {t('Fleet Management')}
            </Link>
          }
        />
      </Card>,
    )
  }

  const body: ReactNode = !canRead ? (
    <Card className="p-6">
      <PermissionDenied description={t('The statement reads vehicles, invoices, insurance and customers. Your role cannot read all four.')} />
    </Card>
  ) : vehicleCostApi === null ? (
    <ReportGap
      icon="FileText"
      title="Monthly statement"
      collection="GET /vehicle-costs"
      detail="The statement is summed by the server from the fleet's issued invoices. This build has no API configured, so no figure is shown."
    />
  ) : costs.isLoading ? (
    <Card className="p-6">
      <Loading label={t('Loading...')} />
    </Card>
  ) : costs.isError ? (
    <Card className="p-6">
      <ErrorState description={costs.error?.message} onRetry={() => void costs.refetch()} />
    </Card>
  ) : costs.data && costs.data.totals.invoices === 0 ? (
    <Card className="p-6">
      <EmptyState
        icon="FileText"
        title="Nothing invoiced this month"
        description="No issued invoice for this fleet's vehicles falls in the month. Choose another month."
      />
    </Card>
  ) : costs.data ? (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
        <VehicleRows report={costs.data} />
      </div>
      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-4">
        <Totals report={costs.data} month={month} />
      </div>
    </div>
  ) : null

  return frame(
    <>
      {isMobile ? monthPicker : null}
      {body}
    </>,
  )
}
