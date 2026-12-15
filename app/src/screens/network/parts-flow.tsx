import type { ReactNode } from 'react'
import { BackLink } from '@/components/ui/BackLink'
import { PageHeader } from '@/components/ui/PageHeader'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { PARTS_STAGES, WorkflowStepper, type PartsStage } from '@/components/ui/WorkflowStepper'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Where each parts-flow step opens for one record in hand.
 *
 *  The stepper's built-in routes are the list screens; a stage screen that
 *  knows its request or order points the steps at that record instead, so
 *  «عروض الموردين» opens this request's quotes and «الاستلام والصرف» this
 *  order's receipt. A step with no record falls back to its list. */
export function partsFlowHrefs({
  requestId,
  poId,
}: {
  requestId?: string | null
  poId?: string | null
} = {}): Partial<Record<PartsStage, string>> {
  return {
    'Parts request': '/parts-network/requests',
    'Supplier quotes': requestId ? `/parts-quotes/${encodeURIComponent(requestId)}` : '/parts-network/quotations',
    'Purchase order': '/purchase-order',
    'Receive & issue': poId ? `/goods-receipt/${encodeURIComponent(poId)}` : '/purchase-orders',
  }
}

/** The top of every parts-flow stage screen (request → quotes → purchase
 *  order → receive & issue), the parts counterpart of the workshop
 *  `StageHeader`:
 *
 *  - desktop: an optional back link, the bilingual page title with its meta
 *    and the one orange action, an identity strip, and the four-step
 *    `WorkflowStepper flow="parts"` with this screen's stage current;
 *  - phone: the navy app bar carries the title and «n من 4», and the
 *    four-segment progress bar stands in for the stepper.
 *
 *  `stage` is the screen's own place in the flow, not a record's status. */
export function PartsStageHeader({
  stage,
  title,
  titleEn,
  subtitle,
  back,
  identity,
  hrefs,
  primaryAction,
  secondaryActions,
  meta,
  className,
}: {
  stage: PartsStage
  /** English source string, translated here. */
  title: string
  /** The English line under the Arabic title. */
  titleEn: string
  subtitle?: ReactNode
  back?: { to: string; label: string }
  /** The record strip under the title: request or order code, part, supplier. */
  identity?: ReactNode
  hrefs?: Partial<Record<PartsStage, string>>
  primaryAction?: ReactNode
  secondaryActions?: ReactNode
  meta?: ReactNode
  className?: string
}) {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const n = PARTS_STAGES.indexOf(stage) + 1
  const total = PARTS_STAGES.length
  const caption = rtl ? `${n} ${t('of')} ${total} · ${n} of ${total}` : `${n} of ${total}`
  useMobileAppBar({ title: t(title), caption })

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {isMobile ? (
        <StageProgressBar current={n} total={total} className="px-0 py-0" />
      ) : back ? (
        <BackLink to={back.to} label={back.label} />
      ) : null}
      <PageHeader
        title={title}
        titleEn={titleEn}
        subtitle={subtitle}
        compact={isMobile}
        primaryAction={isMobile ? undefined : primaryAction}
        secondaryActions={secondaryActions}
      >
        {meta}
      </PageHeader>
      {identity ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-body" data-testid="parts-flow-identity">
          {identity}
        </div>
      ) : null}
      {isMobile ? null : <WorkflowStepper flow="parts" current={stage} hrefs={hrefs ?? partsFlowHrefs()} />}
    </div>
  )
}
