import type { ReactNode } from 'react'
import { PARTS_FLOW_MESSAGES, type PartsFlowMessageKey, type PartsLineState, type PartsStep } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/States'
import { StatusChip, type StatusVariant } from '@/components/ui/StatusChip'
import { partsRefusal, RepositoryError, type PartsRefusalKind } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The eight steps of the parts desk, in the contract's order, as the English
 *  source strings the stepper translates. Arabic: «الطلب · فحص المخزون ·
 *  عروض الموردين · الاختيار · موافقة العميل · أمر الشراء · الاستلام · الصرف». */
export const PARTS_STEP_LABELS: Readonly<Record<PartsStep, string>> = {
  request: 'Parts request raised',
  stock_check: 'Stock check',
  supplier_quotes: 'Supplier quotes',
  pick: 'Supplier pick',
  customer_approval: 'Customer approval',
  purchase_order: 'Purchase order',
  receiving: 'Goods receipt',
  issue: 'Issue to job',
}

export const PARTS_STEP_ORDER: readonly PartsStep[] = [
  'request',
  'stock_check',
  'supplier_quotes',
  'pick',
  'customer_approval',
  'purchase_order',
  'receiving',
  'issue',
]

/** The status chip of one request line: the variant carries the colour role
 *  (blue for done and in hand, orange where the desk still has to act). */
export function lineChip(state: PartsLineState, quoteCount: number): { variant: StatusVariant; label: string } {
  switch (state) {
    case 'reserved':
      return { variant: 'positive', label: 'Reserved' }
    case 'rfq':
      return quoteCount > 0
        ? { variant: 'attention', label: 'Quotes received · choose a supplier' }
        : { variant: 'attention', label: 'Waiting for supplier quotes' }
    case 'picked':
      return { variant: 'positive', label: 'Supplier chosen' }
    case 'ordered':
      return { variant: 'positive', label: 'On a purchase order' }
    case 'received':
      return { variant: 'positive', label: 'Received' }
    case 'waiting_replacement':
      return { variant: 'attention', label: 'Waiting for replacement' }
    case 'issued':
      return { variant: 'final', label: 'Issued' }
    case 'declined':
      return { variant: 'neutral', label: 'Declined by customer' }
    case 'returned_to_stock':
      return { variant: 'neutral', label: 'Returned to stock' }
    case 'returned_to_supplier':
      return { variant: 'neutral', label: 'Returned to supplier' }
  }
}

export function LineChip({ state, quoteCount }: { state: PartsLineState; quoteCount: number }) {
  const { t } = usePreferences()
  const chip = lineChip(state, quoteCount)
  return <StatusChip variant={chip.variant}>{t(chip.label)}</StatusChip>
}

/** The server's own wording of a refusal, in the session's language. */
export function useRefusalText(): (messages: { en: string; ar: string }) => string {
  const { rtl } = usePreferences()
  return (messages) => (rtl ? messages.ar : messages.en)
}

/** The text for any failed call: the server's own localized messages when it
 *  sent them, else one translated line. Never the server's English `message`. */
export function useErrorText(): (error: unknown) => string {
  const text = useRefusalText()
  const { t } = usePreferences()
  return (error) => (error instanceof RepositoryError && error.messages ? text(error.messages) : t('The request failed.'))
}

/** One translated sentence with its numbers set in LTR mono spans, so a
 *  figure never splits or reorders inside Arabic text. `{name}` marks a slot. */
export function useTemplate(): (key: string, values: Record<string, number | string>) => ReactNode {
  const { t } = usePreferences()
  return (key, values) =>
    t(key)
      .split(/(\{\w+\})/)
      .map((part, index) => {
        const slot = /^\{(\w+)\}$/.exec(part)
        return slot && slot[1] in values ? (
          <span key={index} dir="ltr" className="font-mono">
            {values[slot[1]]}
          </span>
        ) : (
          part
        )
      })
}

/** The contract's wording for a refusal kind, in the session's language. Used
 *  where the screen knows the rule (the price has expired) without a server
 *  answer in hand. */
export function useMessageText(): (key: PartsFlowMessageKey) => string {
  const { rtl } = usePreferences()
  return (key) => (rtl ? PARTS_FLOW_MESSAGES[key].ar : PARTS_FLOW_MESSAGES[key].en)
}

/** A refusal the person acts on, as a blocking orange alert. The text is the
 *  server's, in both languages, so it is never a copy kept in step here. */
export function RefusalAlert({
  kind,
  messages,
  children,
}: {
  kind: PartsRefusalKind
  messages: { en: string; ar: string }
  children?: ReactNode
}) {
  const text = useRefusalText()
  const { t } = usePreferences()
  return (
    <div data-testid={`parts-refusal-${kind}`}>
      <Alert variant="warning" title={t('Blocked')}>
        <p className="m-0">{text(messages)}</p>
        {children}
      </Alert>
    </div>
  )
}

export { partsRefusal }

/** Shown where the build has no API: the flow is a set of server records, so
 *  there is nothing honest to draw. */
export function PartsFlowUnavailable() {
  const { t } = usePreferences()
  return (
    <Card padded className="flex flex-col gap-2" data-testid="parts-flow-unavailable">
      <h2 className="m-0 font-display text-xl font-bold text-heading">{t('The parts flow needs the server')}</h2>
      <p className="m-0 text-sm text-muted">
        {t('This build is not connected to a SALIS AUTO server, so no parts request can be read or changed here.')}
      </p>
    </Card>
  )
}

/** A failed read: the server's refusal when it sent one in both languages,
 *  otherwise the generic retry state. */
export function ReadError({ error, onRetry, title }: { error: unknown; onRetry: () => void; title: string }) {
  const { t } = usePreferences()
  const text = useRefusalText()
  const forbidden = error instanceof RepositoryError && error.status === 403
  const notFound = error instanceof RepositoryError && error.status === 404
  return (
    <ErrorState
      title={t(title)}
      description={
        forbidden
          ? t('Your role does not have access to this.')
          : notFound
            ? t('This record does not exist, or it belongs to another workshop.')
            : error instanceof RepositoryError && error.messages
              ? text(error.messages)
              : undefined
      }
      onRetry={onRetry}
    />
  )
}
