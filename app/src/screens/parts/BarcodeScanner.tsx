import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/* This screen was MOCK_ONLY (BLK-004): five scan entries (`SCN-301` ...) with
 * their part name, 13-digit barcode, warehouse location, time and Check-In/
 * Check-Out/Count action were hardcoded fixture rows, and the four KPIs
 * ("Scans Today 47", "Check-Ins 18", "Check-Outs 22", "Lookups 7") were fixed
 * strings. "Ready to Scan" invited the user to point a camera at a barcode
 * that nothing was listening for.
 *
 * Three separate things are missing, and none is a wiring gap:
 *   - no scanner: no camera or hardware-scanner integration exists anywhere in
 *     this application, so no code path can receive a scanned code;
 *   - nothing to match against: `parts` carries `sku`, not a barcode column, so
 *     even a scanned EAN has no field to look up;
 *   - nowhere to record: there is no scan-log collection in Repository
 *     (app/src/data/repository.ts) or API_REGISTRY.json, so a scan history has
 *     no source.
 *
 * Which barcode symbology to trust, whether a code maps to a part or to a
 * stock unit, and whether a scan moves stock are product decisions this screen
 * cannot settle on its own. Rather than invent a scan log, this is an honest
 * GAP state, following DataBackup.tsx's pattern for the same kind of gap. */
export function BarcodeScanner() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const gap = (
    <Card className="p-4">
      <EmptyState
        icon="ScanBarcode"
        title={t('Barcode scanning has no data source yet')}
        description={t(
          'No scanner or camera is connected, parts carry an SKU rather than a barcode to match a scan against, and no collection records scan history. Nothing is shown here rather than an invented scan log.',
        )}
      />
      <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
        {t('Connect the API — no data source yet:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">partScans</span>
      </p>
    </Card>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ScanLine" title={t('Barcode Scanner')} subtitle={t('Scan and track parts')} />
        {gap}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader
        icon="ScanLine"
        title={t('Barcode Scanner')}
        subtitle={t('Scan barcodes for inventory operations')}
      />
      {gap}
    </div>
  )
}
