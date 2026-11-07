import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import { isLive, receivablesApi, type PartnerKind, type PartnerLedgerLine } from '@/data/repository'
import { receivables, receivablesFailureMessage } from './receivables-api'

/** The partner ledger — Phase 2 of docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  One statement, one endpoint, both sides: every document that created an
 *  obligation and every payment that discharged it, in date order, with a
 *  running balance. `GET /accounting/reports/partner-ledger`.
 *
 *  **The running balance is the server's.** It is a window function over the
 *  whole period, starting from a server-computed opening balance, so the
 *  figure on the fortieth row is right whether or not this screen ever held
 *  the first thirty-nine. A client that accumulated the rows it was given
 *  would print a statement whose opening balance was wherever its page
 *  happened to start — which is exactly the §A10 line in `reporting.ts`.
 *
 *  **The sign convention**, said on the screen because a statement that gets
 *  it backwards still adds up: a positive balance is what the partner owes
 *  *us* on the customer side and what *we* owe them on the supplier side. So
 *  each side's balance reads "outstanding", never "net of direction".
 */

const KIND_LABEL: Record<string, string> = {
  invoice: 'Invoice',
  payment: 'Payment received',
  credit_note: 'Credit note',
  supplier_bill: 'Supplier bill',
  supplier_payment: 'Payment made',
}

export function PartnerLedgerPanel() {
  const { t } = usePreferences()
  const [kind, setKind] = useState<PartnerKind>('customer')
  const [partnerId, setPartnerId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const customers = useCollection('customers', { pageSize: 200, sort: 'name:asc' })
  const suppliers = useCollection('suppliers', { pageSize: 200, sort: 'name:asc' })

  const partners = useMemo(() => {
    const rows = (kind === 'customer' ? customers.data : suppliers.data) ?? []
    return (rows as unknown as readonly Record<string, unknown>[])
      .map((row) => ({ id: String(row._id ?? ''), name: String(row.name ?? '') }))
      .filter((row) => row.id && row.name)
  }, [kind, customers.data, suppliers.data])

  const report = useQuery({
    queryKey: ['partner-ledger', kind, partnerId, from, to] as const,
    queryFn: () =>
      receivables.partnerLedger({
        partnerKind: kind,
        partnerId,
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      }),
    enabled: Boolean(receivablesApi) && isLive && partnerId !== '',
  })
  const data = report.data

  const columns: Column<PartnerLedgerLine>[] = [
    { header: 'Date', cell: (l) => l.onDate, code: true },
    { header: 'Document', cell: (l) => l.docCode ?? '—', code: true },
    { header: 'Kind', cell: (l) => t(KIND_LABEL[l.kind] ?? l.kind) },
    {
      header: 'Charged',
      cell: (l) =>
        l.signedHalalas > 0 ? (
          <span dir="ltr" className="font-mono text-heading">{l.signed}</span>
        ) : (
          '—'
        ),
      className: 'text-end',
    },
    {
      header: 'Settled',
      cell: (l) =>
        l.signedHalalas < 0 ? (
          <span dir="ltr" className="font-mono text-heading">{l.signed}</span>
        ) : (
          '—'
        ),
      className: 'text-end',
    },
    {
      header: 'Balance',
      cell: (l) => <span dir="ltr" className="font-mono font-bold text-heading">{l.balance}</span>,
      className: 'text-end',
    },
  ]

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-base font-bold text-heading">{t('Partner statement')}</h2>
        <p className="m-0 text-[12.5px] text-muted">
          {t(
            'Everything that has passed between the workshop and one customer or supplier, with the balance after each line. The balance is computed by the server over the whole period.',
          )}
        </p>
      </div>

      {!receivablesApi || !isLive ? (
        <Alert variant="info" title={t('This statement is a server figure')}>
          <p className="m-0">
            {t(
              'The running balance is computed by the server over the whole period, not by adding up the rows on this page. This build has no API configured, so no figure is shown.',
            )}
          </p>
          <p className="m-0 mt-1 font-mono text-[11.5px]" dir="ltr">
            GET /accounting/reports/partner-ledger
          </p>
        </Alert>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <ChipGroup label={t('Partner')}>
              {(['customer', 'supplier'] as const).map((option) => (
                <Chip
                  key={option}
                  label={t(option === 'customer' ? 'Customer' : 'Supplier')}
                  selected={kind === option}
                  onToggle={() => {
                    setKind(option)
                    setPartnerId('')
                  }}
                />
              ))}
            </ChipGroup>
            <div className="min-w-[14rem] flex-1">
              <label
                htmlFor="partner-ledger-partner"
                className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted"
              >
                {t(kind === 'customer' ? 'Customer' : 'Supplier')}
              </label>
              <Select
                id="partner-ledger-partner"
                value={partnerId}
                onChange={(e) => setPartnerId(e.target.value)}
                className="h-11 w-full bg-inset px-3.5 font-action text-sm"
              >
                <option value="">{t('Choose one')}</option>
                {partners.map((partner) => (
                  <option key={partner.id} value={partner.id}>
                    {partner.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="partner-ledger-from" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
                {t('From')}
              </label>
              <Input
                id="partner-ledger-from"
                type="date"
                inputSize="md"
                dir="ltr"
                value={from}
                aria-label={t('Statement period start')}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="partner-ledger-to" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
                {t('To')}
              </label>
              <Input
                id="partner-ledger-to"
                type="date"
                inputSize="md"
                dir="ltr"
                value={to}
                aria-label={t('Statement period end')}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
          </div>

          {partnerId === '' ? (
            <p className="m-0 text-[12.5px] text-muted">
              {t('Choose a customer or a supplier to read their statement.')}
            </p>
          ) : report.isLoading ? (
            <Loading label={t('Reading the statement…')} />
          ) : report.isError ? (
            <ErrorState
              description={receivablesFailureMessage(report.error, t('The statement could not be read.'))}
              onRetry={() => void report.refetch()}
            />
          ) : data ? (
            <>
              <Card className="rounded-xl p-4">
                <p className="m-0 text-xs font-semibold text-heading">
                  {data.partnerName}{' '}
                  <span className="font-normal text-muted" dir="ltr">
                    ({data.period.from} → {data.period.to})
                  </span>
                </p>
                <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0 md:grid-cols-4">
                  <li className="rounded-lg bg-inset p-3">
                    <p className="m-0 text-[11px] font-medium text-muted">{t('Opening balance')}</p>
                    <p className="m-0 mt-1 font-mono text-sm font-bold text-heading" dir="ltr">{data.totals.opening}</p>
                  </li>
                  <li className="rounded-lg bg-inset p-3">
                    <p className="m-0 text-[11px] font-medium text-muted">{t('Charged in period')}</p>
                    <p className="m-0 mt-1 font-mono text-sm font-bold text-heading" dir="ltr">{data.totals.charged}</p>
                  </li>
                  <li className="rounded-lg bg-inset p-3">
                    <p className="m-0 text-[11px] font-medium text-muted">{t('Settled in period')}</p>
                    <p className="m-0 mt-1 font-mono text-sm font-bold text-heading" dir="ltr">{data.totals.settled}</p>
                  </li>
                  <li className="rounded-lg bg-inset p-3">
                    <p className="m-0 text-[11px] font-medium text-muted">{t('Closing balance')}</p>
                    <p className="m-0 mt-1 font-mono text-sm font-bold text-heading" dir="ltr">{data.totals.closing}</p>
                  </li>
                </ul>
                <p className="m-0 mt-3 text-[11px] text-muted">
                  {t(
                    kind === 'customer'
                      ? 'A positive balance is what this customer still owes the workshop.'
                      : 'A positive balance is what the workshop still owes this supplier.',
                  )}
                </p>
              </Card>

              <DataTable
                caption="Partner statement with a running balance"
                columns={columns}
                rows={data.rows}
                rowKey={(l, i) => `${l.kind}-${l.docId}-${i}`}
                empty={<EmptyState icon="FileText" title={t('Nothing passed between you in this period')} />}
                mobileCard={(l) => (
                  <>
                    <MobileCardHeader
                      title={l.docCode ?? t(KIND_LABEL[l.kind] ?? l.kind)}
                      trailing={<span dir="ltr" className="font-mono text-sm font-bold text-heading">{l.balance}</span>}
                    />
                    <MobileCardRow label={t('Date')} value={l.onDate} />
                    <MobileCardRow label={t('Kind')}>{t(KIND_LABEL[l.kind] ?? l.kind)}</MobileCardRow>
                    <MobileCardRow label={t('Amount')}>
                      <span dir="ltr" className="font-semibold">{l.signed}</span>
                    </MobileCardRow>
                  </>
                )}
              />

              {data.truncated ? (
                <p className="m-0 text-[12.5px] text-salis-orange">
                  {t(
                    'Only the first lines of this period are listed; narrow the period to see the rest. The balances above cover every line.',
                  )}
                </p>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </section>
  )
}
