import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import type { ChecklistPoint, ChecklistPointKind } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Labeled } from './OpsKit'
import { MAX_LABEL, MAX_SECTION, POINT_KINDS, type PointSection } from './checklist-points'

const NONE = ''
const NEW = '__new__'

/** Which section a point goes under: one the template already has, none, or a
 *  new one named here. */
export function SectionPicker({
  sections,
  value,
  onChange,
}: {
  sections: readonly PointSection[]
  value: PointSection
  onChange: (section: PointSection) => void
}) {
  const { t, rtl } = usePreferences()
  const known = sections.filter((entry): entry is PointSection & { section: string } => Boolean(entry.section))
  const [naming, setNaming] = useState(false)
  const choice = naming ? NEW : (value.section ?? NONE)

  const choose = (next: string) => {
    setNaming(next === NEW)
    onChange(known.find((entry) => entry.section === next) ?? {})
  }

  return (
    <>
      <Labeled label={t('Section')}>
        <Select value={choice} onChange={(event) => choose(event.target.value)} aria-label={t('Section')}>
          <option value={NONE}>{t('No section')}</option>
          {known.map((entry) => (
            <option key={entry.section} value={entry.section}>
              {(rtl && entry.sectionAr) || entry.section}
            </option>
          ))}
          <option value={NEW}>{t('New section')}</option>
        </Select>
      </Labeled>
      {naming ? <SectionNames value={value} onChange={onChange} /> : null}
    </>
  )
}

/** A new section's name, and its Arabic name when it has one. */
export function SectionNames({ value, onChange }: { value: PointSection; onChange: (section: PointSection) => void }) {
  const { t } = usePreferences()
  return (
    <>
      <Labeled label={t('Section name')}>
        <Input
          value={value.section ?? ''}
          maxLength={MAX_SECTION}
          onChange={(event) => onChange({ ...value, section: event.target.value || undefined })}
          aria-label={t('Section name')}
        />
      </Labeled>
      <Labeled label={t('Section name in Arabic')}>
        <Input
          value={value.sectionAr ?? ''}
          maxLength={MAX_SECTION}
          onChange={(event) => onChange({ ...value, sectionAr: event.target.value || undefined })}
          aria-label={t('Section name in Arabic')}
        />
      </Labeled>
    </>
  )
}

export function KindSelect({ value, onChange }: { value: ChecklistPointKind; onChange: (kind: ChecklistPointKind) => void }) {
  const { t } = usePreferences()
  return (
    <Labeled label={t('Answer type')}>
      <Select value={value} onChange={(event) => onChange(event.target.value as ChecklistPointKind)} aria-label={t('Answer type')}>
        {POINT_KINDS.map((kind) => (
          <option key={kind.value} value={kind.value}>
            {t(kind.label)}
          </option>
        ))}
      </Select>
    </Labeled>
  )
}

/** A section as it is stored: trimmed, and with no Arabic name on its own. */
export function cleanSection({ section, sectionAr }: PointSection): PointSection {
  const name = section?.trim()
  if (!name) return {}
  const nameAr = sectionAr?.trim()
  return nameAr ? { section: name, sectionAr: nameAr } : { section: name }
}

/** Corrects one point. Its key never changes, so answers already recorded
 *  against it stay matched. Nothing is sent until the template is saved. */
export function EditPointModal({
  point,
  sections,
  onClose,
  onApply,
}: {
  point: ChecklistPoint
  sections: readonly PointSection[]
  onClose: () => void
  onApply: (point: ChecklistPoint) => void
}) {
  const { t } = usePreferences()
  const [draft, setDraft] = useState<ChecklistPoint>(point)

  const apply = () => {
    const labelAr = draft.labelAr?.trim()
    onApply({
      key: point.key,
      label: draft.label.trim(),
      ...(labelAr ? { labelAr } : {}),
      ...cleanSection(draft),
      ...(draft.kind && draft.kind !== 'check' ? { kind: draft.kind } : {}),
      ...(draft.photoRequired ? { photoRequired: true } : {}),
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit item"
      icon="ListChecks"
      footer={
        <Button onClick={apply} disabled={!draft.label.trim()}>
          {t('Apply')}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <Labeled label={t('Item name')}>
          <Input
            value={draft.label}
            maxLength={MAX_LABEL}
            onChange={(event) => setDraft({ ...draft, label: event.target.value })}
            aria-label={t('Item name')}
          />
        </Labeled>
        <Labeled label={t('Name in Arabic')}>
          <Input
            value={draft.labelAr ?? ''}
            maxLength={MAX_LABEL}
            onChange={(event) => setDraft({ ...draft, labelAr: event.target.value })}
            aria-label={t('Name in Arabic')}
          />
        </Labeled>
        <SectionPicker
          sections={sections}
          value={{ section: draft.section, sectionAr: draft.sectionAr }}
          onChange={({ section, sectionAr }) => setDraft({ ...draft, section, sectionAr })}
        />
        <KindSelect value={draft.kind ?? 'check'} onChange={(kind) => setDraft({ ...draft, kind })} />
      </div>
    </Modal>
  )
}
