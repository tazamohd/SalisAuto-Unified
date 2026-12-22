import { useMemo } from 'react'
import { Money } from '@/components/ui/Money'
import { Card } from '@/components/ui/Card'
import { KpiCard } from '@/components/ui/KpiCard'
import { ServiceBadge } from '@/components/ui/Badge'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Bilingual } from '@/components/ui/Bilingual'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { useCollection, MAX_PAGE_SIZE, type RowOf } from '@/data/useCollection'
import type { JobRow } from './stages'
import { PartWarrantyTimeline } from './PartWarrantyHistory'

type TechnicianRow = RowOf<'technicians'> & { _id?: string }
type InvoiceRow = RowOf<'invoices'> & { jobCardId?: string | null; totalHalalas?: number }

const COMPLETED_STATUSES = ['completed', 'delivered']

interface ServiceRecord {
  key: string
  date: string | null
  service: string
  technician: string | null
  status: string
  costHalalas: number | null
}

/** Previously six invented rows — fake dates, fake technicians ("Ahmad
 *  Al-Harbi" etc.), fake costs — for every vehicle in the fleet alike. This
 *  route (`/vehicle-history`) carries no vehicle id (nothing links to it with
 *  one), so it is honestly a fleet-wide service timeline rather than a
 *  per-vehicle one: the real `jobs` collection's completed/delivered rows,
 *  each joined to its own invoice (`invoices.jobCardId === job._id`, the same
 *  join the job card detail uses) for its real cost, and to `technicians` for the
 *  assignee's real name. `_id`/`_createdAt`/`assignedTechId` are absent on a
 *  fixture build (`stages.ts`'s `JobRow` comment) — those columns read "—"
 *  there rather than joining on nothing. `partial` mirrors
 *  `TechnicianLeaderboards`' own flag: a page of jobs capped at
 *  `MAX_PAGE_SIZE` is a real undercount on a shop with more history than that,
 *  named rather than hidden. No total is summed across rows — a per-row cost
 *  is one record's own figure, not a cross-record aggregate. */
export function useServiceRecords(t: (s: string) => string) {
  /* At the page-size ceiling, which `partial` below already assumed: a bare
   * read is page 1 of 25, so the flag compared a 25-row page with 200 and
   * could never fire — a shop with a 26th completed job was silently
   * undercounted (BLK-013 pack U). */
  const jobs = useCollection('jobs', { pageSize: MAX_PAGE_SIZE })
  const invoices = useCollection('invoices', { pageSize: MAX_PAGE_SIZE })
  const technicians = useCollection('technicians', { pageSize: MAX_PAGE_SIZE })

  return useMemo(() => {
    const jobRows = (jobs.data ?? []) as readonly JobRow[]
    const invoiceRows = (invoices.data ?? []) as readonly InvoiceRow[]
    const techRows = (technicians.data ?? []) as readonly TechnicianRow[]

    const invoiceByJob = new Map<string, InvoiceRow>()
    for (const inv of invoiceRows) {
      if (inv.jobCardId) invoiceByJob.set(inv.jobCardId, inv)
    }
    const techName = new Map<string, string>()
    for (const tech of techRows) {
      if (tech._id) techName.set(tech._id, tech.name)
    }

    const records: ServiceRecord[] = jobRows
      .filter((j) => COMPLETED_STATUSES.includes(j.st))
      .map((j) => {
        const invoice = j._id ? invoiceByJob.get(j._id) : undefined
        return {
          key: j._id ?? j.id,
          date: j._createdAt ? j._createdAt.slice(0, 10) : null,
          service: j.svc,
          technician: j.assignedTechId ? (techName.get(j.assignedTechId) ?? null) : null,
          status: j.st,
          costHalalas: invoice?.totalHalalas ?? null,
        }
      })
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))

    /* A failed read is not an empty history (BLK-013 pack U). Any of the three
     * failing makes the timeline unreliable — a missing invoice read would
     * show every cost as "—" — so each is surfaced, and the retry re-reads
     * only what failed. */
    const reads = [jobs, invoices, technicians]
    return {
      records,
      isLoading: jobs.isLoading || invoices.isLoading || technicians.isLoading,
      isError: reads.some((read) => read.isError),
      error: reads.find((read) => read.isError)?.error ?? null,
      refetch: () => {
        for (const read of reads) if (read.isError) void read.refetch()
      },
      partial: jobRows.length >= MAX_PAGE_SIZE,
    }
  }, [jobs, invoices, technicians, t])
}

export function VehicleHistory() {
  const { t } = usePreferences()
  /* The phone keeps the timeline under the shell's app bar with the compact
   *  header; the cards below already collapse through DataTable's
   *  mobileCard, so the branch is the header and the page gap. */
  const isMobile = useIsMobile()
  const { records, partial, isLoading, isError, error, refetch } = useServiceRecords(t)

  const columns: Column<ServiceRecord>[] = [
    { header: 'Date', cell: (r) => r.date ?? '—', code: true },
    { header: 'Service Type', cell: (r) => <ServiceBadge value={r.service} label={t(r.service.replace(/_/g, ' '))} /> },
    { header: 'Technician', cell: (r) => r.technician ?? '—' },
    {
      header: 'Cost',
      kind: 'money',
      cell: (r) => (r.costHalalas == null ? '—' : r.costHalalas),
    },
    { header: 'Status', cell: (r) => <StatusChip tone={toneOf(r.status)}>{t(r.status.replace(/_/g, ' '))}</StatusChip> },
  ]

  const table = isError ? (
    <Card>
      <ErrorState
        title={t('The service history could not be loaded')}
        description={error?.message}
        onRetry={refetch}
      />
    </Card>
  ) : (
    <DataTable
      caption="Service timeline"
      columns={columns}
      rows={records}
      rowKey={(r) => r.key}
      loading={isLoading}
      empty={
        <EmptyState
          icon="History"
          title={t('No service records yet')}
          description={t('A job appears here once it is completed or delivered.')}
        />
      }
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={t(r.service.replace(/_/g, ' '))}
            trailing={<StatusChip tone={toneOf(r.status)}>{t(r.status.replace(/_/g, ' '))}</StatusChip>}
          />
          <MobileCardRow label={t('Date')}>{r.date ?? '—'}</MobileCardRow>
          <MobileCardRow label={t('Cost')}>
            {r.costHalalas == null ? '—' : <Money halalas={r.costHalalas} />}
          </MobileCardRow>
        </>
      )}
    />
  )

  return (
    <div className={`flex min-w-0 animate-fade-up flex-col ${isMobile ? 'gap-4' : 'gap-6'} motion-reduce:animate-none`}>
      {isMobile ? (
        <MobilePageHeader icon="History" title={t('Vehicle History')} subtitle={t('Service Records')} />
      ) : (
        <PageHeader title="Vehicle History" titleEn="Vehicle History" subtitle={t('Service Records')} />
      )}

      <div className="grid grid-cols-2 gap-4 sm:max-w-[520px]">
        <KpiCard
          label={t('Service Records')}
          labelEn="Service Records"
          value={isError ? '—' : `${records.length}${partial ? '+' : ''}`}
          icon="ClipboardList"
          context={partial ? t('More records exist than this page shows.') : undefined}
          tone={partial ? 'attention' : 'default'}
        />
      </div>

      {table}
      <PartWarrantySection />
    </div>
  )
}

/** GL-07: every fitted part's warranty expiry, beside the service timeline. */
function PartWarrantySection() {
  const { t } = usePreferences()
  const { can } = useSession()
  /* The cover is read on `jobcards:v` — the people who fit the parts. */
  if (!can('jobcards', 'v')) return null
  return (
    <section className="flex flex-col gap-3" aria-label={t('Part Warranties')}>
      <h2 className="m-0 font-display text-xl font-bold text-heading">
        <Bilingual inline en="Part Warranties" />
      </h2>
      <PartWarrantyTimeline />
    </section>
  )
}
