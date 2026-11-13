import { useMemo, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip } from '@/components/ui/StatusChip'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, type RowOf } from '@/data/useCollection'

type Procedure = RowOf<'kbProcedures'> & { _id?: string }

const CATEGORY_ICON: Record<string, string> = {
  Brakes: 'Disc3',
  Engine: 'Cog',
  HVAC: 'Wind',
  Electrical: 'Zap',
  Drivetrain: 'Settings2',
  'EV / Hybrid': 'BatteryCharging',
}

/** The technician knowledge base — procedures, torque specs and service
 *  bulletins, searchable and filterable by system.
 *
 *  Everything on it is real `kbProcedures` data: the title, the category, the
 *  torque spec, the step count and the view count all come from the row. A card
 *  opens a modal that shows the full procedure rather than routing to a detail
 *  screen that does not exist — the data to render it is already loaded. */
export function TechnicianKB() {
  const { t, rtl } = usePreferences()
  const procedures = useCollection('kbProcedures')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [open, setOpen] = useState<Procedure | null>(null)

  const rows = (procedures.data ?? []) as readonly Procedure[]

  const categories = useMemo(() => ['All', ...new Set(rows.map((p) => p.cat).filter(Boolean))], [rows])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((p) => {
      if (category !== 'All' && p.cat !== category) return false
      if (!needle) return true
      return [p.title, p.ar, p.id, p.make, p.cat]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(needle))
    })
  }, [rows, query, category])

  const stats = useMemo(
    () => [
      { n: String(rows.length), label: t('Procedures'), en: 'Procedures', icon: 'BookOpen' },
      { n: String(rows.filter((p) => p.tsb).length), label: t('Service bulletins'), en: 'Service bulletins', icon: 'AlertTriangle' },
      { n: String(new Set(rows.map((p) => p.cat).filter(Boolean)).size), label: t('Systems'), en: 'Systems', icon: 'Layers' },
      {
        n: rows.reduce((sum, p) => sum + (p.views ?? 0), 0).toLocaleString('en-US'),
        label: t('Total views'),
        en: 'Total views',
        icon: 'Eye',
      },
    ],
    [rows, t]
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Technician Knowledge Base"
        titleEn="Technician Knowledge Base"
        breadcrumb={[{ label: 'Service Templates', to: '/service-templates' }, { label: 'Repair guides' }]}
        subtitle="Procedures, torque specs and service bulletins"
      />

      <label className="block">
        <span className="sr-only">{t('Search by procedure, code, or vehicle...')}</span>
        <Input
          icon={<Icon name="Search" size={17} />}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search by procedure, code, or vehicle...')}
          inputSize="md"
        />
      </label>

      <ChipGroup label={t('Category')}>
        {categories.map((cat) => (
          <Chip key={cat} label={t(cat)} selected={category === cat} onToggle={() => setCategory(cat)} />
        ))}
      </ChipGroup>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {stats.map((s) => (
          <KpiCard key={s.label} label={s.label} labelEn={s.en} value={s.n} icon={s.icon} />
        ))}
      </div>

      {procedures.isError ? (
        <ErrorState
          title={t("Couldn't load this")}
          description={procedures.error?.message}
          onRetry={() => void procedures.refetch()}
        />
      ) : procedures.isLoading ? (
        <Card className="p-6">
          <Loading label="Loading procedures..." />
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon="SearchX"
            title={t('Nothing matches')}
            description={t('Try a shorter term, a different category, or search by vehicle.')}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery('')
                  setCategory('All')
                }}
              >
                {t('Clear filters')}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
          {filtered.map((p) => (
            <button
              key={p._id ?? p.id}
              type="button"
              onClick={() => setOpen(p)}
              className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 text-start transition-colors duration-200 hover:border-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue motion-reduce:transition-none"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md bg-blue-tint text-blue-ink">
                  <Icon name={CATEGORY_ICON[p.cat] ?? 'Wrench'} size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-muted" dir="ltr">
                      {p.id}
                    </span>
                    {p.tsb ? (
                      <StatusChip tone="attention">TSB</StatusChip>
                    ) : null}
                  </div>
                  <p className="m-0 text-sm font-semibold leading-5 text-heading">
                    {rtl ? p.ar || p.title : p.title}
                  </p>
                  <p className="m-0 mt-0.5 truncate text-xs text-muted">{t(p.make)}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <StatusChip tone="neutral">{t(p.cat)}</StatusChip>
                <StatusChip tone="neutral" icon={<Icon name="Clock" size={12} />}>
                  <span dir="ltr" className="font-mono">{p.mins}</span> {t('min')}
                </StatusChip>
                <StatusChip tone="neutral" icon={<Icon name="ListOrdered" size={12} />}>
                  <span dir="ltr" className="font-mono">{p.steps}</span> {t('steps')}
                </StatusChip>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted" dir="ltr">
                  <Icon name="Eye" size={12} />
                  {(p.views ?? 0).toLocaleString('en-US')}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-link">
                  {t('Open')}
                  <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={12} />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open ? (rtl ? open.ar || open.title : open.title) : ''}
        icon={open ? CATEGORY_ICON[open.cat] ?? 'Wrench' : 'Wrench'}
        variant="data"
        meta={open ? <span className="font-mono text-[12px] text-muted" dir="ltr">{open.id}</span> : undefined}
      >
        {open ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-1.5">
              <StatusChip tone="neutral">{t(open.cat)}</StatusChip>
              {open.tsb ? <StatusChip tone="attention">TSB</StatusChip> : null}
              <span className="text-xs text-muted">{t(open.make)}</span>
            </div>
            <div className="rounded-lg border border-blue-tint-border bg-blue-tint p-3">
              <p className="m-0 text-[13px] font-semibold text-blue-ink">{t('Torque specification')}</p>
              <p className="m-0 mt-1 font-mono text-sm font-semibold leading-6 text-heading" dir="ltr">
                {rtl ? open.ar_torque || open.torque : open.torque}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5 max-[420px]:grid-cols-1">
              {[
                { label: t('Duration'), value: `${open.mins} ${t('min')}`, icon: 'Clock' },
                { label: t('Steps'), value: String(open.steps), icon: 'ListOrdered' },
                { label: t('Views'), value: (open.views ?? 0).toLocaleString('en-US'), icon: 'Eye' },
              ].map((cell) => (
                <div key={cell.label} className="rounded-lg bg-chip p-3 text-center">
                  <Icon name={cell.icon} size={16} className="mx-auto text-blue-ink" />
                  <p className="m-0 mt-1 font-mono text-sm font-semibold text-heading" dir="ltr">{cell.value}</p>
                  <p className="m-0 text-xs text-muted">{cell.label}</p>
                </div>
              ))}
            </div>
            {/* The seed carries the step count and torque spec, but not the
                per-step body — that is a document store the KB does not expose
                yet, so it is named honestly rather than faked. */}
            <p className="m-0 rounded-lg bg-chip p-3 text-[13px] leading-relaxed text-muted">
              {t('The full step-by-step body loads from the document store, which is not connected yet.')}
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
