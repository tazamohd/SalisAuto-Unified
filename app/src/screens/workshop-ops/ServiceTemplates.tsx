import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { isLive, type RepositoryError } from '@/data/repository'
import { useCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { fromHalalas } from '@/screens/finance/money'
import { fetchCannedJobLines, type CannedJobLineRow } from '@/screens/workshop/canned-job-api'
import { AbsentNote, KpiGrid, OpsPage, Section, ServerTotalsNote } from './OpsKit'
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

export function ServiceTemplates() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const summary = useServiceTemplateSummary()
  const templates = useCollection('cannedJobs')
  const [viewing, setViewing] = useState<Template | null>(null)
  const mayEdit = can('estimates', 'c') || can('estimates', 'e')

  const rows = (templates.data ?? []) as readonly Template[]
  const name = (row: Template) => (rtl && row.nameAr ? row.nameAr : row.name)

  const kpis = summary.data
    ? [
        { label: t('Templates'), value: String(summary.data.templates), icon: 'ClipboardList' },
        { label: t('Active'), value: String(summary.data.active), icon: 'CheckCircle' },
        { label: t('Retired'), value: String(summary.data.inactive), icon: 'Archive' },
        { label: t('Categories'), value: String(summary.data.byCategory.length), icon: 'Tag' },
      ]
    : []

  const activeBadge = (row: Template) =>
    row.active ? (
      <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Active')}</Badge>
    ) : (
      <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Retired')}</Badge>
    )

  const columns: Column<Template>[] = [
    { header: 'Template', cell: (row) => <span className="font-medium text-heading">{name(row)}</span> },
    { header: 'Category', cell: (row) => row.category ?? <span className="text-muted">{t('Uncategorised')}</span> },
    { header: 'Lines', cell: (row) => String(row.lineCount), className: 'text-end' },
    { header: 'List Price', cell: (row) => <Money sar={fromHalalas(row.priceHalalas)} /> },
    { header: 'Status', cell: activeBadge },
  ]

  return (
    <OpsPage
      icon="ClipboardList"
      title={t('Service Templates')}
      subtitle={t('Reusable job definitions with standard parts and labour')}
      action={
        mayEdit ? (
          <Link to="/canned-jobs" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-salis-blue px-3 text-[13px] font-semibold text-white no-underline">
            <Icon name="Pencil" size={14} />
            {t('Edit in Canned Jobs')}
          </Link>
        ) : null
      }
    >
      <AbsentNote>
        {t('Service templates are the canned-job catalogue: the same packages an advisor copies onto an estimate. How often each is used is not recorded.')}
      </AbsentNote>
      {opsApi === null ? <ServerTotalsNote endpoint="workshop/service-templates/summary" /> : null}
      <KpiGrid kpis={kpis} />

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
    </OpsPage>
  )
}
