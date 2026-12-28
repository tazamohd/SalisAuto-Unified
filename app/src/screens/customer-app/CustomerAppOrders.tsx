// Design: project/workshop-flow/CustomerPay.dc.html
import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { useNavigate, useSearchParams } from 'react-router'
import { AppListRow, AppSection } from '@/components/shell/CustomerAppShell'
import { MobileCard, MobileCardHeader, MobileCardRow, MobileList } from '@/components/shell/MobileShell'
import { Money, moneyText } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { usePagedCollection } from '@/data/useCollection'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { EstimateStatusBadge, InvoiceStatusBadge } from '@/screens/registry/badges'
import { invoiceIsLate } from '@/screens/finance/invoice-status'
import { fromHalalas, invoiceMoney } from '@/screens/finance/money'
import type { JobRow } from '@/screens/workshop/stages'
import { AppNotice, AppScreenTitle } from './bits'
import { CustomerWorkCards } from './CustomerWorkCards'
import { CardPaymentReturn } from './CardPaymentReturn'
import { RateVisit } from './RateVisit'

/** Customer app · My Orders (BLK-013) — the Invoices tab, and the screen the
 *  workshop-flow `CustomerPay` board is ported onto (PLAN.md class C, decided
 *  at port time): its invoice and payment card is `CustomerWorkCards`' invoice
 *  block, with card payment where the server offers it and the counter note.
 *
 *  Was an honest empty state describing a parts e-commerce order that does not
 *  exist. What a workshop customer actually orders is **work on their car**,
 *  and every step of that is already a real, self-scoped record: the job card
 *  opened for it, the estimate they were asked to approve, and the invoice
 *  raised when it was done. All three are read through the existing
 *  collections (`jobs`, `estimates`, `invoices`), narrowed to this customer by
 *  `drizzle/0014`'s `r_self` — the server's scope, never a filter drawn in the
 *  browser. No new table: the data already lives in these three.
 *
 *  **What is absent, and named.** A parts or product purchase: there is no
 *  cart, checkout or shop order anywhere in this system, so none is listed.
 *  The counts shown are the server's `page.total`, not a count of the page. */

type Job = JobRow & { _id?: string }
type Estimate = { _id?: string; id: string; veh?: string; status: string; amount?: string; totalHalalas?: number }
type Invoice = {
  _id?: string
  id: string
  status: string
  due?: string
  amount?: string
  totalHalalas?: number
  paidHalalas?: number
  balanceHalalas?: number
}

function Section({ title, total }: { title: string; total: number | undefined }) {
  const { t } = usePreferences()
  return (
    <AppSection
      title={t(title)}
      action={
        total === undefined ? null : (
          <span className="font-mono text-xs text-muted" dir="ltr">
            {total}
          </span>
        )
      }
    />
  )
}

/** The Invoices tab, or — back from the card gateway — what became of the
 *  payment (`CardPaymentReturn`). */
export function CustomerAppOrders() {
  return (
    <CustomerOwnPortal>
      <CustomerAppOrdersRecords />
    </CustomerOwnPortal>
  )
}

function CustomerAppOrdersRecords() {
  const [params] = useSearchParams()
  return params.has('card-return') ? <CardPaymentReturn /> : <Orders />
}

function Orders() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const jobs = usePagedCollection('jobs')
  const estimates = usePagedCollection('estimates')
  const invoices = usePagedCollection('invoices')

  if (jobs.isLoading || estimates.isLoading || invoices.isLoading) return <Loading label="Loading..." />
  const failed = [jobs, estimates, invoices].find((q) => q.isError)
  if (failed) {
    return (
      <ErrorState
        description={failed.error?.message}
        onRetry={() => {
          void jobs.refetch()
          void estimates.refetch()
          void invoices.refetch()
        }}
      />
    )
  }

  const jobRows = (jobs.data?.rows ?? []) as readonly Job[]
  const estimateRows = (estimates.data?.rows ?? []) as unknown as readonly Estimate[]
  const invoiceRows = (invoices.data?.rows ?? []) as unknown as readonly Invoice[]

  if (jobRows.length === 0 && estimateRows.length === 0 && invoiceRows.length === 0) {
    if (isMobile) {
      return (
        <div className="flex flex-col gap-3.5">
          <AppScreenTitle back="/customer-app/home" title={t('My Orders')} caption={t('Invoices and payment')} />
          <EmptyState
            icon="Package"
            title="No orders yet"
            description="Work booked on your vehicles, its estimates and its invoices appear here."
          />
          <AppNotice>{t('Parts are not sold through this app, so there are no shop orders to list.')}</AppNotice>
        </div>
      )
    }
    return (
      <>
        <AppScreenTitle back="/customer-app/home" title={t('My Orders')} caption={t('Invoices and payment')} />
        <EmptyState
          icon="Package"
          title={t('No orders yet')}
          description={t('Work booked on your vehicles, its estimates and its invoices appear here.')}
        />
        <AppNotice>{t('Parts are not sold through this app, so there are no shop orders to list.')}</AppNotice>
      </>
    )
  }

  /* The phone composition. The back chevron and the two-line heading are the
   * app's own idiom and stay; the three sections become one card per record
   * with its identifier and money as labelled lines, which is what a 430px
   * frame carries without a wide row. */
  if (isMobile) {
    return (
      <div className="flex flex-col gap-3.5">
        <AppScreenTitle back="/customer-app/home" title={t('My Orders')} caption={t('Invoices and payment')} />

        <CustomerWorkCards />
      <RateVisit />

        <Section title="Service jobs" total={jobs.data?.page.total} />
        {jobRows.length === 0 ? (
          <p className="m-0 text-xs text-muted">{t('No service jobs yet')}</p>
        ) : (
          <MobileList>
            {jobRows.map((job, index) => (
              <MobileCard
                key={job._id ?? `${job.id}-${index}`}
                onClick={() => navigate(`/customer-app/service-tracking?job=${encodeURIComponent(job.id)}`)}
              >
                <MobileCardHeader
                  title={job.veh}
                  trailing={<StatusChip tone={toneOf(job.stage ?? job.st)}>{t(job.stage ?? job.st)}</StatusChip>}
                />
                <MonoId id={job.id} className="text-xs font-normal text-muted" />
              </MobileCard>
            ))}
          </MobileList>
        )}

        <Section title="Estimates" total={estimates.data?.page.total} />
        {estimateRows.length === 0 ? (
          <p className="m-0 text-xs text-muted">{t('No estimates yet')}</p>
        ) : (
          <MobileList>
            {estimateRows.map((estimate, index) => (
              <MobileCard key={estimate._id ?? `${estimate.id}-${index}`}>
                <MobileCardHeader
                  leading={<MonoId id={estimate.id} className="text-[13px]" />}
                  trailing={<EstimateStatusBadge value={estimate.status} />}
                />
                <MobileCardRow
                  label="Total"
                  value={
                    typeof estimate.totalHalalas === 'number' ? (
                      <Money sar={fromHalalas(estimate.totalHalalas)} />
                    ) : (
                      moneyText(estimate.amount ?? '')
                    )
                  }
                />
              </MobileCard>
            ))}
          </MobileList>
        )}

        <Section title="Invoices" total={invoices.data?.page.total} />
        {invoiceRows.length === 0 ? (
          <p className="m-0 text-xs text-muted">{t('No invoices yet')}</p>
        ) : (
          <MobileList>
            {invoiceRows.map((invoice, index) => {
              const money = invoiceMoney(invoice)
              return (
                <MobileCard key={invoice._id ?? `${invoice.id}-${index}`}>
                  <MobileCardHeader
                    leading={<MonoId id={invoice.id} className="text-[13px]" />}
                    trailing={<InvoiceStatusBadge value={invoice.status} late={invoiceIsLate(invoice)} />}
                  />
                  <MobileCardRow label="Total" value={<Money sar={fromHalalas(money.totalHalalas)} />} />
                  {money.fromServer && money.balanceHalalas > 0 ? (
                    <MobileCardRow
                      label="Balance"
                      value={<Money sar={fromHalalas(money.balanceHalalas)} />}
                    />
                  ) : null}
                </MobileCard>
              )
            })}
          </MobileList>
        )}

        <AppNotice>{t('Parts are not sold through this app, so there are no shop orders to list.')}</AppNotice>
      </div>
    )
  }

  return (
    <>
      <AppScreenTitle back="/customer-app/home" title={t('My Orders')} caption={t('Invoices and payment')} />

      <CustomerWorkCards />
      <RateVisit />

      <Section title="Service jobs" total={jobs.data?.page.total} />
      {jobRows.length === 0 ? (
        <p className="m-0 text-xs text-muted">{t('No service jobs yet')}</p>
      ) : (
        jobRows.map((job, index) => (
          <AppListRow
            key={job._id ?? `${job.id}-${index}`}
            icon="Wrench"
            title={job.veh}
            subtitle={<MonoId id={job.id} className="text-xs font-normal text-muted" />}
            onClick={() => navigate(`/customer-app/service-tracking?job=${encodeURIComponent(job.id)}`)}
            trailing={<StatusChip tone={toneOf(job.stage ?? job.st)}>{t(job.stage ?? job.st)}</StatusChip>}
          />
        ))
      )}

      <Section title="Estimates" total={estimates.data?.page.total} />
      {estimateRows.length === 0 ? (
        <p className="m-0 text-xs text-muted">{t('No estimates yet')}</p>
      ) : (
        estimateRows.map((estimate, index) => (
          <AppListRow
            key={estimate._id ?? `${estimate.id}-${index}`}
            icon="FileText"
            title={<MonoId id={estimate.id} />}
            subtitle={
              typeof estimate.totalHalalas === 'number' ? (
                <Money sar={fromHalalas(estimate.totalHalalas)} />
              ) : (
                moneyText(estimate.amount ?? '')
              )
            }
            trailing={<EstimateStatusBadge value={estimate.status} />}
          />
        ))
      )}

      <Section title="Invoices" total={invoices.data?.page.total} />
      {invoiceRows.length === 0 ? (
        <p className="m-0 text-xs text-muted">{t('No invoices yet')}</p>
      ) : (
        invoiceRows.map((invoice, index) => {
          const money = invoiceMoney(invoice)
          return (
            <AppListRow
              key={invoice._id ?? `${invoice.id}-${index}`}
              icon="Receipt"
              title={<MonoId id={invoice.id} />}
              subtitle={
                <>
                  <Money sar={fromHalalas(money.totalHalalas)} />
                  {money.fromServer && money.balanceHalalas > 0 ? (
                    <>
                      {' · '}
                      {t('Balance')} <Money sar={fromHalalas(money.balanceHalalas)} />
                    </>
                  ) : null}
                </>
              }
              trailing={<InvoiceStatusBadge value={invoice.status} late={invoiceIsLate(invoice)} />}
            />
          )
        })
      )}

      <AppNotice>{t('Parts are not sold through this app, so there are no shop orders to list.')}</AppNotice>
    </>
  )
}
