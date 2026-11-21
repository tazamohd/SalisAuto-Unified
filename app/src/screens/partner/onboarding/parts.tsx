/** Shared chrome of the partner-onboarding boards: the centred card every
 *  flow sits in, its wordmark line, the step meter and the key→value rows.
 *  Presentational only — the screens own the state. */
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Wordmark } from '@/screens/auth/AuthBrandPanel'

/** The centred single card of `PartnerSignIn` / `PartnerJoin` /
 *  `PartnerInvite`: page background, one white panel, the wordmark on top.
 *  `suffix` is the sign-in board's muted "Partners" tag beside the brand —
 *  Latin on both languages, like the wordmark itself. */
export function OnboardingCard({
  suffix,
  wide,
  children,
}: {
  suffix?: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex min-h-viewport flex-col bg-page font-ui text-body">
      <main
        id="main-content"
        className="flex flex-1 flex-col items-center justify-center px-4 pb-[calc(2.5rem+var(--safe-bottom))] pt-[calc(1.5rem+var(--safe-top))]"
      >
        <section
          className={cn(
            'flex w-full flex-col gap-4 rounded-xl border border-border bg-card px-6 py-8',
            wide ? 'max-w-[560px]' : 'max-w-[440px]',
          )}
        >
          <span className="flex items-baseline gap-2">
            <Wordmark />
            {suffix ? (
              <span dir="ltr" translate="no" className="text-[13px] text-muted">
                {suffix}
              </span>
            ) : null}
          </span>
          {children}
        </section>
      </main>
    </div>
  )
}

/** The registration's progress meter: «الخطوة 1 من 3» over a 6 px bar whose
 *  fill is brand blue at a third per step. */
export function StepMeter({ label, step }: { label: string; step: 1 | 2 | 3 }) {
  const widths: Record<1 | 2 | 3, string> = { 1: 'w-1/3', 2: 'w-2/3', 3: 'w-full' }
  return (
    <span className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-blue-ink">{label}</span>
      <span aria-hidden="true" className="block h-1.5 rounded-full bg-chip">
        <span className={cn('block h-1.5 rounded-full bg-salis-blue', widths[step])} />
      </span>
    </span>
  )
}

/** One key→value line of the invite summary («الدور → طالب خدمة»): muted
 *  label at the start, semibold value at the end, hairline on top. */
export function SummaryRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <span className="flex min-h-9 items-center justify-between gap-3 border-t border-border text-[13px]">
      <span className="text-muted">{label}</span>
      <span className="font-semibold text-heading">{value}</span>
    </span>
  )
}

/** One row of the received-your-request checklist: a filled blue disc with a
 *  check when the stage is done, a hollow ring while it waits. */
export function ChecklistRow({ done, children }: { done?: boolean; children: ReactNode }) {
  return (
    <span className="flex min-h-11 items-center gap-2.5 border-t border-border text-sm text-body">
      <span
        aria-hidden="true"
        className={cn(
          'flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-full text-xs font-bold',
          done ? 'bg-salis-blue text-white' : 'border-2 border-border-strong',
        )}
      >
        {done ? '✓' : ''}
      </span>
      {children}
    </span>
  )
}

/** A field of these flows: 13 px semibold label over its control. */
export function FieldBlock({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <span className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-heading">
        {label}
      </label>
      {children}
    </span>
  )
}
