import { useState } from 'react'
import { CountBars } from '@/components/ui/Charts'
import { PageHeader } from '@/components/ui/PageHeader'
import type { CrAnalytics as CrAnalyticsData, CrFunnelRow, CrFunnelStep } from '@/data/repository/rows-control-room'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCrAnalytics, useHealthGroupActions } from './data'
import { CrBoardTabs, CrReadState } from './HealthGroupParts'
import { CrActionRow, CrPanel, useUndoToast, type CrActionRowProps } from './parts'
import { fill, useCrHealthText } from './text'

type AnalyticsTab = 'onboarding' | 'features' | 'retention'
const TABS: readonly AnalyticsTab[] = ['onboarding', 'features', 'retention']

/** The steps the side panel's bars show: the start, the first real work, the
 *  first invoice, and the subscription. */
const PATH: readonly CrFunnelStep[] = ['signed_up', 'first_job_card', 'first_invoice', 'subscribed']

/** The step with the largest drop from the one before it, or null when no
 *  step loses anyone. */
function stallStep(funnel: readonly CrFunnelRow[]): CrFunnelStep | null {
  let worst: { step: CrFunnelStep; drop: number } | null = null
  for (let index = 1; index < funnel.length; index += 1) {
    const drop = funnel[index - 1].tenants - funnel[index].tenants
    if (drop > 0 && (!worst || drop > worst.drop)) worst = { step: funnel[index].step, drop }
  }
  return worst?.step ?? null
}

/** «تحليلات المنصة» — platform analytics (CRAnalytics.Web / .iOS): where new
 *  workshops stop on the way to a subscription, which features are really
 *  used, and how many stay.
 *
 *  Each funnel step shows its share of the window's sign-ups; the step with
 *  the largest drop is marked, and offers the help message to the workshops
 *  stopped right before it (toast with Undo). Beside it: the onboarding path
 *  as bars, and what the team is doing about it. */
export function CRAnalytics() {
  const { t } = usePreferences()
  const analytics = useCrAnalytics()

  if (analytics.isPending || analytics.isError) {
    return (
      <CrReadState
        header={<AnalyticsHeader />}
        query={analytics}
        loading={t('Reading platform analytics…')}
        notServed={{
          title: t('This server does not serve platform analytics yet'),
          description: t('The onboarding path, feature use and retention are read from the platform API. Nothing is shown here rather than invented figures.'),
        }}
        failed={t('Could not read platform analytics')}
      />
    )
  }
  return <AnalyticsBody data={analytics.data} />
}

function AnalyticsHeader() {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Platform analytics')}
      titleEn="Platform analytics"
      subtitle={t('Where new workshops stop, and which features are really used')}
    />
  )
}

function AnalyticsBody({ data }: { data: CrAnalyticsData }) {
  const { t } = usePreferences()
  const words = useCrHealthText()
  const say = useUndoToast()
  const { nudgeFunnelStep } = useHealthGroupActions()
  const [tab, setTab] = useState<AnalyticsTab>('onboarding')
  const [busy, setBusy] = useState<CrFunnelStep | null>(null)

  const start = data.funnel[0]?.tenants ?? 0
  const share = (n: number) => (start ? Math.round((n / start) * 100) : 0)
  const stall = stallStep(data.funnel)

  const nudge = async (row: CrFunnelRow) => {
    setBusy(row.step)
    try {
      const done = await nudgeFunnelStep.mutateAsync(row.step)
      const index = data.funnel.findIndex((r) => r.step === row.step)
      const stopped = index > 0 ? data.funnel[index - 1].tenants - row.tenants : 0
      say(`${words.funnelStep(row.step)} · ${fill(t('Sent the «first card» video to {count} workshops'), { count: stopped })}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const rows = ((): (CrActionRowProps & { id: string })[] => {
    switch (tab) {
      case 'onboarding':
        return data.funnel.map((row, index) => {
          const stalled = row.step === stall
          return {
            id: row.step,
            title: words.funnelStep(row.step),
            subtitle:
              index === 0
                ? fill(t('Last {days} days'), { days: data.windowDays })
                : [words.pct(share(row.tenants)), stalled ? t('The biggest drop is here') : null].filter(Boolean).join(' · '),
            value: words.num(row.tenants),
            /* The board chips only the stall; the last row carries none. */
            chip: stalled ? { label: t('Stall'), tone: 'attention' } : undefined,
            action:
              stalled && !row.nudge
                ? { label: t('Help message'), busy: busy === row.step, onClick: () => void nudge(row) }
                : undefined,
            outcome: row.nudge ? fill(t('Sent the «first card» video to {count} workshops'), { count: row.nudge.tenants }) : undefined,
          }
        })
      case 'features':
        return data.features.map((f) => ({
          id: f.feature,
          title: words.feature(f.feature),
          subtitle: [fill(t('{pct} of active workshops'), { pct: words.pct(f.adoptionPct) }), f.note ? words.bi(f.note) : null]
            .filter(Boolean)
            .join(' · '),
          value: words.pct(f.adoptionPct),
          /* Only a new feature is chipped; the board marks low use in the
           * line itself, not with a chip. */
          chip: f.isNew ? { label: t('New'), tone: 'progress' } : undefined,
        }))
      case 'retention': {
        const list: (CrActionRowProps & { id: string })[] = data.retention.map((r) => ({
          id: `m${r.months}`,
          title: fill(t('After {months} months'), { months: r.months }),
          subtitle: r.cohort ? words.bi(r.cohort) : '',
          value: words.pct(r.retainedPct),
        }))
        if (data.topCancellation) {
          const c = data.topCancellation
          list.push({
            id: 'top-cancellation',
            title: t('Top reason for cancelling'),
            subtitle: `«${words.bi(c.reason)}» · ${fill(t('{count} of {total}'), { count: c.count, total: c.of })}`,
          })
        }
        return list
      }
    }
  })()

  const tabLabel = (id: AnalyticsTab) => {
    switch (id) {
      case 'onboarding':
        return t('Onboarding path')
      case 'features':
        /* Not the public site's 'Features' («المميزات»): the tab is «الميزات». */
        return t('Feature use')
      case 'retention':
        /* Not the app-wide 'Retention': the tab is «الاحتفاظ». */
        return t('Retention rate')
    }
  }

  const path = PATH.map((step) => data.funnel.find((r) => r.step === step))
    .filter((r): r is CrFunnelRow => Boolean(r))
    .map((r) => ({ label: words.funnelShort(r.step), value: r.tenants }))

  return (
    <>
      <AnalyticsHeader />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <CrBoardTabs
          className="flex-[999_1_560px]"
          label={t('View')}
          tabs={TABS.map((id) => ({ id, label: tabLabel(id) }))}
          value={tab}
          onChange={setTab}
        >
          <CrPanel title={tabLabel(tab)}>
            {rows.length ? (
              rows.map(({ id, ...row }) => <CrActionRow key={id} {...row} />)
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </CrBoardTabs>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          {path.length ? (
            <CrPanel title={t('Onboarding path')}>
              <div className="border-t border-border pt-3">
                <CountBars rows={path} total={start || undefined} />
              </div>
            </CrPanel>
          ) : null}

          {data.insight ? (
            <CrPanel title={t('What we are doing')}>
              <p className="m-0 border-t border-border pt-2.5 text-sm text-body">{words.bi(data.insight)}</p>
            </CrPanel>
          ) : null}
        </div>
      </div>
    </>
  )
}
