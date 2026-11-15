import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ConnectApi, ProvenanceNote } from './bits'

/** Retired gap-state implementations, retained only as design reference.
 *  `screens/domains/hr.ts` now routes these capabilities to the data-backed
 *  `StaffScheduling.tsx` and `StaffPerformanceReview.tsx`, so this file stays
 *  deliberately unwired. These shells record the former missing-collection
 *  states; they no longer describe the routed screens or current backend. */

function GapShell({
  icon,
  title,
  subtitle,
  description,
  collection,
}: {
  icon: string
  title: string
  subtitle: string
  description: string
  collection: string
}) {
  const { t } = usePreferences()
  return (
    <div className="flex max-w-[860px] animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      <div className="flex items-center gap-3">
        <span className="flex rounded-2xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
          <Icon name={icon} size={24} />
        </span>
        <div>
          <h1 className="font-display text-2xl font-black text-heading">{t(title)}</h1>
          <p className="mt-1 text-sm text-muted">{t(subtitle)}</p>
        </div>
      </div>
      <ProvenanceNote />
      <ConnectApi icon={icon} title={`${title} has no data source yet`} description={description} collection={collection} />
    </div>
  )
}

/** `Staff-Scheduling` — no backend collection exists (GAP: staffSchedules). */
export function StaffScheduling() {
  return (
    <GapShell
      icon="Calendar"
      title="Staff Scheduling"
      subtitle="Shift and roster planning"
      description="Staff scheduling needs a shifts/roster collection the HR backend does not serve yet. The employees it would schedule live in the Staff Directory; the schedule itself has no data source, so no roster is shown rather than an invented one."
      collection="staffSchedules"
    />
  )
}

/** `Staff-Performance-Review` — no backend collection (GAP: performanceReviews). */
export function StaffPerformanceReview() {
  return (
    <GapShell
      icon="Award"
      title="Staff Performance Review"
      subtitle="Reviews, ratings and goals"
      description="Performance reviews need a reviews collection the HR backend does not serve yet. Employees live in the Staff Directory; a review record has no data source, so none is shown rather than a fabricated rating."
      collection="performanceReviews"
    />
  )
}
