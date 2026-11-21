import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { StatusChip } from '@/components/ui/StatusChip'
import type { ChecklistPoint } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The contract's ceiling on a template's points (`checklistItems.max(60)`)
 *  and on one point's label (`label.max(120)`). */
const MAX_POINTS = 60
const MAX_LABEL = 120

/** A label → a key the contract accepts (`^[a-z0-9][a-z0-9_-]*$`, ≤ 40),
 *  unique against `taken`. A label with no Latin letters (an Arabic point) is
 *  keyed by its position. */
function pointKey(label: string, position: number, taken: ReadonlySet<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || `p${position}`
  let key = base
  for (let n = 2; taken.has(key); n += 1) key = `${base}-${n}`
  return key
}

/** One point per line → points with stable, unique keys. */
export function pointsFrom(text: string): ChecklistPoint[] {
  const taken = new Set<string>()
  return text
    .split('\n')
    .map((line) => line.trim().slice(0, MAX_LABEL))
    .filter(Boolean)
    .map((label, index) => {
      const key = pointKey(label, index + 1, taken)
      taken.add(key)
      return { key, label }
    })
}

/** The template editor half of `InspectionTemplates.dc.html`: the chosen
 *  template's points as an item table, «add item» and «Save template».
 *
 *  A template here is a flat, ordered list of points, each answered pass,
 *  fail or not applicable (`checklist_templates.items`). Saving PATCHes that
 *  list through the generic collection — the server recomputes `itemCount`,
 *  and a checklist already walked keeps the copy it started with, which is
 *  what the board's «applies to new inspections only» line says.
 *
 *  Only points added in this sitting can be taken back before saving; a saved
 *  point is never silently dropped from here. */
export function InspectionTemplateEditor({
  name,
  items,
  mayEdit,
  busy,
  onSave,
}: {
  name: string
  items: readonly ChecklistPoint[]
  mayEdit: boolean
  busy: boolean
  /** Resolves true when the server accepted the new list. */
  onSave: (items: ChecklistPoint[]) => Promise<boolean>
}) {
  const { t, rtl } = usePreferences()
  const [added, setAdded] = useState<ChecklistPoint[]>([])
  const [newItem, setNewItem] = useState('')
  const [saved, setSaved] = useState(false)

  const all = [...items, ...added]
  const label = (point: ChecklistPoint) => (rtl && point.labelAr ? point.labelAr : point.label)
  const addedKeys = new Set(added.map((point) => point.key))
  const canAdd = newItem.trim().length > 0 && all.length < MAX_POINTS

  const add = () => {
    if (!canAdd) return
    const text = newItem.trim().slice(0, MAX_LABEL)
    const key = pointKey(text, all.length + 1, new Set(all.map((point) => point.key)))
    setAdded([...added, { key, label: text }])
    setNewItem('')
    setSaved(false)
  }

  const save = async () => {
    if (await onSave(all)) {
      setAdded([])
      setSaved(true)
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 font-display text-base font-bold text-heading">{name}</h2>
        <span className="text-xs text-muted">{`${all.length} ${t('points')}`}</span>
      </div>

      {saved ? (
        <p role="status" className="m-0 flex items-center gap-2 text-sm font-semibold text-blue-ink">
          <Icon name="CheckCircle" size={16} />
          {t('Template saved · applies to new checklists only')}
        </p>
      ) : null}

      <table className="w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">{t('Template points')}</caption>
        <thead>
          <tr className="text-start text-xs text-muted">
            <th scope="col" className="w-10 pb-2 text-start font-semibold">
              #
            </th>
            <th scope="col" className="pb-2 text-start font-semibold">
              {t('Item')}
            </th>
            <th scope="col" className="hidden w-48 pb-2 text-start font-semibold sm:table-cell">
              {t('Answer')}
            </th>
            {mayEdit && added.length > 0 ? (
              <th scope="col" className="w-12 pb-2">
                <span className="sr-only">{t('Actions')}</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {all.map((point, index) => (
            <tr key={point.key} className="border-0 border-t border-solid border-border">
              <td className="py-3 font-mono text-xs text-muted" dir="ltr">
                {index + 1}
              </td>
              <td className="break-words py-3 text-heading">
                <span className="me-2">{label(point)}</span>
                {addedKeys.has(point.key) ? <StatusChip tone="progress">{t('Not saved yet')}</StatusChip> : null}
              </td>
              <td className="hidden py-3 text-xs text-muted sm:table-cell">{t('Pass / Fail / Not applicable')}</td>
              {mayEdit && added.length > 0 ? (
                <td className="py-1 text-end">
                  {addedKeys.has(point.key) ? (
                    <button
                      type="button"
                      onClick={() => setAdded(added.filter((a) => a.key !== point.key))}
                      aria-label={`${t('Remove')}: ${label(point)}`}
                      className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-muted hover:text-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                    >
                      <Icon name="X" size={16} />
                    </button>
                  ) : null}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>

      {mayEdit ? (
        <>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              add()
            }}
          >
            <div className="min-w-0 flex-[1_1_220px]">
              <Input
                value={newItem}
                maxLength={MAX_LABEL}
                onChange={(event) => setNewItem(event.target.value)}
                placeholder={t('New item')}
                aria-label={t('New item')}
              />
            </div>
            <Button type="submit" variant="outline" disabled={!canAdd}>
              <Icon name="Plus" size={16} />
              {t('Add item')}
            </Button>
          </form>
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => void save()} disabled={busy || added.length === 0} loading={busy}>
              {t('Save template')}
            </Button>
          </div>
        </>
      ) : null}
    </Card>
  )
}
