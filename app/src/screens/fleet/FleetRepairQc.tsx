import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QC_ITEM_KEYS, QC_ITEM_LABELS, type EstimateVersionLine, type LineType, type QcRound } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { type Column, DataTable } from '@/components/ui/DataTable'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { QcChecklist, type QcResult } from '@/components/ui/QcChecklist'
import { Select } from '@/components/ui/Select'
import { EmptyState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { fleetFlowApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Field, FleetFlowUnavailable, FleetLinesEditor, ReadError, WriteError, fleetRetry, stackedCard, toVersionLines, useErrorText, useLocalized } from './fleetFlowBits'

/** G3 · Fleet repair and QC (`/fleet-repair-qc?job=<jobCardId>&estimate=<estimateId>`)
 *  — the garage works only the lines the fleet approved, then records a quality
 *  round (HANDOFF §5, `screens/fleet/Garage-Repair-QC.html`).
 *
 *  A round is exactly six items and every round re-checks all six; a pass is
 *  six out of six, and a failed item says why. A failed round sends the car
 *  back for rework: rework lines are never billed and never need the fleet.
 *  Extra work found during repair is never added to the approved estimate: it
 *  goes to the fleet as a new version that needs a new decision, whatever its
 *  amount. Release is offered only after a passed round. */

const TYPE_LABEL = { part: 'Part', labour: 'Labour', paint: 'Paint' } as const
const REWORK_TYPES: readonly LineType[] = ['labour', 'part', 'paint']

interface ReworkDraft {
  type: LineType
  description: string
  qty: string
}

export function FleetRepairQc() {
  const [params] = useSearchParams()
  const jobId = params.get('job')
  const estimateId = params.get('estimate')
  if (!fleetFlowApi) return <FleetFlowUnavailable />
  if (!jobId) {
    return (
      <div className="flex flex-col gap-4" data-testid="fleet-repair-qc">
        <PageHeader title="Repair and quality check" titleEn="Repair and quality check" />
        <Card padded>
          <EmptyState icon="ClipboardCheck" title="Choose a job" description="Open a fleet job from its job card to work its approved lines and record the quality check." />
        </Card>
      </div>
    )
  }
  return <Work jobId={jobId} estimateId={estimateId} key={jobId} />
}

function Work({ jobId, estimateId }: { jobId: string; estimateId: string | null }) {
  const { t } = usePreferences()
  const rounds = useQuery({ queryKey: ['fleet-qc-rounds', jobId], retry: fleetRetry, queryFn: () => fleetFlowApi!.qcRounds(jobId) })
  const [extra, setExtra] = useState(false)
  if (rounds.isLoading) return <Loading label="Loading the quality check" />
  if (rounds.isError || !rounds.data) return <ReadError error={rounds.error} onRetry={() => void rounds.refetch()} title="Couldn't load the quality check" backTo="/fleet-repair-qc" />
  const history = [...rounds.data.rows].sort((a, b) => b.roundNo - a.roundNo)
  const latest = history[0]
  const readyForRelease = latest?.passed === true
  return (
    <div className="flex flex-col gap-4" data-testid="fleet-repair-qc">
      <PageHeader title="Repair and quality check" titleEn="Repair and quality check" subtitle={t('Work only the lines the fleet approved.')}>
        <DatePill />
      </PageHeader>
      {estimateId ? <ApprovedWork estimateId={estimateId} /> : null}
      <Round jobId={jobId} nextRound={(latest?.roundNo ?? 0) + 1} />
      <Alert variant="info" title={t('Rework is never billed')}>
        {t('Lines added after a failed round are rework. They are never billed and need no approval from the fleet.')}
      </Alert>
      {history.length > 0 ? <History rounds={history} /> : null}
      {estimateId ? (
        extra ? (
          <ExtraWork estimateId={estimateId} onDone={() => setExtra(false)} />
        ) : (
          <div>
            <Button variant="secondary" onClick={() => setExtra(true)}>
              {t('Add extra work')}
            </Button>
          </div>
        )
      ) : null}
      <Card padded className="flex flex-wrap items-center gap-3">
        {readyForRelease ? (
          <Link
            to={`/fleet-release?job=${encodeURIComponent(jobId)}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-salis-blue px-5 text-sm font-semibold text-white no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
            data-testid="fleet-ready-for-release"
          >
            <Icon name="ArrowRight" size={18} />
            <span>{t('Ready for release')}</span>
          </Link>
        ) : (
          <>
            <Button disabled>
              <BiLabel label="Ready for release" size="sm" inline className="[&>span]:text-inherit" />
            </Button>
            <span className="text-sm text-muted">{t('Release opens after a round passes six out of six.')}</span>
          </>
        )}
      </Card>
    </div>
  )
}

function ApprovedWork({ estimateId }: { estimateId: string }) {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['fleet-estimate-versions', estimateId], retry: fleetRetry, queryFn: () => fleetFlowApi!.estimateVersions(estimateId) })
  if (query.isLoading) return <Loading label="Loading the approved lines" />
  if (query.isError || !query.data) return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the approved lines" backTo="/fleet-repair-qc" />
  const lines = query.data.rows
    .filter((version) => version.status !== 'superseded')
    .flatMap((version) => version.lines)
    .filter((line) => line.rework || line.decision === 'approved' || line.decision === 'adjusted')
  const columns: Column<EstimateVersionLine>[] = [
    {
      key: 'description',
      header: 'Description',
      cell: (line) => (
        <span className="flex flex-wrap items-center gap-2">
          <span>{line.description}</span>
          {line.rework ? <StatusChip variant="attention">{t('Rework · never billed')}</StatusChip> : null}
        </span>
      ),
    },
    { key: 'type', header: 'Type', cell: (line) => t(TYPE_LABEL[line.type]) },
    { key: 'qty', header: 'Quantity', numeric: true, cell: (line) => <span dir="ltr" className="font-mono">{line.qty}</span> },
  ]
  return (
    <Card padded className="flex flex-col gap-3" data-testid="fleet-approved-lines">
      <BiLabel label="Approved work" size="md" />
      <DataTable
        caption="Approved work"
        columns={columns}
        rows={lines}
        rowKey={(line) => line.id}
        minWidth={480}
        mobileCard={stackedCard(columns, t)}
        empty={<EmptyState icon="Wrench" title="Nothing approved yet" description="The fleet has not approved any line, so there is no work to start." />}
      />
    </Card>
  )
}

function Round({ jobId, nextRound }: { jobId: string; nextRound: number }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const [qc, setQc] = useState<QcResult | null>(null)
  const [resetKey, setResetKey] = useState(0)
  const [rework, setRework] = useState<ReworkDraft[]>([])
  const [outcome, setOutcome] = useState<{ reworkRequired: boolean } | null>(null)
  const patchRework = (index: number, change: Partial<ReworkDraft>) =>
    setRework((current) => current.map((row, i) => (i === index ? { ...row, ...change } : row)))
  const answers = qc?.answers ?? {}
  const anyFail = QC_ITEM_KEYS.some((key) => answers[key]?.result === 'fail')
  const answered = QC_ITEM_KEYS.every((key) => answers[key])
  const reasons = qc?.reasonsComplete ?? false
  const reworkOk = !anyFail || rework.every((line) => line.description.trim() !== '' && Number(line.qty) > 0)
  const ready = answered && reasons && reworkOk
  const record = useMutation({
    mutationFn: () =>
      fleetFlowApi!.recordQcRound(jobId, {
        items: QC_ITEM_KEYS.map((key) => ({
          key,
          pass: answers[key]?.result === 'pass',
          ...(answers[key]?.result === 'fail' ? { reason: answers[key]!.reason.trim() } : {}),
        })),
        ...(anyFail && rework.length > 0
          ? { rework: rework.map((line) => ({ type: line.type, description: line.description.trim(), qty: Number(line.qty) })) }
          : {}),
      }),
    onSuccess: (result) => {
      setOutcome({ reworkRequired: result.reworkRequired })
      setResetKey((k) => k + 1)
      setQc(null)
      setRework([])
      toast.show({ title: t(result.round.passed ? 'Quality check passed' : 'Quality check failed') })
      void client.invalidateQueries({ queryKey: ['fleet-qc-rounds', jobId] })
    },
  })
  return (
    <Card padded className="flex flex-col gap-4" data-testid="fleet-qc-round">
      <span className="flex flex-wrap items-center gap-3">
        <BiLabel label="Quality check" size="md" />
        <span className="font-mono text-sm" dir="ltr">
          #{nextRound}
        </span>
      </span>
      <p className="m-0 text-sm text-muted">{t('Check all six items. Every round re-checks every item.')}</p>
      {outcome?.reworkRequired ? (
        <Alert variant="warning" title={t('Back for rework')}>
          {t('A failed round sends the car back for rework. The next round re-checks all six items.')}
        </Alert>
      ) : null}
      {outcome && !outcome.reworkRequired ? (
        <Alert variant="info" title={t('Quality check passed')}>
          {t('Six out of six. The vehicle can go to release.')}
        </Alert>
      ) : null}
      <WriteError error={record.error} title="Couldn't record the quality check" text={errorText} />
      <form
        className="flex flex-col gap-3"
        aria-label={t('Quality check')}
        onSubmit={(event) => {
          event.preventDefault()
          if (ready) record.mutate()
        }}
      >
        <QcChecklist key={resetKey} onResult={setQc} />
        {anyFail ? (
          <fieldset className="m-0 flex flex-col gap-3 rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-semibold text-heading">{t('Rework to do (never billed)')}</legend>
            {rework.map((line, index) => (
              <div key={index} className="grid gap-3 sm:grid-cols-[8rem_2fr_6rem_auto]">
                <Field label="Type">
                  <Select value={line.type} onChange={(event) => patchRework(index, { type: event.target.value as LineType })}>
                    {REWORK_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {t(TYPE_LABEL[type])}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Description">
                  <Input value={line.description} maxLength={300} onChange={(event) => patchRework(index, { description: event.target.value })} />
                </Field>
                <Field label="Quantity">
                  <Input dir="ltr" inputMode="decimal" value={line.qty} onChange={(event) => patchRework(index, { qty: event.target.value })} />
                </Field>
                <Button variant="ghost" className="self-end" onClick={() => setRework((current) => current.filter((_, i) => i !== index))}>
                  {t('Remove')}
                </Button>
              </div>
            ))}
            <div>
              <Button variant="secondary" onClick={() => setRework((current) => [...current, { type: 'labour', description: '', qty: '1' }])}>
                {t('Add a rework line')}
              </Button>
            </div>
          </fieldset>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={record.isPending} disabled={!ready}>
            <BiLabel label="Record the quality check" size="sm" inline className="[&>span]:text-inherit" />
          </Button>
          {!ready ? <span className="text-xs text-muted">{t('Mark all six items and say why for each fail.')}</span> : null}
        </div>
      </form>
    </Card>
  )
}

function History({ rounds }: { rounds: QcRound[] }) {
  const { t } = usePreferences()
  const local = useLocalized()
  return (
    <Card padded className="flex flex-col gap-3" data-testid="fleet-qc-history">
      <BiLabel label="Earlier rounds" size="md" />
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rounds.map((round) => {
          const failed = QC_ITEM_KEYS.filter((key) => round.items[key]?.pass === false)
          return (
            <li key={round.id} className="flex flex-col gap-1 rounded-md border border-border p-3 text-sm">
              <span className="flex flex-wrap items-center gap-3">
                <MonoId id={`#${round.roundNo}`} />
                <StatusChip variant={round.passed ? 'positive' : 'attention'}>{t(round.passed ? 'Passed' : 'Failed')}</StatusChip>
                <DatePill date={round.recordedAt} />
              </span>
              {failed.map((key) => (
                <span key={key} className="text-muted">
                  {local(QC_ITEM_LABELS[key])}: {round.items[key]?.reason}
                </span>
              ))}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function ExtraWork({ estimateId, onDone }: { estimateId: string; onDone: () => void }) {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const toast = useToast()
  const client = useQueryClient()
  const extra = useMutation({
    mutationFn: async (input: { lines: ReturnType<typeof toVersionLines>; note: string }) => {
      const created = await fleetFlowApi!.sendExtraWork(estimateId, { lines: input.lines, ...(input.note ? { note: input.note } : {}) })
      return fleetFlowApi!.sendVersion(created.id)
    },
    onSuccess: () => {
      toast.show({ title: t('Extra work sent to the fleet') })
      void client.invalidateQueries({ queryKey: ['fleet-estimate-versions', estimateId] })
      onDone()
    },
  })
  return (
    <Card padded className="flex flex-col gap-3" data-testid="fleet-extra-work">
      <BiLabel label="Add extra work" size="md" />
      <Alert variant="info" title={t('A new decision from the fleet')}>
        {t('Extra work is never added to the approved estimate. It goes to the fleet as a new version and waits for a new approval, whatever its amount.')}
      </Alert>
      <WriteError error={extra.error} title="Couldn't send the extra work" text={errorText} />
      <FleetLinesEditor
        initial={[]}
        submitLabel="Send extra work to the fleet"
        noteLabel="Why it is needed"
        noteRequired
        busy={extra.isPending}
        onSubmit={(lines, note) => extra.mutate({ lines, note })}
        onCancel={onDone}
      />
    </Card>
  )
}
