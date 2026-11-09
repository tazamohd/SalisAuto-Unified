import { cn } from '@/lib/cn'
import { BiLabel, useBiLabel } from './BiLabel'
import { Card } from './Card'
import { Icon } from './Icon'

/** The six workshop stages, in order. Every stage screen shows the same rail
 *  with its own position marked — in the design each screen hardcoded its own
 *  copy of the list, which is how they drift. */
export const WORKSHOP_STAGES = [
  'Check-In',
  'Inspection',
  'Estimate',
  'Repair',
  'Quality Check',
  'Delivery',
] as const

/** The parts flow, the Workshop Flow canvas's second stepper (`Stepper.dc.html`
 *  with `flow: "parts"`). Four stages, the same rail — pass it as `stages`. */
export const PARTS_STAGES = [
  'Parts request',
  'Supplier quotes',
  'Purchase order',
  'Receive & issue',
] as const

export type WorkshopStage = (typeof WORKSHOP_STAGES)[number]

/** Horizontal stage rail, drawn as the Workshop Flow canvas draws
 *  `Stepper.dc.html`.
 *
 *  Stages before `current` read as done — a blue disc with a check. `current`
 *  is the **orange** disc carrying its own number, which is the one change the
 *  canvas makes to what was here: a gradient-filled disc read as "done, and
 *  prettier", and the stage you are on is the one thing on the rail that has
 *  to be unmistakable. Orange is a mid-tone, so the number on it is near-black
 *  (`--on-orange`), never white. Later stages are a flat chip.
 *
 *  Each stage carries both languages, the session's leading. The canvas also
 *  links each stage to its screen; this does not, because the stage→route map
 *  lives in work that has not landed yet, and a rail of dead links is worse
 *  than a rail of plain text. */
export function WorkflowStepper({
  current,
  stages = WORKSHOP_STAGES,
}: {
  current: WorkshopStage | string
  stages?: readonly string[]
}) {
  const railName = useBiLabel('Workflow')
  const currentIndex = stages.indexOf(current)

  return (
    <Card
      role="region"
      aria-label={railName.both}
      tabIndex={0}
      className="flex items-center overflow-x-auto rounded-lg px-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue sm:px-6 sm:py-5"
    >
      <ol className="flex w-full min-w-max list-none items-center gap-2 p-0 sm:min-w-0">
        {stages.map((stage, index) => (
          <li key={stage} className="flex min-w-0 flex-1 items-center">
            <Step
              stage={stage}
              index={index}
              state={
                index === currentIndex ? 'current' : index < currentIndex ? 'done' : 'upcoming'
              }
            />
            {index < stages.length - 1 ? (
              <div
                className={cn(
                  'mx-2.5 h-0.5 min-w-4 flex-1 rounded-sm',
                  index < currentIndex ? 'bg-salis-blue' : 'bg-border'
                )}
              />
            ) : null}
          </li>
        ))}
      </ol>
    </Card>
  )
}

type StepState = 'done' | 'current' | 'upcoming'

/** One stage on the rail.
 *
 *  The canvas writes each step a bilingual accessible name that spells out
 *  "Step 4 of 6 … current". That position is already carried by the `<ol>` and
 *  `<li>` this sits in — a screen reader announces "4 of 6" from the list
 *  itself — and `aria-current="step"` carries the standing, so composing the
 *  sentence by hand would both repeat the list's own semantics and introduce
 *  four dictionary keys ("Step", "of", "Done", "Current") with no Arabic. The
 *  disc is `aria-hidden`: its colour and glyph say nothing `aria-current` has
 *  not already said, and the number duplicates the list position. */
function Step({
  stage,
  index,
  state,
}: {
  stage: string
  index: number
  state: StepState
}) {
  return (
    <div
      className="flex min-h-11 items-center gap-2.5 whitespace-nowrap"
      aria-current={state === 'current' ? 'step' : undefined}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full',
          'font-mono text-sm font-semibold',
          state === 'current'
            ? 'bg-salis-orange text-on-orange'
            : state === 'done'
              ? 'bg-salis-blue text-white'
              : 'bg-chip text-muted'
        )}
      >
        {state === 'done' ? <Icon name="Check" size={16} strokeWidth={2.5} /> : index + 1}
      </span>
      <BiLabel
        label={stage}
        size="md"
        className={cn(
          state === 'current'
            ? 'text-chip-orange-ink'
            : state === 'done'
              ? 'text-heading'
              : 'text-muted'
        )}
      />
    </div>
  )
}
