import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { ErrorState } from '@/components/ui/States'
import type { ChecklistAnswerRow, ChecklistPoint, ChecklistResult, WorkshopPhotoRow } from '@/data/repository'
import { useCollection, type RowOf } from '@/data/useCollection'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { parseHundredths } from '../workshop/InspectionReadings'
import { AbsentNote, useOpsAction } from './OpsKit'
import { PhotoGrid } from './PhotoGrid'
import { GAP_LABELS, groupPoints, MAX_READING_HUNDREDTHS, pointGaps } from './checklist-points'
import { liveOnly, opsApi } from './ops-api'

type Checklist = RowOf<'vehicleChecklists'>

const RESULTS: readonly { value: ChecklistResult; label: string }[] = [
  { value: 'pass', label: 'Pass' },
  { value: 'attention', label: 'Attention' },
  { value: 'fail', label: 'Fail' },
  { value: 'na', label: 'Not applicable' },
]

/** One point as it is being typed. The reading stays text until it is saved,
 *  so a half-typed figure is never read as a number. */
interface Entry {
  result: ChecklistResult | ''
  note: string
  reading: string
  text: string
}

const BLANK: Entry = { result: '', note: '', reading: '', text: '' }

const entryOf = (answer: ChecklistAnswerRow): Entry => ({
  result: answer.result,
  note: answer.note ?? '',
  reading: answer.hundredths === undefined ? '' : String(answer.hundredths / 100),
  text: answer.text ?? '',
})

/** What the point would send, or why it cannot be sent yet. */
function read(point: ChecklistPoint, entry: Entry): { answer: ChecklistAnswerRow | null; error: string | null } {
  const typed = Boolean(entry.note.trim() || entry.reading.trim() || entry.text.trim())
  if (!entry.result) return { answer: null, error: typed ? 'Choose a result for this point.' : null }
  const answer: ChecklistAnswerRow = { key: point.key, result: entry.result }
  if (entry.note.trim()) answer.note = entry.note.trim()
  /* A point that does not apply was not measured. */
  if (entry.result === 'na') return { answer, error: null }
  if (point.kind === 'mm') {
    const parsed = parseHundredths(entry.reading, MAX_READING_HUNDREDTHS)
    if (!parsed.ok) return { answer: null, error: parsed.error }
    if (parsed.hundredths !== null) answer.hundredths = parsed.hundredths
  }
  if (point.kind === 'text' && entry.text.trim()) answer.text = entry.text.trim()
  return { answer, error: null }
}

function AddPhoto({ checklistId, point, label }: { checklistId: string; point: ChecklistPoint; label: string }) {
  const { t } = usePreferences()
  const input = useRef<HTMLInputElement>(null)
  const action = useOpsAction(['workshopPhotos'])

  const upload = async (file: File | undefined) => {
    if (!file) return
    await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.uploadChecklistPhoto(checklistId, point.key, file)
    }, 'Photo saved')
    if (input.current) input.current.value = ''
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label={`${t('Add photo')}: ${label}`}
        onChange={(event) => void upload(event.target.files?.[0])}
      />
      <Button
        variant="outline"
        onClick={() => input.current?.click()}
        disabled={!opsApi || action.busy}
        loading={action.busy}
        aria-label={`${t('Add photo')}: ${label}`}
      >
        <Icon name="Camera" size={16} />
        {t('Add photo')}
      </Button>
    </>
  )
}

function WalkPoint({
  checklistId,
  point,
  entry,
  photos,
  open,
  stored,
  onChange,
}: {
  checklistId: string
  point: ChecklistPoint
  entry: Entry
  photos: readonly WorkshopPhotoRow[]
  open: boolean
  /** The server keeps a stored answer, so it can be changed but not blanked. */
  stored: boolean
  onChange: (entry: Entry) => void
}) {
  const { t, rtl } = usePreferences()
  const label = rtl && point.labelAr ? point.labelAr : point.label
  const { answer, error } = read(point, entry)
  const gaps = open && answer ? pointGaps(point, answer, photos.length > 0) : []
  const applies = entry.result !== 'na'

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-solid border-border p-3">
      <p className="m-0 text-[13px] font-medium text-heading">{label}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Select
          value={entry.result}
          disabled={!open}
          onChange={(event) => onChange({ ...entry, result: event.target.value as ChecklistResult | '' })}
          aria-label={`${t('Result')}: ${label}`}
        >
          <option value="" disabled={stored}>{t('Not answered')}</option>
          {RESULTS.map((result) => (
            <option key={result.value} value={result.value}>
              {t(result.label)}
            </option>
          ))}
        </Select>
        {point.kind === 'mm' && applies ? (
          <Input
            value={entry.reading}
            disabled={!open}
            inputMode="decimal"
            dir="ltr"
            onChange={(event) => onChange({ ...entry, reading: event.target.value })}
            placeholder={t('mm')}
            aria-label={`${t('Measurement in mm')}: ${label}`}
          />
        ) : null}
        {point.kind === 'text' && applies ? (
          <Input
            value={entry.text}
            disabled={!open}
            maxLength={200}
            onChange={(event) => onChange({ ...entry, text: event.target.value })}
            placeholder={t('Text')}
            aria-label={`${t('Text')}: ${label}`}
          />
        ) : null}
        <Input
          value={entry.note}
          disabled={!open}
          maxLength={500}
          onChange={(event) => onChange({ ...entry, note: event.target.value })}
          placeholder={t('Note')}
          aria-label={`${t('Note')}: ${label}`}
        />
      </div>
      {photos.length > 0 ? <PhotoGrid photos={photos.map((photo) => ({ ...photo, caption: label }))} /> : null}
      {open ? (
        <div className="flex flex-wrap items-center gap-3">
          <AddPhoto checklistId={checklistId} point={point} label={label} />
          {error || gaps.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-ink">
              <Icon name="AlertTriangle" size={14} />
              {error ? t(error) : `${t('Still needed')}: ${gaps.map((gap) => t(GAP_LABELS[gap])).join(rtl ? '، ' : ', ')}`}
            </span>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

/** Walks one checklist: a verdict per point, and the reading, text or photo a
 *  point asks for. Photos are stored as they are taken; answers when they are
 *  saved. The server refuses to complete a checklist while anything a point
 *  asks for is missing, and this says which before the button is pressed. */
export function ChecklistWalk({ checklist, onClose }: { checklist: Checklist; onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const id = checklist._id ?? ''
  const open = checklist.status === 'in_progress'
  const action = useOpsAction(['vehicleChecklists'])
  const photos = useCollection('workshopPhotos', { filter: { vehicleChecklistId: id } }, { enabled: Boolean(id) })
  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(checklist.answers.map((answer) => [answer.key, entryOf(answer)])),
  )

  const photosOf = (point: ChecklistPoint) =>
    ((photos.data ?? []) as readonly WorkshopPhotoRow[]).filter((photo) => photo.checklistItemKey === point.key)

  const points = checklist.items.map((point) => ({ point, ...read(point, entries[point.key] ?? BLANK) }))
  const answers = points.flatMap(({ answer }) => (answer ? [answer] : []))
  const invalid = points.some(({ error }) => error !== null)
  const ready =
    !invalid &&
    points.every(({ point, answer }) => answer !== null && pointGaps(point, answer, photosOf(point).length > 0).length === 0)

  const save = async (complete: boolean) => {
    const done = await action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.answerChecklist(id, answers, complete)
    }, complete ? 'Checklist completed' : 'Answers saved')
    if (done) onClose()
  }

  const groups = groupPoints(checklist.items)

  return (
    <Modal
      open
      onClose={onClose}
      title="Walk Checklist"
      icon="ClipboardCheck"
      variant="data"
      footer={
        open ? (
          <>
            <Button variant="outline" onClick={() => void save(false)} disabled={action.busy || !opsApi || invalid || answers.length === 0}>
              {t('Save')}
            </Button>
            <Button onClick={() => void save(true)} disabled={action.busy || !opsApi || !ready}>
              {t('Complete')}
            </Button>
          </>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-[13px] text-muted">
          <bdi>{checklist.templateName}</bdi>
          {' · '}
          <bdi>{checklist.vehicleLabel}</bdi>
        </p>
        {open ? null : <AbsentNote>{t('This checklist is completed; its answers are the record.')}</AbsentNote>}
        {photos.isError ? (
          <ErrorState description={refusalText(photos.error, t, rtl)} onRetry={() => void photos.refetch()} />
        ) : null}
        {groups.map((group) => (
          <section key={group.section ?? ''} className="flex flex-col gap-2">
            {group.section ? (
              <h3 className="m-0 text-sm font-bold text-heading">{(rtl && group.sectionAr) || group.section}</h3>
            ) : null}
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {group.points.map((point) => (
                <WalkPoint
                  key={point.key}
                  checklistId={id}
                  point={point}
                  entry={entries[point.key] ?? BLANK}
                  photos={photosOf(point)}
                  open={open}
                  stored={checklist.answers.some((answer) => answer.key === point.key)}
                  onChange={(entry) => setEntries({ ...entries, [point.key]: entry })}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}
