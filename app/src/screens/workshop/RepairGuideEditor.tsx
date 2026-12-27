import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { REPAIR_GUIDE_MAX_STEPS, REPAIR_GUIDE_MAX_VALUES, repairGuideWrite, type RepairGuide, type RepairGuideInput } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import { FieldMessage } from '@/components/ui/form/Field'
import { repairGuidesApi } from '@/data/repository'
import { errorText, zodIssueMessage, type ZodIssue } from '@/lib/errorMessage'
import { usePreferences } from '@/providers/PreferencesProvider'
import { transitionFailureMessage } from './api'
import { guideQueryKey } from './repair-guide-parts'

interface StepDraft { id: number; key?: string; text: string; textAr: string }
interface ValueDraft { id: number; label: string; labelAr: string; value: string; unit: string }

const TEXT_FIELDS = ['title', 'titleAr', 'category', 'vehicle', 'torque', 'torqueAr', 'warning', 'warningAr', 'tools', 'toolsAr', 'partNumber'] as const
type TextField = (typeof TEXT_FIELDS)[number]
type TextDraft = Record<TextField | 'minutes', string>
export interface GuideDraft { text: TextDraft; bulletin: boolean; steps: StepDraft[]; values: ValueDraft[] }

/* Row ids are for React only; they never reach the server. */
let lastId = 0
const newId = () => (lastId += 1)

/** The form as it opens: the guide as it stands, or empty. */
export function guideDraft(guide: RepairGuide | null): GuideDraft {
  return {
    text: {
      ...(Object.fromEntries(TEXT_FIELDS.map((name) => [name, guide?.[name] ?? ''])) as Record<TextField, string>),
      minutes: guide?.minutes ? String(guide.minutes) : '',
    },
    bulletin: guide?.bulletin ?? false,
    steps: (guide?.steps ?? []).map((step) => ({ id: newId(), key: step.key, text: step.text, textAr: step.textAr ?? '' })),
    values: (guide?.values ?? []).map((entry) => ({ id: newId(), label: entry.label, labelAr: entry.labelAr ?? '', value: entry.value, unit: entry.unit ?? '' })),
  }
}

const ICON_BUTTON =
  'inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-muted hover:text-salis-blue disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

/** Writing or changing a repair guide. The whole guide is one draft, saved by
 *  the one button; an existing step keeps its key through a rewording or a
 *  move, so the server knows it is the same step.
 *
 *  Nothing is filled in for the writer: the figures are the manufacturer's or
 *  the workshop's own, and only they know them. */
export function RepairGuideEditor({
  guide,
  draft,
  onDraft,
  onSaved,
  onCancel,
}: {
  /** The guide being changed, or null for a new one. */
  guide: RepairGuide | null
  draft: GuideDraft
  onDraft: (change: (draft: GuideDraft) => GuideDraft) => void
  onSaved: (guide: RepairGuide) => void
  onCancel: () => void
}) {
  const { t, language } = usePreferences()
  const client = useQueryClient()
  const { text, bulletin, steps, values } = draft
  const setSteps = (change: (rows: StepDraft[]) => StepDraft[]) => onDraft((now) => ({ ...now, steps: change(now.steps) }))
  const setValues = (change: (rows: ValueDraft[]) => ValueDraft[]) => onDraft((now) => ({ ...now, values: change(now.values) }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const form = useRef<HTMLFormElement>(null)

  const save = useMutation({
    mutationFn: (input: RepairGuideInput) =>
      guide ? repairGuidesApi!.update(guide.id, { ...input, expectedVersion: guide.version }) : repairGuidesApi!.create(input),
    onSuccess: (saved) => {
      client.setQueryData(guideQueryKey(saved.id), saved)
      void client.invalidateQueries({ queryKey: ['kbProcedures'] })
      void client.invalidateQueries({ queryKey: ['job-guides'] })
      onSaved(saved)
    },
    onError: () => {
      if (guide) void client.invalidateQueries({ queryKey: guideQueryKey(guide.id) })
    },
  })

  /* The contract's own sentences are in the dictionary; zod's are not. */
  const saidIn = (issue: ZodIssue) => {
    const said = t(issue.message ?? '')
    return said === issue.message ? zodIssueMessage(issue, language) : said
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (save.isPending) return
    const parsed = repairGuideWrite.safeParse({
      ...text,
      minutes: text.minutes.trim() ? Number(text.minutes) : null,
      bulletin,
      steps: steps.map((step) => ({ ...(step.key ? { key: step.key } : {}), text: step.text, textAr: step.textAr })),
      values: values.map(({ label, labelAr, value, unit }) => ({ label, labelAr, value, unit })),
    })
    if (parsed.success) {
      setErrors({})
      save.mutate(parsed.data)
      return
    }
    const found: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.')
      found[path] ??= path === 'minutes' ? t('Enter whole minutes, from 1 to 6,000.') : saidIn(issue)
    }
    setErrors(found)
    const first = parsed.error.issues[0].path.join('.')
    form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
  }

  const drop = <T extends { id: number }>(rows: T[], id: number) => rows.filter((row) => row.id !== id)
  const patch = <T extends { id: number }>(rows: T[], id: number, change: Partial<T>) =>
    rows.map((row) => (row.id === id ? { ...row, ...change } : row))
  /* Messages are held by position, so once rows shift they would sit on the
   * wrong one. The next save checks every row again. */
  const forget = (list: 'steps' | 'values') =>
    setErrors((now) => Object.fromEntries(Object.entries(now).filter(([path]) => !path.startsWith(`${list}.`))))
  const move = (index: number, by: 1 | -1) => {
    forget('steps')
    setSteps((rows) => {
      const next = [...rows]
      const [row] = next.splice(index, 1)
      next.splice(index + by, 0, row)
      return next
    })
  }

  const field = (
    name: string,
    label: string,
    value: string,
    onChange: (value: string) => void,
    options: { max?: number; dir?: 'ltr' | 'rtl'; rows?: number; numeric?: boolean } = {},
  ) => (
    <Labelled key={name} label={t(label)} error={errors[name]}>
      {(control) => {
        const shared = {
          ...control,
          name,
          value,
          maxLength: options.max,
          dir: options.dir,
          invalid: Boolean(errors[name]),
          readOnly: save.isPending,
          onChange: (event: { target: { value: string } }) => onChange(event.target.value),
        }
        return options.rows ? (
          <Textarea {...shared} rows={options.rows} />
        ) : (
          <Input {...shared} inputMode={options.numeric ? 'numeric' : undefined} />
        )
      }}
    </Labelled>
  )
  const textField = (name: keyof TextDraft, label: string, options?: Parameters<typeof field>[4]) =>
    field(name, label, text[name], (value) => onDraft((now) => ({ ...now, text: { ...now.text, [name]: value } })), options)

  const numbered = (label: string, index: number) => `${t(label)} ${index + 1}`

  return (
    <form ref={form} aria-label={t(guide ? 'Edit guide' : 'New guide')} className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <Card className="flex flex-col gap-4 px-5 py-4">
        <h2 className="m-0 text-base font-bold text-heading">{t(guide ? 'Edit guide' : 'New guide')}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {textField('title', 'Title', { max: 300 })}
          {textField('titleAr', 'Title in Arabic', { max: 300, dir: 'rtl' })}
          {textField('vehicle', 'Vehicle', { max: 160 })}
          {textField('category', 'Category', { max: 64 })}
          {textField('minutes', 'Standard time in minutes', { max: 4, dir: 'ltr', numeric: true })}
          {textField('partNumber', 'Part number', { max: 64, dir: 'ltr' })}
          {textField('warning', 'Safety warning', { max: 500, rows: 2 })}
          {textField('warningAr', 'Safety warning in Arabic', { max: 500, rows: 2, dir: 'rtl' })}
        </div>
        <div className="flex items-center gap-3">
          <Toggle on={bulletin} onToggle={() => onDraft((now) => ({ ...now, bulletin: !now.bulletin }))} label={t('Service bulletin')} disabled={save.isPending} />
          <span aria-hidden="true" className="text-sm text-body">{t('Service bulletin')}</span>
        </div>
      </Card>

      <Card className="flex flex-col gap-4 px-5 py-4">
        <h2 className="m-0 text-base font-bold text-heading">{t('Steps')}</h2>
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {steps.map((step, index) => (
            <li key={step.id} className="flex flex-col gap-2 border-0 border-t border-solid border-border pt-3 first:border-t-0 first:pt-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-heading">{numbered('Step', index)}</span>
                <span className="flex">
                  <button type="button" className={ICON_BUTTON} disabled={index === 0} aria-label={`${t('Move up')}: ${numbered('Step', index)}`} onClick={() => move(index, -1)}>
                    <Icon name="ArrowUp" size={16} />
                  </button>
                  <button type="button" className={ICON_BUTTON} disabled={index === steps.length - 1} aria-label={`${t('Move down')}: ${numbered('Step', index)}`} onClick={() => move(index, 1)}>
                    <Icon name="ArrowDown" size={16} />
                  </button>
                  <button type="button" className={ICON_BUTTON} aria-label={`${t('Remove')}: ${numbered('Step', index)}`} onClick={() => { forget('steps'); setSteps((rows) => drop(rows, step.id)) }}>
                    <Icon name="X" size={16} />
                  </button>
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {field(`steps.${index}.text`, 'What to do', step.text, (value) => setSteps((rows) => patch(rows, step.id, { text: value })), { max: 500, rows: 2 })}
                {field(`steps.${index}.textAr`, 'What to do, in Arabic', step.textAr, (value) => setSteps((rows) => patch(rows, step.id, { textAr: value })), { max: 500, rows: 2, dir: 'rtl' })}
              </div>
            </li>
          ))}
        </ol>
        <div>
          <Button
            variant="outline"
            disabled={steps.length >= REPAIR_GUIDE_MAX_STEPS}
            onClick={() => setSteps((rows) => [...rows, { id: newId(), text: '', textAr: '' }])}
          >
            <Icon name="Plus" size={16} />
            {t('Add step')}
          </Button>
        </div>
      </Card>

      <Card className="flex flex-col gap-4 px-5 py-4">
        <h2 className="m-0 text-base font-bold text-heading">{t('Values and tools')}</h2>
        <p className="m-0 text-xs text-muted">{t('Copy figures from the manufacturer’s manual for this exact vehicle.')}</p>
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {values.map((entry, index) => {
            const set = (change: Partial<ValueDraft>) => setValues((rows) => patch(rows, entry.id, change))
            return (
              <li key={entry.id} className="flex flex-col gap-2 border-0 border-t border-solid border-border pt-3 first:border-t-0 first:pt-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-heading">{numbered('Value', index)}</span>
                  <button type="button" className={ICON_BUTTON} aria-label={`${t('Remove')}: ${numbered('Value', index)}`} onClick={() => { forget('values'); setValues((rows) => drop(rows, entry.id)) }}>
                    <Icon name="X" size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {field(`values.${index}.label`, 'Name', entry.label, (label) => set({ label }), { max: 120 })}
                  {field(`values.${index}.labelAr`, 'Name in Arabic', entry.labelAr, (labelAr) => set({ labelAr }), { max: 120, dir: 'rtl' })}
                  {field(`values.${index}.value`, 'Figure', entry.value, (value) => set({ value }), { max: 60, dir: 'ltr' })}
                  {field(`values.${index}.unit`, 'Unit', entry.unit, (unit) => set({ unit }), { max: 20, dir: 'ltr' })}
                </div>
              </li>
            )
          })}
        </ul>
        <div>
          <Button
            variant="outline"
            disabled={values.length >= REPAIR_GUIDE_MAX_VALUES}
            onClick={() => setValues((rows) => [...rows, { id: newId(), label: '', labelAr: '', value: '', unit: '' }])}
          >
            <Icon name="Plus" size={16} />
            {t('Add value')}
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {textField('torque', 'Torque specification', { max: 300 })}
          {textField('torqueAr', 'Torque specification in Arabic', { max: 300, dir: 'rtl' })}
          {textField('tools', 'Tools', { max: 500 })}
          {textField('toolsAr', 'Tools in Arabic', { max: 500, dir: 'rtl' })}
        </div>
      </Card>

      {Object.keys(errors).length > 0 ? <Alert variant="error">{t('Correct the marked fields, then save again.')}</Alert> : null}
      {save.isError ? (
        <Alert variant="error">{errorText(transitionFailureMessage(save.error, 'The guide could not be saved.'), t, language)}</Alert>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={save.isPending} loadingLabel="Saving...">{t('Save guide')}</Button>
        <Button variant="outline" disabled={save.isPending} onClick={onCancel}>{t('Cancel')}</Button>
      </div>
    </form>
  )
}

function Labelled({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: (control: { id: string; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  const messageId = `${id}-message`
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-heading">{label}</label>
      {children({ id, 'aria-describedby': error ? messageId : undefined })}
      {error ? <FieldMessage id={messageId} tone="error">{error}</FieldMessage> : null}
    </div>
  )
}
