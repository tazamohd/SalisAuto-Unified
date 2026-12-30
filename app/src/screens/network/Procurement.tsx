import { useNavigate } from 'react-router'
import { FeatureHeader, Section, StatRow } from '@/components/shell/FeatureScreen'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { OPEN_PURCHASE_ORDER_STATUSES } from '@contract/procurement'
import { useIsMobile } from '@/lib/useMediaQuery'
import { type RequisitionRow, type PurchaseOrderRow } from '@/data/repository'
import { sodCounterpart } from '@/data/rbac'
import { reqFromRow } from './procurement/requisition-data'

/* The transport, the requisition fixture and view shape, the requisition
 * modals and the requisitions list live in `./procurement/`; this path keeps
 * exporting everything it always did. */
export {
  procurementIdempotencyKey,
  procurementApi,
  procurementUnavailableReason,
  asProcurementFormError,
} from './procurement/transport'
export type {
  RequisitionLineDraft,
  NewRequisitionInput,
  NewSupplierInput,
  PurchaseOrderLineDraft,
  NewPurchaseOrderInput,
  ProcurementApi,
} from './procurement/transport'
export { REQUISITION_ROWS } from './procurement/requisition-data'
export { ProcurementRequisitions } from './procurement/requisitions'

/* ──────────────────────────────────────────────────────── the portal dashboard */

export function ProcurementPortal() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const { can } = useSession()
  const isMobile = useIsMobile()

  const requisitions = useCollection('requisitions', { filter: { status: 'submitted' } })
  const purchaseOrders = useCollection('purchaseOrders')
  const suppliers = useCollection('suppliers')

  const pending = ((requisitions.data ?? []) as readonly RequisitionRow[]).map(reqFromRow)
  const pendingValue = pending.reduce((sum, r) => sum + r.amountHalalas, 0) / 100
  /* The open purchase orders — the ones whose goods have not all arrived —
   *  on the one list in the contract. This used to count only the orders that
   *  had been sent or were being received, so an approved order that had not
   *  been issued yet was missing from the figure, while the server's own
   *  report counted it. */
  const openOrders = ((purchaseOrders.data ?? []) as readonly PurchaseOrderRow[]).filter((po) =>
    OPEN_PURCHASE_ORDER_STATUSES.includes(po.status),
  ).length
  const supplierCount = suppliers.data?.length ?? 0

  // Raising and approving a purchase order are a segregation-of-duties pair.
  // Named from the table so the wording cannot drift from the control.
  const counterpart = sodCounterpart('Raise purchase order')

  return (
    <>
      {isMobile ? (
        <div className="flex flex-col gap-3">
          <MobilePageHeader
            icon="ShoppingCart"
            title="Procurement Portal"
            subtitle="Requisitions, supplier comparison and purchase orders"
          />
          {/* Both actions full width at thumb height, under the title. */}
          <div className={can('procurement', 'c') ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1'}>
            {can('procurement', 'c') ? (
              <Button variant="outline" size="lg" className="w-full" onClick={() => navigate('/purchase-order')}>
                <Icon name="ShoppingCart" size={16} />
                {t('Raise PO')}
              </Button>
            ) : null}
            <Button size="lg" className="w-full" onClick={() => navigate('/procurement-portal/requisitions')}>
              <Icon name="ClipboardList" size={16} />
              {t('Requisitions')}
            </Button>
          </div>
        </div>
      ) : (
        <FeatureHeader
          icon="ShoppingCart"
          title={t('Procurement Portal')}
          subtitle={t('Requisitions, supplier comparison and purchase orders')}
          actions={
            <>
              {can('procurement', 'c') ? (
                <Button variant="outline" size="md" onClick={() => navigate('/purchase-order')}>
                  <Icon name="ShoppingCart" size={16} />
                  {t('Raise PO')}
                </Button>
              ) : null}
              <Button size="md" onClick={() => navigate('/procurement-portal/requisitions')}>
                <Icon name="ClipboardList" size={16} />
                {t('Requisitions')}
              </Button>
            </>
          }
        />
      )}

      <StatRow
        stats={[
          {
            label: 'Pending Approval',
            value: pending.length,
            caption: 'Requisitions',
            highlight: true,
          },
          {
            label: 'Pending Value',
            value: `${pendingValue.toLocaleString('en-US')} SAR`,
            caption: 'Awaiting sign-off',
            tone: 'warning',
          },
          {
            label: 'Open purchase orders',
            value: openOrders,
            caption: 'With suppliers',
            tone: 'info',
          },
          { label: 'Suppliers', value: supplierCount, caption: 'On the network' },
        ]}
      />

      <Section
        title={t('Approval Queue')}
        subtitle={t('Oldest and highest-value requests first')}
      >
        {requisitions.isLoading ? (
          <Loading label={t('Loading requisitions...')} />
        ) : requisitions.isError ? (
          <ErrorState
            title={t("Couldn't load this")}
            description={requisitions.error?.message}
            onRetry={() => void requisitions.refetch()}
          />
        ) : pending.length === 0 ? (
          <EmptyState
            icon="ClipboardCheck"
            title={t('Nothing pending')}
            description={t('No requisitions are waiting for approval right now.')}
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {pending.map((r) => (
              <button
                key={r.ref}
                type="button"
                onClick={() => navigate('/procurement-portal/requisitions')}
                className="flex cursor-pointer flex-wrap items-center gap-3 rounded-lg border border-border bg-inset p-3.5 text-start transition-colors duration-150 hover:border-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
              >
                <span className="flex flex-shrink-0 rounded-[10px] bg-salis-blue/[.09] p-2 text-salis-blue">
                  <Icon name="Package" size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-heading">{r.notes || r.code}</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    <span className="font-mono" dir="ltr">
                      {r.code}
                    </span>{' '}
                    · {r.requester}
                    {r.department ? ` · ${r.department}` : ''}
                    {r.when ? ` · ${t(r.when)}` : ''}
                  </p>
                </div>
                <Money sar={r.amountHalalas / 100} className="font-semibold text-heading" />
              </button>
            ))}
          </div>
        )}
        {counterpart ? (
          <p className="flex items-start gap-2 text-[11px] text-muted">
            <Icon name="ShieldCheck" size={13} className="mt-0.5 flex-shrink-0" />
            {t('Raising a purchase order and')} {t(counterpart.toLowerCase())}{' '}
            {t('are a segregation-of-duties pair: the same person must not do both on one order.')}
          </p>
        ) : null}
      </Section>
    </>
  )
}
