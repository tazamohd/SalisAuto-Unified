// Design: project/workshop-flow/InspectionTemplates.dc.html
import { useState } from 'react'
import { Link } from 'react-router'
import { BoardPage } from '@/components/shell/BoardPage'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { StatusChip } from '@/components/ui/StatusChip'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import type { ChecklistPoint } from '@/data/repository'
import { useCollection, useCreate, useUpdate, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { refusalText } from '@/lib/refusal-text'
import { useSession } from '@/providers/SessionProvider'
import { ChecklistWalk } from './ChecklistWalk'
import { InspectionTemplateEditor } from './InspectionTemplateEditor'
import { cleanSection, SectionNames } from './PointFields'
import { pointsFrom, type PointSection } from './checklist-points'
import { AbsentNote, KpiGrid, Labeled, Section, ServerTotalsNote, VehicleSelect, useOpsAction, when } from './OpsKit'
import { liveOnly, opsApi } from './ops-api'
import { useChecklistSummary } from './useWorkshopOps'

/** «قوالب الفحص · Inspection templates» (registered as `Vehicle-Checklist`),
 *  drawn to `InspectionTemplates{,.Mobile}.dc.html`: the chosen template's
 *  editor beside the templates list, then the checklists walked from them.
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
 *  Sections, answer types (a verdict, a reading in millimetres, a short text)
 *  and the «photo required» switch are fields of a template's point (0209). The
 *  «Suggestion only» card names the point most often answered "not applicable",
 *  once the server has enough completed checklists to say so; a finished
 *  checklist has no blank points, so the board's "left blank" share cannot
 *  arise. These templates drive the checklists below, not the job card's own
 *  inspection, whose points are fixed.
 *
 *  On the phone the shell's header is the top of the viewport, as on every
 *  screen, and `BoardPage` draws the title block under it.
 *
 *  The totals come from `GET /workshop/checklists/summary` (§A10).
 *
 *  Starting, answering and completing a checklist are server actions
 *  (`opsApi`). A build with no API offers none of them: «Start Checklist» is
 *  disabled, a row does not open the walk, and a "Needs the live server" region
 *  says why, so no control leads to a refusal. */
type Template = RowOf<'checklistTemplates'>
type Checklist = RowOf<'vehicleChecklists'>

function statusBadge(t: (s: string) => string, row: Checklist) {
  if (row.status === 'in_progress') return <StatusChip tone="progress">{t('In Progress')}</StatusChip>
  if (row.failCount > 0) return <StatusChip tone="attention">{t('Needs Work')}</StatusChip>
  if (row.attentionCount > 0) return <StatusChip tone="attention">{t('Attention')}</StatusChip>
  return <StatusChip tone="done">{t('Completed')}</StatusChip>
}

interface NewTemplate {
  open: boolean
  name: string
  nameAr: string
  section: PointSection
  points: string
}

const BLANK_TEMPLATE: NewTemplate = { open: false, name: '', nameAr: '', section: {}, points: '' }

export function VehicleChecklist() {
  const { t, rtl, language } = usePreferences()
  const { can, canScreen } = useSession()
  const isMobile = useIsMobile()
  const summary = useChecklistSummary()
  const templates = useCollection('checklistTemplates')
  const checklists = useCollection('vehicleChecklists')
  const createTemplate = useCreate('checklistTemplates')
  const updateTemplate = useUpdate('checklistTemplates')
  const action = useOpsAction(['vehicleChecklists', 'checklistTemplates'])
  const mayTemplate = can('jobcards', 'c')
  const mayEditTemplate = can('jobcards', 'e')
  const mayWalk = can('jobcards', 'c') || can('jobcards', 'e')
  const mayGuides = canScreen('TechnicianKB')
  /** Walking a checklist is the server's: no API, no walk. */
  const canWalk = mayWalk && opsApi !== null

  const [newTemplate, setNewTemplate] = useState<NewTemplate>(BLANK_TEMPLATE)
  const [start, setStart] = useState<{ open: boolean; templateId: string; vehicleId: string }>({ open: false, templateId: '', vehicleId: '' })
  const [walking, setWalking] = useState<Checklist | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  /** Unsaved edits by template, so switching between templates keeps them. */
  const [drafts, setDrafts] = useState<Record<string, ChecklistPoint[]>>({})

  const templateRows = (templates.data ?? []) as readonly Template[]
  const checklistRows = (checklists.data ?? []) as readonly Checklist[]
  const templateName = (row: Template) => (rtl && row.nameAr ? row.nameAr : row.name)
  const selected = templateRows.find((row) => (row._id ?? row.name) === selectedKey) ?? templateRows[0]

  const usageOf = (row: Template) => summary.data?.byTemplate.find((entry) => entry.templateId === row._id)

  const kpis = summary.data
    ? [
        { label: t('Checklists'), value: String(summary.data.checklists), icon: 'ClipboardCheck' },
        { label: t('Completed'), value: String(summary.data.completed), icon: 'CheckCircle' },
        { label: t('With Failed Points'), value: String(summary.data.completedWithFailures), icon: 'AlertTriangle', attention: summary.data.completedWithFailures > 0 },
        { label: t('In Progress'), value: String(summary.data.inProgress), icon: 'Clock' },
      ]
    : []

  const saveTemplate = async () => {
    const created = await action.run(
      () => createTemplate.mutateAsync({
          input: {
            name: newTemplate.name.trim(),
            ...(newTemplate.nameAr.trim() ? { nameAr: newTemplate.nameAr.trim() } : {}),
            items: pointsFrom(newTemplate.points, cleanSection(newTemplate.section)),
          },
        }),
      'Checklist template saved',
    )
    // A refused write keeps the form, so the typed points are not lost.
    if (created) setNewTemplate(BLANK_TEMPLATE)
  }

  /** The editor's «Save template»: the whole ordered list, as the contract's
   *  `checklistTemplateUpdate.items` expects. */
  const saveItems = async (items: ChecklistPoint[]) => {
    const id = selected?._id
    if (!id) return false
    const saved = await action.run(() => updateTemplate.mutateAsync({ id, patch: { items } }), 'Checklist template saved')
    if (saved === null) return false
    setDrafts(({ [id]: _saved, ...rest }) => rest)
    return true
  }

  const startChecklist = async () => {
    const started = await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.startChecklist({ templateId: start.templateId, vehicleId: start.vehicleId })
    }, 'Checklist started')
    setStart({ open: false, templateId: '', vehicleId: '' })
    if (started) setWalking(started)
  }

  const columns: Column<Checklist>[] = [
    { header: 'Vehicle', cell: (row) => row.vehicleLabel },
    { header: 'Checklist', cell: (row) => row.templateName },
    { header: 'Status', cell: (row) => statusBadge(t, row) },
    { header: 'Pass', cell: (row) => String(row.passCount), className: 'text-end' },
    { header: 'Attention', cell: (row) => String(row.attentionCount), className: 'text-end' },
    { header: 'Fail', cell: (row) => String(row.failCount), className: 'text-end' },
    { header: 'N/A', cell: (row) => String(row.naCount), className: 'text-end' },
    { header: 'Completed', cell: (row) => when(row.completedAt, language) },
  ]

  const mobileCard = (row: Checklist) => (
    <>
      <MobileCardHeader title={row.vehicleLabel} trailing={statusBadge(t, row)} />
      <MobileCardRow label={t('Checklist')} value={row.templateName} />
      <MobileCardRow label={t('Pass')} value={String(row.passCount)} />
      <MobileCardRow label={t('Attention')} value={String(row.attentionCount)} />
      <MobileCardRow label={t('Fail')} value={String(row.failCount)} />
    </>
  )

  const repairGuides = mayGuides ? (
    <Link
      to="/technician-kb"
      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-solid border-border bg-card px-4 text-sm font-semibold text-link no-underline hover:border-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
    >
      <Icon name="BookOpen" size={16} />
      {t('Repair guides')}
    </Link>
  ) : null

  let editor
  if (templates.isError) {
    editor = (
      <Card className="p-5">
        <ErrorState description={refusalText(templates.error, t, rtl)} onRetry={() => void templates.refetch()} />
      </Card>
    )
  } else if (templates.isLoading) {
    editor = (
      <Card className="p-5">
        <Loading label="Loading templates…" />
      </Card>
    )
  } else if (selected) {
    editor = (
      <InspectionTemplateEditor
        key={selected._id ?? selected.name}
        items={selected.items}
        draft={drafts[selected._id ?? selected.name] ?? null}
        onDraft={(items) => setDrafts({ ...drafts, [selected._id ?? selected.name]: items })}
        mayEdit={mayEditTemplate && Boolean(selected._id)}
        busy={action.busy}
        onSave={saveItems}
      />
    )
  } else {
    editor = (
      <Card className="p-5">
        <EmptyState icon="ListChecks" title={t('No checklist templates yet')} description={t('A template lists the points a checklist walks.')} />
      </Card>
    )
  }

  const templateList = (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 font-display text-base font-bold text-heading">{t('Templates')}</h2>
        {mayTemplate ? (
          <Button variant="outline" onClick={() => setNewTemplate({ ...newTemplate, open: true })}>
            <Icon name="Plus" size={16} />
            {t('New Template')}
          </Button>
        ) : null}
      </div>
      {templateRows.length > 0 ? (
        <div role="radiogroup" aria-label={t('Template')} className="flex flex-col gap-1.5">
          {templateRows.map((row) => {
            const rowKey = row._id ?? row.name
            const on = selected !== undefined && (selected._id ?? selected.name) === rowKey
            return (
              <button
                key={rowKey}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setSelectedKey(rowKey)}
                className={
                  'flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-start text-[13px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue ' +
                  (on ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border-border bg-card text-heading')
                }
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-semibold">{templateName(row)}</span>
                  <span className="text-xs text-muted">
                    {`${row.itemCount} ${t('points')}`}
                    {summary.data ? ` · ${t('Uses')}: ${(usageOf(row)?.checklists ?? 0).toLocaleString('en-US')}` : ''}
                    {row.active ? '' : ` · ${t('Retired')}`}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      ) : null}
    </Card>
  )

  const skipped = selected ? usageOf(selected)?.mostSkipped : null
  const skippedPoint = skipped ? selected?.items.find((point) => point.key === skipped.key) : undefined
  const suggestion = (
    <Card tint="blue" className="flex flex-col gap-1.5 px-4 py-3.5">
      <h2 className="m-0 text-xs font-semibold text-blue-ink">{t('Suggestion only')}</h2>
      {skipped && skippedPoint ? (
        <p className="m-0 text-sm text-heading">
          <bdi>{(rtl && skippedPoint.labelAr) || skippedPoint.label}</bdi>
          {': '}
          {t('marked not applicable in {percent}% of checklists completed in the last 12 months ({n} of {total}). Check that it belongs on this template.')
            .replace('{percent}', String(Math.round((skipped.skipped * 100) / skipped.answered)))
            .replace('{n}', String(skipped.skipped))
            .replace('{total}', String(skipped.answered))}
        </p>
      ) : (
        <p className="m-0 text-sm text-heading">
          {t('No suggestion yet. One appears after 10 completed checklists, if a point is often marked not applicable.')}
        </p>
      )}
    </Card>
  )

  const subtitleLine = selected ? (
    <>
      <bdi>{templateName(selected)}</bdi>
      {' · '}
      <bdi>{`${selected.itemCount} ${t('points')}`}</bdi>
    </>
  ) : (
    t('Standard condition checks, walked point by point')
  )

  return (
    <BoardPage
      crumbs={[{ label: 'Dashboard', to: '/dashboard' }]}
      title="Inspection templates"
      subtitle={subtitleLine}
      backTo="/dashboard"
      actions={repairGuides}
      ownsChrome={false}
    >
      {isMobile && repairGuides ? <div className="flex flex-wrap gap-2">{repairGuides}</div> : null}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          {editor}
        </div>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          {templateList}
          {suggestion}
        </div>
      </div>

      <Section
        title={t('Checklists')}
        trailing={
          mayWalk ? (
            <Button onClick={() => setStart({ ...start, open: true })} disabled={!opsApi}>
              <Icon name="Plus" size={16} />
              {t('Start Checklist')}
            </Button>
          ) : null
        }
      >
        <div className="flex flex-col gap-4">
          {opsApi === null ? (
            <>
              <ServerTotalsNote endpoint="workshop/checklists/summary" />
              {mayWalk ? (
                <NotAvailable
                  title="Needs the live server"
                  reason="Checklists are started, answered and completed on the workshop's server, which this build is not connected to."
                />
              ) : null}
            </>
          ) : null}
          <KpiGrid kpis={kpis} />
          {summary.data ? (
            <AbsentNote>
              {`${t('Failed points across completed checklists')}: ${summary.data.failedItems} · ${t('Completed with attention points only')}: ${summary.data.completedWithAttention}`}
            </AbsentNote>
          ) : null}
          {checklists.isError ? (
            <ErrorState description={refusalText(checklists.error, t, rtl)} onRetry={() => void checklists.refetch()} />
          ) : (
            <DataTable
              caption="Vehicle checklists"
              columns={columns}
              rows={checklistRows}
              loading={checklists.isLoading}
              rowKey={(row, index) => row._id ?? `${row.templateId}-${index}`}
              onRowClick={canWalk ? setWalking : undefined}
              empty={<EmptyState icon="ClipboardCheck" title={t('No checklists walked yet')} description={t('Start one from a template to record each point.')} />}
              mobileCard={mobileCard}
            />
          )}
        </div>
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
          <Labeled label={t('Name in Arabic')}>
            <Input value={newTemplate.nameAr} onChange={(e) => setNewTemplate({ ...newTemplate, nameAr: e.target.value })} aria-label={t('Name in Arabic')} />
          </Labeled>
          <SectionNames value={newTemplate.section} onChange={(section) => setNewTemplate({ ...newTemplate, section })} />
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
                    {templateName(row)}
                  </option>
                ))}
            </Select>
          </Labeled>
          <Labeled label={t('Vehicle')}>
            <VehicleSelect value={start.vehicleId} onChange={(vehicleId) => setStart({ ...start, vehicleId })} />
          </Labeled>
        </div>
      </Modal>

      {walking ? <ChecklistWalk key={walking._id} checklist={walking} onClose={() => setWalking(null)} /> : null}
    </BoardPage>
  )
}
