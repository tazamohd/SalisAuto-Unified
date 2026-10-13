import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { EmptyState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type TechnicianParts } from '@/data/repository'
import { LiveOnlyNotice, NotTrackedNote, PortalLoadError, PortalPage } from '../portal-live'

/* Technician Portal — Parts (BLK-013 wave 2, pack AE).
 *
 * Was a gap because it was drawn as a request/approval queue no table holds.
 * What *is* recorded is the parts on the technician's own jobs, read from
 * `GET /portal/technician/parts`:
 *
 *   - part lines quoted on an estimate for the job (what the job needs),
 *   - part lines billed on the job's invoice (what was fitted), and
 *   - parts-network requests raised for the job.
 *
 * Every row is reached through the job card, which `r_own` narrows to the jobs
 * assigned to this technician, so another technician's parts never appear. No
 * prices: a technician fits parts, and cost and margin are hidden from the
 * role. Raising a parts request from here is not offered — the approval flow
 * it would need does not exist. */
type Line = TechnicianParts['lines'][number]
type NetworkRequest = TechnicianParts['networkRequests'][number]

export function TechnicianPortalParts() {
  const { t } = usePreferences()
  const parts = useQuery<TechnicianParts>({
    queryKey: ['portal', 'technician', 'parts'],
    queryFn: () => portalApi!.technicianParts(),
    enabled: portalApi !== null,
  })

  const frame = (body: ReactNode) => (
    <PortalPage icon="Package" title={t('Parts Requests')} subtitle={t('Parts on the jobs assigned to you')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/technician/parts" />)
  if (parts.isError) return frame(<PortalLoadError error={parts.error} onRetry={() => void parts.refetch()} />)
  if (parts.isLoading || !parts.data) return frame(<Loading />)

  const sourceLabel = (line: Line) => (line.source === 'estimate' ? t('Quoted on estimate') : t('Billed on invoice'))
  const lineColumns: Column<Line>[] = [
    { header: 'Job Card', cell: (l) => <span dir="ltr" className="font-mono">{l.jobCode}</span> },
    { header: 'Vehicle', cell: (l) => l.vehicle },
    { header: 'Part', cell: (l) => l.description },
    { header: 'SKU', cell: (l) => (l.partSku ? <span dir="ltr" className="font-mono">{l.partSku}</span> : '—') },
    { header: 'Qty', cell: (l) => l.qty },
    { header: 'Source', cell: (l) => sourceLabel(l) },
    { header: 'Status', cell: (l) => <StatusBadge value={l.documentStatus} label={t(l.documentStatus)} /> },
  ]
  const requestColumns: Column<NetworkRequest>[] = [
    { header: 'Request', cell: (r) => <span dir="ltr" className="font-mono">{r.code}</span> },
    { header: 'Job Card', cell: (r) => <span dir="ltr" className="font-mono">{r.jobCode}</span> },
    { header: 'Part', cell: (r) => r.partName },
    { header: 'Qty', cell: (r) => r.qty },
    { header: 'Status', cell: (r) => <StatusBadge value={r.status} label={t(r.status)} /> },
  ]

  return frame(
    <>
      <Card className="rounded-2xl p-4 shadow-sm">
        <h2 className="mb-3 mt-0 text-sm font-semibold text-heading">{t('Parts on your jobs')}</h2>
        {parts.data.lines.length === 0 ? (
          <EmptyState icon="Package" title={t('No parts on your jobs yet')} description={t('Parts quoted or billed on the jobs assigned to you appear here.')} />
        ) : (
          <DataTable
            caption="Parts on your jobs"
            columns={lineColumns}
            rows={parts.data.lines}
            rowKey={(l) => `${l.source}-${l.documentCode}-${l.description}-${l.partSku ?? ''}`}
            mobileCard={(l) => (
              <>
                <MobileCardHeader title={l.description} trailing={<StatusBadge value={l.documentStatus} label={t(l.documentStatus)} />} />
                <MobileCardRow label={t('Job Card')} value={l.jobCode} />
                <MobileCardRow label={t('Qty')} value={String(l.qty)} />
                <MobileCardRow label={t('Source')} value={sourceLabel(l)} />
              </>
            )}
          />
        )}
      </Card>

      <Card className="rounded-2xl p-4 shadow-sm">
        <h2 className="mb-3 mt-0 text-sm font-semibold text-heading">{t('Parts network requests for your jobs')}</h2>
        {parts.data.networkRequests.length === 0 ? (
          <EmptyState icon="Network" title={t('No network requests for your jobs')} description={t('Parts the workshop sources from the network for your jobs appear here.')} />
        ) : (
          <DataTable
            caption="Parts network requests for your jobs"
            columns={requestColumns}
            rows={parts.data.networkRequests}
            rowKey={(r) => r.code}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.partName} trailing={<StatusBadge value={r.status} label={t(r.status)} />} />
                <MobileCardRow label={t('Job Card')} value={r.jobCode} />
                <MobileCardRow label={t('Qty')} value={String(r.qty)} />
              </>
            )}
          />
        )}
      </Card>

      <NotTrackedNote>
        {t('Requesting a part from here is not offered: no approval flow for a technician’s parts request is recorded yet.')}
      </NotTrackedNote>
    </>,
  )
}
