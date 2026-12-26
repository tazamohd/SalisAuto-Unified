/** The quality check already recorded for a job card, shown read-only.
 *
 *  A QC attempt is a `quality_control` row: what was checked, as the
 *  inspector saw it, and the decision. The register keeps every attempt — a
 *  return and then a pass are two rows — and the gate reads the latest one to
 *  decide the card's next move (D-219).
 *
 *  So the attempt on file is what the QC screen shows, and it is shown
 *  read-only: an attempt is not a draft. The client cannot edit it either —
 *  `POST /jobs/:id/qc-result` only ever inserts a new row — so the screen
 *  has nothing to offer but the record itself.
 */
import { Card } from '@/components/ui/Card'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { ReadOnlyNotice } from '@/components/ui/States'
import { DATE_TIME, formatDate, formatKm } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { QualityControlRow } from '@/data/repository'
import { formatRoadTest } from './qc-road-test'

/** The attempt the gate would read: the latest one on the card.
 *
 *  Rows come back in the register's order, and each carries the instant it
 *  was inspected at. The newest by that stamp is the decision in force; with
 *  no stamp on any of them, the first row is the one there is. */
export function latestQcAttempt(rows: readonly QualityControlRow[]): QualityControlRow | undefined {
  if (rows.length === 0) return undefined
  const stamped = rows.filter((row) => Boolean(row.inspectedAt))
  if (stamped.length === 0) return rows[0]
  return [...stamped].sort((a, b) => Date.parse(b.inspectedAt!) - Date.parse(a.inspectedAt!))[0]
}

/** The record: the decision, who made it, when, and what it found. */
export function QcSavedResult({ attempt }: { attempt: QualityControlRow }) {
  const { t, rtl, language } = usePreferences()
  const items = attempt.checklist ?? []
  const passed = attempt.passed === true
  const tone: StatusTone = passed ? 'done' : 'attention'

  return (
    <Card className="flex flex-col gap-3 p-5" data-testid="qc-saved-result">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 font-display text-title-md text-heading">{t('Recorded result')}</h2>
        <StatusChip tone={tone}>{passed ? t('Passed') : t('Return to Repair')}</StatusChip>
      </div>

      <ReadOnlyNotice message={t('This result has already been recorded and cannot be changed here.')} />

      <p className="m-0 text-xs text-muted">
        {t('Inspector')}: {attempt.inspectedByName ?? '—'}
        {attempt.inspectedAt
          ? ` · ${formatDate(new Date(attempt.inspectedAt), language, DATE_TIME)}`
          : ''}
      </p>

      {items.length ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex flex-wrap items-center gap-3 border-0 border-b border-solid border-border py-3 first:pt-0 last:border-b-0 last:pb-0"
            >
              <span className="min-w-[140px] flex-1 text-[15px] font-semibold text-heading">
                {rtl && item.labelAr ? item.labelAr : t(item.label)}
              </span>
              <StatusChip tone={item.passed ? 'done' : 'attention'}>
                {t(item.passed ? 'Passed' : 'Not passed')}
              </StatusChip>
            </li>
          ))}
        </ul>
      ) : null}

      {attempt.roadTestM != null || attempt.odometerAfterKm != null ? (
        <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {attempt.roadTestM != null ? (
            <div className="flex gap-1.5">
              <dt className="text-muted">{t('Distance')}</dt>
              <dd dir="ltr" className="m-0 font-mono font-semibold text-heading">{formatRoadTest(attempt.roadTestM)}</dd>
            </div>
          ) : null}
          {attempt.odometerAfterKm != null ? (
            <div className="flex gap-1.5">
              <dt className="text-muted">{t('Odometer after')}</dt>
              <dd dir="ltr" className="m-0 font-mono font-semibold text-heading">{formatKm(attempt.odometerAfterKm)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {attempt.notes ? (
        <p className="m-0 text-sm text-body">{attempt.notes}</p>
      ) : null}
    </Card>
  )
}
