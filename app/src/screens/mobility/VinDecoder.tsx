import { useState, type FormEvent, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { WMI_SOURCE, decodeVin, type VinDecoded, type VinRegion } from '@contract'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/States'
import { mobilityReports } from '@/data/repository'
import type { VinLookup } from '@/data/mobility-types'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MOBILITY_REPORT, MobilityTotalsNote, NotTrackedNote, Pill } from './shared'

/** VIN Decoder (BLK-013 wave 2, pack AD).
 *
 *  Was an empty feature-kit page. It now decodes a VIN **structurally**, in the
 *  browser, with `decodeVin` from the contract — a pure function, no network
 *  call, no vendor database: the WMI / VDS / VIS split (ISO 3779), the check
 *  digit (49 CFR 565.15; mandatory only for North American VINs), and the
 *  model-year code (one year when the North American position-7 rule picks the
 *  cycle, otherwise every year the code can mean). A manufacturer is named
 *  only when the WMI is in the table shipped with the contract, whose source
 *  is cited on screen; any other WMI is shown raw. The model, trim and engine
 *  live in the manufacturer's own VDS coding, which is not public, so they are
 *  not guessed.
 *
 *  The one database question — which of the organization's own vehicles
 *  carries this VIN — is `GET /vehicle-lookup/vin`. Nothing is written and no
 *  lookup is logged, so the design's "decoded today" tallies are not shown. */

const REGION_LABEL: Record<VinRegion, string> = {
  africa: 'Africa',
  asia: 'Asia',
  europe: 'Europe',
  north_america: 'North America',
  oceania: 'Oceania',
  south_america: 'South America',
}

export function VinDecoder() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [input, setInput] = useState('')
  const [decoded, setDecoded] = useState<VinDecoded | null>(null)

  const lookup = useQuery({
    queryKey: [MOBILITY_REPORT, 'vin', decoded?.normalized ?? ''],
    queryFn: () => mobilityReports!.vinLookup(decoded!.normalized),
    enabled: mobilityReports !== null && Boolean(decoded?.wellFormed),
  })

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (!input.trim()) return
    setDecoded(decodeVin(input))
  }

  const form = (
    <Card className="p-5">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[16rem] flex-1 flex-col gap-1">
          <span className="text-[12px] font-medium text-muted">{t('Vehicle Identification Number')}</span>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="JTNBE46K X 73012845"
            dir="ltr"
            className="font-mono uppercase"
            aria-label={t('Vehicle Identification Number')}
            maxLength={24}
          />
        </label>
        <Button type="submit" size="md" disabled={!input.trim()}>
          <Icon name="Search" size={16} />
          {t('Decode VIN')}
        </Button>
      </form>
      <p className="mb-0 mt-3 text-[12.5px] text-muted">
        {t('Decoded on this device from the VIN itself; nothing is sent to an outside service.')}
      </p>
    </Card>
  )

  const result = decoded ? <DecodedCard decoded={decoded} /> : null

  const matches =
    decoded?.wellFormed ? (
      mobilityReports === null ? (
        <MobilityTotalsNote endpoint="vehicle-lookup/vin" />
      ) : lookup.isError ? (
        <ErrorState description={lookup.error?.message} onRetry={() => void lookup.refetch()} />
      ) : (
        <MatchesTable lookup={lookup.data} loading={lookup.isLoading} />
      )
    ) : null

  const body = (
    <>
      {form}
      {result}
      {matches}
      <NotTrackedNote>
        {t('Manufacturer names come only from the WMI table shipped with the product. Source:')} <span dir="ltr" translate="no">{WMI_SOURCE}</span>.
      </NotTrackedNote>
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ScanLine" title={t('VIN Decoder')} subtitle={t('Decode a vehicle identification number into its recorded structure')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="ScanLine" title={t('VIN Decoder')} subtitle={t('Decode a vehicle identification number into its recorded structure')} />
      {body}
    </div>
  )
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[12px] font-medium text-muted">{t(label)}</dt>
      <dd className="m-0 text-[14px] text-heading">{children}</dd>
    </div>
  )
}

function Code({ children }: { children: ReactNode }) {
  return (
    <span dir="ltr" className="font-mono">
      {children}
    </span>
  )
}

function DecodedCard({ decoded }: { decoded: VinDecoded }) {
  const { t } = usePreferences()
  if (!decoded.wellFormed) {
    return (
      <Card className="p-5">
        <p className="m-0 font-semibold text-heading">
          <Pill tone="orange">{t('Not a valid VIN')}</Pill>{' '}
          <Code>{decoded.normalized || '—'}</Code>
        </p>
        <ul className="mb-0 mt-2 list-disc ps-5 text-[13px] text-muted">
          {decoded.problems.includes('length') ? (
            <li>
              {t('A VIN has 17 characters; this has')} <Code>{decoded.normalized.length}</Code>.
            </li>
          ) : null}
          {decoded.problems.includes('characters') ? <li>{t('A VIN uses digits and capital letters only, never I, O or Q.')}</li> : null}
        </ul>
      </Card>
    )
  }
  const check = decoded.checkDigit
  const year = decoded.modelYear
  return (
    <Card className="p-5">
      <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Item label="VIN">
          <Code>{decoded.normalized}</Code>
        </Item>
        <Item label="World Manufacturer Identifier (WMI)">
          <span className="flex flex-col">
            <Code>{decoded.wmi}</Code>
            <span className="text-[12.5px] text-muted">
              {decoded.manufacturer ?? t('Not in the WMI table; shown as recorded')}
              {decoded.smallManufacturer ? ` · ${t('small manufacturer (positions 12–14 complete the identifier)')}` : ''}
            </span>
          </span>
        </Item>
        <Item label="Region">{decoded.region ? t(REGION_LABEL[decoded.region]) : <span className="text-muted">{t('Not assigned in the table used')}</span>}</Item>
        <Item label="Vehicle Descriptor Section (VDS)">
          <span className="flex flex-col">
            <Code>{decoded.vds}</Code>
            <span className="text-[12.5px] text-muted">{t("Model, body and engine in the manufacturer's own coding; not decoded.")}</span>
          </span>
        </Item>
        <Item label="Vehicle Identifier Section (VIS)">
          <Code>{decoded.vis}</Code>
        </Item>
        <Item label="Check Digit">
          {check ? (
            <span className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-1.5">
                <Code>{check.actual}</Code>
                {check.matches ? (
                  <Pill tone="blue">{t('Valid')}</Pill>
                ) : check.required ? (
                  <Pill tone="orange">{t('Does not match')}</Pill>
                ) : (
                  <Pill tone="neutral">{t('Not required for this region')}</Pill>
                )}
              </span>
              {!check.matches ? (
                <span className="text-[12.5px] text-muted">
                  {t('Computed')}: <Code>{check.expected}</Code>
                </span>
              ) : null}
            </span>
          ) : (
            '—'
          )}
        </Item>
        <Item label="Model Year">
          {year ? (
            year.resolved !== null ? (
              <span className="flex flex-col">
                <Code>{year.resolved}</Code>
                <span className="text-[12.5px] text-muted">{t('Cycle chosen by the North American position-7 rule')}</span>
              </span>
            ) : (
              <span className="flex flex-col">
                <Code>{year.candidates.join(' / ')}</Code>
                <span className="text-[12.5px] text-muted">{t('The year code repeats every 30 years; the VIN alone does not say which')}</span>
              </span>
            )
          ) : (
            <Pill tone="orange">{t('Year code not valid')}</Pill>
          )}
        </Item>
        <Item label="Plant Code">
          <Code>{decoded.plantCode}</Code>
        </Item>
        <Item label="Serial Number">
          <Code>{decoded.serial}</Code>
        </Item>
      </dl>
    </Card>
  )
}

type Match = VinLookup['matches'][number]

function MatchesTable({ lookup, loading }: { lookup: VinLookup | undefined; loading: boolean }) {
  const { t } = usePreferences()
  const columns: Column<Match>[] = [
    { header: 'Plate', cell: (r) => r.plate, code: true },
    { header: 'Vehicle', cell: (r) => r.makeModel },
    { header: 'Owner', cell: (r) => r.ownerName || <span className="text-muted">—</span> },
    {
      header: 'Mileage',
      cell: (r) => (
        <span dir="ltr" className="font-mono">
          {new Intl.NumberFormat('en-US').format(r.mileageKm)} km
        </span>
      ),
    },
  ]
  return (
    <DataTable
      caption="Vehicles on file with this VIN"
      columns={columns}
      rows={lookup?.matches ?? []}
      rowKey={(r) => r.vehicleId}
      loading={loading}
      empty={
        <EmptyState
          icon="ScanLine"
          title={t('No vehicle on file carries this VIN')}
          description={t('Add it from the vehicle register to keep its history.')}
        />
      }
    />
  )
}
