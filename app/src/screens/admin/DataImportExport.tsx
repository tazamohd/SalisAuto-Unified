import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Data Import / Export (BLK-004) — the operation log (`245 Customers
 *  imported`, `1,820 Invoices exported to Excel`, ...) and the "Total
 *  Imports: 142" KPIs were hardcoded fixture data with no collection behind
 *  either half.
 *
 *  The export half is *partly* real: every collection export
 *  (`GET /{collection}/export`) is genuinely audited (`action: 'export'` in
 *  `server/src/routes/collections.ts`), so `auditLogApi.list({ q: 'export'
 *  })` could read real export events. There is no import counterpart at
 *  all, though — no bulk CSV/Excel import endpoint exists anywhere in the
 *  API, so "Total Imports" and every `Import` row would still have to be
 *  invented. A table that mixed real export rows with fabricated import
 *  rows would still be showing fiction as fact for half its content, which
 *  is the failure mode BLK-004 exists to close, not a smaller version of
 *  it. Whether to build real bulk import — and what format/mapping/
 *  validation it takes — is a product decision this screen can't make on
 *  its own, so this is an honest GAP state instead, the same pattern
 *  `Backup.tsx` uses. */
export function DataImportExport() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const gap = (
    <Card className="p-4">
      <EmptyState
        icon="ArrowUpDown"
        title={t('Import / export history has no data source yet')}
        description={t(
          'Bulk data import and export operations have no collection this API serves. Nothing is shown here rather than invented operation history.',
        )}
      />
      <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
        {t('Connect the API — no data source yet:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">data-import-export</span>
      </p>
    </Card>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ArrowUpDown" title={t('Import / Export')} subtitle={t('Data operations')} />
        {gap}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="ArrowUpDown" title={t('Data Import / Export')} subtitle={t('Import and export data operations')} />
      {gap}
    </div>
  )
}
