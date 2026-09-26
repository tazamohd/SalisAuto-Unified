import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { predictiveApi, type AssociationRuleRow, type SegmentItemRow } from '@/data/repository'
import { LiveOnlyNotice } from '@/screens/portals/purchase/insights'
import { MethodNote, Num, PredictivePage, SERVICE_LABELS, SettingsPanel, pct } from './predictive-kit'

/** Smart Parts Recommendations (BLK-013 wave 2, pack AJ; feature-map 058).
 *  Was a GapCard: no collection served it.
 *
 *  `GET /predictive/parts-associations` counts, over every live invoice (not
 *  a draft, not cancelled), which part SKUs appear together and which appear
 *  on invoices for each make/model and each job service. A rule is shown only
 *  at or above the organization's minimum support and confidence (D-204,
 *  D-205); unset, nothing is recommended. The counts behind every row are on
 *  the row. There is no model and no "accuracy": nothing records whether a
 *  recommendation was taken, so that tile of the original design is dropped. */
export function SmartPartsRecommendations() {
  const { t } = usePreferences()
  const [sku, setSku] = useState('')
  const associations = useQuery({
    queryKey: ['predictive', 'parts-associations', sku],
    queryFn: () => predictiveApi!.partsAssociations({ sku: sku.trim() || undefined }),
    enabled: predictiveApi !== null,
  })

  const page = (children: ReactNode) => (
    <PredictivePage icon="Lightbulb" title="Smart Parts Recommendations" subtitle="Parts that go together, from past invoices">
      {children}
    </PredictivePage>
  )
  if (predictiveApi === null) return page(<LiveOnlyNotice endpoint="predictive/parts-associations" />)
  if (associations.isError) {
    return page(<ErrorState description={associations.error?.message} onRetry={() => void associations.refetch()} />)
  }
  const data = associations.data

  const ruleColumns: Column<AssociationRuleRow>[] = [
    { header: 'When an invoice has', cell: (r) => <PartCell sku={r.antecedent} name={r.antecedentName} /> },
    { header: 'It also had', cell: (r) => <PartCell sku={r.consequent} name={r.consequentName} /> },
    { header: 'Invoices with both', cell: (r) => <Num>{r.support}</Num> },
    { header: 'Invoices with the first', cell: (r) => <Num>{r.antecedentCount}</Num> },
    { header: 'Confidence', cell: (r) => <Num>{pct(r.confidenceBps)}</Num> },
  ]
  const segmentColumns = (segmentHeader: string, label: (s: string) => string): Column<SegmentItemRow>[] => [
    { header: segmentHeader, cell: (r) => label(r.segment) },
    { header: 'Part', cell: (r) => <PartCell sku={r.item} name={r.itemName} /> },
    { header: 'Invoices with the part', cell: (r) => <Num>{r.support}</Num> },
    { header: 'Invoices in the group', cell: (r) => <Num>{r.segmentBaskets}</Num> },
    { header: 'Share', cell: (r) => <Num>{pct(r.confidenceBps)}</Num> },
  ]
  const segmentCard = (r: SegmentItemRow, label: (s: string) => string) => (
    <>
      <MobileCardHeader title={r.itemName} />
      <MobileCardRow label={t('Group')}>{label(r.segment)}</MobileCardRow>
      <MobileCardRow label={t('Invoices')}>
        {r.support} / {r.segmentBaskets} ({pct(r.confidenceBps)})
      </MobileCardRow>
    </>
  )

  return page(
    <>
      <MethodNote>
        {t('Association rules over past invoices (not drafts, not cancelled): support is the number of invoices carrying both parts, confidence is support divided by the invoices carrying the first. A rule is listed only at or above the configured minimum support and confidence. Labour and fee lines are not parts.')}
      </MethodNote>

      {data ? (
        <SettingsPanel
          title="Recommendation thresholds"
          refresh={['predictive']}
          specs={[
            { setting: data.settings.minSupport, label: 'Minimum support (invoices)', module: 'inventory', kind: 'number', min: 1, max: 1_000_000 },
            { setting: data.settings.minConfidence, label: 'Minimum confidence (basis points, 5000 = 50%)', module: 'inventory', kind: 'number', min: 0, max: 10_000 },
          ]}
        />
      ) : null}

      {data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <KpiCard label={t('Invoices read')} value={String(data.baskets)} icon="FileText" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Part pairings')} value={data.totals ? String(data.totals.rules) : '—'} icon="Lightbulb" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Make/model patterns')} value={data.totals ? String(data.totals.byMakeModel) : '—'} icon="Car" bg="var(--tint-neutral)" fg="var(--text-muted)" />
          <KpiCard label={t('Service patterns')} value={data.totals ? String(data.totals.byService) : '—'} icon="Wrench" bg="var(--tint-neutral)" fg="var(--text-muted)" />
        </div>
      ) : null}

      {data && !data.configured ? (
        <EmptyState icon="Lightbulb" title={t('Nothing is recommended until both thresholds are configured')} />
      ) : (
        <Card className="p-4">
          <Tabs defaultTab="pairs">
            <TabList label="Recommendation views">
              <Tab id="pairs">{t('Parts that go together')}</Tab>
              <Tab id="make">{t('By make and model')}</Tab>
              <Tab id="service">{t('By service')}</Tab>
            </TabList>
            <TabPanel id="pairs" className="flex flex-col gap-3 pt-3">
              <Input
                type="search"
                value={sku}
                onChange={(event) => setSku(event.target.value)}
                placeholder={t('Filter by the first part’s SKU')}
                aria-label={t('Filter by the first part’s SKU')}
                dir="ltr"
                className="max-w-xs"
              />
              <DataTable
                caption="Part pairings"
                columns={ruleColumns}
                rows={data?.rules ?? []}
                loading={associations.isLoading}
                rowKey={(r) => `${r.antecedent}>${r.consequent}`}
                empty={<EmptyState icon="Lightbulb" title={t('No pairing meets the thresholds yet')} />}
                mobileCard={(r) => (
                  <>
                    <MobileCardHeader title={`${r.antecedentName} → ${r.consequentName}`} />
                    <MobileCardRow label={t('Invoices with both')}>{r.support}</MobileCardRow>
                    <MobileCardRow label={t('Confidence')}>{pct(r.confidenceBps)}</MobileCardRow>
                  </>
                )}
              />
            </TabPanel>
            <TabPanel id="make" className="pt-3">
              <DataTable
                caption="Parts by make and model"
                columns={segmentColumns('Make & model', (s) => s)}
                rows={data?.byMakeModel ?? []}
                loading={associations.isLoading}
                rowKey={(r) => `${r.segment}>${r.item}`}
                empty={<EmptyState icon="Car" title={t('No make/model pattern meets the thresholds yet')} />}
                mobileCard={(r) => segmentCard(r, (s) => s)}
              />
            </TabPanel>
            <TabPanel id="service" className="pt-3">
              <DataTable
                caption="Parts by service"
                columns={segmentColumns('Service', (s) => t(SERVICE_LABELS[s] ?? s))}
                rows={data?.byService ?? []}
                loading={associations.isLoading}
                rowKey={(r) => `${r.segment}>${r.item}`}
                empty={<EmptyState icon="Wrench" title={t('No service pattern meets the thresholds yet')} />}
                mobileCard={(r) => segmentCard(r, (s) => t(SERVICE_LABELS[s] ?? s))}
              />
            </TabPanel>
          </Tabs>
          {data?.truncated ? (
            <p className="mb-0 mt-3 text-[12.5px] text-muted">{t('Only the first 200 rows of each view are listed; the counts above are complete.')}</p>
          ) : null}
        </Card>
      )}
    </>,
  )
}

function PartCell({ sku, name }: { sku: string; name: string }) {
  return (
    <span className="flex flex-col gap-0.5">
      <span>{name}</span>
      <span dir="ltr" className="font-mono text-[11.5px] text-muted">
        {sku}
      </span>
    </span>
  )
}
