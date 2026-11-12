import { useState } from 'react'
import type { InsurerNetworkWorkshop } from '@contract'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { insurerApi } from '@/data/repository/apis-partner-insurer'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { LoadGate, NoteDialog, useAct, useInsurerGrants, useInsurerLoad } from './shared'

/** The workshop network, `/partner/insurer/network` (INSNetwork).
 *
 *  The workshops linked to this insurer and what the insurer has actually
 *  seen of them: the claims received, the mean estimate and the mean repair
 *  time. There is no rating column. Nothing in the system records one, and a
 *  number nobody measured is not shown. Linking and unlinking are the
 *  foundation's, on the partner overview; this screen watches a workshop
 *  closely with a note, which only this insurer sees. */

const LINK_TONE: Record<InsurerNetworkWorkshop['linkStatus'], StatusTone> = {
  active: 'done',
  pending_partner: 'attention',
  pending_workshop: 'progress',
  declined: 'neutral',
  revoked: 'neutral',
}

export function InsurerNetwork() {
  const { t, language } = usePreferences()
  const act = useAct()
  const grants = useInsurerGrants()
  const loader = useInsurerLoad((api) => api.network())
  const [target, setTarget] = useState<InsurerNetworkWorkshop | null>(null)
  const api = insurerApi

  const linkLabel: Record<InsurerNetworkWorkshop['linkStatus'], string> = {
    active: t('Linked'),
    pending_partner: t('Waiting for your answer'),
    pending_workshop: t('Waiting for the workshop'),
    declined: t('Declined'),
    revoked: t('Ended'),
  }

  async function run(work: () => Promise<unknown>, done: string): Promise<boolean> {
    const ok = await act(work, done)
    if (ok) await loader.reload()
    return ok
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('Workshop network')} titleEn="Workshop network" subtitle={t('The workshops linked to your company.')} />
      <LoadGate loader={loader}>
        {(network) => {
          const watchCell = (w: InsurerNetworkWorkshop) =>
            grants.has('e') && w.linkStatus === 'active' && api ? (
              w.watched ? (
                <Button size="sm" variant="outline" onClick={() => void run(() => api.watch(w.workshopOrgId, { watched: false }), t('Workshop released'))}>
                  {t('Stop watching')}
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setTarget(w)}>
                  {t('Watch closely')}
                </Button>
              )
            ) : null
          const columns: Column<InsurerNetworkWorkshop>[] = [
            {
              header: 'Workshop',
              cell: (w) => (
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold text-heading">{w.workshopName}</span>
                  {w.watched ? (
                    <span className="text-xs text-orange-ink">
                      {t('Watched')}
                      {w.watchNote ? ` · ${w.watchNote}` : ''}
                    </span>
                  ) : null}
                </span>
              ),
            },
            { header: 'Link', cell: (w) => <StatusChip tone={LINK_TONE[w.linkStatus]}>{linkLabel[w.linkStatus]}</StatusChip> },
            { header: 'Claims', cell: (w) => w.claimCount, align: 'end' },
            {
              header: 'Average estimate',
              cell: (w) => (w.averageEstimateHalalas === null ? <span className="text-muted">-</span> : <Money halalas={w.averageEstimateHalalas} />),
            },
            {
              header: 'Average repair time',
              cell: (w) => (w.averageRepairDays === null ? <span className="text-muted">-</span> : `${w.averageRepairDays} ${t('days')}`),
            },
            { header: 'Since', cell: (w) => formatDate(w.since, language) },
            { header: 'Action', cell: watchCell },
          ]
          return (
            <>
              <section aria-label={t('Summary')} className="grid grid-cols-3 gap-4">
                <KpiCard label={t('Linked workshops')} labelEn="Linked workshops" value={network.counts.active} icon="Building2" />
                <KpiCard label={t('Invitations open')} labelEn="Invitations open" value={network.counts.invited} icon="Mail" />
                <KpiCard
                  label={t('Watched')}
                  labelEn="Watched"
                  value={network.counts.watched}
                  tone={network.counts.watched > 0 ? 'attention' : 'default'}
                  icon="Eye"
                />
              </section>
              <DataTable
                caption="Workshops"
                columns={columns}
                rows={network.workshops}
                rowKey={(w) => w.linkId}
                mobileCard={(w) => (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-heading">{w.workshopName}</span>
                      <StatusChip tone={LINK_TONE[w.linkStatus]}>{linkLabel[w.linkStatus]}</StatusChip>
                    </div>
                    <span className="text-xs text-muted">
                      {w.claimCount} {t('claims')}
                      {w.averageRepairDays === null ? '' : ` · ${w.averageRepairDays} ${t('days')}`}
                    </span>
                    {watchCell(w)}
                  </div>
                )}
                emptyState={{
                  title: 'No linked workshops yet',
                  description: 'Ask a workshop to link from the overview, or wait for one to invite you.',
                }}
              />
            </>
          )
        }}
      </LoadGate>
      <NoteDialog
        open={target !== null}
        onClose={() => setTarget(null)}
        title="Watch this workshop closely"
        label="Why?"
        hint="Optional. Only your company sees this note."
        required={false}
        submitLabel="Watch"
        onSubmit={(note) =>
          target && api
            ? run(() => api.watch(target.workshopOrgId, note ? { watched: true, note } : { watched: true }), t('Workshop watched'))
            : Promise.resolve(false)
        }
      />
    </div>
  )
}
