import { Link, useSearchParams } from 'react-router'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The six workshop stages, in order. Every stage screen shows the same rail
 *  with its own position marked — in the design each screen hardcoded its own
 *  copy of the list, which is how they drift.
 *
 *  These are the keys screens pass as `current` (and that `screens/workshop/
 *  stages.ts` folds the API's eight stages onto), so their spelling is a
 *  contract: the display copy lives in `FLOWS` below, not here. */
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

export type PartsStage = (typeof PARTS_STAGES)[number]

export type WorkflowFlow = 'job' | 'parts'

interface StageCopy {
  /** Arabic label, verbatim from `Stepper.dc.html`. */
  ar: string
  /** English sub-label: the product's own English name for the stage — the
   *  key, as the sidebar and every stage screen spell it — so the English a
   *  reader sees on the rail matches the screen they open. */
  en: string
  /** The screen the step opens. */
  href: string
}

/** Display copy and destinations per flow, keyed by the stage key.
 *
 *  The Arabic is the design's own wording rather than a `t()` lookup on the
 *  key, on purpose: the shared dictionary renders "Check-In" as «الاستقبال» and
 *  "Delivery" as «توصيل» for other screens, while the stepper's board names the
 *  stages «الاستلام» and «التسليم». The rail is the one place the six names
 *  must read identically on every stage screen, so it carries its own copy.
 *
 *  The parts flow has no dedicated goods-receipt route: receiving and issuing
 *  happen on the purchase order screen, so the last two steps share it until
 *  one exists. A caller with better destinations passes `hrefs`. */
const FLOWS: Record<WorkflowFlow, readonly (StageCopy & { key: string })[]> = {
  job: [
    { key: 'Check-In', ar: 'الاستلام', en: 'Check-In', href: '/workshop-check-in' },
    { key: 'Inspection', ar: 'الفحص', en: 'Inspection', href: '/workshop-inspection' },
    { key: 'Estimate', ar: 'عرض السعر', en: 'Estimate', href: '/workshop-estimate' },
    { key: 'Repair', ar: 'الإصلاح', en: 'Repair', href: '/job-card-detail' },
    { key: 'Quality Check', ar: 'فحص الجودة', en: 'Quality Check', href: '/workshop-qc' },
    { key: 'Delivery', ar: 'التسليم', en: 'Delivery', href: '/workshop-delivery' },
  ],
  parts: [
    { key: 'Parts request', ar: 'طلب القطعة', en: 'Parts request', href: '/parts-network/requests' },
    { key: 'Supplier quotes', ar: 'عروض الموردين', en: 'Supplier quotes', href: '/parts-network/quotations' },
    { key: 'Purchase order', ar: 'أمر الشراء', en: 'Purchase order', href: '/purchase-order' },
    /* The last step of the parts flow has no receipt to open, so it opens
     * the list of purchase orders — not the order-raising form, which is
     * what the step before it opens. */
    { key: 'Receive & issue', ar: 'الاستلام والصرف', en: 'Receive & issue', href: '/purchase-orders' },
  ],
}

const NAV_LABEL: Record<WorkflowFlow, string> = {
  job: 'مراحل البطاقة · Job stages',
  parts: 'مراحل طلب القطع · Parts stages',
}

/** The step's accessible name, in the board's exact bilingual form:
 *  «المرحلة 2 من 6: الفحص · Step 2 of 6: Inspection — مكتملة · done».
 *  Both languages always, so the announcement matches the bilingual label a
 *  sighted user reads whichever UI language is active. */
export function stepAriaLabel(
  n: number,
  total: number,
  ar: string,
  en: string,
  state: 'done' | 'current' | 'future'
): string {
  const suffix = state === 'done' ? ' — مكتملة · done' : state === 'current' ? ' — الحالية · current' : ''
  return `المرحلة ${n} من ${total}: ${ar} · Step ${n} of ${total}: ${en}${suffix}`
}

function CheckGlyph() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12l5 5L20 7" />
    </svg>
  )
}

export interface WorkflowStepperProps {
  /** The stage key the job is at. A key outside the rail marks nothing
   *  current rather than lighting up the first step. */
  current: WorkshopStage | PartsStage | string
  /** Custom stage keys (e.g. a CRM pipeline). Overrides `flow`'s list; labels
   *  then come from `t()` and steps link only where `hrefs` names a target. */
  stages?: readonly string[]
  /** Which built-in flow to draw. Default `job`. */
  flow?: WorkflowFlow
  /** Destination per stage key, overriding the flow's default routes. */
  hrefs?: Partial<Record<string, string>>
  /** The rail's accessible name, an English source string. A finance
   *  document's status rail (F1-09 `FinanceForm`) names itself "Status". */
  label?: string
  className?: string
}

/** Stage rail per `Stepper.dc.html`: 32 px dots, done blue with a tick,
 *  current orange with `aria-current="step"`, future on chip; a 2 px connector
 *  that turns blue behind a finished stage. Steps wrap instead of scrolling, so
 *  the rail never hides a stage off-screen on a narrow card. Only colours
 *  transition, and `motion-reduce` turns that off. */
export function WorkflowStepper({ current, stages, flow = 'job', hrefs, label, className }: WorkflowStepperProps) {
  const { t, rtl } = usePreferences()
  const [params] = useSearchParams()
  /* Every job-stage screen reads the card from `?id=` (`useJobStage`), so a
   * default destination carries the one the reader is on; without it the next
   * stage would open empty. A caller's own `hrefs` are used verbatim. */
  const jobId = flow === 'job' && !stages ? params.get('id') : null
  const builtIn = FLOWS[flow]
  const steps = stages
    ? stages.map((key) => {
        const known = builtIn.find((stage) => stage.key === key)
        if (known) return known
        // A caller-supplied stage: the dictionary gives the Arabic, and the
        // English sub-label is only worth showing when it differs.
        return { key, ar: t(key), en: key, href: '' }
      })
    : builtIn
  const currentIndex = steps.findIndex((step) => step.key === current)
  const total = steps.length

  return (
    <nav
      aria-label={label ? t(label) : stages ? t('Workflow') : NAV_LABEL[flow]}
      className={cn('w-full rounded-xl border border-border bg-card px-6 py-5', className)}
    >
      <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
        {steps.map((step, index) => {
          const n = index + 1
          const done = currentIndex >= 0 && index < currentIndex
          const now = index === currentIndex
          const state = done ? 'done' : now ? 'current' : 'future'
          const href =
            hrefs?.[step.key] ?? (step.href && jobId ? `${step.href}?id=${encodeURIComponent(jobId)}` : step.href)
          // The reading language leads and the other follows in 12 px muted,
          // as every bilingual label in the product does. A custom stage in
          // an English session has no Arabic (`t()` returns the key), so the
          // repeat is dropped rather than printing the word twice.
          const primary = rtl ? step.ar : step.en
          const secondary = step.en === step.ar ? null : rtl ? step.en : step.ar

          const body = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full font-mono text-sm font-semibold',
                  done ? 'bg-salis-blue text-white' : now ? 'bg-salis-orange text-on-orange' : 'bg-chip text-muted'
                )}
              >
                {done ? <CheckGlyph /> : n}
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span
                  className={cn(
                    'text-sm font-semibold',
                    now ? 'text-orange-ink' : done ? 'text-heading' : 'text-muted'
                  )}
                >
                  {primary}
                </span>
                {secondary ? (
                  /* `aria-hidden` with its own `lang`, per the Workshop Flow
                   * dual-label decision: the link's `aria-label` above already
                   * names the step in both languages, so a reader that voiced
                   * this span too would announce every stage twice. The `lang`
                   * stays so a reader that *is* asked — text selection —
                   * pronounces it correctly. */
                  <span
                    aria-hidden="true"
                    lang={rtl ? 'en' : 'ar'}
                    className="text-xs text-muted"
                  >
                    {secondary}
                  </span>
                ) : null}
              </span>
              {index < total - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-0.5 min-w-4 flex-1 rounded-sm transition-colors duration-200 motion-reduce:transition-none',
                    done ? 'bg-salis-blue' : 'bg-border'
                  )}
                />
              ) : null}
            </>
          )

          const shared = {
            'aria-current': now ? ('step' as const) : undefined,
            'aria-label': stepAriaLabel(n, total, step.ar, step.en, state),
            className:
              'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-1 text-heading no-underline ' +
              'transition-colors duration-200 motion-reduce:transition-none ' +
              'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
          }

          return (
            <li key={`${step.key}-${index}`} className="flex min-w-0 flex-[1_1_140px]">
              {href ? (
                <Link to={href} {...shared} className={cn(shared.className, 'hover:bg-blue-tint')}>
                  {body}
                </Link>
              ) : (
                // No destination: still a named, announced step, just not a link.
                <span role="group" {...shared}>
                  {body}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
