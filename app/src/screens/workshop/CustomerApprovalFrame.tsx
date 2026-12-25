/** The frame of the customer approval page: its header, and the page shown when
 *  a link has no estimate behind it. */
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { StatusChip } from '@/components/ui/StatusChip'
import { EmptyState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Who the page is from, and whose estimate it is. */
export function Header({ estimate }: { estimate?: { cust: string; veh: string } }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-salis-navy text-white">
        <Icon name="Car" size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[15px] font-bold text-heading">SALIS AUTO</p>
        {/* The customer and the vehicle, but only once the server has named
            them. Before that — a link with no estimate, an estimate still
            loading — the header says nothing rather than naming a branch and
            a role it has not read (SAL-12). */}
        {estimate ? (
          <p className="truncate text-xs text-muted">
            {estimate.cust} · {estimate.veh}
          </p>
        ) : null}
      </div>
      <StatusChip tone="progress" icon={<Icon name="ShieldCheck" size={12} />}>
        {t('Secure link')}
      </StatusChip>
    </div>
  )
}

/** The one state for a link with no estimate behind it (SAL-12).
 *
 *  A link that never carried an estimate and a link that named one the server
 *  does not have are the same situation for the customer, so they get the same
 *  answer: nothing to approve, and one way out — a new link from the advisor.
 *
 *  Deliberately bare. The screen it replaced filled this space with the
 *  design bundle's generic recommended-work lines, a summary that admitted it
 *  had no total, and a list of approval controls that could not work — so a
 *  customer with no estimate was shown a full page of somebody else's fixture
 *  work. There is no business detail here at all: no customer, no vehicle, no
 *  lines, no totals, no controls. */
export function MissingEstimateLink({ id }: { id?: string }) {
  const { t } = usePreferences()
  return (
    <div className="mx-auto flex max-w-[1180px] animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      <Header />
      <Card className="p-6">
        <EmptyState
          icon="FileQuestion"
          title={t('No estimate attached')}
          description={t(
            'This link does not point at an estimate. Ask your advisor to send you a new link with the estimate attached.',
          )}
        />
        {id ? (
          <p className="mt-1 text-center text-[11px] text-muted" dir="ltr">
            {id}
          </p>
        ) : null}
      </Card>
    </div>
  )
}
