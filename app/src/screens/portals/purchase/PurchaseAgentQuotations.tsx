import { useMemo, useState } from 'react'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection } from '@/data/useCollection'
import { NetworkBadge, quotedPartsLabel, type NetworkRequest, type Quotation } from '@/screens/network/parts-network/bits'
import { rowId } from '../../registry/writes'

/** Quotations (BLK-013). Previously an honest GAP state (BLK-004 bucket C),
 *  on the belief that supplier quotations had "no live collection
 *  (`partsNetworkQuotes`) behind them" — the same concept `PartsNetwork.tsx`'s
 *  `PartsNetworkQuotations` (module `network`) already reads. That belief was
 *  stale: `partsNetworkQuotations` is real, and a `procurement` principal
 *  already holds full access to the `network` module (`packages/contract/src/
 *  rbac.ts`), so this is exactly the data a purchase agent's own quotations
 *  view should show.
 *
 *  This portal surface is read-only: accepting a quotation commits to an
 *  order and rejects every other quote on the request in one server
 *  transaction, an action `PartsNetworkQuotations` already owns. Duplicating
 *  it here risks two screens disagreeing about what "accept" does, so this
 *  view lists and links back to the request rather than re-implementing the
 *  action. */
export function PurchaseAgentQuotations() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const quotations = useCollection('partsNetworkQuotations')
  const requests = useCollection('partsNetworkRequests')
  const [query, setQuery] = useState('')

  const requestByRef = useMemo(() => {
    const map = new Map<string, NetworkRequest>()
    for (const r of requests.data ?? []) {
      const id = rowId(r)
      if (id) map.set(id, r)
    }
    return map
  }, [requests.data])

  const rows = quotations.data ?? []

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((q) => {
      const request = requestByRef.get(q.requestId)
      return [q.code, q.memberName, request?.partName].filter(Boolean).some((v) => String(v).toLowerCase().includes(needle))
    })
  }, [rows, query, requestByRef])

  const kpis = [
    { label: t('Total Quotations'), value: rows.length.toString(), icon: 'FileText', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Pending'), value: rows.filter((q) => q.status === 'pending').length.toString(), icon: 'Clock', bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
    { label: t('Accepted'), value: rows.filter((q) => q.status === 'accepted').length.toString(), icon: 'CheckCircle', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Rejected'), value: rows.filter((q) => q.status === 'rejected').length.toString(), icon: 'XCircle', bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
  ]

  const columns: Column<Quotation>[] = [
    { header: t('Quotation'), cell: (q) => <span dir="ltr">{q.code}</span> },
    /* Named from the lines the quote prices, not the request header's line 1. */
    { header: t('Request'), cell: (q) => quotedPartsLabel(q, requestByRef.get(q.requestId), t) ?? t('Unknown request') },
    { header: t('Member'), cell: (q) => q.memberName },
    /* A quote over several part lines has a price and an availability per
     * line, so the single figures read «By line»; the total is the quote's. */
    { header: t('Unit Price'), cell: (q) => (q.lines.length > 1 ? t('By line') : <span dir="ltr">{q.unitPrice}</span>) },
    { header: t('Available'), cell: (q) => (q.lines.length > 1 ? t('By line') : q.qtyAvailable) },
    { header: t('Total'), cell: (q) => <span dir="ltr">{q.total}</span> },
    { header: t('Lead Time'), cell: (q) => (q.leadTimeDays == null ? '—' : `${q.leadTimeDays} ${t('days')}`) },
    { header: t('Condition'), cell: (q) => <NetworkBadge dictionary="condition" value={q.condition} /> },
    { header: t('Status'), cell: (q) => <NetworkBadge dictionary="quotationStatus" value={q.status} /> },
  ]

  if (quotations.isError) {
    return <ErrorState description={quotations.error?.message} onRetry={() => void quotations.refetch()} />
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {isMobile ? (
        <MobilePageHeader icon="FileText" title="Quotations" subtitle="Supplier quotation management" />
      ) : (
        <PageHeader icon="FileText" title={t('Quotations')} subtitle={t('Supplier quotation management')} />
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      <Input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t('Search quotations...')}
        aria-label={t('Search quotations')}
        className={isMobile ? 'w-full' : 'max-w-xs'}
      />

      {quotations.isLoading ? (
        <Loading label={t('Loading quotations...')} />
      ) : (
        <DataTable
          caption="Parts network quotations"
          columns={columns}
          rows={filtered}
          rowKey={(q) => rowId(q) ?? q.code}
          empty={
            <EmptyState
              icon="FileText"
              title={t('No quotations yet')}
              description={t('Quotations received from the network appear here.')}
            />
          }
          mobileCard={(q) => (
            <>
              <MobileCardHeader title={q.code} code trailing={<NetworkBadge dictionary="quotationStatus" value={q.status} />} />
              <MobileCardRow label={t('Request')}>{quotedPartsLabel(q, requestByRef.get(q.requestId), t) ?? t('Unknown request')}</MobileCardRow>
              <MobileCardRow label={t('Member')}>{q.memberName}</MobileCardRow>
              <MobileCardRow label={t('Unit Price')}>{q.lines.length > 1 ? t('By line') : q.unitPrice}</MobileCardRow>
              <MobileCardRow label={t('Total')}>{q.total}</MobileCardRow>
            </>
          )}
        />
      )}
    </div>
  )
}
