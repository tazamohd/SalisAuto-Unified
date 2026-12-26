import { useId, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { TechnicianSkill } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { FieldMessage } from '@/components/ui/form/Field'
import { useToast } from '@/components/ui/Toast'
import { useUnsavedChangesGuard } from '@/components/ui/Form'
import { technicianSkillsApi } from '@/data/repository/apis-technician-skills'
import { errorText } from '@/lib/errorMessage'
import { usePreferences } from '@/providers/PreferencesProvider'
import { transitionFailureMessage } from '../workshop/api'

/* The contract's bounds (`technicianSkillsWrite`), which the server checks
 * again; restated because a value import brings the whole contract into this
 * screen's chunk. */
const MAX_SKILLS = 20
const LEVELS = [1, 2, 3] as const
const NAME_MAX = 80

interface Draft { id: number; name: string; nameAr: string; level: '' | '1' | '2' | '3' }

/* Row ids are for React only; they never reach the server. */
let lastId = 0
const newRow = (skill?: TechnicianSkill): Draft => ({
  id: (lastId += 1),
  name: skill?.name ?? '',
  nameAr: skill?.nameAr ?? '',
  level: skill?.level ? (String(skill.level) as Draft['level']) : '',
})

const wordsOf = (rows: readonly Draft[]) => JSON.stringify(rows.map(({ name, nameAr, level }) => [name, nameAr, level]))

/** The technician's list of skills, each with an optional level. The list is
 *  saved whole by the one button. */
export function TechnicianSkillsModal({
  technician,
  onClose,
}: {
  technician: { id: string; name: string; version: number; skills: readonly TechnicianSkill[] }
  onClose: () => void
}) {
  const { t, language } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const formId = useId()
  /* What was opened, so a refresh behind the dialog changes neither the draft
   * nor the version it is saved on. */
  const [opened] = useState(() => ({ version: technician.version, rows: technician.skills.map((skill) => newRow(skill)) }))
  const [rows, setRows] = useState<Draft[]>(() => (opened.rows.length > 0 ? opened.rows : [newRow()]))
  const [errors, setErrors] = useState<Record<number, string>>({})

  const save = useMutation({
    mutationFn: (skills: TechnicianSkill[]) =>
      technicianSkillsApi!.save(technician.id, { skills, expectedVersion: opened.version }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['technicians'] })
      toast.show({ title: t('Skills saved'), description: technician.name })
      onClose()
    },
    onError: () => void client.invalidateQueries({ queryKey: ['technicians'] }),
  })

  const written = rows.filter((row) => row.name.trim() || row.nameAr.trim() || row.level)
  const dirty = wordsOf(written) !== wordsOf(opened.rows)
  const { confirmDiscard } = useUnsavedChangesGuard(dirty && !save.isPending)
  const close = async () => {
    if (save.isPending || !(await confirmDiscard())) return
    onClose()
  }

  const patch = (id: number, change: Partial<Draft>) =>
    setRows((now) => now.map((row) => (row.id === id ? { ...row, ...change } : row)))

  const submit = () => {
    if (save.isPending) return
    const found: Record<number, string> = {}
    const seen = new Set<string>()
    for (const row of written) {
      const name = row.name.trim().toLowerCase()
      if (!name) found[row.id] = 'Name every skill.'
      else if (seen.has(name)) found[row.id] = 'This skill is already on the list.'
      seen.add(name)
    }
    setErrors(found)
    const first = written.find((row) => found[row.id])
    if (first) {
      document.getElementById(`${formId}-${first.id}-name`)?.focus()
      return
    }
    save.mutate(
      written.map(({ name, nameAr, level }) => ({
        name: name.trim(),
        nameAr: nameAr.trim() || null,
        level: level ? (Number(level) as 1 | 2 | 3) : null,
      })),
    )
  }

  const labelClass = 'text-[13px] font-semibold text-heading'

  return (
    <Modal
      open
      onClose={() => void close()}
      variant="crud"
      icon="Wrench"
      title="Edit skills"
      description={t('Level 3 is the highest. Leave the level empty when it is not assessed.')}
      dismissible={!save.isPending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={save.isPending}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form={formId} size="lg" loading={save.isPending} loadingLabel="Saving..." disabled={!dirty}>
            {t('Save skills')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {rows.map((row, index) => {
            const field = (part: string) => `${formId}-${row.id}-${part}`
            const error = errors[row.id]
            return (
              <li
                key={row.id}
                aria-label={`${t('Skill')} ${index + 1}`}
                className="flex flex-col gap-3 border-0 border-t border-solid border-border pt-3 first:border-t-0 first:pt-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-heading">{`${t('Skill')} ${index + 1}`}</span>
                  <button
                    type="button"
                    aria-label={`${t('Remove')}: ${row.name.trim() || `${t('Skill')} ${index + 1}`}`}
                    disabled={save.isPending}
                    onClick={() => setRows((now) => now.filter((entry) => entry.id !== row.id))}
                    className="inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-muted hover:text-salis-blue disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                  >
                    <Icon name="X" size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_8rem]">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <label htmlFor={field('name')} className={labelClass}>{t('Name')}</label>
                    <Input
                      id={field('name')}
                      value={row.name}
                      maxLength={NAME_MAX}
                      readOnly={save.isPending}
                      invalid={Boolean(error)}
                      aria-describedby={error ? field('error') : undefined}
                      onChange={(event) => patch(row.id, { name: event.target.value })}
                    />
                    {error ? <FieldMessage id={field('error')} tone="error">{t(error)}</FieldMessage> : null}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <label htmlFor={field('name-ar')} className={labelClass}>{t('Name in Arabic')}</label>
                    <Input
                      id={field('name-ar')}
                      dir="rtl"
                      value={row.nameAr}
                      maxLength={NAME_MAX}
                      readOnly={save.isPending}
                      onChange={(event) => patch(row.id, { nameAr: event.target.value })}
                    />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <label htmlFor={field('level')} className={labelClass}>{t('Level')}</label>
                    <Select
                      id={field('level')}
                      value={row.level}
                      disabled={save.isPending}
                      onChange={(event) => patch(row.id, { level: event.target.value as Draft['level'] })}
                    >
                      <option value="">{t('Not assessed')}</option>
                      {LEVELS.map((level) => (
                        <option key={level} value={level}>{t('Level {n}').replace('{n}', String(level))}</option>
                      ))}
                    </Select>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        <div>
          <Button
            variant="outline"
            disabled={rows.length >= MAX_SKILLS || save.isPending}
            onClick={() => setRows((now) => [...now, newRow()])}
          >
            <Icon name="Plus" size={16} />
            {t('Add skill')}
          </Button>
        </div>
        {save.isError ? (
          <Alert variant="error">{errorText(transitionFailureMessage(save.error, 'The skills could not be saved.'), t, language)}</Alert>
        ) : null}
      </form>
    </Modal>
  )
}
