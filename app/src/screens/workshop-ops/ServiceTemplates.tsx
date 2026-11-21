import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip } from '@/components/ui/StatusChip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { isLive, type RepositoryError } from '@/data/repository'
import { useCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { fromHalalas } from '@/screens/finance/money'
import { fetchCannedJobLines, type CannedJobLineRow } from '@/screens/workshop/canned-job-api'
import { AbsentNote, Section, ServerTotalsNote } from './OpsKit'
import { opsApi } from './ops-api'
import { useServiceTemplateSummary } from './useWorkshopOps'

/** Service Templates (BLK-013 wave 2 · pack AC). Was a zero-stat kit asking
 *  for a collection of reusable service templates.
 *
 *  That collection already existed: a canned job (`cannedJobs`) IS a reusable,
 *  priced service package — standard parts and labour lines an advisor copies
 *  onto an estimate. A second templates table would be two answers to one
 *  question that drift the first time either is edited. So this screen reads
 *  the canned-job catalogue, its lines through `GET /canned-jobs/:id/lines`,
 *  and its whole-catalogue totals from `GET /workshop/service-templates/summary`.
 *  Editing stays on the Canned Jobs screen, the one place that reprices a
 *  package when its lines change.
 *
 *  Honestly absent: how often a template is used. A line copied onto an
 *  estimate carries no reference back to the package it came from. */
type Template = RowOf<'cannedJobs'>

function TemplateLines({ id }: { id: string }) {
  const { t, rtl } = usePreferences()
  const lines = useQuery<{ rows: CannedJobLineRow[] }, RepositoryError>({
    queryKey: ['canned-job-lines', id],
    queryFn: () => fetchCannedJobLines(id),
    enabled: isLive,
  })
  if (!isLive) return <AbsentNote>{t('Line items are read from the API; this build has none.')}</AbsentNote>
  if (lines.isLoading) return <Loading inline />
  if (lines.isError) return <ErrorState description={lines.error?.message} onRetry={() => void lines.refetch()} />
  const rows = lines.data?.rows ?? []
  if (rows.length === 0) return <p className="m-0 text-[13px] text-muted">{t('No lines on this template')}</p>
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[13px]">
      {rows.map((line) => (
        <li key={line.id} className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate text-heading">
            {rtl && line.descriptionAr ? line.descriptionAr : line.description}
            <span className="text-muted">{` · ${t(line.kind === 'labour' ? 'Labour' : 'Part')} × ${line.qty}`}</span>
          </span>
          <Money sar={fromHalalas(line.unitPriceHalalas)} className="text-xs text-body" />
        </li>
      ))}
    </ul>
  )
}

/** A secondary button drawn as a link: raised, line border, ink text. */
const LINK_BUTTON =
  'inline-flex h-11 items-center gap-2 rounded border border-border bg-card px-4 text-sm font-semibold text-body no-underline ' +
  'transition-colors duration-200 hover:border-salis-blue hover:no-underline ' +
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

export function ServiceTemplates() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  /* The phone keeps the catalogue under the shell's app bar with the compact
   *  header; the cross-links fold into the header row and the table collapses
   *  through its mobileCard. The board's own mobile variant is an editor with
   *  Add/Save actions — this screen is the read half by design (editing lives
   *  in Canned Jobs), so the phone shows the read half too. */
  const isMobile = useIsMobile()
  const summary = useServiceTemplateSummary()
  const templates = useCollection('cannedJobs')
  const [viewing, setViewing] = useState<Template | null>(null)
  const mayEdit = can('estimates', 'c') || can('estimates', 'e')

  const rows = (templates.data ?? []) as readonly Template[]
  const name = (row: Template) => (rtl && row.nameAr ? row.nameAr : row.name)

  const kpis = summary.data
    ? [
        { label: t('Templates'), labelEn: 'Templates', value: String(summary.data.templates), icon: 'ClipboardList' },
        { label: t('Active'), labelEn: 'Active', value: String(summary.data.active), icon: 'CheckCircle' },
        { label: t('Retired'), labelEn: 'Retired', value: String(summary.data.inactive), icon: 'Archive' },
        { label: t('Categories'), labelEn: 'Categories', value: String(summary.data.byCategory.length), icon: 'Tag' },
      ]
    : []

  const activeBadge = (row: Template) =>
    row.active ? (
      <StatusChip tone="progress">{t('Active')}</StatusChip>
    ) : (
      <StatusChip tone="neutral">{t('Retired')}</StatusChip>
    )

  const columns: Column<Template>[] = [
    { header: 'Template', cell: (row) => <span className="font-medium text-heading">{name(row)}</span> },
    { header: 'Category', cell: (row) => row.category ?? <span className="text-muted">{t('Uncategorised')}</span> },
    { header: 'Lines', cell: (row) => String(row.lineCount), className: 'text-end' },
    { header: 'List Price', cell: (row) => <Money sar={fromHalalas(row.priceHalalas)} /> },
    { header: 'Status', cell: activeBadge },
  ]

  const crossLinks = (
    <>
      <Link to="/technician-kb" className={LINK_BUTTON}>
        <Icon name="BookOpen" size={16} />
        {t('Repair guides')}
      </Link>
      {mayEdit ? (
        <Link to="/canned-jobs" className={LINK_BUTTON}>
          <Icon name="Pencil" size={16} />
          {t('Edit in Canned Jobs')}
        </Link>
      ) : null}
    </>
  )

  return (
    <div className={`flex flex-col ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {/* InspectionTemplates.dc.html: templates with a link across to the
          repair guides. This screen reads; editing happens in Canned Jobs,
          whose Save is the orange action, so none is drawn here. */}
      {isMobile ? (
        <MobilePageHeader icon="ClipboardList" title={t('Service Templates')} subtitle={t('Reusable job definitions with standard parts and labour')} actions={crossLinks} />
      ) : (
        <PageHeader
          title="Service Templates"
          titleEn="Service Templates"
          breadcrumb={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Service Templates' }]}
          subtitle="Reusable job definitions with standard parts and labour"
          secondaryActions={crossLinks}
        />
      )}
      <AbsentNote>
        {t('Service templates are the canned-job catalogue: the same packages an advisor copies onto an estimate. How often each is used is not recorded.')}
      </AbsentNote>
      {opsApi === null ? <ServerTotalsNote endpoint="workshop/service-templates/summary" /> : null}
      {kpis.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((kpi) => (
            <KpiCard key={kpi.label} {...kpi} />
          ))}
        </div>
      ) : null}

      <Section title={t('Template Catalogue')}>
        {templates.isError ? (
          <ErrorState description={templates.error?.message} onRetry={() => void templates.refetch()} />
        ) : (
          <DataTable
            caption="Service templates"
            columns={columns}
            rows={rows}
            loading={templates.isLoading}
            rowKey={(row, index) => row._id ?? `${row.name}-${index}`}
            onRowClick={setViewing}
            empty={
              <EmptyState
                icon="ClipboardList"
                title={t('No service templates yet')}
                description={t('Create a canned job to define a reusable service.')}
              />
            }
            mobileCard={(row) => (
              <>
                <MobileCardHeader title={name(row)} trailing={activeBadge(row)} />
                <MobileCardRow label={t('Lines')} value={String(row.lineCount)} />
                <MobileCardRow label={t('List Price')} value={<Money sar={fromHalalas(row.priceHalalas)} />} />
              </>
            )}
          />
        )}
      </Section>

      <Modal open={viewing !== null} onClose={() => setViewing(null)} title="Template Lines" icon="ClipboardList" variant="data">
        {viewing?._id ? (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-[13px] font-semibold text-heading">{name(viewing)}</p>
            {viewing.description ? <p className="m-0 text-[13px] text-muted">{viewing.description}</p> : null}
            <TemplateLines id={viewing._id} />
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
