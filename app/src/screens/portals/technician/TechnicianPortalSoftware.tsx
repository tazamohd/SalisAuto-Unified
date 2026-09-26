import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { EmptyState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type TechnicianSoftware } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage } from '../portal-live'

/* Technician Portal — Diagnostic Software (BLK-013 wave 2, pack AE).
 *
 * The OEM diagnostic tools the workshop has recorded (`oem_tools`, the same
 * rows OEM Integrations shows), from `GET /portal/technician/software`, each
 * marked with the technician's own open jobs whose vehicle make it covers —
 * the jobs come through `r_own`. The tool list is the workshop's shared
 * equipment, not anyone's own record; licence expiry is compared with today
 * by the server. */
type Tool = TechnicianSoftware['tools'][number]

export function TechnicianPortalSoftware() {
  const { t } = usePreferences()
  const software = useQuery<TechnicianSoftware>({
    queryKey: ['portal', 'technician', 'software'],
    queryFn: () => portalApi!.technicianSoftware(),
    enabled: portalApi !== null,
  })

  const frame = (body: ReactNode) => (
    <PortalPage icon="Cpu" title={t('Diagnostic Software')} subtitle={t('OEM tools and the jobs they cover')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/technician/software" />)
  if (software.isError) return frame(<PortalLoadError error={software.error} onRetry={() => void software.refetch()} />)
  if (software.isLoading || !software.data) return frame(<Loading />)

  const licence = (tool: Tool) =>
    tool.expiresOn ? (
      <span dir="ltr" className="font-mono">{tool.expiresOn}</span>
    ) : (
      '—'
    )
  const columns: Column<Tool>[] = [
    { header: 'Brand', cell: (tool) => tool.brand },
    { header: 'Tool', cell: (tool) => tool.tool },
    { header: 'Status', cell: (tool) => <StatusBadge value={tool.expired ? 'expired' : tool.status} label={t(tool.expired ? 'expired' : tool.status)} /> },
    { header: 'Licence expires', cell: licence },
    {
      header: 'Your jobs',
      cell: (tool) =>
        tool.forMyJobs.length ? <span dir="ltr" className="font-mono text-[12px]">{tool.forMyJobs.join(', ')}</span> : '—',
    },
  ]

  return frame(
    <Card className="rounded-2xl p-4 shadow-sm">
      {software.data.tools.length === 0 ? (
        <EmptyState icon="Cpu" title={t('No diagnostic tools recorded')} description={t('OEM tools the workshop records appear here.')} />
      ) : (
        <DataTable
          caption="Diagnostic tools"
          columns={columns}
          rows={software.data.tools}
          rowKey={(tool) => tool.id}
          mobileCard={(tool) => (
            <>
              <MobileCardHeader title={tool.tool} trailing={<StatusBadge value={tool.expired ? 'expired' : tool.status} label={t(tool.expired ? 'expired' : tool.status)} />} />
              <MobileCardRow label={t('Brand')} value={tool.brand} />
              <MobileCardRow label={t('Your jobs')} value={tool.forMyJobs.length ? tool.forMyJobs.join(', ') : '—'} />
            </>
          )}
        />
      )}
    </Card>,
  )
}
