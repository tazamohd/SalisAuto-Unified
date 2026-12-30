import type { Language } from '@/data/types'
import { formatDate } from '@/lib/format'
import type { FleetMetricsRow, FleetVersionRow } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { TintBadge } from './badges'

/** The three things a contract file has and the `fleets` row does not: the
 *  **price list**, the **service promise** with today's utilisation, and the
 *  **history** of both (MM-06).
 *
 *  What is on screen is what the server holds, and nothing more:
 *
 *  - The price list shown is the one on the newest **approved** version — the
 *    one in force. A draft's bands are shown as a proposal and say so; they are
 *    never presented as the fleet's price.
 *  - Utilisation is the share of the fleet's vehicles that have a live job card
 *    right now. A fleet that links to no vehicle has no rate to report, and the
 *    panel says that instead of showing zero.
 *  - A SLA target is compared with the age of the fleet's oldest live job, so
 *    "breached" is a fact about the records rather than an opinion.
 *
 *  The history is read-only on screen: a version is written once, so a
 *  correction is a **new** version. The only thing a user can do to a draft is
 *  decide it — and the person who proposed it may not, which is the server's
 *  rule and not this screen's.
 */

const BASIS_LABEL: Record<string, string> = {
  per_visit: 'Per Visit',
  per_vehicle: 'Per Vehicle',
  per_vehicle_month: 'Per Vehicle / Month',
  per_hour: 'Per Hour',
  per_km: 'Per Kilometre',
}

const REPAIR_CLASS_LABEL: Record<string, string> = {
  standard: 'Standard Repair',
  major: 'Major Repair',
}

/** The version whose price list is in force: the newest approved one that
 *  carries bands. A draft is only a proposal, so it is not this. */
function tiersInForce(
  versions: readonly FleetVersionRow[] | undefined,
): { version: FleetVersionRow; proposed: boolean } | null {
  if (!versions?.length) return null
  const approved = versions.find((version) => version.latestApproved && version.tiers.length > 0)
  if (approved) return { version: approved, proposed: false }
  const proposed = versions.find((version) => version.status === 'draft' && version.tiers.length > 0)
  if (proposed) return { version: proposed, proposed: true }
  const anyApproved = versions.find((version) => version.latestApproved)
  return anyApproved ? { version: anyApproved, proposed: false } : null
}

/** A band is half-open — `[from, to)` — so it is shown as the units it
 *  actually covers: `[0, 10)` is units 0 to 9, and `[10, …)` is 10 and above. */
function bandText(tier: FleetVersionRow['tiers'][number]): string {
  const from = tier.fromUnits ?? 0
  if (tier.toUnits === null) return `${from}+`
  return `${from}–${tier.toUnits - 1}`
}

function dayOf(iso: string, language: Language): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return ''
  return formatDate(iso, language)
}

/** The price list, and where it comes from. */
export function FleetPricingTiers({
  versions,
  loading,
}: {
  versions: readonly FleetVersionRow[] | undefined
  loading: boolean
}) {
  const { t } = usePreferences()
  const source = tiersInForce(versions)

  return (
    <div className="flex flex-col gap-3">
      {source && source.version.tiers.length > 0 ? (
        <>
          <p className="m-0 text-[13px] text-muted">
            {source.proposed
              ? t('Proposed price list — not in force until an approver accepts it.')
              : t('Price list in force, from the latest approved revision.')}
          </p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {source.version.tiers.map((tier) => (
              <li
                key={tier.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-inset px-3 py-2.5"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-body">{tier.label}</span>
                  <span className="text-[12px] text-muted">
                    {t(BASIS_LABEL[tier.basis] ?? tier.basis)} ·{' '}
                    {t('Units')} {bandText(tier)}
                  </span>
                </div>
                <span dir="ltr" className="font-mono text-[13px] text-body">
                  {tier.price}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
          {loading
            ? t('Loading the price list...')
            : t(
                'No price list is on record for this fleet. Propose a revision with its price bands.',
              )}
        </p>
      )}
    </div>
  )
}

/** Utilisation now, and the promise the contract makes about it. */
export function FleetUtilisationSla({
  metrics,
  loading,
}: {
  metrics: FleetMetricsRow | undefined
  loading: boolean
}) {
  const { t } = usePreferences()

  if (loading) {
    return (
      <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
        {t('Loading utilisation...')}
      </p>
    )
  }

  if (!metrics) {
    return (
      <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
        {t("The utilisation and the service promise come from the workshop's server, which this build is not connected to.")}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {metrics.configured ? (
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] text-muted">{t('Utilisation now')}</span>
          <span className="font-mono text-[13px] text-body">
            {t('Vehicles in the workshop')} {metrics.vehiclesInService} / {metrics.totalVehicles}
          </span>
        </div>
      ) : (
        <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
          {t(
            'No vehicles are linked to this fleet through its customer accounts yet, so there is no utilisation to report.',
          )}
        </p>
      )}

      {metrics.slaTargets.length === 0 ? (
        <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
          {t('No downtime promise is on record for this fleet yet.')}
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {metrics.slaTargets.map((target) => (
            <li
              key={target.repairClass}
              className="flex flex-col gap-1.5 rounded-lg border border-border bg-inset px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-body">
                  {t(REPAIR_CLASS_LABEL[target.repairClass] ?? target.repairClass)}
                </span>
                {target.breached ? (
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-salis-orange-ink">
                    <Icon name="CircleAlert" size={14} />
                    {t('Breached')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-salis-blue">
                    <Icon name="CircleCheck" size={14} />
                    {t('Met')}
                  </span>
                )}
              </div>
              <span className="text-[12px] text-muted">
                {t('Up to')} {target.maxDowntimeHours} {t('hours')} · {t('Oldest open job')}{' '}
                {metrics.openJobs[0]?.hoursOpen ?? 0} {t('hours')}
              </span>
              {target.overdueJobs.length > 0 ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {target.overdueJobs.map((job) => (
                    <li key={job.code} className="text-[12px] text-muted">
                      <span dir="ltr" className="font-mono">
                        {job.code}
                      </span>{' '}
                      {job.vehicle} — {job.hoursOpen} {t('hours')}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** The history: every version of the contract, newest first, with the decision
 *  it carries. A draft can be decided from here — by someone other than the
 *  person who proposed it. */
export function FleetVersionHistory({
  versions,
  loading,
  canDecide,
  decidingId,
  onDecide,
}: {
  versions: readonly FleetVersionRow[] | undefined
  loading: boolean
  /** The caller may approve or reject. */
  canDecide: boolean
  /** The version a decision is in flight for, so its buttons can be disabled. */
  decidingId: string | null
  onDecide: (version: FleetVersionRow) => void
}) {
  const { t, language } = usePreferences()

  if (loading) {
    return (
      <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
        {t('Loading the contract history...')}
      </p>
    )
  }

  if (!versions?.length) {
    return (
      <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
        {t('No revision of this contract has been proposed yet.')}
      </p>
    )
  }

  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {versions.map((version) => (
        <li
          key={version._id}
          className="flex flex-col gap-2 rounded-lg border border-border bg-inset px-3 py-2.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[13px] font-medium text-body">
                {t('Revision')} {version.versionNo}
                {version.summary ? ` — ${version.summary}` : ''}
              </span>
              <span className="text-[12px] text-muted">
                {version.contractValue} · {t('Ends')} {version.end || '—'}
              </span>
              <span className="text-[12px] text-muted">
                {t('Proposed by')} {version.proposedBy || '—'} {dayOf(version.proposedAt, language)}
              </span>
              {version.decidedAt ? (
                <span className="text-[12px] text-muted">
                  {version.status === 'approved' ? t('Approved by') : t('Rejected by')}{' '}
                  {version.decidedBy || '—'} {dayOf(version.decidedAt, language)}
                  {version.reason ? ` — ${version.reason}` : ''}
                </span>
              ) : null}
            </div>
            {version.status === 'approved' ? (
              <TintBadge tint="blue" label="Approved" />
            ) : version.status === 'rejected' ? (
              <TintBadge tint="orange" label="Rejected" />
            ) : (
              <TintBadge tint="slate" label="Draft" />
            )}
          </div>

          {version.status === 'draft' && canDecide ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="subtle"
                disabled={decidingId === version._id}
                onClick={() => onDecide(version)}
              >
                <Icon name="Check" size={14} />
                {t('Decide this revision')}
              </Button>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
