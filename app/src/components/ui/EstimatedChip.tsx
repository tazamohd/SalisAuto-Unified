import { memo } from 'react'
import { useT } from '@/providers/PreferencesProvider'
import { StatusChip } from './StatusChip'

/** The marker on a cost that is an estimate rather than a cost the books
 *  carry (task 3.3.1, decision D2).
 *
 *  A part with no cost of its own takes the price it was last bought for, and
 *  a last price is not a current price — so the figure that reaches a screen
 *  has to say which kind of figure it is. The word is on the chip, so the tone
 *  is never the only cue, and the tone is neutral: an estimate is neither
 *  wrong nor urgent. */
export const EstimatedChip = memo(function EstimatedChip({ className }: { className?: string }) {
  const t = useT()
  return (
    <StatusChip tone="neutral" className={className}>
      {t('Estimated')}
    </StatusChip>
  )
})
