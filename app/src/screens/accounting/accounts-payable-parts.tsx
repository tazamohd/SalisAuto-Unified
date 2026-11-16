// Design: project/workshop-flow/SupplierBills.dc.html (and SupplierBills.Mobile.dc.html)
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { formatSar } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { ApAgingBucketKey, PayablesSummary } from '@/data/repository'

/** Panels of the Accounts Payable list, split out of `AccountsPayable.tsx`
 *  to keep that file under the repository's 1000-line ceiling.
 *
 *  The board (SupplierBills) draws the bills due as a card of rows with a
 *  «payment run» panel beside it. The payment run, the open-return card and
 *  the three-way match line are not drawn here: nothing records a batch
 *  payment, a supplier return, or a receipt against a bill (a bill carries
 *  only an optional `purchaseOrderId`). The server's own figures —
 *  outstanding, overdue, due in seven days, and the aging — fill the board's
 *  summary positions instead. */

export const BUCKET_LABEL: Record<ApAgingBucketKey, string> = {
  current: 'Not yet due',
  d1_30: '1–30 days overdue',
  d31_60: '31–60 days overdue',
  d61_90: '61–90 days overdue',
  d90_plus: 'Over 90 days overdue',
}

const sar = (halalas: number) => formatSar(halalas / 100)

/** The four key figures, computed by the server over every open bill. */
export function SummaryKpis({ summary }: { summary: PayablesSummary }) {
  const { t } = usePreferences()
  const kpis = [
    { label: t('Bills outstanding'), value: sar(summary.outstandingHalalas), icon: 'Wallet', tone: TONES.blue, mono: true },
    { label: t('Overdue'), value: sar(summary.overdueHalalas), icon: 'AlertTriangle', tone: TONES.orange, mono: true },
    { label: t('Due in the next 7 days'), value: sar(summary.dueNext7DaysHalalas), icon: 'Calendar', tone: TONES.navy, mono: true },
    { label: t('Open bills'), value: String(summary.openCount), icon: 'FileText', tone: TONES.bright, mono: false },
  ]
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      {kpis.map((k) => (
        <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg={k.tone.bg} fg={k.tone.fg} mono={k.mono} />
      ))}
    </div>
  )
}

/** The aging of open bills, with the note on what the figures are not. */
export function AgingSummary({ summary }: { summary: PayablesSummary }) {
  const { t } = usePreferences()
  return (
    <Card className="rounded-xl p-4">
      <p className="text-xs font-semibold text-heading">
        {t('Aging of open bills')} <span className="font-normal text-muted" dir="ltr">({summary.asOf})</span>
      </p>
      <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 md:grid-cols-5">
        {summary.buckets.map((b) => (
          <li key={b.bucket} className="rounded-lg bg-inset p-3">
            <p className="text-[11px] font-medium text-muted">{t(BUCKET_LABEL[b.bucket])}</p>
            <p className="mt-1 font-mono text-sm font-bold text-heading" dir="ltr">
              {sar(b.balanceHalalas)}
            </p>
            <p className="text-[11px] text-muted">
              {b.count} {t('bills')}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-muted">
        {t('These are bills outstanding, not the accounts-payable ledger balance, which also holds goods received but not yet billed.')}
      </p>
    </Card>
  )
}

/** The board's «Bills due» card: heading over the toolbar and the list. */
export function BillsDueCard({ title, toolbar, children }: { title: string; toolbar: ReactNode; children: ReactNode }) {
  return (
    <Card padded className="flex min-w-0 flex-col gap-3">
      <h2 className="m-0 text-base font-bold text-heading">{title}</h2>
      {toolbar}
      {children}
    </Card>
  )
}
