import type { ChecklistAnswerRow, ChecklistPoint, ChecklistPointKind } from '@/data/repository'

/** The contract's ceiling on a template's points (`checklistItems.max(60)`),
 *  on one point's label and on a section's name. */
export const MAX_POINTS = 60
export const MAX_LABEL = 120
export const MAX_SECTION = 64
/** `CHECKLIST_READING_MAX_HUNDREDTHS`: 100 mm. */
export const MAX_READING_HUNDREDTHS = 10_000

export const POINT_KINDS: readonly { value: ChecklistPointKind; label: string }[] = [
  { value: 'check', label: 'Pass / Attention / Fail' },
  { value: 'mm', label: 'Measurement in mm' },
  { value: 'text', label: 'Text' },
]

export const kindLabel = (point: ChecklistPoint): string =>
  POINT_KINDS.find((kind) => kind.value === (point.kind ?? 'check'))?.label ?? POINT_KINDS[0].label

/** A label → a key the contract accepts (`^[a-z0-9][a-z0-9_-]*$`, ≤ 40),
 *  unique against `taken`. A label with no Latin letters (an Arabic point) is
 *  keyed by its position. */
export function pointKey(label: string, position: number, taken: ReadonlySet<string>): string {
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

export interface PointSection {
  section?: string
  sectionAr?: string
}

/** One point per line → points with stable, unique keys, all in one section. */
export function pointsFrom(text: string, section: PointSection = {}): ChecklistPoint[] {
  const taken = new Set<string>()
  return text
    .split('\n')
    .map((line) => line.trim().slice(0, MAX_LABEL))
    .filter(Boolean)
    .map((label, index) => {
      const key = pointKey(label, index + 1, taken)
      taken.add(key)
      return { key, label, ...section }
    })
}

export interface PointGroup extends PointSection {
  points: ChecklistPoint[]
}

/** The points under their section headings. The first point of a section fixes
 *  where the section stands, so the author's own order is kept. */
export function groupPoints(points: readonly ChecklistPoint[]): PointGroup[] {
  const groups = new Map<string, PointGroup>()
  for (const point of points) {
    const id = point.section ?? ''
    const group = groups.get(id)
    if (group) {
      group.points.push(point)
      group.sectionAr ??= point.sectionAr
    } else {
      groups.set(id, { section: point.section, sectionAr: point.sectionAr, points: [point] })
    }
  }
  return [...groups.values()]
}

export type PointGap = 'reading' | 'text' | 'photo'

export const GAP_LABELS: Record<PointGap, string> = {
  reading: 'Reading',
  text: 'Text',
  photo: 'Photo',
}

/** What an answered point still needs before the checklist can be completed.
 *  Mirrors `checklistPointGaps` in the contract, which the server enforces. */
export function pointGaps(point: ChecklistPoint, answer: ChecklistAnswerRow, hasPhoto: boolean): PointGap[] {
  if (answer.result === 'na') return []
  const gaps: PointGap[] = []
  if (point.kind === 'mm' && answer.hundredths === undefined) gaps.push('reading')
  if (point.kind === 'text' && !answer.text) gaps.push('text')
  if (point.photoRequired && !hasPhoto) gaps.push('photo')
  return gaps
}
