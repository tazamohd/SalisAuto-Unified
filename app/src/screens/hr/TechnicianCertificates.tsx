import { Card } from '@/components/ui/Card'
import { ErrorState, Loading } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { isLive } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { CertificateLine } from './certification-parts'
import { useTechnicianCertificates } from './certifications-api'

/** The certificates region of a technician's profile. Staff records are HR's:
 *  a role without `hr` view sees no region at all. */
export function TechnicianCertificates({ technicianId }: { technicianId: string }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const allowed = can('hr', 'v')
  const query = useTechnicianCertificates(technicianId, allowed)

  if (!allowed) return null
  if (!isLive) {
    return <NotAvailable title="Certificates" reason="Certificates are read from the API, which is not connected." />
  }
  const rows = query.data?.rows ?? []
  return (
    <Card padded className="flex flex-col gap-3">
      <div>
        <h2 className="m-0 text-base font-bold text-heading">{t('Certificates')}</h2>
        <p className="m-0 text-xs text-muted">{t('Recorded by HR')}</p>
      </div>
      {query.isError ? (
        <ErrorState description={query.error.message} onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <Loading label="Loading certificates..." />
      ) : query.data && !query.data.linked ? (
        <p className="m-0 text-sm text-muted">{t('This technician has no employee record to hold certificates.')}</p>
      ) : rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No certificates recorded')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((row) => (
            <CertificateLine key={row._id} row={row} />
          ))}
        </ul>
      )}
    </Card>
  )
}
