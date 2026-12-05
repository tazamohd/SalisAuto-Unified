import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys } from '@/data/useCollection'
import {
  RepositoryError,
  vinApi,
  type VinDecodeResult,
  type VinDecodeRow,
  type VinDecodeSummary,
} from '@/data/repository'
import type { VinServiceLookup } from '@contract'
import { EndpointLabel, OpsNote, shortDateTime } from './ops-notes'
import { VinServiceSection } from './vin-service-details'

/** VIN Decoder (BLK-013). Was a zero-stat feature-map page promising "make,
 *  model and specification".
 *
 *  Decoding is `decodeVin` in `@salis/contract`, run by the server behind
 *  `POST /vin/decode`: offline, no VIN service, no network call. It reads what
 *  ISO 3779 fixes — structure, the region and country, the manufacturer from a
 *  bundled WMI table, the North-American check digit where it is mandatory
 *  (and says "not applicable" where it is not, rather than failing), and the
 *  model-year code with every year it can mean. **It does not decode a model.**
 *  Positions 4–8 are each manufacturer's private coding, so the VDS is shown
 *  raw, and the screen says so rather than inventing a model name.
 *
 *  The model, body and engine come only from the deployment's VIN service,
 *  when one is selected (`service` on the decode response). They are shown in
 *  their own section under the service's name, with its caveats — never mixed
 *  into the offline facts.
 *
 *  Every decode is logged (`vinDecodes`), and a valid VIN can be written onto a
 *  real vehicle. The totals are the server's (`GET /vin/decodes/summary`), not
 *  a count of the page. On a build with no API there is no decoder to call and
 *  no log to read, and the notice says so. */

const SUMMARY_KEY = ['vin', 'summary'] as const

const CHECK_LABEL: Record<VinDecodeResult['checkDigit']['status'], string> = {
  valid: 'Check digit valid',
  invalid: 'Check digit invalid',
  not_applicable: 'Check digit not applicable',
}

function DecodeResult({
  result,
  service,
  logId,
  onSaved,
}: {
  result: VinDecodeResult
  service: VinServiceLookup | undefined
  logId: string
  onSaved: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const { can } = useSession()
  const { data: vehicles = [] } = useCollection('vehicles')
  const [vehicleId, setVehicleId] = useState('')
  const [saving, setSaving] = useState(false)
  const canSave = can('vehicles', 'e') && result.valid && vinApi !== null

  const save = async () => {
    if (!vinApi || !vehicleId) return
    setSaving(true)
    try {
      await vinApi.saveToVehicle(logId, vehicleId)
      toast.show({ title: t('VIN saved to the vehicle') })
      onSaved()
    } catch (cause) {
      toast.show({
        title: t('Could not save the VIN'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  const facts: [string, string][] = [
    ['WMI', result.wmi || '—'],
    ['Manufacturer', result.manufacturer ?? t('Not in the bundled WMI table')],
    ['Make', result.make ?? '—'],
    ['Country', result.country ?? '—'],
    ['Region', result.region ? t(result.region) : '—'],
    ['VDS (not decoded)', result.vds || '—'],
    ['Plant code', result.plantCode ?? '—'],
    ['Serial', result.serial ?? '—'],
  ]

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span dir="ltr" className="font-mono text-base font-semibold text-heading">
          {result.vin}
        </span>
        <Badge
          background={result.valid ? 'var(--tint-blue)' : 'var(--tint-orange)'}
          color={result.valid ? 'var(--salis-blue)' : 'var(--salis-orange)'}
        >
          {t(result.valid ? 'Valid' : 'Invalid')}
        </Badge>
        <Badge background="var(--tint-neutral)" color="var(--text-muted)">
          {t(CHECK_LABEL[result.checkDigit.status])}
        </Badge>
        <Badge
          background={result.matched ? 'var(--tint-blue)' : 'var(--tint-orange)'}
          color={result.matched ? 'var(--salis-blue)' : 'var(--salis-orange)'}
        >
          {t(result.matched ? 'Matched' : 'Unmatched')}
        </Badge>
      </div>

      {result.problems.length > 0 ? (
        <p className="m-0 text-[13px] text-salis-orange">
          {result.problems.includes('length') ? t('A VIN has exactly 17 characters.') : null}{' '}
          {result.problems.includes('characters') ? t('A VIN never contains the letters I, O or Q.') : null}
        </p>
      ) : null}

      <dl className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1.5">
            <dt className="text-muted">{t(label)}</dt>
            <dd className="m-0 text-end font-medium text-heading" dir="auto">
              {value}
            </dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1.5">
          <dt className="text-muted">{t('Model year')}</dt>
          <dd className="m-0 text-end font-medium text-heading">
            {result.modelYear === null ? '—' : result.modelYear}
            {result.modelYearBasis === 'latest_plausible' ? (
              <span className="ms-1 text-xs text-muted">
                ({t('probable')}: {result.modelYearCandidates.join(' / ')})
              </span>
            ) : null}
          </dd>
        </div>
      </dl>

      <p className="m-0 text-[12px] text-muted">
        {t(
          'Positions 4 to 8 are the manufacturer’s own coding of model, body and engine, published per make if at all — so the model is not decoded here. The check digit is mandatory only for vehicles built for North America and China.',
        )}
      </p>

      <VinServiceSection service={service} />

      {canSave ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Select
            value={vehicleId}
            onChange={(event) => setVehicleId(event.target.value)}
            aria-label={t('Vehicle to save the VIN to')}
          >
            <option value="">{t('Choose a vehicle')}</option>
            {vehicles.map((v) => (
              <option key={v._id ?? v.plate} value={v._id ?? ''}>
                {v.plate} · {v.make}
              </option>
            ))}
          </Select>
          <Button size="sm" disabled={!vehicleId || saving} onClick={() => void save()}>
            <Icon name="Save" size={15} />
            {t('Save to vehicle')}
          </Button>
        </div>
      ) : null}
    </Card>
  )
}

export function VinDecoder() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const { can } = useSession()
  const canDecode = can('vehicles', 'c') && vinApi !== null

  const { data: log = [], isLoading, isError, error, refetch } = useCollection('vinDecodes')
  const summary = useQuery<VinDecodeSummary>({
    queryKey: SUMMARY_KEY,
    queryFn: () => vinApi!.summary(),
    enabled: vinApi !== null,
  })

  const [vin, setVin] = useState('')
  const [decoding, setDecoding] = useState(false)
  const [result, setResult] = useState<{ decode: VinDecodeResult; service: VinServiceLookup | undefined; logId: string } | null>(null)

  const refresh = () => {
    void client.invalidateQueries({ queryKey: SUMMARY_KEY })
    void client.invalidateQueries({ queryKey: queryKeys.all('vinDecodes') })
    void client.invalidateQueries({ queryKey: queryKeys.all('vehicles') })
  }

  const decode = async () => {
    if (!vinApi || !vin.trim()) return
    setDecoding(true)
    try {
      const response = await vinApi.decode(vin)
      setResult({ decode: response.decode, service: response.service, logId: response.log._id ?? '' })
      refresh()
    } catch (cause) {
      toast.show({
        title: t('Could not decode the VIN'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setDecoding(false)
    }
  }

  const kpis = summary.data
    ? [
        { label: t('Decoded Today'), value: String(summary.data.today), icon: 'ScanLine' },
        { label: t('Matched'), value: String(summary.data.matched), icon: 'CheckCircle' },
        { label: t('Unmatched'), value: String(summary.data.unmatched), icon: 'AlertTriangle' },
        { label: t('Saved to a Vehicle'), value: String(summary.data.saved), icon: 'Car' },
      ]
    : []

  const columns: Column<VinDecodeRow>[] = [
    { header: 'VIN', cell: (r) => r.vin, code: true },
    { header: 'Make', cell: (r) => r.make ?? <span className="text-muted">{t('Unmatched')}</span> },
    { header: 'Model year', cell: (r) => (r.modelYear === null ? '—' : String(r.modelYear)) },
    { header: 'Check digit', cell: (r) => t(CHECK_LABEL[r.checkDigit]) },
    { header: 'Saved', cell: (r) => (r.vehicleId ? t('Yes') : t('No')) },
    { header: 'Decoded', cell: (r) => shortDateTime(r.decodedAt, language) },
  ]

  const notice =
    vinApi === null ? (
      <OpsNote title="VIN decoding runs on the server">
        {t('The decoder and its log are served by the API, which this build does not have:')}{' '}
        <EndpointLabel path="POST /vin/decode" />
      </OpsNote>
    ) : null

  const form = canDecode ? (
    <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <Input
          value={vin}
          onChange={(event) => setVin(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void decode()
          }}
          placeholder={t('17-character VIN')}
          aria-label={t('Vehicle identification number')}
          maxLength={40}
          dir="ltr"
          className="font-mono uppercase"
        />
      </div>
      <Button disabled={decoding || !vin.trim()} onClick={() => void decode()}>
        <Icon name="Search" size={15} />
        {t('Decode VIN')}
      </Button>
    </Card>
  ) : null

  const kpiGrid =
    kpis.length > 0 ? (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
        ))}
      </div>
    ) : null

  const table = isError ? (
    <Card className="p-6">
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : isLoading ? (
    <Loading />
  ) : log.length === 0 ? (
    <Card className="p-4">
      <EmptyState icon="ScanLine" title={t('No VINs decoded yet')} description={t('Decoded VINs appear here, matched or not.')} />
    </Card>
  ) : (
    <DataTable
      caption="Recent decodes"
      columns={columns}
      rows={log}
      rowKey={(r, index) => r._id ?? `${r.vin}-${index}`}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.vin} code />
          <MobileCardRow label={t('Make')} value={r.make ?? t('Unmatched')} />
          <MobileCardRow label={t('Model year')} value={r.modelYear === null ? '—' : String(r.modelYear)} />
          <MobileCardRow label={t('Check digit')} value={t(CHECK_LABEL[r.checkDigit])} />
        </>
      )}
    />
  )

  const summaryError = summary.isError ? (
    <Card className="p-6">
      <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
    </Card>
  ) : null

  const body = (
    <>
      {notice}
      {summaryError}
      {kpiGrid}
      {form}
      {result ? <DecodeResult result={result.decode} service={result.service} logId={result.logId} onSaved={refresh} /> : null}
      <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Recent decodes')}</h2>
      {table}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="ScanLine" title={t('VIN Decoder')} subtitle={t('Offline ISO 3779 decoding, logged')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="ScanLine" title={t('VIN Decoder')} subtitle={t('Offline ISO 3779 decoding, logged')} />
      {body}
    </div>
  )
}
