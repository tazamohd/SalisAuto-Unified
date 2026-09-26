import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { complianceReports } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import type { CalibrationEquipmentRow, EquipmentStatus } from '@/data/compliance-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { SourceNote } from '@/screens/portals/purchase/insights'
import { CATEGORY_OPTIONS, EquipmentFormModal } from '../compliance/CalibrationForms'
import { rowId } from '../registry/writes'
import { NotRecorded, OpsPage, Pill, type Tone } from '../workshop-ops/shared'

/** Tools Management (feature-map 232, BLK-013 wave 2 pack AC). Was an honest
 *  gap that described nine *system* utilities; the feature map's Tools screen
 *  is the workshop's register of tools and equipment ("Manage tools and
 *  equipment inventory", filtered by tool type).
 *
 *  That register already exists: the equipment register Equipment
 *  Calibration keeps (`calibrationEquipment`, `/quality/calibration/equipment`)
 *  records every tool by asset tag, type, serial, maker, location and status,
 *  with a calibration interval only for the tools that need one. This screen
 *  is a second view of the same rows — filtered by type — rather than a second
 *  register that could disagree with the first. Adding a tool here adds it
 *  there. Headline counts are the server's (`/quality/calibration/status`).
 *  Usage, favourites and check-out are not recorded, so they are not shown. */

const STATUS: Record<EquipmentStatus, { label: string; tone: Tone }> = {
  active: { label: 'In Service', tone: 'blue' },
  out_of_service: { label: 'Out of Service', tone: 'orange' },
  retired: { label: 'Retired', tone: 'neutral' },
}
const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(CATEGORY_OPTIONS.map((o) => [o.value, o.label]))

export function Tools() {
  const { t } = usePreferences()
  const { can } = useSession()
  const [type, setType] = useState('')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const tools = useCollection('calibrationEquipment', { pageSize: 200, sort: 'code:asc' })
  const status = useQuery({
    queryKey: ['compliance-report', 'calibration'],
    queryFn: () => complianceReports!.calibrationStatus(),
    enabled: complianceReports !== null,
  })
  const mayCreate = can('quality', 'c')

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return (tools.data ?? []).filter(
      (r) =>
        (!type || r.category === type) &&
        (!needle || [r.code, r.name, r.serialNumber, r.manufacturer, r.location].some((v) => (v ?? '').toLowerCase().includes(needle))),
    )
  }, [tools.data, type, query])

  const columns: Column<CalibrationEquipmentRow>[] = [
    { header: 'Asset Tag', cell: (r) => r.code, code: true },
    { header: 'Tool', cell: (r) => r.name },
    { header: 'Type', cell: (r) => t(CATEGORY_LABEL[r.category] ?? r.category) },
    { header: 'Maker', cell: (r) => r.manufacturer ?? <span className="text-muted">—</span> },
    { header: 'Location', cell: (r) => r.location ?? <span className="text-muted">—</span> },
    {
      header: 'Calibration',
      cell: (r) =>
        r.intervalDays != null ? (
          <span>
            {t('Every')} <span dir="ltr">{r.intervalDays}</span> {t('days')}
          </span>
        ) : (
          <span className="text-muted">{t('Not required')}</span>
        ),
    },
    { header: 'Status', cell: (r) => <Pill tone={STATUS[r.status].tone}>{t(STATUS[r.status].label)}</Pill> },
  ]

  const counts = status.data?.counts
  const action = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Add Tool')}
    </Button>
  ) : null

  return (
    <OpsPage icon="Wrench" title="Tools Management" subtitle="Manage tools and equipment inventory" action={action}>
      {creating ? <EquipmentFormModal open onClose={() => setCreating(false)} /> : null}
      {tools.isError ? (
        <Card className="p-6">
          <ErrorState description={tools.error?.message} onRetry={() => void tools.refetch()} />
        </Card>
      ) : (
        <>
          {counts ? (
            <StatRow
              stats={[
                { label: 'Tools', value: counts.total, caption: 'In the register', highlight: true },
                { label: 'In Service', value: counts.inUse, caption: 'Available to the workshop', tone: 'info' },
                { label: 'Out of Service', value: counts.out_of_service, caption: 'Not to be used', tone: 'warning' },
                { label: 'Retired', value: counts.retired, caption: 'Kept on record' },
              ]}
            />
          ) : null}
          <SourceNote>
            {t('The same register Equipment Calibration keeps: a tool added here appears there, and a tool with a calibration interval is tracked there.')}{' '}
            <Link to="/equipment-calibration" className="font-semibold text-salis-blue underline">
              {t('Open Equipment Calibration')}
            </Link>
          </SourceNote>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              aria-label={t('Tool type')}
              className="h-9 rounded-lg border border-border bg-surface px-3 text-[13px] text-body"
            >
              <option value="">{t('All Tool Types')}</option>
              {CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {t(o.label)}
                </option>
              ))}
            </select>
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Asset tag, name, serial or location')}
              aria-label={t('Search tools')}
              inputSize="sm"
              className="max-w-xs"
            />
          </div>
          <DataTable
            caption="Available tools"
            columns={columns}
            rows={rows}
            loading={tools.isLoading}
            rowKey={(r, i) => rowId(r) ?? `${r.code}-${i}`}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.name} trailing={<Pill tone={STATUS[r.status].tone}>{t(STATUS[r.status].label)}</Pill>} />
                <MobileCardRow label={t('Asset Tag')} value={r.code} />
                <MobileCardRow label={t('Type')} value={t(CATEGORY_LABEL[r.category] ?? r.category)} />
              </>
            )}
            empty={
              <EmptyState
                icon="Wrench"
                title={t((tools.data ?? []).length === 0 ? 'No tools found' : 'No tools match the filter')}
                description={(tools.data ?? []).length === 0 ? t('Add your first tool to get started') : undefined}
              />
            }
          />
          <NotRecorded>{t('How often each tool is used, favourites and check-outs are not recorded, so they are not shown.')}</NotRecorded>
        </>
      )}
    </OpsPage>
  )
}
