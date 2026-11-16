/** InvoiceDetail's presentational pieces — the lines table, the chatter and
 *  its entries, the matched-payments strip and the small layout helpers —
 *  split out so the screen stays under the 1,000-line ratchet. Moved
 *  unchanged; the screen owns all data loading. */
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { DATE_TIME, formatDate } from '@/lib/format'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { AccountPaymentStateChip } from '@/components/ui/AccountPaymentStateChip'
import { PaymentStateChip } from '@/components/ui/PaymentStateChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fromHalalas, lineUnitHalalas, paymentHalalas, roundHalfUp } from './money'
import { zatcaLabel } from './zatca-label'
import type { InvoiceExtras } from './InvoiceDetail'

export type LineRow = { desc: string; ar?: string; qty: number; part?: string; unit?: number; unitPriceHalalas?: number; kind?: string }

export function LinesTable({ lines, rtl, isMobile }: { lines: readonly LineRow[]; rtl: boolean; isMobile: boolean }) {
  const { t } = usePreferences()
  if (lines.length === 0) {
    return (
      <EmptyState
        icon="List"
        title={t('No line items')}
        description={t('This invoice carries no priced lines.')}
      />
    )
  }
  if (isMobile) {
    /* Five columns in 358px wrap every word of the item name, so on a phone
     * each line reads as a small card: item and amount on top, code and
     * qty × unit price beneath. */
    return (
      <ul className="m-0 flex list-none flex-col p-0">
        {lines.map((line, index) => (
          <li key={`${line.part || line.desc}-${index}`} className="flex flex-col gap-1 border-0 border-t border-solid border-border py-3">
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0 text-sm text-body">{rtl && line.ar ? line.ar : line.desc}</span>
              <Money
                sar={fromHalalas(roundHalfUp(line.qty * lineUnitHalalas(line)))}
                className="flex-shrink-0 font-semibold text-heading"
              />
            </div>
            <div className="flex items-center justify-between gap-3 text-xs text-muted">
              <span className="font-mono" dir="ltr">{line.part || '—'}</span>
              <span className="flex items-center gap-1" dir="ltr">
                <span className="font-mono">{line.qty} ×</span>
                <Money sar={fromHalalas(lineUnitHalalas(line))} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <Th align="start">{t('Item')}</Th>
            <Th align="start">{t('Code')}</Th>
            <Th align="end">{t('Qty')}</Th>
            <Th align="end">{t('Unit price')}</Th>
            <Th align="end">{t('Amount')}</Th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={`${line.part || line.desc}-${index}`}>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 align-top text-body">
                {rtl && line.ar ? line.ar : line.desc}
              </td>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 align-top">
                <span className="font-mono text-xs text-muted" dir="ltr">{line.part || '—'}</span>
              </td>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 text-end align-top text-body">
                <span dir="ltr" className="font-mono">{line.qty}</span>
              </td>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 text-end align-top">
                <Money sar={fromHalalas(lineUnitHalalas(line))} className="text-body" />
              </td>
              <td className="border-0 border-b border-solid border-border px-2.5 py-2.5 text-end align-top">
                <Money
                  sar={fromHalalas(roundHalfUp(line.qty * lineUnitHalalas(line)))}
                  className="font-semibold text-heading"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export type PaymentRow = { date: string; method: string; ar_method?: string; ref?: string; amount?: number; amountHalalas?: number }

/** The chatter, from what the records hold: each payment, the ZATCA state,
 *  the issue and the draft's creation — newest first. Nothing here is a
 *  message a person wrote; invoices have no notes endpoint, so the board's
 *  log-note and activity buttons are not drawn. */
export function Chatter({
  payments,
  invoice,
  extras,
  rtl,
  language,
}: {
  payments: readonly PaymentRow[]
  invoice: { id: string; status: string }
  extras: InvoiceExtras
  rtl: boolean
  language: Parameters<typeof formatDate>[1]
}) {
  const { t } = usePreferences()
  const stamp = (value: string) => (
    <span dir="ltr" className="font-mono">{formatDate(value, language, DATE_TIME)}</span>
  )
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {payments.length === 0 ? (
        <LogEntry title={t('No payments yet')} muted>
          {t('Record one from the actions above.')}
        </LogEntry>
      ) : (
        payments.map((payment, index) => (
          <LogEntry
            key={`${payment.ref || 'payment'}-${index}`}
            title={
              <>
                {t('Payment recorded')}{' '}
                {payment.ref ? <span dir="ltr" className="font-mono">{payment.ref}</span> : null}
              </>
            }
          >
            <Money sar={fromHalalas(paymentHalalas(payment))} className="font-semibold text-heading" />
            {' · '}
            {rtl && payment.ar_method ? payment.ar_method : t(payment.method)}
            {' · '}
            <span dir="ltr" className="font-mono">{t(payment.date)}</span>
          </LogEntry>
        ))
      )}
      {extras.zatcaStatus ? (
        <LogEntry title={t(zatcaLabel(invoice.status, extras.zatcaStatus))}>
          {extras.zatcaUuid ? (
            <>
              UUID <span dir="ltr" className="font-mono">{extras.zatcaUuid}</span>
            </>
          ) : null}
        </LogEntry>
      ) : null}
      {extras.issuedAt ? (
        <LogEntry
          title={invoice.status === 'pending_clearance' ? t('Issued, awaiting ZATCA clearance') : t('Issued and posted')}
        >
          {stamp(extras.issuedAt)}
        </LogEntry>
      ) : null}
      {extras._createdAt ? <LogEntry title={t('Draft created')}>{stamp(extras._createdAt)}</LogEntry> : null}
    </ol>
  )
}

function LogEntry({ title, children, muted }: { title: ReactNode; children?: ReactNode; muted?: boolean }) {
  return (
    <li className="flex flex-col gap-0.5 border-0 border-b border-solid border-border py-2.5 text-[13px] last:border-b-0">
      <strong className={muted ? 'font-semibold text-muted' : 'font-semibold text-heading'}>{title}</strong>
      {children ? <span className="text-muted">{children}</span> : null}
    </li>
  )
}

export function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="m-0 mt-0.5 font-semibold text-heading">{children}</dd>
    </div>
  )
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="m-0 flex flex-wrap items-center gap-1.5 rounded-lg border border-orange-tint-border bg-orange-tint px-3 py-2 text-[13px] text-orange-ink"
    >
      <Icon name="AlertTriangle" size={15} className="flex-shrink-0 text-salis-orange-ink" />
      {children}
    </p>
  )
}

function Th({ children, align }: { children: ReactNode; align: 'start' | 'end' }) {
  return (
    <th
      scope="col"
      className={cn(
        'border-0 border-b border-solid border-border px-2.5 py-2.5 text-xs font-semibold text-muted',
        align === 'end' ? 'text-end' : 'text-start'
      )}
    >
      {children}
    </th>
  )
}

/** The payments matched against this invoice's move in Accounting (finance
 *  F1-07): each with the amount it settled, its journal and its own state,
 *  under the invoice's payment state. Renders nothing for an invoice with no
 *  move yet or no match — the chatter above still lists every payment taken. */
export function MatchedPayments({
  matched,
  paymentState,
}: {
  matched: readonly { paymentId: string; amountHalalas: number; paymentDate: string; state: string; journalCode: string | null }[]
  paymentState: string | null
}) {
  const { t } = usePreferences()
  if (matched.length === 0) return null
  return (
    <div className="border-t border-border">
      <div className="flex items-center justify-between gap-3 px-[18px] py-[13px]">
        <p className="font-display text-sm font-bold text-heading">{t('Matched in Accounting')}</p>
        <PaymentStateChip state={paymentState} />
      </div>
      <div className="flex flex-col">
        {matched.map((payment) => (
          <div key={payment.paymentId} className="flex items-center gap-3 border-t border-border px-[18px] py-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[12px] text-heading" dir="ltr">
                {payment.journalCode ?? '—'} · {payment.paymentDate}
              </p>
            </div>
            <AccountPaymentStateChip state={payment.state} />
            <Money sar={fromHalalas(payment.amountHalalas)} className="font-semibold text-heading" />
          </div>
        ))}
      </div>
    </div>
  )
}
