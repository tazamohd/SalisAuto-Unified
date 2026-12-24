import { useId } from 'react'
import { DELIVERY_HANDOVER_CHECKS, type CheckInBelonging, type DeliveryHandoverCheck } from '@contract'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { BiLabel } from '@/components/ui/BiLabel'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BELONGING_KEYS, BELONGING_LABEL } from './check-in-options'
import { StagePanel } from './StageFrame'

const CHECK_LABEL: Readonly<Record<DeliveryHandoverCheck, { label: string }>> = {
  customerNotified: { label: 'Customer notified' },
  workExplained: { label: 'Work explained to customer' },
  oldPartsReturned: { label: 'Old parts handed over' },
  belongingsReturned: { label: 'Belongings returned' },
  finalWalkAround: { label: 'Final walk-around' },
  keysReturned: { label: 'Keys handed over' },
}

export type HandoverChecks = Readonly<Partial<Record<DeliveryHandoverCheck, boolean>>>

export function countHandoverChecks(checked: HandoverChecks): number {
  return DELIVERY_HANDOVER_CHECKS.filter((key) => checked[key]).length
}

/** The board's handover checklist: tall rows two across on a desk, one column
 *  ruled by hairlines on a phone, with the count in the heading. What the
 *  check-in recorded as left in the car stands beside the row that returns it. */
export function HandoverChecklist({
  checked,
  belongings,
  onToggle,
}: {
  checked: HandoverChecks
  /** The card's belongings, by the contract's keys. */
  belongings: readonly string[]
  onToggle: (key: DeliveryHandoverCheck) => void
}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const id = useId()
  const left = belongings.map((key) => (BELONGING_KEYS.has(key) ? t(BELONGING_LABEL[key as CheckInBelonging]) : key))

  return (
    <StagePanel
      icon="ListChecks"
      title="Handover checklist"
      dual
      action={
        <span dir="ltr" className="font-mono text-sm font-semibold text-salis-blue-ink">
          {countHandoverChecks(checked)} / {DELIVERY_HANDOVER_CHECKS.length}
        </span>
      }
    >
      <div className={isMobile ? 'flex flex-col' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
        {DELIVERY_HANDOVER_CHECKS.map((key) => {
          const on = Boolean(checked[key])
          const note = key === 'belongingsReturned' && left.length > 0 ? `${id}-belongings` : undefined
          return (
            <div
              key={key}
              className={cn(
                'flex flex-col justify-center',
                isMobile
                  ? 'min-h-12 border-0 border-t border-solid border-border py-0.5'
                  : cn('min-h-14 rounded-lg border border-solid px-3.5 py-1', on ? 'border-salis-blue bg-blue-tint' : 'border-border bg-card'),
              )}
            >
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => onToggle(key)}
                  aria-describedby={note}
                  className="m-0 h-[22px] w-[22px] flex-shrink-0 accent-salis-blue dark:[color-scheme:dark] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                />
                <BiLabel label={CHECK_LABEL[key].label} className="min-w-0 text-heading" />
              </label>
              {note ? (
                <p id={note} className="m-0 pb-1.5 ps-[34px] text-xs text-muted">
                  {t('Recorded on arrival')}: {left.join(' · ')}
                </p>
              ) : null}
            </div>
          )
        })}
      </div>
    </StagePanel>
  )
}
