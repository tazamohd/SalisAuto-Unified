import { useState } from 'react'
import { Link } from 'react-router'
import { StatusChip } from '@/components/ui/StatusChip'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import type { ChecklistAnswerRow, ChecklistPoint, ChecklistResult } from '@/data/repository'
import { useCollection, useCreate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AbsentNote, KpiGrid, Labeled, LINK_BUTTON, OpsPage, Section, ServerTotalsNote, VehicleSelect, useOpsAction, when } from './OpsKit'
import { liveOnly, opsApi } from './ops-api'
import { useChecklistSummary } from './useWorkshopOps'

/** Vehicle Checklist (BLK-013 wave 2 · pack AC). Was a zero-stat kit.
 *
 *  Templates (`checklistTemplates`) are the points a checklist walks, in
 *  order; a checklist (`vehicleChecklists`) is one template walked on one car
 *  or job card, with a pass / fail / not-applicable answer per point. The
 *  server checks every answer against the template's own points and will not
 *  mark a checklist complete while any point is unanswered — a CHECK in the
 *  database holds the same rule. The template's points are copied onto the
 *  checklist when it starts, so a later template edit never rewrites one that
 *  was already walked.
 *
 *  The totals come from `GET /workshop/checklists/summary` (§A10). */
type Template = RowOf<'checklistTemplates'>
type Checklist = RowOf<'vehicleChecklists'>

const RESULTS: readonly { value: ChecklistResult; label: string }[] = [
  { value: 'pass', label: 'Pass' },
  { value: 'fail', label: 'Fail' },
  { value: 'na', label: 'Not applicable' },
]

/** One point per line → points with stable keys. A label with no Latin
 *  letters (an Arabic point) is keyed by its position. */
function pointsFrom(text: string): ChecklistPoint[] {
  const seen = new Set<string>()
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((label, index) => {
      let key = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || `p${index + 1}`
      while (seen.has(key)) key = `${key}-${index + 1}`
      seen.add(key)
      return { key, label }
    })
}

function statusBadge(t: (s: string) => string, row: Checklist) {
  if (row.status === 'in_progress') return <StatusChip tone="progress">{t('In Progress')}</StatusChip>
  if (row.failCount > 0) return <StatusChip tone="attention">{t('Needs Work')}</StatusChip>
  return <StatusChip tone="done">{t('Completed')}</StatusChip>
}

export function VehicleChecklist() {
  const { t, rtl, language } = usePreferences()
  const { can } = useSession()
  const summary = useChecklistSummary()
  const templates = useCollection('checklistTemplates')
  const checklists = useCollection('vehicleChecklists')
  const createTemplate = useCreate('checklistTemplates')
  const action = useOpsAction(['vehicleChecklists', 'checklistTemplates'])
  const mayTemplate = can('jobcards', 'c')
  const mayWalk = can('jobcards', 'c') || can('jobcards', 'e')

  const [newTemplate, setNewTemplate] = useState<{ open: boolean; name: string; points: string }>({ open: false, name: '', points: '' })
  const [start, setStart] = useState<{ open: boolean; templateId: string; vehicleId: string }>({ open: false, templateId: '', vehicleId: '' })
  const [walking, setWalking] = useState<Checklist | null>(null)
  const [answers, setAnswers] = useState<Record<string, ChecklistAnswerRow>>({})

  const templateRows = (templates.data ?? []) as readonly Template[]
  const checklistRows = (checklists.data ?? []) as readonly Checklist[]
  const pointLabel = (point: ChecklistPoint) => (rtl && point.labelAr ? point.labelAr : point.label)

  const kpis = summary.data
    ? [
        { label: t('Checklists'), value: String(summary.data.checklists), icon: 'ClipboardCheck' },
        { label: t('Completed'), value: String(summary.data.completed), icon: 'CheckCircle' },
        { label: t('With Failed Points'), value: String(summary.data.completedWithFailures), icon: 'AlertTriangle', attention: summary.data.completedWithFailures > 0 },
        { label: t('In Progress'), value: String(summary.data.inProgress), icon: 'Clock' },
      ]
    : []

  const saveTemplate = async () => {
    await action.run(
      () => createTemplate.mutateAsync({ input: { name: newTemplate.name.trim(), items: pointsFrom(newTemplate.points) } }),
      'Checklist template saved',
    )
    setNewTemplate({ open: false, name: '', points: '' })
  }

  const startChecklist = async () => {
    const started = await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.startChecklist({ templateId: start.templateId, vehicleId: start.vehicleId })
    }, 'Checklist started')
    setStart({ open: false, templateId: '', vehicleId: '' })
    if (started) openWalk(started)
  }

  const openWalk = (row: Checklist) => {
    setWalking(row)
    setAnswers(Object.fromEntries(row.answers.map((a) => [a.key, a])))
  }

  const saveAnswers = async (complete: boolean) => {
    if (!walking?._id) return
    const id = walking._id
    const done = await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.answerChecklist(id, Object.values(answers), complete)
    }, complete ? 'Checklist completed' : 'Answers saved')
    if (done) setWalking(null)
  }

  const columns: Column<Checklist>[] = [
    { header: 'Vehicle', cell: (row) => row.vehicleLabel },
    { header: 'Checklist', cell: (row) => row.templateName },
    { header: 'Status', cell: (row) => statusBadge(t, row) },
    { header: 'Pass', cell: (row) => String(row.passCount), className: 'text-end' },
    { header: 'Fail', cell: (row) => String(row.failCount), className: 'text-end' },
    { header: 'N/A', cell: (row) => String(row.naCount), className: 'text-end' },
    { header: 'Completed', cell: (row) => when(row.completedAt, language) },
  ]

  const mobileCard = (row: Checklist) => (
    <>
      <MobileCardHeader title={row.vehicleLabel} trailing={statusBadge(t, row)} />
      <MobileCardRow label={t('Checklist')} value={row.templateName} />
      <MobileCardRow label={t('Pass')} value={String(row.passCount)} />
      <MobileCardRow label={t('Fail')} value={String(row.failCount)} />
    </>
  )

  return (
    <OpsPage
      icon="ClipboardCheck"
      title={t('Vehicle Checklist')}
      subtitle={t('Standard condition checks, walked point by point')}
      action={
        <>
          {/*  The authoring screen for the templates this one walks: sections,
               a photo-required switch per point, and editing a point's label.
               The modal beside it still exists for the quick case - a name and
               a list of points typed in one go. */}
          <Link to="/inspection-templates" className={LINK_BUTTON}>
            <Icon name="ListChecks" size={14} />
            {t('Inspection templates')}
          </Link>
          {mayTemplate ? (
            <Button size="sm" variant="outline" onClick={() => setNewTemplate({ ...newTemplate, open: true })}>
              <Icon name="ListChecks" size={14} />
              {t('New Template')}
            </Button>
          ) : null}
          {mayWalk ? (
            <Button size="sm" onClick={() => setStart({ ...start, open: true })} disabled={!opsApi}>
              <Icon name="Plus" size={14} />
              {t('Start Checklist')}
            </Button>
          ) : null}
        </>
      }
    >
      {opsApi === null ? <ServerTotalsNote endpoint="workshop/checklists/summary" /> : null}
      <KpiGrid kpis={kpis} />
      {summary.data ? (
        <AbsentNote>{`${t('Failed points across completed checklists')}: ${summary.data.failedItems}`}</AbsentNote>
      ) : null}

      <Section title={t('Checklists')}>
        {checklists.isError ? (
          <ErrorState description={checklists.error?.message} onRetry={() => void checklists.refetch()} />
        ) : (
          <DataTable
            caption="Vehicle checklists"
            columns={columns}
            rows={checklistRows}
            loading={checklists.isLoading}
            rowKey={(row, index) => row._id ?? `${row.templateId}-${index}`}
            onRowClick={mayWalk ? openWalk : undefined}
            empty={<EmptyState icon="ClipboardCheck" title={t('No checklists walked yet')} description={t('Start one from a template to record each point.')} />}
            mobileCard={mobileCard}
          />
        )}
      </Section>

      <Section title={t('Checklist Templates')}>
        {templates.isError ? (
          <ErrorState description={templates.error?.message} onRetry={() => void templates.refetch()} />
        ) : templateRows.length === 0 ? (
          <EmptyState icon="ListChecks" title={t('No checklist templates yet')} description={t('A template lists the points a checklist walks.')} />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {templateRows.map((row) => (
              <li key={row._id ?? row.name} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="min-w-0 truncate font-medium text-heading">{rtl && row.nameAr ? row.nameAr : row.name}</span>
                <span className="text-muted">
                  {`${row.itemCount} ${t('points')}`}
                  {row.active ? '' : ` · ${t('Retired')}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Modal
        open={newTemplate.open}
        onClose={() => setNewTemplate({ ...newTemplate, open: false })}
        title="New Template"
        icon="ListChecks"
        footer={
          <Button onClick={() => void saveTemplate()} disabled={action.busy || !newTemplate.name.trim() || pointsFrom(newTemplate.points).length === 0}>
            {t('Save')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Name')}>
            <Input value={newTemplate.name} onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })} aria-label={t('Name')} />
          </Labeled>
          <Labeled label={t('Points, one per line')}>
            <Textarea
              rows={6}
              value={newTemplate.points}
              onChange={(e) => setNewTemplate({ ...newTemplate, points: e.target.value })}
              aria-label={t('Points, one per line')}
            />
          </Labeled>
        </div>
      </Modal>

      <Modal
        open={start.open}
        onClose={() => setStart({ ...start, open: false })}
        title="Start Checklist"
        icon="ClipboardCheck"
        footer={
          <Button onClick={() => void startChecklist()} disabled={action.busy || !start.templateId || !start.vehicleId}>
            {t('Start')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Template')}>
            <Select value={start.templateId} onChange={(e) => setStart({ ...start, templateId: e.target.value })} aria-label={t('Template')}>
              <option value="">{t('Choose a template')}</option>
              {templateRows
                .filter((row) => row.active && row._id)
                .map((row) => (
                  <option key={row._id} value={row._id}>
                    {row.name}
                  </option>
                ))}
            </Select>
          </Labeled>
          <Labeled label={t('Vehicle')}>
            <VehicleSelect value={start.vehicleId} onChange={(vehicleId) => setStart({ ...start, vehicleId })} />
          </Labeled>
        </div>
      </Modal>

      <Modal
        open={walking !== null}
        onClose={() => setWalking(null)}
        title="Walk Checklist"
        icon="ClipboardCheck"
        variant="data"
        footer={
          walking?.status === 'in_progress' ? (
            <>
              <Button variant="outline" onClick={() => void saveAnswers(false)} disabled={action.busy}>
                {t('Save')}
              </Button>
              <Button onClick={() => void saveAnswers(true)} disabled={action.busy || Object.keys(answers).length < (walking?.items.length ?? 0)}>
                {t('Complete')}
              </Button>
            </>
          ) : undefined
        }
      >
        {walking ? (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-[13px] text-muted">{`${walking.templateName} · ${walking.vehicleLabel}`}</p>
            {walking.status === 'completed' ? <AbsentNote>{t('This checklist is completed; its answers are the record.')}</AbsentNote> : null}
            {walking.items.map((point) => {
              const answer = answers[point.key]
              return (
                <div key={point.key} className="flex flex-col gap-1.5 rounded-lg border border-border p-3">
                  <p className="m-0 text-[13px] font-medium text-heading">{pointLabel(point)}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Select
                      value={answer?.result ?? ''}
                      disabled={walking.status === 'completed'}
                      onChange={(e) =>
                        setAnswers({ ...answers, [point.key]: { key: point.key, result: e.target.value as ChecklistResult, note: answer?.note } })
                      }
                      aria-label={`${t('Result')}: ${pointLabel(point)}`}
                    >
                      <option value="">{t('Not answered')}</option>
                      {RESULTS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {t(r.label)}
                        </option>
                      ))}
                    </Select>
                    <Input
                      value={answer?.note ?? ''}
                      disabled={walking.status === 'completed' || !answer}
                      onChange={(e) => answer && setAnswers({ ...answers, [point.key]: { ...answer, note: e.target.value || undefined } })}
                      placeholder={t('Note')}
                      aria-label={`${t('Note')}: ${pointLabel(point)}`}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        ) : null}
      </Modal>
    </OpsPage>
  )
}
