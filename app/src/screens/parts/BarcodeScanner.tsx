import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { ScanButton } from '@/components/ui/CameraCapture'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, parseSar } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'

type Part = RowOf<'parts'>

/** Codes are compared the way a label prints them and a person types them:
 *  case and spacing are not part of the identity. */
const normalizeCode = (code: string): string => code.replace(/[\s-]/g, '').toUpperCase()

/** Part lookup by barcode or part number.
 *
 *  This was an honest GAP state (BLK-004) standing in for five invented scan
 *  entries and four fixed KPIs. Of the three things it said were missing, one
 *  exists now: the app can scan — `@capacitor/barcode-scanner` on a device, via
 *  `ScanButton`. The code is matched against `parts.sku`, which is what the
 *  part labels printed from this system carry; there is still no separate
 *  barcode column, so a manufacturer's EAN that was never entered as the SKU
 *  finds nothing, and the screen says so rather than guessing.
 *
 *  In a browser there is no scan button. The field is the fallback: a code
 *  typed or sent by a USB/Bluetooth scanner (which types it, then Enter) goes
 *  through the same lookup — `e2e/native-capture.spec.ts` covers that path.
 *
 *  Still not here: a scan log. No collection records scans, and what a scan
 *  should *do* to stock (check-in, check-out, count) is a product decision this
 *  screen does not make on its own. A lookup changes nothing. */
export function BarcodeScanner() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const parts = useCollection('parts')
  const [code, setCode] = useState('')
  const [looked, setLooked] = useState<string | null>(null)

  const match: Part | undefined = looked
    ? (parts.data ?? []).find((part) => normalizeCode(part.sku) === looked)
    : undefined

  function lookUp(value: string) {
    const normalized = normalizeCode(value)
    setCode(value)
    setLooked(normalized || null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    lookUp(code)
  }

  const body = (
    <div className="flex flex-col gap-4">
      <Card className="p-4">
        <form onSubmit={submit} className="flex flex-col gap-2" role="search">
          <label htmlFor="part-code" className="font-action text-xs font-medium text-heading">
            {t('Barcode or part number')}
          </label>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Input
                id="part-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                dir="ltr"
                inputSize="md"
                autoComplete="off"
                className="font-mono"
                icon="ScanLine"
              />
            </div>
            <ScanButton kind="part" onCode={lookUp} className="h-11 w-11" />
            <Button type="submit" disabled={!code.trim()}>
              <Icon name="Search" size={16} />
              {t('Look up')}
            </Button>
          </div>
          <p className="text-[11px] text-muted">
            {t('Type the part number, or use a barcode scanner. On the mobile app, scan with the camera.')}
          </p>
        </form>
      </Card>

      {parts.isLoading ? (
        <Loading label="Loading parts..." />
      ) : parts.error ? (
        <ErrorState description={refusalText(parts.error, t, rtl)} onRetry={() => void parts.refetch()} />
      ) : (parts.data ?? []).length === 0 ? (
        /* No part at all on record: every code would miss, so say why up
         * front instead of answering each lookup with "no part carries this
         * code". */
        <Card className="p-4">
          <EmptyState
            icon="PackageSearch"
            title="No parts in inventory yet"
            description="Codes are matched against part numbers, so nothing can be found until parts are added to inventory."
          />
        </Card>
      ) : looked === null ? null : match ? (
        <PartMatch part={match} />
      ) : (
        <Card className="flex items-start gap-3 p-4" role="status">
          <Icon name="PackageSearch" size={20} className="mt-0.5 flex-shrink-0 text-salis-orange" />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-heading">{t('No part carries this code')}</p>
            <p className="text-xs text-muted">
              <span dir="ltr" translate="no" className="font-mono text-body">
                {looked}
              </span>{' '}
              {t('Codes are matched against the part number (SKU). A manufacturer barcode that was never entered as a part number is not found.')}
            </p>
          </div>
        </Card>
      )}
    </div>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ScanLine" title={t('Barcode Scanner')} subtitle={t('Scan and track parts')} />
        {body}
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
      {body}
    </div>
  )
}

function PartMatch({ part }: { part: Part }) {
  const { t } = usePreferences()
  const priceSar =
    typeof part.priceHalalas === 'number' ? part.priceHalalas / 100 : parseSar(part.price)
  return (
    <Card className="flex flex-col gap-3 p-4" role="status" data-testid="part-match">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-tint-blue text-salis-blue">
          <Icon name="Package" size={20} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-heading">{part.name}</p>
          <p dir="ltr" translate="no" className="font-mono text-xs text-muted">
            {part.sku}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-3 text-xs">
        <div>
          <dt className="text-muted">{t('In stock')}</dt>
          <dd className="font-mono text-sm font-semibold text-heading">{part.stock}</dd>
        </div>
        <div>
          <dt className="text-muted">{t('Zone')}</dt>
          <dd dir="ltr" className="font-mono text-sm text-heading">
            {part.zoneCode ?? '—'}
          </dd>
        </div>
        <div>
          <dt className="text-muted">{t('Price')}</dt>
          <dd className="text-sm text-heading">
            <Money sar={priceSar} />
          </dd>
        </div>
      </dl>
    </Card>
  )
}
