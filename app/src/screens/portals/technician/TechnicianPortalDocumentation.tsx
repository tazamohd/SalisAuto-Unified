import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type TechnicianDocumentation } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage } from '../portal-live'

/* Technician Portal — Documentation (BLK-013 wave 2, pack AE).
 *
 * The knowledge base Repair Guides reads (`kbProcedures`, wired in fa1612f7),
 * filtered to the technician's own open jobs by `GET
 * /portal/technician/documentation`. A procedure applies to a job when the
 * job's vehicle starts with the procedure's make and model and, where both
 * carry one, its year falls in the procedure's range ("Toyota Camry 2018-2024"
 * covers a "Toyota Camry 2022"). The jobs come through `r_own`, so only the
 * technician's own work is matched. The full library stays on Repair Guides. */
export function TechnicianPortalDocumentation() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const docs = useQuery<TechnicianDocumentation>({
    queryKey: ['portal', 'technician', 'documentation'],
    queryFn: () => portalApi!.technicianDocumentation(),
    enabled: portalApi !== null,
  })

  const frame = (body: ReactNode) => (
    <PortalPage icon="BookOpen" title={t('Documentation')} subtitle={t('Procedures for the vehicles on your jobs')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/technician/documentation" />)
  if (docs.isError) return frame(<PortalLoadError error={docs.error} onRetry={() => void docs.refetch()} />)
  if (docs.isLoading || !docs.data) return frame(<Loading />)

  if (docs.data.jobs.length === 0) {
    return frame(
      <Card className="p-6">
        <EmptyState icon="BookOpen" title={t('No open jobs assigned to you')} description={t('Procedures for the vehicles on your jobs appear here once a job is assigned to you.')} />
      </Card>,
    )
  }

  /* The service bulletin is the one thing on this screen a technician must
   * not miss, and on a phone a chip at the end of a wrapping row lands under
   * the title where it reads as an afterthought. So on a phone it leads the
   * procedure instead, and the procedure's own facts become labelled rows. */
  const bulletinChip = (
    <span className="inline-flex items-center gap-1 rounded-full bg-tint-orange px-2 py-0.5 text-[11px] font-semibold text-salis-orange">
      <Icon name="AlertTriangle" size={12} />
      {t('Service bulletin')}
    </span>
  )

  if (isMobile) {
    return frame(
      <div className="flex flex-col gap-3">
        {docs.data.jobs.map((job) => (
          <Card key={job.id} className="rounded-lg p-4">
            <MobileCardHeader
              title={job.vehicle}
              trailing={<StatusBadge value={job.status} label={t(job.status.replace(/_/g, ' '))} />}
            />
            <MobileCardRow label={t('Job Card')}>
              <span dir="ltr" className="font-mono text-[12px]">{job.code}</span>
            </MobileCardRow>
            {job.procedures.length === 0 ? (
              <p className="m-0 mt-2 text-[13px] text-muted">
                {t('No procedure in the knowledge base is written for this vehicle.')}
              </p>
            ) : (
              <ul className="m-0 mt-3 grid list-none gap-2 p-0">
                {job.procedures.map((p) => (
                  <li key={p.id} className="flex flex-col gap-1 rounded-lg border border-border p-3">
                    {p.tsb ? bulletinChip : null}
                    <p className="m-0 text-[13px] font-semibold text-heading">{rtl && p.titleAr ? p.titleAr : p.title}</p>
                    <p className="m-0 text-[12px] text-muted">
                      <span dir="ltr" className="font-mono">{p.code}</span>
                      {p.category ? <> · {t(p.category)}</> : null}
                      {p.mins !== null ? <> · <span dir="ltr">{p.mins}</span> {t('min')}</> : null}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ))}
      </div>,
    )
  }

  return frame(
    <div className="grid gap-4">
      {docs.data.jobs.map((job) => (
        <Card key={job.id} className="rounded-lg p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="m-0 text-sm font-semibold text-heading">{job.vehicle}</p>
              <p className="m-0 font-mono text-[12px] text-muted" dir="ltr">{job.code}</p>
            </div>
            <StatusBadge value={job.status} label={t(job.status.replace(/_/g, ' '))} />
          </div>
          {job.procedures.length === 0 ? (
            <p className="m-0 text-[13px] text-muted">{t('No procedure in the knowledge base is written for this vehicle.')}</p>
          ) : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {job.procedures.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
                  <div className="min-w-0">
                    <p className="m-0 text-[13px] font-semibold text-heading">{rtl && p.titleAr ? p.titleAr : p.title}</p>
                    <p className="m-0 text-[12px] text-muted">
                      <span dir="ltr" className="font-mono">{p.code}</span>
                      {p.category ? <> · {t(p.category)}</> : null}
                      {p.mins !== null ? <> · <span dir="ltr">{p.mins}</span> {t('min')}</> : null}
                    </p>
                  </div>
                  {p.tsb ? bulletinChip : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
    </div>,
  )
}
