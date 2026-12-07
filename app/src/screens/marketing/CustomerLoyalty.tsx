import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { fromHalalas } from '@/screens/finance/money'
import {
  loyaltyApi,
  type LoyaltyCustomerLedger,
  type LoyaltyEntryInput,
  type LoyaltyEntryRow,
  type LoyaltyMemberRow,
} from '@/data/repository'
import { ApiRequiredNotice, CustomerPicker, Note, Points, StatusPill } from './crm-loyalty-ui'
import { refusalText } from '@/lib/refusal-text'
import { RepositoryError } from '@/data/repository'

/** Customer Loyalty (BLK-013 wave 2). Was a declarative feature page whose
 *  four tiles — "Enrolled Members", "Points Issued", "Points Redeemed",
 *  "Expiring Soon" — were literal zeros over nothing.
 *
 *  It now reads the append-only points ledger (`server/src/routes/loyalty.ts`):
 *  members with their balance and tier (`GET /crm/loyalty/members`), and one
 *  customer's full ledger (`GET /crm/loyalty/customers/:id`). **A balance is
 *  the sum of the ledger** — computed by the server on every read, never
 *  stored and never computed here.
 *
 *  What staff can do, each re-checked on the server:
 *   - earn — from one of the customer's paid invoices the server lists; the
 *     points are the server's `floor(paid / rate)`, not a typed figure (`crm:c`);
 *   - redeem — refused if it would take the balance below zero, including when
 *     two people redeem at once (`crm:c`);
 *   - adjust — a signed correction with a reason (`crm:e`);
 *   - reverse — appends the exact negation of one entry, at most once (`crm:e`).
 *  Nothing edits or deletes an entry: the database refuses both.
 *
 *  **Named as absent:** point expiry — no expiry policy is recorded. */
export function CustomerLoyalty() {
  const { t, language, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')

  const members = useQuery({
    queryKey: ['crm-loyalty', 'members', query.trim()],
    queryFn: () => loyaltyApi!.members(query.trim() || undefined),
    enabled: loyaltyApi !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="Award" title={t('Customer Loyalty')} subtitle={t('Points balances from the loyalty ledger')} />
  ) : (
    <PageHeader icon="Award" title={t('Customer Loyalty')} subtitle={t('Points balances from the loyalty ledger')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  if (loyaltyApi === null) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="Award"
          title="Customer loyalty needs the live API"
          description="Balances are sums over a server-side ledger. This build has no API, so no member or balance is shown rather than an invented one."
          endpoint="crm/loyalty/members"
        />
      </div>
    )
  }

  const columns: Column<LoyaltyMemberRow>[] = [
    { header: 'Customer', cell: (r) => r.name },
    { header: 'Tier', cell: (r) => r.tier ?? <span className="text-muted">{t('No tier')}</span> },
    { header: 'Balance', cell: (r) => <Points value={r.balance} />, className: 'text-end' },
    { header: 'Lifetime Points', cell: (r) => <Points value={r.lifetime} />, className: 'text-end' },
    { header: 'Last Activity', cell: (r) => (r.lastEntryAt ? formatDate(r.lastEntryAt, language, DATE_TIME) : '—') },
  ]

  const list = members.isLoading ? (
    <Loading />
  ) : members.error ? (
    <Card className="p-6">
      <ErrorState
        description={members.error instanceof RepositoryError ? refusalText(members.error, t, rtl) : members.error.message}
        onRetry={() => void members.refetch()}
      />
    </Card>
  ) : (members.data?.rows.length ?? 0) === 0 ? (
    <Card className="p-4">
      <EmptyState
        icon="Award"
        title={t('No loyalty members yet')}
        description={t('A customer becomes a member with their first ledger entry — earn points on a paid invoice to start.')}
      />
    </Card>
  ) : (
    <DataTable
      caption="Loyalty members"
      columns={columns}
      rows={members.data!.rows}
      rowKey={(r) => r.customerId}
      onRowClick={(r) => setSelected(r.customerId)}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.name} trailing={<Points value={r.balance} />} />
          <MobileCardRow label={t('Tier')} value={r.tier ?? t('No tier')} />
          <MobileCardRow label={t('Lifetime Points')} value={<Points value={r.lifetime} />} />
        </>
      )}
    />
  )

  return (
    <div className={shell}>
      {header}
      {members.data ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Members')}: <span dir="ltr" className="font-mono">{members.data.total}</span>
          {members.data.total > members.data.rows.length ? ` · ${t('showing the most recent')} ${members.data.rows.length}` : ''}
        </p>
      ) : null}
      <div className={isMobile ? 'grid gap-3' : 'flex flex-wrap items-end gap-4'}>
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search members')}
          aria-label={t('Search members')}
          inputSize="sm"
          className="max-w-sm"
        />
        <div className="min-w-0 flex-1">
          <CustomerPicker value={selected} onChange={setSelected} label="Open a customer's ledger" />
        </div>
      </div>
      {list}
      {selected ? <CustomerLedger customerId={selected} onClose={() => setSelected('')} /> : null}
    </div>
  )
}

function CustomerLedger({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const { t, language, rtl } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const canCreate = can('crm', 'c')
  const canEdit = can('crm', 'e')
  const [redeemPoints, setRedeemPoints] = useState('')
  const [adjustPoints, setAdjustPoints] = useState('')
  const [adjustNote, setAdjustNote] = useState('')
  const [busy, setBusy] = useState(false)

  const ledger = useQuery<LoyaltyCustomerLedger>({
    queryKey: ['crm-loyalty', 'ledger', customerId],
    queryFn: () => loyaltyApi!.customerLedger(customerId),
    enabled: loyaltyApi !== null,
  })

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await work()
      void client.invalidateQueries({ queryKey: ['crm-loyalty'] })
      toast.show({ title: t(done) })
      return true
    } catch (cause) {
      toast.show({
        title: t('The ledger refused that entry'),
        description: refusalText(cause, t, rtl),
        error: true,
      })
      return false
    } finally {
      setBusy(false)
    }
  }

  const add = (input: LoyaltyEntryInput, done: string) => run(() => loyaltyApi!.addEntry(customerId, input), done)

  if (ledger.isLoading) {
    return (
      <Card className="p-6">
        <Loading label={t('Reading the ledger…')} />
      </Card>
    )
  }
  if (ledger.error || !ledger.data) {
    return (
      <Card className="p-6">
        <ErrorState title={t('Could not read the ledger')} description={ledger.error?.message} onRetry={() => void ledger.refetch()} />
      </Card>
    )
  }

  const view = ledger.data
  const redeem = Number(redeemPoints)
  const adjust = Number(adjustPoints)

  const entryColumns: Column<LoyaltyEntryRow>[] = [
    { header: 'When', cell: (e) => formatDate(e.createdAt, language, DATE_TIME) },
    { header: 'Kind', cell: (e) => <StatusPill status={e.kind} /> },
    { header: 'Points', cell: (e) => <Points value={e.points} signed />, className: 'text-end' },
    {
      header: 'Source',
      cell: (e) =>
        e.invoiceCode ? (
          <span dir="ltr" className="font-mono text-xs">{e.invoiceCode}</span>
        ) : e.spendHalalas != null ? (
          <Money sar={fromHalalas(e.spendHalalas)} />
        ) : (
          e.note ?? '—'
        ),
    },
    {
      header: 'Reversal',
      cell: (e) =>
        e.reversedByEntryId ? (
          <span className="text-muted">{t('Reversed')}</span>
        ) : e.kind === 'reversal' ? (
          '—'
        ) : canEdit ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => void run(() => loyaltyApi!.reverse(e.id), 'Entry reversed')}
          >
            <Icon name="Undo2" size={14} /> {t('Reverse')}
          </Button>
        ) : (
          '—'
        ),
    },
  ]

  return (
    <Card className="grid gap-4 rounded-2xl p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-heading">{view.customer.name}</h2>
          <p className="text-[12px] text-muted" dir="ltr">{view.customer.phone}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label={t('Close ledger')}>
          <Icon name="X" size={16} />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <KpiCard label={t('Balance')} value={view.balance.toLocaleString('en-US')} icon="Coins" bg="var(--tint-blue)" fg="var(--salis-blue)" mono />
        <KpiCard label={t('Lifetime Points')} value={view.lifetime.toLocaleString('en-US')} icon="Gift" bg="var(--tint-blue)" fg="var(--salis-blue)" mono />
        <KpiCard label={t('Tier')} value={view.tier?.name ?? t('No tier')} icon="Award" bg="var(--tint-orange)" fg="var(--salis-orange)" />
      </div>
      {view.nextTier ? (
        <p className="m-0 text-[12.5px] text-muted">
          <Points value={view.nextTier.pointsToGo} /> {t('lifetime points to')} {view.nextTier.name}
        </p>
      ) : null}

      {canCreate ? (
        <div className="grid gap-3">
          <p className="text-[13px] font-semibold text-heading">{t('Earn on a paid invoice')}</p>
          {view.earnableInvoices.length === 0 ? (
            <p className="text-[12.5px] text-muted">{t('This customer has no paid invoice left to earn on.')}</p>
          ) : (
            <ul className="grid gap-2">
              {view.earnableInvoices.map((invoice) => (
                <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span>
                    <span dir="ltr" className="font-mono">{invoice.code}</span> · <Money sar={fromHalalas(invoice.paidHalalas)} /> {t('paid')}
                  </span>
                  {invoice.points == null ? (
                    <span className="text-muted">{t('No earn rate is set')}</span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || invoice.points <= 0}
                      onClick={() => void add({ kind: 'earn', invoiceId: invoice.id }, 'Points earned')}
                    >
                      <Icon name="Gift" size={14} /> {t('Earn')} <Points value={invoice.points} />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={redeemPoints}
              onChange={(event) => setRedeemPoints(event.target.value)}
              inputMode="numeric"
              placeholder={t('Points to redeem')}
              aria-label={t('Points to redeem')}
              inputSize="sm"
              className="w-[160px]"
              dir="ltr"
            />
            <Button
              size="sm"
              disabled={busy || !Number.isInteger(redeem) || redeem <= 0}
              onClick={() =>
                void add({ kind: 'redeem', points: redeem }, 'Points redeemed').then((ok) => ok && setRedeemPoints(''))
              }
            >
              {t('Redeem')}
            </Button>
          </div>
        </div>
      ) : null}

      {canEdit ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={adjustPoints}
            onChange={(event) => setAdjustPoints(event.target.value)}
            inputMode="numeric"
            placeholder={t('Adjustment (+/-)')}
            aria-label={t('Adjustment (+/-)')}
            inputSize="sm"
            className="w-[160px]"
            dir="ltr"
          />
          <Input
            value={adjustNote}
            onChange={(event) => setAdjustNote(event.target.value)}
            placeholder={t('Reason for the adjustment')}
            aria-label={t('Reason for the adjustment')}
            inputSize="sm"
            className="min-w-[200px] flex-1"
            maxLength={500}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !Number.isInteger(adjust) || adjust === 0 || !adjustNote.trim()}
            onClick={() =>
              void add({ kind: 'adjust', points: adjust, note: adjustNote.trim() }, 'Adjustment recorded').then((ok) => {
                if (ok) {
                  setAdjustPoints('')
                  setAdjustNote('')
                }
              })
            }
          >
            {t('Adjust')}
          </Button>
        </div>
      ) : null}

      <Note title="The ledger is append-only">
        {t('An entry is never edited or deleted. A mistake is corrected by reversing it, which adds the opposite entry.')}
      </Note>

      {view.entries.length === 0 ? (
        <EmptyState icon="History" title={t('No ledger entries yet')} description={t('Entries appear here as points are earned and redeemed.')} />
      ) : (
        <DataTable
          caption="Ledger entries"
          columns={entryColumns}
          rows={view.entries}
          rowKey={(e) => e.id}
          mobileCard={(e) => (
            <>
              <MobileCardHeader leading={<StatusPill status={e.kind} />} trailing={<Points value={e.points} signed />} />
              <MobileCardRow label={t('When')} value={formatDate(e.createdAt, language, DATE_TIME)} />
              {e.note ? <MobileCardRow label={t('Note')} value={e.note} /> : null}
            </>
          )}
        />
      )}
      {view.entryCount > view.entries.length ? (
        <p className="m-0 text-[12px] text-muted">
          {t('Showing the most recent entries; the balance covers all')} <span dir="ltr">{view.entryCount}</span>.
        </p>
      ) : null}
    </Card>
  )
}
