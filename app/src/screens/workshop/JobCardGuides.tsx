import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import type { JobGuideList } from '@contract'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { repairGuidesApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { guideHref, jobGuidesKey, useBothWords } from './repair-guide-parts'
import { isAccessRefusal } from './job-card-access'
import { panelState } from './job-card-detail-parts'

/** The repair guides followed on this card, each with how far it got and a way
 *  back to it. Drawn only once a step has been ticked: a card no guide was used
 *  on has nothing to say here. A failed read is said, not hidden. */
export function JobCardGuides({ jobRef }: { jobRef: string }) {
  const { t, rtl } = usePreferences()
  const { canScreen } = useSession()
  const both = useBothWords()
  const guides = useQuery<JobGuideList>({
    queryKey: jobGuidesKey(jobRef),
    queryFn: () => repairGuidesApi!.onJob(jobRef),
    enabled: repairGuidesApi !== null,
  })
  const rows = guides.data?.rows ?? []
  const failed = guides.isError && !isAccessRefusal(guides.error)
  if (rows.length === 0 && !failed) return null

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Repair guides')}</h2>
      {failed
        ? panelState({ loading: false, denied: false, failure: { message: guides.error.message, retry: () => void guides.refetch() } })
        : null}
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map((guide) => {
          const title = both(guide.title, guide.titleAr)
          const body = (
            <>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="break-words text-sm font-semibold text-heading"><bdi>{title.first}</bdi></span>
                <span className="text-xs text-muted">
                  {t('Steps done')}: <span dir="ltr">{`${guide.done} / ${guide.total}`}</span>
                </span>
              </span>
              {canScreen('TechnicianKB') ? <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={16} className="text-muted" /> : null}
            </>
          )
          const row = 'flex min-h-11 items-center gap-3 py-2'
          return (
            <li key={guide.guideId} className="border-0 border-t border-solid border-border first:border-t-0">
              {canScreen('TechnicianKB') ? (
                <Link to={guideHref(guide.guideId, jobRef)} className={`${row} no-underline hover:bg-inset`}>{body}</Link>
              ) : (
                <div className={row}>{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
