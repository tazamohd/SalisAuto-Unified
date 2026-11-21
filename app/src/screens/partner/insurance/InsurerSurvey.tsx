import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import { Textarea } from '@/components/ui/Textarea'
import type { InsLineChoice, InsSurvey } from '@/data/repository/rows-insurer-portal'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrPanel, useUndoToast } from '@/screens/control-room/parts'
import { useInsActions, useInsSurvey } from './data'
import { InsGate, InsHeader } from './parts'
import { fill, useInsText } from './text-insurer'

const CHOICES: readonly InsLineChoice[] = ['accept', 'alternative', 'reduce']

/** «المعاينة» — the surveyor's visit (INSSurvey.Web): the claim underway, the
 *  photos still to take (each one tapped as it is taken), the decision on every
 *  estimate line, a note, and the day's visits. The report cannot be sent
 *  while a photo is missing. */
export function InsurerSurvey() {
  const { t } = usePreferences()
  const survey = useInsSurvey()
  const subtitle = t('Surveyor app · photos and the decision at the workshop')
  return (
    <InsGate query={survey} header={<InsHeader title={t('Survey')} subtitle={subtitle} />}>
      {(data) => <SurveyBody data={data} subtitle={subtitle} />}
    </InsGate>
  )
}

function SurveyBody({ data, subtitle }: { data: InsSurvey; subtitle: string }) {
  const { t } = usePreferences()
  const text = useInsText()
  const say = useUndoToast()
  const { takeShot, setLineChoice, sendReport } = useInsActions()
  const [note, setNote] = useState(() => text.name(data.note))
  const remaining = data.shots.filter((s) => !s.taken).length
  const blocked = remaining > 0 || data.sent

  const send = async () => {
    if (blocked) return
    try {
      const done = await sendReport.mutateAsync()
      say(
        fill(t('Survey report sent · approved {amount} · reached the workshop'), {
          amount: formatHalalas(data.approvedHalalas, { bare: true }),
        }),
        done.undo,
      )
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  return (
    <>
      <InsHeader
        title={t('Survey')}
        subtitle={subtitle}
        action={
          <Button variant={blocked ? 'secondary' : 'primary'} aria-disabled={blocked} onClick={() => void send()}>
            {t('Send the report')}
          </Button>
        }
      />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Current survey')}>
            <span className="flex flex-col gap-0.5">
              <span className="text-base font-bold text-heading">{text.name(data.headline)}</span>
              <span className="text-[13px] text-muted">{text.name(data.arrival)}</span>
            </span>
            <span className="text-[13px] text-body">{text.name(data.najmLine)}</span>
          </CrPanel>

          <CrPanel title={t('Photos')}>
            <span role="status" className="text-[13px] font-semibold text-blue-ink">
              {remaining > 0 ? fill(t('{count} photos still needed'), { count: remaining }) : t('All photos complete')}
            </span>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(96px,1fr))] gap-2">
              {data.shots.map((shot) => (
                <button
                  key={shot.key}
                  type="button"
                  aria-pressed={shot.taken}
                  onClick={() => void takeShot.mutateAsync(shot.key)}
                  className={cn(
                    'flex h-[76px] cursor-pointer items-end justify-start gap-1 rounded-md p-2 text-start text-xs font-semibold text-body',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                    shot.taken ? 'border border-border bg-chip' : 'border border-dashed border-orange-tint-border bg-orange-tint',
                  )}
                >
                  {shot.taken ? <Icon name="Check" size={14} /> : <Icon name="Camera" size={14} />}
                  {text.photo(shot.key)}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted">{t('Every photo carries the time and place · works offline and uploads when connected')}</span>
          </CrPanel>

          <CrPanel title={t('Decision on the lines')}>
            {data.items.map((item) => {
              const title = text.name({ name: item.title, nameAr: item.titleAr })
              return (
                <div key={item.id} className="flex min-h-[60px] flex-wrap items-center gap-2.5 border-t border-border py-2">
                  <span className="flex min-w-0 flex-[1_1_160px] flex-col">
                    <span className="text-sm font-semibold text-heading">{title}</span>
                    <span dir="ltr" className="self-start font-mono text-[13px] text-muted">
                      {formatHalalas(item.amountHalalas, { bare: true })}
                    </span>
                  </span>
                  <ChipGroup label={title} className="flex-nowrap gap-1.5">
                    {CHOICES.map((choice) => (
                      <Chip
                        key={choice}
                        label={text.lineChoice(choice)}
                        selected={item.choice === choice}
                        onToggle={() => void setLineChoice.mutateAsync({ itemId: item.id, choice })}
                      />
                    ))}
                  </ChipGroup>
                </div>
              )
            })}
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-heading">{t('Surveyor’s note')}</span>
              <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Today')}>
            {data.visits.map((visit) => (
              <div key={visit.id} className="flex min-h-12 items-center justify-between gap-2.5 border-t border-border text-sm">
                <span className="flex flex-col">
                  <span className="font-semibold text-heading">{text.name({ name: visit.place, nameAr: visit.placeAr })}</span>
                  <span className="text-xs text-muted">{visit.code}</span>
                </span>
                {visit.distanceKm === null ? (
                  <span className="text-xs font-semibold text-blue-ink">{t('Now')}</span>
                ) : (
                  <span className="text-xs font-semibold text-muted">{fill(t('{km} km'), { km: visit.distanceKm })}</span>
                )}
              </div>
            ))}
          </CrPanel>
        </div>
      </div>
    </>
  )
}
