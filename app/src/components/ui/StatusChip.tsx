import { memo, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** The four status meanings of the Workshop Flow design (MASTER §2).
 *
 *  They are told apart by lightness and by their text, never by colour alone:
 *
 *  - `neutral`   — checked in, not started, walk-in, draft     chip / ink
 *  - `progress`  — in repair, QC, confirmed                    blue-tint / blue-ink
 *  - `done`      — ready, delivered, paid, approved            blue / white
 *  - `attention` — awaiting customer or parts, overdue, late   orange-tint / orange-ink
 *  - `hot`       — live incident, P1, breached, critical       orange / on-orange */
export type StatusTone = 'neutral' | 'progress' | 'done' | 'attention' | 'hot'

/** The four chip meanings the Fleet, Insurance and Parts screens are specced
 *  in (HANDOFF §3): neutral chip, positive blue tint, final solid blue,
 *  attention orange tint. Each is one of the tones above. */
export type StatusVariant = 'neutral' | 'positive' | 'final' | 'attention'
export const VARIANT_TONE: Record<StatusVariant, StatusTone> = {
  neutral: 'neutral',
  positive: 'progress',
  final: 'done',
  attention: 'attention',
}

/** Complete class names per tone — Tailwind cannot see `bg-${tone}`. Each
 *  colour is a themed token, so dark mode needs no `dark:` pair here. */
export const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-chip text-body',
  progress: 'bg-blue-tint text-blue-ink',
  done: 'bg-salis-blue text-white',
  attention: 'bg-orange-tint text-orange-ink',
  hot: 'bg-salis-orange text-on-orange',
}

/** Status string → tone, for the statuses the job board, invoices and
 *  appointments carry (`jobStatus`, `jobStage`, `invoiceStatus` and
 *  `appointmentStatus` in packages/contract, plus the design's board labels).
 *  A status shared between domains (`cancelled`, `completed`) means the same
 *  thing in each, so one table serves all three. */
export const STATUS_TONE: Record<string, StatusTone> = {
  // Job board status (jobStatus) and the design's palette keys
  pending: 'neutral',
  assigned: 'progress',
  in_progress: 'progress',
  completed: 'done',
  delivered: 'done',
  cancelled: 'neutral',
  // Job stages (jobStage) — the six-step stepper and its closing states
  checkin: 'neutral',
  checked_in: 'neutral',
  not_started: 'neutral',
  inspection: 'progress',
  estimate: 'progress',
  repair: 'progress',
  in_repair: 'progress',
  qc: 'progress',
  delivery: 'done',
  ready: 'done',
  invoiced: 'done',
  closed: 'done',
  approved: 'done',
  awaiting_customer: 'attention',
  awaiting_parts: 'attention',
  awaiting_approval: 'attention',
  late: 'attention',
  // Invoices (invoiceStatus)
  draft: 'neutral',
  pending_clearance: 'progress',
  rejected: 'attention',
  unpaid: 'neutral',
  partial: 'progress',
  paid: 'done',
  overdue: 'attention',
  credited: 'neutral',
  // Appointments (appointmentStatus)
  confirmed: 'progress',
  awaiting: 'attention',
  unconfirmed: 'attention',
  'no-show': 'attention',
  walk_in: 'neutral',
  'walk-in': 'neutral',
}

/** The tone for a status string; an unknown status reads as neutral. */
export function statusTone(status: string | null | undefined): StatusTone {
  return (status && STATUS_TONE[status]) || 'neutral'
}

/** Same lookup under the name the screens use. */
export const toneOf = statusTone

/** Status pill: 24px, 12px/600, one line. */
export const StatusChip = memo(function StatusChip({
  tone = 'neutral',
  variant,
  icon,
  children,
  className,
}: {
  tone?: StatusTone
  /** Handoff name for a tone; wins over `tone` when both are passed. */
  variant?: StatusVariant
  /** Decorative; the chip's text carries the meaning. */
  icon?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 font-ui text-xs font-semibold leading-4',
        TONE_CLASSES[variant ? VARIANT_TONE[variant] : tone],
        className
      )}
    >
      {icon ? (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center">
          {icon}
        </span>
      ) : null}
      {children}
    </span>
  )
})
