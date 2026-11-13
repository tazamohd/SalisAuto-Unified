import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { customerWorkApi, type CustomerWorkCard } from '@/data/repository'
import { failureText } from './bits'

/** The customer's own work cards, `GET /customer-app/work`, shared by the
 *  screens that show a slice of it: Home and Service tracking show the
 *  approval waiting on the customer, Orders shows the whole card. One query
 *  key, so the three read one cached answer rather than three requests.
 *
 *  Live-only: a build with no API has no `customerWorkApi`, the query never
 *  runs, and each caller renders nothing in its place. */
export function useCustomerWork() {
  return useQuery({
    queryKey: ['customer-app', 'work'],
    queryFn: () => customerWorkApi!.list(),
    enabled: customerWorkApi !== null,
  })
}

/** The first card the server marked as waiting on this customer's approval. */
export function cardAwaitingApproval(cards: readonly CustomerWorkCard[] | undefined): CustomerWorkCard | undefined {
  return cards?.find((card) => card.approval !== null)
}

/** Ask the server for a fresh approval link and go to it. Only the hash of a
 *  link is stored, so an old link cannot be re-opened; a new one is minted. */
export function useOpenApproval(card: CustomerWorkCard | undefined) {
  const navigate = useNavigate()
  return useMutation({
    mutationFn: () => customerWorkApi!.openApproval(card!.jobCardId),
    onSuccess: (link) => navigate(link.path),
  })
}

/** The orange "approval needed" card the Home board draws under the active
 *  job (`CustomerHome.dc.html`). Rendered only when the server says an
 *  estimate is waiting; there is no fixture version of it. */
export function ApprovalPrompt({ card }: { card: CustomerWorkCard }) {
  const { t } = usePreferences()
  const open = useOpenApproval(card)
  return (
    <section
      aria-labelledby="approval-prompt"
      className="flex flex-col gap-3 rounded-xl border border-orange-tint-border bg-orange-tint p-4"
    >
      <div className="flex items-start gap-2 text-orange-ink">
        <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
        <div className="min-w-0">
          <h2 id="approval-prompt" className="m-0 text-[15px] font-bold">
            {t('Approval needed')}
          </h2>
          <p className="m-0 text-xs">
            {t('An estimate is waiting for your approval.')}{' '}
            <span dir="ltr" className="font-mono">
              {card.approval?.estimateCode}
            </span>
          </p>
        </div>
      </div>
      <Button variant="primary" size="lg" onClick={() => open.mutate()} loading={open.isPending} disabled={open.isPending}>
        {t('Review and approve')}
      </Button>
      {open.isError ? (
        <p role="alert" className="m-0 text-xs text-orange-ink">
          {failureText(open.error, t) ?? t('The approval page could not be opened.')}
        </p>
      ) : null}
    </section>
  )
}
