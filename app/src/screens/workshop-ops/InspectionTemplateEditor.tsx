import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { StatusChip } from '@/components/ui/StatusChip'
import { Toggle } from '@/components/ui/Toggle'
import type { ChecklistPoint, ChecklistPointKind } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { cleanSection, EditPointModal, KindSelect, SectionPicker } from './PointFields'
import { groupPoints, kindLabel, MAX_LABEL, MAX_POINTS, pointKey, type PointGroup, type PointSection } from './checklist-points'

const ICON_BUTTON =
  'inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-muted hover:text-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

/** The template editor half of `InspectionTemplates.dc.html`: a card per
 *  section with a «photo required» switch on each point, then «add item» and
 *  «Save template».
 *
 *  Every change (a switch, an added or corrected point) is a draft until the
 *  one orange action saves the whole ordered list. The draft belongs to the
 *  screen, so looking at another template does not lose it. A checklist already
 *  started keeps the points it copied, which is what the board's «applies to
 *  new inspections only» line says.
 *
 *  Only points added in this sitting can be taken back; a saved point is never
 *  silently dropped from here. */
export function InspectionTemplateEditor({
  items,
  draft,
  onDraft,
  mayEdit,
  busy,
  onSave,
}: {
  items: readonly ChecklistPoint[]
  /** The unsaved list, or null when nothing has been changed. */
  draft: ChecklistPoint[] | null
  onDraft: (items: ChecklistPoint[]) => void
  mayEdit: boolean
  busy: boolean
  /** Resolves true when the server accepted the new list. */
  onSave: (items: ChecklistPoint[]) => Promise<boolean>
}) {
  const { t, rtl } = usePreferences()
  const all = draft ?? items
  const groups = groupPoints(all)
  const [section, setSection] = useState<PointSection>(() => cleanSection(groups[0] ?? {}))
  const [kind, setKind] = useState<ChecklistPointKind>('check')
  const [newItem, setNewItem] = useState('')
  const [saved, setSaved] = useState(false)
  const [editing, setEditing] = useState<ChecklistPoint | null>(null)
  /** Remounts the picker once a new section exists, so it is then chosen by
   *  name rather than still being typed. */
  const [added, setAdded] = useState(0)

  const savedKeys = new Set(items.map((point) => point.key))
  const label = (point: ChecklistPoint) => (rtl && point.labelAr ? point.labelAr : point.label)
  const full = all.length >= MAX_POINTS
  const canAdd = newItem.trim().length > 0 && !full

  const change = (next: ChecklistPoint[]) => {
    setSaved(false)
    onDraft(next)
  }

  const replace = (point: ChecklistPoint) => change(all.map((entry) => (entry.key === point.key ? point : entry)))

  const flipPhoto = (point: ChecklistPoint) => {
    const { photoRequired, ...rest } = point
    replace(photoRequired ? rest : { ...rest, photoRequired: true })
  }

  const add = () => {
    if (!canAdd) return
    const text = newItem.trim().slice(0, MAX_LABEL)
    const key = pointKey(text, all.length + 1, new Set(all.map((point) => point.key)))
    const home = cleanSection(section)
    change([...all, { key, label: text, ...home, ...(kind === 'check' ? {} : { kind }) }])
    setSection(home)
    setNewItem('')
    setAdded(added + 1)
  }

  const save = async () => {
    if (await onSave([...all])) setSaved(true)
  }

  const sectionName = (group: PointGroup) => {
    if (group.section) return (rtl && group.sectionAr) || group.section
    return groups.length > 1 ? t('Other points') : t('Points')
  }

  return (
    <>
      {saved ? (
        <Card tint="blue" className="px-4 py-3.5">
          <p role="status" className="m-0 flex items-center gap-2 text-sm font-semibold text-blue-ink">
            <Icon name="CheckCircle" size={16} />
            {t('Template saved · applies to new checklists only')}
          </p>
        </Card>
      ) : null}

      {groups.map((group) => (
        <Card key={group.section ?? ''} className="flex flex-col gap-2.5 px-5 py-4">
          <h2 className="m-0 font-display text-base font-bold text-heading">
            <bdi>{sectionName(group)}</bdi>{' '}
            <span className="text-xs font-normal text-muted"><bdi>{`${group.points.length} ${t('points')}`}</bdi></span>
          </h2>
          <div aria-hidden="true" className="flex items-center justify-between gap-2 text-xs font-semibold text-muted">
            <span>{t('Item')}</span>
            <span>{t('Photo required')}</span>
          </div>
          <ul aria-label={sectionName(group)} className="m-0 flex list-none flex-col p-0">
            {group.points.map((point) => (
              <li
                key={point.key}
                className="flex min-h-14 items-center gap-2 border-0 border-t border-solid border-border py-1.5"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="break-words text-sm font-semibold text-heading">
                    <span className="me-2">{label(point)}</span>
                    {savedKeys.has(point.key) ? null : <StatusChip tone="progress">{t('Not saved yet')}</StatusChip>}
                  </span>
                  <span className="text-xs text-muted">{t(kindLabel(point))}</span>
                </span>
                {mayEdit && !savedKeys.has(point.key) ? (
                  <button
                    type="button"
                    onClick={() => change(all.filter((entry) => entry.key !== point.key))}
                    aria-label={`${t('Remove')}: ${label(point)}`}
                    className={ICON_BUTTON}
                  >
                    <Icon name="X" size={16} />
                  </button>
                ) : null}
                {mayEdit ? (
                  <button
                    type="button"
                    onClick={() => setEditing(point)}
                    aria-label={`${t('Edit item')}: ${label(point)}`}
                    className={ICON_BUTTON}
                  >
                    <Icon name="Pencil" size={16} />
                  </button>
                ) : null}
                <Toggle
                  on={point.photoRequired === true}
                  onToggle={() => flipPhoto(point)}
                  label={`${t('Photo required')}: ${label(point)}`}
                  disabled={!mayEdit || busy}
                />
              </li>
            ))}
          </ul>
        </Card>
      ))}

      {mayEdit ? (
        <Card className="flex flex-col gap-3 px-5 py-4">
          <h2 className="m-0 font-display text-base font-bold text-heading">{t('Add item')}</h2>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              add()
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SectionPicker key={added} sections={groups} value={section} onChange={setSection} />
              <KindSelect value={kind} onChange={setKind} />
            </div>
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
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
            </div>
          </form>
          {full ? <p className="m-0 text-xs text-muted">{t('A template holds at most 60 points.')}</p> : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => void save()} disabled={busy || draft === null} loading={busy}>
              {t('Save template')}
            </Button>
            {draft ? <span className="text-xs text-muted">{t('Changes not saved yet')}</span> : null}
          </div>
        </Card>
      ) : null}

      {editing ? (
        <EditPointModal
          point={editing}
          sections={groups}
          onClose={() => setEditing(null)}
          onApply={(point) => {
            replace(point)
            setEditing(null)
          }}
        />
      ) : null}
    </>
  )
}
