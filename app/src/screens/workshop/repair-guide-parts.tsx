import type { ReactNode } from 'react'
import type { RepairGuide } from '@contract'
import { Card } from '@/components/ui/Card'
import { usePreferences } from '@/providers/PreferencesProvider'

export const guideQueryKey = (id: string) => ['repair-guide', id] as const
export const guideProgressKey = (jobRef: string, guideId: string) => ['job-guide', jobRef, guideId] as const
export const jobGuidesKey = (jobRef: string) => ['job-guides', jobRef] as const

/** The guide page, on a guide and, when it is being followed, on a card. */
export function guideHref(guideId: string, jobRef?: string): string {
  const query = new URLSearchParams({ guide: guideId, ...(jobRef ? { job: jobRef } : {}) })
  return `/technician-kb?${query}`
}

/** A guide's own words, which it holds in one language or in both: the
 *  reader's first, the other under it. Record data, never a dictionary key. */
export function useBothWords(): (en: string | null, ar: string | null) => { first: string; second: string | null } {
  const { rtl } = usePreferences()
  return (en, ar) => {
    const [mine, other] = rtl ? [ar, en] : [en, ar]
    return mine ? { first: mine, second: other } : { first: other ?? '', second: null }
  }
}

/** What the values card reads: the whole guide, or what the library row holds. */
export type GuideValues = Pick<RepairGuide, 'torque' | 'torqueAr' | 'minutes' | 'stepCount' | 'values' | 'tools' | 'toolsAr' | 'partNumber'>

/** «القيم والأدوات · Specs & tools». A guide's figures are what the workshop
 *  typed in; one it has not filled in shows a dash, never a stand-in. */
export function GuideValuesCard({ guide }: { guide: GuideValues }) {
  const { t, rtl } = usePreferences()
  const both = useBothWords()
  const tools = both(guide.tools, guide.toolsAr)

  const row = (key: string, label: ReactNode, value: string, code = true) => (
    <div key={key} className="flex min-h-10 items-center justify-between gap-3 border-0 border-t border-solid border-border py-2 text-[13px]">
      <dt className="min-w-0 text-body">{label}</dt>
      <dd className={'m-0 min-w-0 break-words text-end font-semibold text-heading' + (code ? ' font-mono' : '')} dir={code ? 'ltr' : 'auto'}>
        {value}
      </dd>
    </div>
  )

  return (
    <Card className="flex flex-col gap-2.5 p-3.5 sm:px-5 sm:py-4">
      <h2 className="m-0 text-base font-bold text-heading">{t('Values and tools')}</h2>
      <dl className="m-0">
        {guide.values.map((entry, index) => {
          const label = both(entry.label, entry.labelAr)
          return row(
            `value-${index}`,
            <>
              <bdi>{label.first}</bdi>
              {label.second ? <span className="text-muted"> · <bdi>{label.second}</bdi></span> : null}
            </>,
            entry.unit ? `${entry.value} ${entry.unit}` : entry.value,
          )
        })}
        {guide.torque || guide.torqueAr || guide.values.length === 0
          ? row('torque', t('Torque specification'), (rtl ? guide.torqueAr || guide.torque : guide.torque || guide.torqueAr) || '—', false)
          : null}
        {row('time', t('Standard time'), guide.minutes ? `${guide.minutes} ${t('min')}` : '—', false)}
        {row('steps', t('Steps'), guide.stepCount ? String(guide.stepCount) : '—')}
        {row('part', t('Part number'), guide.partNumber || '—')}
      </dl>
      {tools.first ? (
        <p className="m-0 flex flex-col items-start text-xs leading-5 text-muted">
          <span className="font-semibold text-body">{t('Tools')}</span>
          <bdi>{tools.first}</bdi>
          {tools.second ? <bdi>{tools.second}</bdi> : null}
        </p>
      ) : null}
    </Card>
  )
}
