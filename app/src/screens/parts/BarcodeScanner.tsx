import { GapCard } from '@/components/ui/GapCard'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Barcode Scanner (BLK-004) — a fabricated "recent scans" feed
 *  (`SCN-301`, a 13-digit barcode, a location, an action) and scan-count
 *  KPIs, with no camera or scanner hardware wired to anything and no
 *  action that actually recorded a movement.
 *
 *  Not purely invented on the data-model side: `parts` tracks stock by
 *  `sku`, not a scannable barcode, and inventory check-in/check-out/count is
 *  real (`inventory_movements`, `POST /inventory/:id/movement`) — but only
 *  per part, not as an org-wide feed a scan session could show, and nothing
 *  in this deployment decodes an actual barcode from a camera or a
 *  handheld scanner. Building a real version needs a genuine product
 *  decision this screen can't make on its own — a barcode field on parts,
 *  a bulk movement feed, and a real scanning input (camera decode or a
 *  handheld-scanner keyboard-wedge listener) — so this is an honest GAP
 *  state instead, the same pattern `Backup.tsx` uses. */
export function BarcodeScanner() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const gap = <GapCard icon="ScanLine" collection="barcode-scanner" />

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
      <PageHeader icon="ScanLine" title={t('Barcode Scanner')} subtitle={t('Scan barcodes for inventory operations')} />
      {gap}
    </div>
  )
}
