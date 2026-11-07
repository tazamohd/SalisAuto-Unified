import { cn } from '@/lib/cn'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'

/** The six-segment stage bar the workshop-flow phone boards draw.
 *
 *  Extracted when the second board asked for it — `JobCardDetail.Mobile` puts
 *  it inside the card under the stage's name, `CheckIn.Mobile` puts it in a
 *  strip of its own under the navy header — so the arrangement around it is
 *  each screen's and only the bar is shared.
 *
 *  **`aria-hidden`, always.** Six coloured bars are nothing to a screen reader,
 *  and both boards already name the stage in words beside them; a reader who
 *  cannot see the bar gets the fact from the sentence rather than from six
 *  unlabelled spans. The caller owns that sentence, which is why this takes no
 *  label of its own.
 *
 *  Done is brand blue, current is orange, ahead is the neutral chip — the
 *  boards' own three fills. */
export function StageSegments({ index, className }: { index: number; className?: string }) {
  return (
    <div aria-hidden className={cn('grid grid-cols-6 gap-1', className)}>
      {WORKSHOP_STAGES.map((stage, position) => (
        <span
          key={stage}
          className={cn(
            'h-1.5 rounded-full',
            position < index ? 'bg-salis-blue' : position === index ? 'bg-salis-orange' : 'bg-chip'
          )}
        />
      ))}
    </div>
  )
}
