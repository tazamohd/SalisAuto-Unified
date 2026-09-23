import { GapCard } from '@/components/ui/GapCard'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** System Tools (BLK-004) — nine admin utilities (Database Optimizer, Cache
 *  Manager, Email Test Tool, SMS Diagnostics, System Health Check, Error Log
 *  Viewer, Bulk Data Processor, Report Generator, API Tester), each with a
 *  hardcoded `status` and `lastUsed` and no action behind any of them.
 *
 *  One of the nine has a real endpoint this deployment already serves —
 *  `GET /health` — but the other eight run operations (index maintenance,
 *  cache eviction, SMTP/SMS gateway probes, batch processing, ad-hoc API
 *  calls) that have no route anywhere in this API and would each need a new
 *  one, deliberately scoped and permissioned, to run for real. Wiring the
 *  one that exists while the other eight keep fabricated status/lastUsed
 *  values would still be presenting fiction as fact for most of this
 *  screen's content — the same reasoning `DataImportExport.tsx` settled on.
 *  Which of these operations get a real endpoint, and what running one
 *  actually does, is a product decision this screen can't make on its own,
 *  so this is an honest GAP state instead, the same pattern `Backup.tsx`
 *  uses. */
export function Tools() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const gap = <GapCard icon="Wrench" collection="system-tools" />

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Wrench" title={t('System Tools')} subtitle={t('Maintenance utilities')} />
        {gap}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Wrench" title={t('System Tools')} subtitle={t('Administration and maintenance utilities')} />
      {gap}
    </div>
  )
}
