import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobileFilterPills, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useCollection, type RowOf } from '@/data/useCollection'

/** Repair Guides (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  on the belief that "there is no repair-guide collection in Repository or
 *  API_REGISTRY.json" — by the time this was written, `kbProcedures` had
 *  already landed for exactly this content and is real: the same collection
 *  `TechnicianKB.tsx` (`/technician-kb`) already lists with title, category,
 *  torque spec, step count and view count, just reached from the technician
 *  portal shell instead of the main app shell. The per-step procedure body
 *  is not modeled anywhere — `TechnicianKB.tsx` already says so — so this
 *  screen carries the same honest note rather than inventing steps. */

type Procedure = RowOf<'kbProcedures'> & { _id?: string }

export function TechnicianPortalGuides() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const procedures = useCollection('kbProcedures')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [open, setOpen] = useState<Procedure | null>(null)

  const rows = (procedures.data ?? []) as readonly Procedure[]

  /* The categories the library actually holds, with how many procedures are
   * in each. A phone has no room for a search box the technician has to type
   * a category into with gloves on, so the same narrowing is one tap on the
   * design's pill rail. */
  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of rows) if (p.cat) counts.set(p.cat, (counts.get(p.cat) ?? 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1])
  }, [rows])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const byCategory = category === 'all' ? rows : rows.filter((p) => p.cat === category)
    if (!needle) return byCategory
    return byCategory.filter((p) =>
      [p.title, p.ar, p.id, p.make, p.cat].filter(Boolean).some((field) => String(field).toLowerCase().includes(needle)),
    )
  }, [rows, query, category])

  const columns: Column<Procedure>[] = [
    { header: t('Procedure'), cell: (p) => (rtl ? p.ar || p.title : p.title) },
    { header: t('Category'), cell: (p) => t(p.cat) },
    { header: t('Vehicle'), cell: (p) => p.make },
    { header: t('Duration'), cell: (p) => `${p.mins} ${t('min')}` },
    { header: t('Steps'), cell: (p) => p.steps },
  ]

  return (
    <div
      className={
        'flex animate-fade-up flex-col motion-reduce:animate-none ' + (isMobile ? 'gap-4' : 'gap-6')
      }
    >
      {isMobile ? (
        <MobilePageHeader icon="BookMarked" title={t('Repair Guides')} subtitle={t('Step-by-step repair procedures')} />
      ) : (
        <PageHeader title={t('Repair Guides')} titleEn="Repair Guides" subtitle={t('Step-by-step repair procedures')} />
      )}

      <label className="block">
        <span className="sr-only">{t('Search by procedure, code, or vehicle...')}</span>
        <Input
          icon={<Icon name="Search" size={17} />}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search by procedure, code, or vehicle...')}
          inputSize={isMobile ? 'lg' : 'md'}
        />
      </label>

      {isMobile && categories.length > 1 ? (
        <MobileFilterPills
          label="Filter by category"
          active={category}
          onPick={setCategory}
          pills={[
            { id: 'all', label: 'All', count: rows.length },
            ...categories.map(([cat, count]) => ({ id: cat, label: cat, count })),
          ]}
        />
      ) : null}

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
      ) : (
        <DataTable
          caption="Repair guides"
          columns={columns}
          rows={filtered}
          rowKey={(p) => p._id ?? p.id}
          onRowClick={(p) => setOpen(p)}
          empty={
            <EmptyState
              icon="BookMarked"
              title={t('No repair guides match')}
              description={t('Try a shorter term or a different vehicle.')}
            />
          }
          mobileCard={(p) => (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-heading">{rtl ? p.ar || p.title : p.title}</p>
                {p.tsb ? (
                  <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">TSB</Badge>
                ) : null}
              </div>
              <p className="text-[11px] text-muted">{t(p.make)}</p>
              <p className="mt-1 text-[11px] text-muted">
                {t(p.cat)} · {p.mins} {t('min')} · {p.steps} {t('steps')}
              </p>
            </>
          )}
        />
      )}

      <Modal
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open ? (rtl ? open.ar || open.title : open.title) : ''}
        icon="BookMarked"
        variant="data"
        meta={open ? <span className="font-mono text-[12px] text-muted" dir="ltr">{open.id}</span> : undefined}
      >
        {open ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-1.5">
              <Badge background="rgba(11,179,255,.12)" color="var(--salis-bright-ink)">{t(open.cat)}</Badge>
              {open.tsb ? (
                <Badge background="rgba(249,115,22,.13)" color="var(--salis-orange-ink)">TSB</Badge>
              ) : null}
              <span className="text-[12px] text-muted">{t(open.make)}</span>
            </div>
            <div className="rounded-lg border-s-2 border-salis-blue bg-salis-blue/[.05] p-3">
              <p className="font-action text-[10px] font-bold uppercase tracking-wide text-salis-blue">
                {t('Torque specification')}
              </p>
              <p className="mt-1 font-mono text-[12px] leading-relaxed text-body">
                {rtl ? open.ar_torque || open.torque : open.torque}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5 max-[420px]:grid-cols-1">
              {[
                { label: t('Duration'), value: `${open.mins} ${t('min')}`, icon: 'Clock' },
                { label: t('Steps'), value: String(open.steps), icon: 'ListOrdered' },
                { label: t('Views'), value: (open.views ?? 0).toLocaleString('en-US'), icon: 'Eye' },
              ].map((cell) => (
                <div key={cell.label} className="rounded-lg bg-inset p-3 text-center">
                  <Icon name={cell.icon} size={15} className="mx-auto text-salis-blue" />
                  <p className="mt-1 text-sm font-bold text-heading">{cell.value}</p>
                  <p className="text-[10px] text-muted">{cell.label}</p>
                </div>
              ))}
            </div>
            <p className="rounded-lg bg-inset p-3 text-[12px] leading-relaxed text-muted">
              {t('The full step-by-step body loads from the document store, which is not connected yet.')}
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
