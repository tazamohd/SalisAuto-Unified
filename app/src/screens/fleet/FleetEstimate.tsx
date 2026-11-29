import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EstimateVersion, EstimateVersionLine, EstimateVersionStatus, PayerDecision } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { type Column, DataTable } from '@/components/ui/DataTable'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { MoneySummary } from '@/components/ui/MoneySummary'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusVariant } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { fleetFlowApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { FleetFlowUnavailable, FleetLinesEditor, ReadError, WriteError, fleetRetry, seedLines, stackedCard, toVersionLines, useErrorText } from './fleetFlowBits'

/** G2 · Fleet estimate (`/fleet-estimate?estimate=<estimateId>`) — the garage's
 *  view of an estimate whose payer is a fleet (HANDOFF §5,
 *  `screens/fleet/Garage-Estimate.html`).
 *
 *  The garage prepares and sends versions; the fleet decides. There is no
 *  approve or reject control here for a fleet version: only the fleet manager
 *  decides, in the fleet portal. The totals shown for what the fleet approved
 *  are the server's, VAT 15% apart. A version the fleet's own auto-approval
 *  limit decided is labelled with the channel «auto». Extra work found during
 *  repair is always a new version that needs a new fleet decision, whatever its
 *  amount. */

const STATUS_LABEL: Record<EstimateVersionStatus, string> = {
  draft: 'Draft',
  sent: 'Sent to the fleet',
  revision_requested: 'Revision asked',
  decided: 'Decided',
  superseded: 'Replaced by a newer version',
}
const STATUS_VARIANT: Record<EstimateVersionStatus, StatusVariant> = {
  draft: 'neutral',
  sent: 'neutral',
  revision_requested: 'attention',
  decided: 'positive',
  superseded: 'neutral',
}
const DECISION_LABEL: Record<PayerDecision, string> = {
  pending: 'Waiting for the fleet',
  approved: 'Approved',
  adjusted: 'Approved with a lower amount',
  rejected: 'Rejected',
}
const DECISION_VARIANT: Record<PayerDecision, StatusVariant> = {
  pending: 'neutral',
  approved: 'positive',
  adjusted: 'positive',
  rejected: 'attention',
}
const TYPE_LABEL = { part: 'Part', labour: 'Labour', paint: 'Paint' } as const
const CHANNEL_LABEL = { auto: 'Channel: auto', portal: 'Channel: portal', app: 'Channel: garage app' } as const

export function FleetEstimate() {
  const [params] = useSearchParams()
  const estimateId = params.get('estimate')
  const fleetId = params.get('fleet')
  if (!fleetFlowApi) return <FleetFlowUnavailable />
  if (!estimateId) {
    return (
      <div className="flex flex-col gap-4" data-testid="fleet-estimate">
        <PageHeader title="Fleet estimate" titleEn="Fleet estimate" />
        <Card padded>
          <EmptyState icon="FileText" title="Choose an estimate" description="Open a fleet estimate from its job card to see its versions and what the fleet decided." />
        </Card>
      </div>
    )
  }
  return <Versions estimateId={estimateId} fleetId={fleetId} key={estimateId} />
}

function Versions({ estimateId, fleetId }: { estimateId: string; fleetId: string | null }) {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['fleet-estimate-versions', estimateId], retry: fleetRetry, queryFn: () => fleetFlowApi!.estimateVersions(estimateId) })
  const [revising, setRevising] = useState(false)
  if (query.isLoading) return <Loading label="Loading the estimate" />
  if (query.isError || !query.data) return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the estimate" backTo="/fleet-estimate" />
  const versions = [...query.data.rows].sort((a, b) => b.versionNo - a.versionNo)
  const current = versions[0]
  if (!current) {
    return (
      <div className="flex flex-col gap-4" data-testid="fleet-estimate">
        <PageHeader title="Fleet estimate" titleEn="Fleet estimate" />
        <Card padded>
          <EmptyState icon="FileText" title="No versions yet" description="This estimate has no version to show." />
        </Card>
      </div>
    )
  }
  const decided = current.status === 'decided'
  const hasApproved = current.lines.some((line) => line.decision === 'approved' || line.decision === 'adjusted')
  return (
    <div className="flex flex-col gap-4" data-testid="fleet-estimate">
      <PageHeader title="Fleet estimate" titleEn="Fleet estimate" subtitle={t('The fleet decides. The garage prepares and sends.')}>
        <DatePill />
      </PageHeader>
      {fleetId ? <Rules fleetId={fleetId} /> : <RulesNote />}
      <Version version={current} estimateId={estimateId} />
      {decided && hasApproved && current.jobCardId ? (
        <div>
          <Link
            to={`/fleet-repair-qc?job=${encodeURIComponent(current.jobCardId)}&estimate=${encodeURIComponent(estimateId)}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-salis-blue px-5 text-sm font-semibold text-white no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
          >
            <Icon name="Wrench" size={18} />
            <span>{t('Start approved work')}</span>
          </Link>
        </div>
      ) : null}
      {revising ? (
        <Revise estimateId={estimateId} current={current} onDone={() => setRevising(false)} />
      ) : (
        <div>
          <Button variant="secondary" onClick={() => setRevising(true)}>
            {t('New revision')}
          </Button>
        </div>
      )}
      {versions.length > 1 ? (
        <Card padded className="flex flex-col gap-3">
          <BiLabel label="Earlier versions" size="md" />
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {versions.slice(1).map((version) => (
              <li key={version.id} className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3 text-sm">
                <span className="font-mono" dir="ltr">
                  v{version.versionNo}
                </span>
                {version.supplementary ? <StatusChip variant="attention">{t('Extra work')}</StatusChip> : null}
                <StatusChip variant={STATUS_VARIANT[version.status]}>{t(STATUS_LABEL[version.status])}</StatusChip>
                <Money halalas={version.totals.requested.totalHalalas} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  )
}

function RulesNote() {
  const { t } = usePreferences()
  return (
    <Card padded className="flex flex-col gap-2" data-testid="fleet-rules">
      <BiLabel label="Approval rules" size="md" />
      <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-sm text-body">
        <li>{t('An estimate within the fleet limit is approved automatically, when the fleet has switched that on.')}</li>
        <li>{t('An estimate over the limit waits for the fleet manager.')}</li>
        <li>{t('Extra work found during repair always needs a new approval, whatever its amount.')}</li>
      </ul>
    </Card>
  )
}

function Rules({ fleetId }: { fleetId: string }) {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['fleet-account', fleetId], retry: fleetRetry, queryFn: () => fleetFlowApi!.account(fleetId) })
  const limit = query.data?.autoApprovalLimitHalalas ?? null
  return (
    <Card padded className="flex flex-col gap-2" data-testid="fleet-rules">
      <BiLabel label="Approval rules" size="md" />
      <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-sm text-body">
        <li>
          {query.data && limit !== null ? (
            <span className="inline-flex flex-wrap items-center gap-1">
              {t('Automatic approval up to')} <Money halalas={limit} /> {t('including VAT')}
            </span>
          ) : (
            t('This fleet has not switched automatic approval on: every estimate waits for the fleet manager.')
          )}
        </li>
        <li>{t('An estimate over the limit waits for the fleet manager.')}</li>
        <li>{t('Extra work found during repair always needs a new approval, whatever its amount.')}</li>
      </ul>
    </Card>
  )
}

function Version({ version, estimateId }: { version: EstimateVersion; estimateId: string }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const send = useMutation({
    mutationFn: () => fleetFlowApi!.sendVersion(version.id),
    onSuccess: () => {
      toast.show({ title: t('Sent to the fleet') })
      void client.invalidateQueries({ queryKey: ['fleet-estimate-versions', estimateId] })
    },
  })
  const columns: Column<EstimateVersionLine>[] = [
    {
      key: 'description',
      header: 'Description',
      cell: (line) => (
        <span className="flex flex-wrap items-center gap-2">
          <span>{line.description}</span>
          {line.rework ? <StatusChip variant="attention">{t('Rework · never billed')}</StatusChip> : null}
          {line.recommendNextVisit ? <StatusChip variant="neutral">{t('Next visit')}</StatusChip> : null}
        </span>
      ),
    },
    { key: 'type', header: 'Type', cell: (line) => t(TYPE_LABEL[line.type]) },
    { key: 'qty', header: 'Quantity', numeric: true, cell: (line) => <span dir="ltr" className="font-mono">{line.qty}</span> },
    { key: 'total', header: 'Line total', numeric: true, cell: (line) => <Money halalas={line.totalHalalas} /> },
    {
      key: 'decision',
      header: 'Fleet decision',
      cell: (line) => (
        <span className="flex flex-col gap-1">
          <StatusChip variant={DECISION_VARIANT[line.decision]}>{t(DECISION_LABEL[line.decision])}</StatusChip>
          {line.decision === 'adjusted' && line.approvedHalalas !== null ? <Money halalas={line.approvedHalalas} /> : null}
          {line.reason ? <span className="text-xs text-muted">{line.reason}</span> : null}
        </span>
      ),
    },
  ]
  const autoApproved = version.approvals.some((entry) => entry.channel === 'auto')
  return (
    <Card padded className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-lg font-semibold text-heading" dir="ltr">
          v{version.versionNo}
        </span>
        {version.supplementary ? <StatusChip variant="attention">{t('Extra work')}</StatusChip> : null}
        <StatusChip variant={STATUS_VARIANT[version.status]}>{t(STATUS_LABEL[version.status])}</StatusChip>
        {autoApproved ? <StatusChip variant="positive">{t(CHANNEL_LABEL.auto)}</StatusChip> : null}
      </div>
      {version.note ? <p className="m-0 text-sm text-body">{version.note}</p> : null}
      <DataTable
        caption="Estimate lines"
        columns={columns}
        rows={version.lines}
        rowKey={(line) => line.id}
        minWidth={720}
        mobileCard={stackedCard(columns, t)}
        empty={<EmptyState icon="FileText" title="No lines" description="This version has no lines." />}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-label={t('Requested')} className="flex flex-col gap-2">
          <BiLabel label="Requested" size="sm" />
          <MoneySummary lines={[]} serverTotals={version.totals.requested} />
        </section>
        <section aria-label={t('Approved by the fleet')} className="flex flex-col gap-2" data-testid="fleet-approved-totals">
          <BiLabel label="Approved by the fleet" size="sm" />
          <MoneySummary lines={[]} serverTotals={version.totals.approved} />
        </section>
      </div>
      {version.approvals.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm text-muted">
          {version.approvals.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center gap-2">
              <StatusChip variant={entry.channel === 'auto' ? 'positive' : 'neutral'}>{t(CHANNEL_LABEL[entry.channel])}</StatusChip>
              <DatePill date={entry.at} />
            </li>
          ))}
        </ul>
      ) : null}
      {version.status === 'draft' ? (
        <div className="flex flex-col gap-2">
          <WriteError error={send.error} title="Couldn't send the estimate" text={errorText} />
          <div>
            <Button loading={send.isPending} onClick={() => send.mutate()}>
              <BiLabel label="Send to the fleet" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  )
}

function Revise({ estimateId, current, onDone }: { estimateId: string; current: EstimateVersion; onDone: () => void }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const revise = useMutation({
    mutationFn: async (input: { lines: ReturnType<typeof toVersionLines>; note: string }) => {
      const created = await fleetFlowApi!.reviseEstimate(estimateId, { lines: input.lines, ...(input.note ? { note: input.note } : {}) })
      return fleetFlowApi!.sendVersion(created.id)
    },
    onSuccess: () => {
      toast.show({ title: t('New version sent to the fleet') })
      void client.invalidateQueries({ queryKey: ['fleet-estimate-versions', estimateId] })
      onDone()
    },
  })
  return (
    <Card padded className="flex flex-col gap-3" data-testid="fleet-revise">
      <BiLabel label="New revision" size="md" />
      <Alert variant="info" title={t('The fleet decides again')}>
        {t('A new version replaces this one and goes to the fleet manager for a new decision.')}
      </Alert>
      <WriteError error={revise.error} title="Couldn't send the revision" text={errorText} />
      <FleetLinesEditor
        initial={seedLines(current.lines.filter((line) => !line.rework))}
        submitLabel="Send revision to the fleet"
        noteLabel="What changed"
        busy={revise.isPending}
        onSubmit={(lines, note) => revise.mutate({ lines, note })}
        onCancel={onDone}
      />
    </Card>
  )
}
