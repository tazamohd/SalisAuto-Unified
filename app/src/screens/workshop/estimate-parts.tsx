/** The panels either `Estimate` composition renders.
 *
 *  Split out of `WorkshopEstimate.tsx` for the reason `inspection-parts.tsx`
 *  and `job-card-detail-parts.tsx` were split out of theirs:
 *  `check-ux-ratchet` holds `sourceFilesOver1000Loc` at zero and a screen
 *  carrying two full compositions plus its panels reaches it.
 *
 *  Boards: `Estimate{,.Dark}.dc.html` and `Estimate.Mobile{,.Dark}.dc.html` in
 *  `project/workshop-flow/` — not `project/`, which holds the previous bundle
 *  under the same names.
 */
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Money, SummaryRow } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { RowOf } from '@/data/useCollection'
import type { EstimateLineRow } from './api'
import { NOT_RECORDED } from './job-card-detail-parts'

export type Finding = RowOf<'inspectionFindings'>

/** The two tags the boards put beside a group heading. Blue carries the work
 *  the estimate commits to, orange the work the customer may still decline —
 *  the brand has no third hue and needs none here. */
type GroupTone = 'required' | 'optional'

const TAG: Record<GroupTone, string> = {
  required: 'bg-blue-tint text-salis-blue-ink',
  optional: 'bg-orange-tint text-salis-orange-ink',
}

const TAG_LABEL: Record<GroupTone, string> = {
  required: 'Required',
  optional: 'Customer optional',
}

/** How a released finding's rung reads. Same words the inspection screen's
 *  escalation chips use, so one severity does not read two ways across the
 *  flow. */
const SEVERITY_LABEL: Record<string, string> = {
  ok: 'OK',
  monitor: 'Monitor',
  attention: 'Attention',
  urgent: 'Urgent',
  unsafe: 'Unsafe',
}

function GroupShell({
  titleKey,
  tone,
  children,
  action,
}: {
  titleKey: string
  tone: GroupTone
  children: React.ReactNode
  action?: React.ReactNode
}) {
  const { t, tPair } = usePreferences()
  const heading = tPair(titleKey)

  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between gap-4 px-6 pb-3 pt-5">
        <h2 className="m-0 flex min-w-0 flex-col font-display text-title-md text-heading">
          {heading.primary}
          {heading.secondary ? (
            <span className="font-ui text-label font-medium text-muted">{heading.secondary}</span>
          ) : null}
        </h2>
        <span
          className={cn(
            'inline-flex h-7 flex-shrink-0 items-center whitespace-nowrap rounded-full px-3 font-action text-label font-semibold',
            TAG[tone]
          )}
        >
          {t(TAG_LABEL[tone])}
        </span>
      </div>
      {children}
      {action ? <div className="px-6 pb-4 pt-3">{action}</div> : null}
    </Card>
  )
}

/** One of the boards' two priced groups — parts, or labour.
 *
 *  THE BOARD'S "Incl." CHECKBOX COLUMN IS ABSENT, and that is a data question
 *  rather than a layout one. `estimateLine` carries no included flag, and
 *  `PATCH /estimates/:id` replaces the whole set — so unticking a box could
 *  only mean deleting the line, losing its description, quantity and price,
 *  which is not what a box you can tick again promises. The accepted-subset
 *  shape that does exist, `acceptedLineIds`, belongs to the *customer's*
 *  approval and not to the advisor's draft. The totals are the server's, too,
 *  so an unticked line could not move them.
 *
 *  The per-row amount is a display-only `qty × unit`, which is what every
 *  other line-item table in the app shows and is not a money decision: the
 *  subtotal, the VAT and the total all come from the server. */
export function PricedGroup({
  titleKey,
  tone,
  rows,
  loading,
  error,
  onRetry,
  emptyDescription,
  quantityKey,
  captionKey,
  compact,
}: {
  titleKey: string
  tone: GroupTone
  rows: readonly EstimateLineRow[]
  loading: boolean
  error?: string
  onRetry: () => void
  emptyDescription: string
  /** The boards head this column "Qty" for parts and "Hours" for labour. */
  quantityKey: 'Quantity' | 'Hours'
  /** The table's own caption, which says what the table is rather than
   *  repeating the heading above it. Both readings are already in the
   *  dictionaries. */
  captionKey: string
  compact?: boolean
}) {
  const { t } = usePreferences()

  const body = error ? (
    <div className="px-6 pb-5">
      <ErrorState title={t("Couldn't load this")} description={error} onRetry={onRetry} />
    </div>
  ) : loading ? (
    <div className="px-6 pb-5">
      <Loading inline label={t('Loading line items...')} />
    </div>
  ) : rows.length === 0 ? (
    <div className="px-6 pb-5">
      <EmptyState icon="ReceiptText" title="No line items to show" description={emptyDescription} />
    </div>
  ) : compact ? (
    <div className="flex flex-col px-5 pb-2">
      {rows.map((row) => (
        <div
          key={row.id}
          className="flex min-h-14 items-center gap-3 border-t border-border py-1.5 first:border-t-0"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-label font-semibold text-body">{row.description}</span>
            <span dir="ltr" className="font-mono text-caption text-muted">
              {formatQuantity(row, quantityKey)}
            </span>
          </span>
          <Money
            sar={(row.qty * row.unitPriceHalalas) / 100}
            bare
            className="text-label font-semibold"
          />
        </div>
      ))}
    </div>
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-label">
        <caption className="sr-only">{t(captionKey)}</caption>
        <thead>
          <tr className="bg-page-alt text-start">
            <th scope="col" className="border-b border-border px-6 py-2.5 text-start font-semibold">
              {t('Item')}
            </th>
            <th scope="col" className="border-b border-border px-3 py-2.5 text-end font-semibold">
              {t(quantityKey)}
            </th>
            <th scope="col" className="border-b border-border px-3 py-2.5 text-end font-semibold">
              {t('Rate')}
            </th>
            <th scope="col" className="border-b border-border px-6 py-2.5 text-end font-semibold">
              {t('Amount')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="border-b border-border px-6 py-2.5">
                <span className="block font-semibold text-body">{row.description}</span>
                {row.descriptionAr ? (
                  <span className="block text-caption text-muted">{row.descriptionAr}</span>
                ) : null}
              </td>
              <td dir="ltr" className="border-b border-border px-3 py-2.5 text-end font-mono">
                {formatQuantity(row, quantityKey)}
              </td>
              <td
                dir="ltr"
                className="border-b border-border px-3 py-2.5 text-end font-mono text-muted"
              >
                <Money sar={row.unitPriceHalalas / 100} bare />
              </td>
              <td className="border-b border-border px-6 py-2.5 text-end">
                <Money
                  sar={(row.qty * row.unitPriceHalalas) / 100}
                  bare
                  className="font-semibold"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  /* The board's "+ Add line" is absent: there is no per-line create route. The
     two write paths that do exist both ship — a canned job's lines through the
     full-replace PATCH, and a finding priced and released onto the estimate by
     the server in one transaction. */
  return (
    <GroupShell titleKey={titleKey} tone={tone}>
      {body}
    </GroupShell>
  )
}

function formatQuantity(row: EstimateLineRow, quantityKey: 'Quantity' | 'Hours'): string {
  return quantityKey === 'Hours' ? row.qty.toFixed(1) : String(row.qty)
}

/** The boards' third group — what the inspection proposed and nobody has
 *  priced yet.
 *
 *  These are this card's findings with no `estimateLineId`: proposed, on
 *  nobody's estimate, which is exactly what the board's "customer optional"
 *  tag claims. **They carry no amount, and the boards' figures for them cannot
 *  be shown** — a finding has no price until a service advisor sets one, and
 *  setting it is the same act as putting it on the estimate
 *  (`POST /inspection-findings/:id/advisor-release` appends the line and links
 *  the finding in one transaction). So the row shows the item and its rung,
 *  and the control opens the review flow that prices it.
 *
 *  Nor can the boards' quantity and rate be shown even after release: the
 *  release records one price, not a quantity times a rate. */
export function RecommendedGroup({
  findings,
  mayRelease,
  onReview,
  compact,
}: {
  findings: readonly Finding[]
  mayRelease: boolean
  onReview: (finding: Finding) => void
  compact?: boolean
}) {
  const { t } = usePreferences()

  return (
    <GroupShell titleKey="Recommended from inspection" tone="optional">
      {findings.length === 0 ? (
        <div className="px-6 pb-5">
          {/* Title only. A description here would need Arabic no artboard
              writes, and the work-items empty state already set the precedent:
              ship the covered title rather than a sentence translated by
              guess. */}
          <EmptyState icon="SearchCheck" title="No findings" />
        </div>
      ) : (
        <div className={cn('flex flex-col pb-2', compact ? 'px-5' : 'px-6')}>
          {findings.map((finding) => (
            <div
              key={finding._id ?? finding.item}
              className="flex min-h-14 flex-wrap items-center gap-3 border-t border-border py-2 first:border-t-0"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-label font-semibold text-body">{finding.item}</span>
                {finding.itemAr ? (
                  <span className="truncate text-caption text-muted">{finding.itemAr}</span>
                ) : null}
              </span>
              <span className="inline-flex h-6 flex-shrink-0 items-center whitespace-nowrap rounded bg-orange-tint px-2 font-action text-caption font-semibold text-salis-orange-ink">
                {t(SEVERITY_LABEL[finding.severity] ?? finding.severity)}
              </span>
              {mayRelease ? (
                <Button variant="outline" size="sm" onClick={() => onReview(finding)}>
                  <Icon name="Plus" size={14} />
                  {t('Add to estimate')}
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </GroupShell>
  )
}

/** The boards' Summary panel.
 *
 *  Subtotal, VAT and total are the server's own figures off `estimates`
 *  (`subtotalHalalas`, `taxHalalas`, `totalHalalas`) — summed from the lines
 *  where money is decided, so the screen shows a split it never computed.
 *
 *  THE BOARDS' "Parts" AND "Labour" SUBTOTALS ARE ABSENT. The row carries no
 *  per-kind split, so producing one means summing line amounts by `kind` in
 *  the browser, which is a frontend financial calculation and forbidden
 *  outright. Same finding as the job-card board's parts/labour split.
 *
 *  So is the boards' "includes a 6-month labour warranty" note: no warranty
 *  term is recorded against an estimate, and a screen is not the place to
 *  promise one.
 *
 *  With no estimate linked the three rows read zero, which this repository has
 *  already settled as the honest display and which
 *  `tests/unit/derivations.test.ts` pins with its own argument: zero is the sum
 *  of no lines, not a figure anyone invented. The board's label for the last
 *  row is "Total", so that is what it says. */
export function SummaryPanel({
  subtotal,
  vat,
  total,
  partsSar,
  labourSar,
}: {
  subtotal: number
  vat: number
  total: number
  /** The two group subtotals the boards' summary opens with, before the
   *  line: parts, then labour. Optional — absent, the card reads exactly as
   *  before. They are display aids over the caller's own draft lines; the
   *  authoritative subtotal, VAT and total below stay the server's. */
  partsSar?: number
  labourSar?: number
}) {
  const { t } = usePreferences()

  return (
    <Card className="flex flex-col gap-2.5 p-6">
      <h2 className="m-0 mb-1.5 font-display text-title-md text-heading">{t('Summary')}</h2>
      {partsSar !== undefined ? <SummaryRow label={t('Parts')} sar={partsSar} /> : null}
      {labourSar !== undefined ? <SummaryRow label={t('Labour')} sar={labourSar} /> : null}
      <SummaryRow label={t('Subtotal')} sar={subtotal} />
      <SummaryRow label={t('VAT (15%)')} sar={vat} />
      <div className="flex items-baseline justify-between border-t border-border pt-3">
        <span className="text-copy font-semibold text-heading">{t('Total')}</span>
        <Money sar={total} className="text-[24px] font-semibold leading-8 text-heading" />
      </div>
    </Card>
  )
}

/** The boards' "Send for approval" panel, minus the channel picker.
 *
 *  THE BOARDS PUT THREE CHANNELS IN ONE RADIOGROUP — WhatsApp, SMS and Print.
 *  Two of those are real and `EstimateCustomerPanel` already owns them, with
 *  the provider's own refusals surfaced in words; Print is not a messaging
 *  channel at all but the print view, so it ships as the boards' own separate
 *  preview control rather than as a third radio that would send nothing.
 *
 *  The customer's number is read off the customer record and hidden from the
 *  roles `FIELD_RULES` hides contact details from, rather than printed because
 *  the board prints one.
 *
 *  The channel choice, the send itself and the signature state are
 *  `EstimateCustomerPanel`'s, which renders its own panel and is not wrapped
 *  here — one send mechanism, in the component that already owned it. */
export function SendPanel({
  phone,
  hideContact,
  printTo,
}: {
  phone?: string
  hideContact: boolean
  printTo: string | null
}) {
  const { t } = usePreferences()

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Send for approval')}</h2>
      {hideContact ? (
        <p className="m-0 text-label text-muted" title={t('Hidden for your role')}>
          {NOT_RECORDED}
        </p>
      ) : phone ? (
        <a
          href={`tel:${phone.replace(/\s/g, '')}`}
          dir="ltr"
          className="font-mono text-label font-semibold"
        >
          {phone}
        </a>
      ) : null}
      {printTo ? (
        <Link
          to={printTo}
          className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-card px-4 font-action text-label font-semibold text-body no-underline hover:no-underline"
        >
          <Icon name="Printer" size={16} />
          <span className="ms-2">{t('Preview PDF')}</span>
        </Link>
      ) : null}
    </Card>
  )
}
