// Design: project/workshop-flow/RepairGuide.dc.html
// Design (phone): project/workshop-flow/RepairGuide.Mobile.dc.html
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { useCollection, type RowOf } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Repair guide (`AR-Repair-Guide`, `/ar-repair-guide`) — the RepairGuide
 *  artboard: one guide in full beside the library it was picked from.
 *
 *  Everything on it is a real `kbProcedures` row — the same collection the
 *  technician knowledge base reads: the title in both languages, the vehicle
 *  fit, the standard time, the step count, the torque specification and the
 *  procedure code. The library is that collection, searchable, with the guide
 *  in view marked current.
 *
 *  What the artboard draws and no data serves, so it is not drawn: the step
 *  texts and their tick-off (the seed holds the step count, not the steps — the
 *  document store is not connected), the caution banner (no warning text is
 *  stored), the per-fastener torque values and tools list, and "used now by
 *  <technician> on <job>". The AR headset overlay this screen's name suggests
 *  is an external dependency and is not part of it.
 *
 *  The guide in view is the `?guide=` code, falling back to the first match. */

type Guide = RowOf<'kbProcedures'> & { _id?: string }

export function RepairGuide() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const guides = useCollection('kbProcedures')
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')

  const rows = (guides.data ?? []) as readonly Guide[]
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((guide) =>
      [guide.title, guide.ar, guide.id, guide.make, guide.cat].some((field) => String(field ?? '').toLowerCase().includes(needle)),
    )
  }, [rows, query])

  const requested = params.get('guide')
  const current = rows.find((guide) => guide.id === requested) ?? matches[0] ?? rows[0] ?? null
  const nameOf = (guide: Guide) => (rtl && guide.ar ? guide.ar : guide.title)

  const library = (
    <Card className="flex flex-col gap-3 px-5 py-4">
      <h2 className="m-0 text-base font-bold text-heading">
        {t('Library')}
        <span className="ms-2 text-xs font-normal text-muted">
          <span dir="ltr" className="font-mono">{rows.length}</span> {t('guides')}
        </span>
      </h2>
      <Input
        icon={<Icon name="Search" size={17} />}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t('Search by procedure, code, or vehicle...')}
        aria-label={t('Search')}
        inputSize="md"
      />
      {matches.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No guides match')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {matches.map((guide) => {
            const on = current?.id === guide.id
            return (
              <li key={guide._id ?? guide.id}>
                <button
                  type="button"
                  aria-current={on ? 'true' : undefined}
                  onClick={() => setParams({ guide: guide.id }, { replace: true })}
                  className={cn(
                    'flex min-h-[52px] w-full flex-col justify-center rounded-lg border px-3 py-2 text-start',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                    on ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border-border bg-card text-heading',
                  )}
                >
                  <span className="text-sm font-semibold">{nameOf(guide)}</span>
                  <span className="text-xs opacity-85">{t(guide.make)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )

  const view = current ? (
    <>
      <Card className="flex flex-col gap-3 px-5 py-4">
        <h2 className="m-0 text-base font-bold text-heading">{t('Specs & tools')}</h2>
        <SpecRow label={t('Torque specification')} value={rtl ? current.ar_torque || current.torque : current.torque} />
        <SpecRow label={t('Standard time')} value={`${current.mins} ${t('min')}`} />
        <SpecRow label={t('Steps')} value={String(current.steps)} />
        <SpecRow label={t('Code')} value={current.id} />
      </Card>
      <Card tint="blue" className="flex items-start gap-2 p-4 text-sm text-blue-ink">
        <Icon name="Info" size={16} className="mt-0.5 flex-shrink-0" />
        {t('The full step-by-step body loads from the document store, which is not connected yet.')}
      </Card>
    </>
  ) : null

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader
        title={current ? nameOf(current) : 'Repair guide'}
        subtitle={current ? `${t(current.make)} · ${t(current.cat)}` : t('Procedures, torque specs and service bulletins')}
        compact={isMobile}
        breadcrumb={isMobile ? undefined : [{ label: 'Technician Knowledge Base', to: '/technician-kb' }, { label: 'Repair guide' }]}
        meta={current?.tsb ? [{ label: t('Bulletin'), value: <StatusChip tone="attention">TSB</StatusChip> }] : undefined}
      />
      {guides.isError ? (
        <Card>
          <ErrorState title={t("Couldn't load this")} description={guides.error?.message} onRetry={() => void guides.refetch()} />
        </Card>
      ) : guides.isLoading ? (
        <Card>
          <Loading label="Loading procedures..." />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="BookOpen"
            title={t('No repair guides yet')}
            description={t('Guides appear here once procedures are added to the technician knowledge base.')}
          />
        </Card>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">{view}</div>
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">{library}</div>
        </div>
      )}
    </div>
  )
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-2 border-t border-border text-sm first:border-t-0">
      <span className="text-body">{label}</span>
      <span dir="ltr" className="font-mono font-semibold text-heading">
        {value}
      </span>
    </div>
  )
}
