import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AppHeroCard, AppSection } from '@/components/shell/CustomerAppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  customerInsuranceApi,
  type CustomerClaimView,
  type CustomerInsuranceOverview,
  type CustomerIncidentView,
  type CustomerPolicyView,
} from '@/data/repository'
import { AppNotice, LiveOnlyNotice, failureText } from './bits'

/** Customer app · Insurance (NS7 portal slice).
 *
 *  Was an honest empty state on the staff `insurance` collection: a customer
 *  session holds no grant on that module, so the read 403'd. What exists now is
 *  the customer's own view of cover, claims and incidents, served by
 *  `GET /customer-app/insurance` and self-scoped on the server — the same
 *  pattern as the wallet and the inbox.
 *
 *  **What is absent, and named.** Filing a claim: the customer role holds no
 *  `insurance:c` (F-034), so the overview reports `canFileClaim: false` and
 *  this screen shows no "File a Claim" control — a button that would 403 is
 *  worse than a sentence saying who can do it. Policy documents: no document
 *  store or download endpoint exists for a policy. Claim adjudication, repair
 *  authorisation and insurer supplements: those are workshop and insurer acts
 *  on the staff workspace, not customer inputs. */

function enumLabel(value: string, t: (s: string) => string): string {
  return t(value.replace(/_/g, ' '))
}

function statusBadge(status: string): { background: string; color: string } {
  if (status === 'active' || status === 'approved' || status === 'covered') {
    return { background: 'var(--tint-blue)', color: 'var(--salis-blue)' }
  }
  if (status === 'expired' || status === 'rejected' || status === 'denied') {
    return { background: 'var(--tint-bright)', color: 'var(--salis-blue-bright)' }
  }
  return { background: 'var(--tint-orange)', color: 'var(--salis-orange)' }
}

function PolicyCard({ policy }: { policy: CustomerPolicyView }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[13px] font-semibold text-heading" dir="ltr">
          {policy.policyNumber}
        </span>
        <Badge background={statusBadge(policy.status).background} color={statusBadge(policy.status).color}>
          {t(policy.status[0].toUpperCase() + policy.status.slice(1))}
        </Badge>
      </div>
      <p className="text-[13px] text-body">{policy.insurer}</p>
      <p className="text-[13px] text-body">
        {policy.vehicleLabel} · {enumLabel(policy.type, t)}
      </p>
      <div className="flex items-center justify-between border-t border-border pt-2 text-[11px] text-muted">
        <span>
          {t('Expires')} <span dir="ltr">{policy.endDate}</span>
        </span>
        <span dir="ltr">{policy.policyNumber}</span>
      </div>
    </div>
  )
}

function ClaimCard({ claim }: { claim: CustomerClaimView }) {
  const { t } = usePreferences()
  const tint = statusBadge(claim.status)
  return (
    <div className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[13px] font-semibold text-heading" dir="ltr">
          {claim.claimNumber}
        </span>
        <Badge background={tint.background} color={tint.color}>
          {t(claim.status[0].toUpperCase() + claim.status.slice(1))}
        </Badge>
      </div>
      <p className="text-[13px] text-body">{claim.description}</p>
      <p className="text-[11px] text-muted">
        {enumLabel(claim.incidentType, t)} · {enumLabel(claim.faultStatus, t)} ·{' '}
        <span dir="ltr">{claim.incidentDate}</span>
      </p>
      {claim.nextAction ? (
        <p className="m-0 rounded-[10px] border border-border bg-inset px-2.5 py-2 text-[11px] text-muted">
          {t('Next')} · {claim.nextAction}
        </p>
      ) : null}
      {claim.nextUpdateDue ? (
        <p className="m-0 text-[11px] text-muted">
          {t('Next update due')} · <span dir="ltr">{claim.nextUpdateDue.slice(0, 10)}</span>
        </p>
      ) : null}
    </div>
  )
}

function IncidentCard({ incident }: { incident: CustomerIncidentView }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-1.5 rounded-[14px] border border-border bg-card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[13px] font-semibold text-heading" dir="ltr">
          {incident.incidentNumber}
        </span>
        <span className="text-[11px] text-muted" dir="ltr">
          {incident.occurredAt.slice(0, 10)}
        </span>
      </div>
      <p className="text-[13px] text-body">{incident.description}</p>
      <p className="text-[11px] text-muted">
        {enumLabel(incident.incidentType, t)} · {enumLabel(incident.faultStatus, t)} ·{' '}
        {incident.location}
        {incident.city ? ` · ${incident.city}` : ''}
      </p>
      {incident.reportReference ? (
        <p className="m-0 text-[11px] text-muted">
          {enumLabel(incident.reportSource, t)} · <span dir="ltr">{incident.reportReference}</span>
        </p>
      ) : null}
    </div>
  )
}

function Overview({ data }: { data: CustomerInsuranceOverview }) {
  const { t } = usePreferences()
  const active = data.policies.find((p) => p.status === 'active') ?? data.policies[0]

  return (
    <>
      {active ? (
        <AppHeroCard icon="Shield" label={t('Active Policy')} value={active.insurer}>
          <p className="mt-1 text-xs opacity-90">
            {t('Expires')} · <span dir="ltr">{active.endDate}</span>
          </p>
          <p className="mt-0.5 text-xs opacity-90">{active.vehicleLabel}</p>
        </AppHeroCard>
      ) : null}

      <AppSection title={t('Policies')} />
      {data.policies.length === 0 ? (
        <EmptyState
          icon="Shield"
          title={t('No active policy')}
          description={t('Insurance cover for your vehicles appears here once a policy is on file.')}
        />
      ) : (
        data.policies.map((policy) => <PolicyCard key={policy.id} policy={policy} />)
      )}

      <AppSection title={t('Claims')} />
      {data.claims.length === 0 ? (
        <EmptyState
          icon="FileText"
          title={t('No claims yet')}
          description={t('Claims filed on your cover appear here with their current status.')}
        />
      ) : (
        data.claims.map((claim) => <ClaimCard key={claim.id} claim={claim} />)
      )}

      <AppSection title={t('Incidents')} />
      {data.incidents.length === 0 ? (
        <EmptyState
          icon="AlertTriangle"
          title={t('No incidents yet')}
          description={t('Incidents recorded against your vehicles appear here.')}
        />
      ) : (
        data.incidents.map((incident) => <IncidentCard key={incident.id} incident={incident} />)
      )}

      {/* No "File a Claim" or "Policy Documents" control. Filing needs
        * `insurance:c`, which the customer role does not hold (F-034); no
        * document store exists for a policy either. A button that would 403 is
        * worse than a sentence saying who can do it. */}
      <AppNotice icon="Shield">
        {t('Claims are filed by the workshop or your insurer, not from this app. Policy documents are not held here.')}
      </AppNotice>
    </>
  )
}

export function CustomerAppInsurance() {
  const { t } = usePreferences()
  const queryClient = useQueryClient()
  const query = useQuery<CustomerInsuranceOverview>({
    queryKey: ['customer-app', 'insurance'],
    queryFn: () => customerInsuranceApi!.overview(),
    enabled: customerInsuranceApi !== null,
  })
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['customer-app', 'insurance'] })

  if (customerInsuranceApi === null) {
    return (
      <>
        <AppSection title={t('Insurance')} />
        <LiveOnlyNotice endpoint="customer-app/insurance" />
      </>
    )
  }

  if (query.isLoading) return <Loading label="Loading..." />
  if (query.isError || !query.data) {
    return (
      <>
        <AppSection title={t('Insurance')} />
        <ErrorState description={failureText(query.error, t)} onRetry={() => void query.refetch()} />
      </>
    )
  }

  return (
    <>
      <AppSection title={t('Insurance')} />
      <Overview data={query.data} />
      <Button variant="subtle" size="sm" onClick={refresh} className="self-start">
        {t('Refresh')}
      </Button>
    </>
  )
}
