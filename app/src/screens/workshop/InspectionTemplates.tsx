// Design: project/workshop-flow/InspectionTemplates.dc.html
// Design: project/workshop-flow/InspectionTemplates.Mobile.dc.html
/** Inspection templates — authoring the points a checklist walks.
 *
 *  The board is a template picker down the right rail, the selected template's
 *  points grouped into sections down the left, a photo-required switch on every
 *  point, an add-item form scoped to one section, and one orange save.
 *
 *  **No new server surface.** `checklist-templates` was already a writable
 *  generic collection (`server/src/registry-workshop-ops.ts`), gated on
 *  `jobcards`, with `itemCount` computed by the writer from `items` and a CHECK
 *  in 0042 refusing a row where the two disagree. The contract already carried
 *  `checklistTemplateCreate` / `checklistTemplateUpdate`, key uniqueness and the
 *  60-point cap. Two optional fields were added to the item for this screen -
 *  `photoRequired`, which is the board's switch, and `section`, which is the
 *  grouping its left column draws - and neither needed a migration, because
 *  `items` is jsonb and its only CHECK constrains the array and its length,
 *  never the keys of an element.
 *
 *  **Two regions of the board are not drawn, and neither is faked.**
 *
 *  The first is the insight panel that closes the right rail: «بند "سماكة
 *  الفحمات الخلفية" يُترك فارغاً في 22% من الفحوص». That is a per-item blank
 *  rate across every checklist ever walked. `GET /workshop/checklists/summary`
 *  returns org-wide totals only - checklists, completed, in progress, clean,
 *  with failures, failed items, template counts - and nothing per item, and
 *  `tallyChecklist` counts a whole checklist's unanswered points, not one
 *  point's across many. Computing it means grouping the `answers` jsonb of
 *  `vehicle_checklists` by key, which is an analytics endpoint and not this
 *  screen. Printing 22% without it would be the fabricated number the port is
 *  not allowed to ship.
 *
 *  The second is smaller: the board puts a descriptor under each point's label
 *  («{{ i.kind }}»). There is no kind on a point and there is nothing for one
 *  to vary over - `checklistResult` is `pass | fail | na` for every point
 *  alike. That slot carries the point's `key` instead, which is real, is what a
 *  recorded answer is matched to, and is the thing an author needs to see
 *  before renaming a label.
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice, SuccessState } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCreate, usePagedCollection, useUpdate } from '@/data/useCollection'
import type { ChecklistPoint, ChecklistTemplateRow } from '@/data/repository/rows-blk013'
import { rowId } from '@/screens/registry/writes'

/** The points of one template, in the groups the board draws them in.
 *
 *  Grouped by the `section` label the author typed, in first-appearance order
 *  so the author's own ordering survives a round trip; points with no section
 *  collect under one unnamed group, which is every template written before the
 *  field existed. */
interface Section {
  key: string
  label: string
  labelAr: string | null
  points: ChecklistPoint[]
}

function sectionsOf(points: readonly ChecklistPoint[]): Section[] {
  const out: Section[] = []
  const byKey = new Map<string, Section>()
  for (const point of points) {
    const key = point.section ?? ''
    let section = byKey.get(key)
    if (!section) {
      section = { key, label: point.section ?? '', labelAr: point.sectionAr ?? null, points: [] }
      byKey.set(key, section)
      out.push(section)
    }
    section.points.push(point)
  }
  return out
}

/** A key for a newly typed point: lowercase, digits, `-` and `_` only, which is
 *  what `checklistItemKey` in the contract accepts. Arabic labels transliterate
 *  to nothing under that rule, so a label with no usable characters falls back
 *  to a positional key rather than being rejected at the server. */
function keyFor(label: string, taken: ReadonlySet<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'point'
  let key = base
  let n = 2
  while (taken.has(key)) key = `${base}-${n++}`.slice(0, 40)
  return key
}

export function InspectionTemplates() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { can } = useSession()
  const mayEdit = can('jobcards', 'e')

  const { data, isLoading, isError, error, refetch } = usePagedCollection('checklistTemplates', {
    pageSize: MAX_PAGE_SIZE,
  })
  const update = useUpdate('checklistTemplates')
  const create = useCreate('checklistTemplates')

  /*  Author-typed names, not dictionary keys, so `t()` cannot translate them:
   *  the template's name and every section and point label were typed by
   *  whoever wrote the template, in one or both languages. `bi` reads the one
   *  this page's language asks for and falls back to the other, and `other`
   *  is the counterpart drawn under it when the author typed both. A section
   *  whose label is empty is the ungrouped one - every template written
   *  before `section` existed - and it is named, not left blank. */
  const bi = (en: string, ar: string | null | undefined) => (rtl && ar ? ar : en)
  const other = (en: string, ar: string | null | undefined) => (rtl ? (ar ? en : '') : (ar ?? ''))
  const sectionLabel = (section: { label: string; labelAr: string | null }) =>
    bi(section.label, section.labelAr) || t('Ungrouped')

  const templates = useMemo<readonly ChecklistTemplateRow[]>(() => data?.rows ?? [], [data])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = templates.find((row) => rowId(row) === selectedId) ?? templates[0] ?? null

  /*  The edit buffer. The board's save is one button over the whole template,
   *  so a switch flipped and a point added are both pending until it is
   *  pressed; `draft` is null while nothing has been touched, which is also
   *  what makes the save button's disabled state honest. */
  const [draft, setDraft] = useState<ChecklistPoint[] | null>(null)
  const [draftFor, setDraftFor] = useState<string | null>(null)
  const [newItem, setNewItem] = useState('')
  const [newItemSection, setNewItemSection] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [draftTemplate, setDraftTemplate] = useState<{ name: string; first: string } | null>(null)
  const mayCreate = can('jobcards', 'c')

  const selectedKey = selected ? rowId(selected) : undefined
  const points = draft && draftFor === selectedKey ? draft : (selected?.items ?? [])
  const sections = useMemo(() => sectionsOf(points), [points])
  const dirty = draft !== null && draftFor === selectedKey

  const edit = (next: ChecklistPoint[]) => {
    setDraft(next)
    setDraftFor(selectedKey ?? null)
    setSaved(null)
  }

  const pick = (row: ChecklistTemplateRow) => {
    setSelectedId(rowId(row) ?? null)
    setDraft(null)
    setDraftFor(null)
    setNewItem('')
    setNewItemSection(null)
    setSaved(null)
  }

  const flip = (key: string) =>
    edit(points.map((p) => (p.key === key ? { ...p, photoRequired: !p.photoRequired } : p)))

  const addPoint = () => {
    const label = newItem.trim()
    if (!label || !selected) return
    const section = newItemSection ?? sections[0]?.key ?? ''
    const sibling = points.find((p) => (p.section ?? '') === section)
    edit([
      ...points,
      {
        key: keyFor(label, new Set(points.map((p) => p.key))),
        label,
        ...(section ? { section, ...(sibling?.sectionAr ? { sectionAr: sibling.sectionAr } : {}) } : {}),
      },
    ])
    setNewItem('')
  }

  const save = async () => {
    if (!selected || !selectedKey || !dirty) return
    await update.mutateAsync({ id: selectedKey, patch: { items: points } })
    setDraft(null)
    setDraftFor(null)
    setSaved(bi(selected.name, selected.nameAr))
  }

  const createTemplate = async () => {
    if (!draftTemplate) return
    const name = draftTemplate.name.trim()
    const first = draftTemplate.first.trim()
    if (!name || !first) return
    const row = await create.mutateAsync({
      input: { name, items: [{ key: keyFor(first, new Set()), label: first }], active: true },
    })
    setDraftTemplate(null)
    setSelectedId(rowId(row) ?? null)
    setDraft(null)
    setDraftFor(null)
    setSaved(name)
  }

  if (isLoading) return <Loading label={t('Loading inspection templates')} />
  if (isError)
    return (
      <ErrorState
        title={t('Inspection templates did not load')}
        description={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
      />
    )

  const addTarget = newItemSection ?? sections[0]?.key ?? ''
  const addSection = sections.find((s) => s.key === addTarget)
  //  Empty for the ungrouped section, so the heading reads «Add item» rather
  //  than «Add item to Ungrouped».
  const addTargetLabel = addSection?.key ? sectionLabel(addSection) : ''

  //  The board's line under the title: which template is open and how many of
  //  its points the page is showing («فحص 60 نقطة · {{ count }} بنود معروضة»).
  const subtitle = selected
    ? `${bi(selected.name, selected.nameAr)} · ${points.length} ${t('points shown')}`
    : undefined

  /*  The desktop board's one header action, drawn white beside the title: the
   *  repair guides the same people maintain. Secondary, not primary - this
   *  page's single orange action is «حفظ القالب · Save». The Mobile board's
   *  header carries only the back link and the two-line title, so the phone
   *  composition does not draw it: a second action in that 390px row is this
   *  screen's invention, not the design's. */
  const guides = (
    <Button variant="secondary" size="md" onClick={() => navigate('/ar-repair-guide')}>
      {t('Repair guides')}
    </Button>
  )

  return (
    <>
      {isMobile ? (
        <MobilePageHeader icon="ListChecks" title={t('Inspection templates')} subtitle={subtitle} />
      ) : (
        <PageHeader
          title={t('Inspection templates')}
          /*  The board sets the English reading under the Arabic title, the way
               every artboard does; `titleEn` is the slot for it and draws
               nothing in an English session. */
          titleEn="Inspection templates"
          /*  `breadcrumb`, not `breadcrumbs`: the singular prop is the plain
               label trail the board draws (14px, `/` separators) and it
               translates each label itself, so these are raw English. */
          breadcrumb={[{ label: 'Dashboard', to: '/' }, { label: 'Inspection templates' }]}
          subtitle={subtitle}
          secondaryActions={guides}
        />
      )}

      {saved ? (
        <Card tint="blue" dense className="mb-4 mt-4">
          {/*  The board's «✓ حُفظ القالب · يسري على الفحوص الجديدة فقط». It is
               not a flourish: a checklist copies the template's points when it
               starts, so a template edited now changes nothing that was
               already walked, and the person who just pressed save is the one
               who needs to know that.
               `SuccessState` rather than a hand-written `role="status"`: it is
               the product's own polite live region, the screen keeps its own
               chrome, and it is the surface `build-registry.mjs` reads as this
               screen's success state. A toast is the other option and is what
               a save that leaves the user in place usually gets - but the board
               draws this line in the page, above the sections it applies to. */}
          <SuccessState>
            <p className="m-0 text-sm font-semibold text-salis-blue-ink">
              {`${t('Template saved')} · ${saved} · ${t('it applies to new checklists only')}`}
            </p>
          </SuccessState>
        </Card>
      ) : null}

      {templates.length === 0 ? (
        <Card dense>
          {/*  The create control lives in the right rail, and the rail is only
               drawn when there is a template to select - so without this the
               first template could never be made. */}
          <EmptyState
            icon="ListChecks"
            title={t('No inspection templates yet')}
            description={t('A template is the list of points an inspection walks. Create one to start.')}
            {...(mayCreate && !draftTemplate
              ? {
                  primaryAction: {
                    label: t('New template'),
                    onClick: () => setDraftTemplate({ name: '', first: '' }),
                  },
                }
              : {})}
          />
          {mayCreate && draftTemplate ? (
            <div className="mt-4 flex flex-col gap-2">
              <Input
                value={draftTemplate.name}
                onChange={(e) => setDraftTemplate({ ...draftTemplate, name: e.target.value })}
                aria-label={t('Template name')}
                placeholder={t('For example: 60-point inspection')}
              />
              <Input
                value={draftTemplate.first}
                onChange={(e) => setDraftTemplate({ ...draftTemplate, first: e.target.value })}
                aria-label={t('First point')}
                placeholder={t('For example: noise when braking')}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="md"
                  onClick={createTemplate}
                  loading={create.isPending}
                  loadingLabel="Creating..."
                  disabled={!draftTemplate.name.trim() || !draftTemplate.first.trim()}
                >
                  {t('Create template')}
                </Button>
                <Button variant="ghost" size="md" onClick={() => setDraftTemplate(null)}>
                  {t('Cancel')}
                </Button>
              </div>
              {create.isError ? (
                <p role="alert" className="m-0 text-[13px] font-semibold text-salis-orange-ink">
                  {t('That did not save. Check the name and the first point, then try again.')}
                </p>
              ) : null}
            </div>
          ) : null}
        </Card>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_32rem] flex-col gap-4">
            {!mayEdit ? <ReadOnlyNotice /> : null}
            {sections.map((section) => (
              <Card key={section.key} dense>
                <h2 className="m-0 text-base font-bold text-heading">
                  {sectionLabel(section)}
                  <span className="ms-2 text-xs font-normal text-muted">
                    {`${other(section.label, section.labelAr) ? `${other(section.label, section.labelAr)} · ` : ''}${section.points.length} ${t('checklist points')}`}
                  </span>
                </h2>
                <div className="mt-2 grid grid-cols-[1fr_auto] gap-2 text-xs font-semibold text-muted">
                  <span>{t('Item')}</span>
                  <span>{t('Photo required')}</span>
                </div>
                <ul className="m-0 list-none p-0">
                  {section.points.map((point) => (
                    <li
                      key={point.key}
                      className="flex min-h-14 items-center gap-3 border-0 border-t border-solid border-border"
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-sm font-semibold text-heading">
                          {bi(point.label, point.labelAr)}
                        </span>
                        {/*  The board's descriptor slot. See the note at the top
                             of this file: a point has no kind, so this carries
                             the stable key an answer is matched to. */}
                        <span className="font-mono text-xs text-muted">{point.key}</span>
                      </span>
                      <Toggle
                        on={Boolean(point.photoRequired)}
                        onToggle={() => flip(point.key)}
                        disabled={!mayEdit}
                        label={`${t('Photo required')} · ${bi(point.label, point.labelAr)}`}
                      />
                    </li>
                  ))}
                </ul>
              </Card>
            ))}

            {mayEdit && selected ? (
              <Card dense>
                <h2 className="m-0 text-base font-bold text-heading">
                  {addTargetLabel ? `${t('Add item to')} ${addTargetLabel}` : t('Add item')}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {sections.length > 1 ? (
                    /*  The product's own field, not a bare `<select>`: it shares
                     *  `fieldSurface()` with `Input`, so the two controls on this
                     *  row are the same height, the same border and the same
                     *  focus ring in both themes. */
                    <Select
                      size="lg"
                      value={addTarget}
                      onChange={(e) => setNewItemSection(e.target.value)}
                      aria-label={t('Section')}
                      className="min-w-0"
                    >
                      {sections.map((s) => (
                        <option key={s.key} value={s.key}>
                          {sectionLabel(s)}
                        </option>
                      ))}
                    </Select>
                  ) : null}
                  <Input
                    size="lg"
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    aria-label={t('Item name')}
                    placeholder={t('For example: noise when braking')}
                    className="min-w-0 flex-1"
                  />
                  <Button variant="secondary" size="md" onClick={addPoint} disabled={!newItem.trim()}>
                    {t('Add')}
                  </Button>
                </div>
                {/*  «حفظ القالب · Save» is the board's single orange action, so
                     it takes the default (primary) variant and nothing else on
                     the page does. */}
                <Button
                  size="md"
                  className="mt-3 self-start"
                  onClick={save}
                  loading={update.isPending}
                  loadingLabel="Saving..."
                  disabled={!dirty}
                >
                  {t('Save template')}
                </Button>
                {update.isError ? (
                  <p role="alert" className="m-0 mt-2 text-[13px] font-semibold text-salis-orange-ink">
                    {t('That did not save. Check the points and try again.')}
                  </p>
                ) : null}
              </Card>
            ) : null}
          </div>

          <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-4">
            <Card dense>
              <h2 className="m-0 text-base font-bold text-heading">
                {t('Templates')}
                <span className="ms-2 text-xs font-normal text-muted">{templates.length}</span>
              </h2>
              <div role="radiogroup" aria-label={t('Template')} className="mt-2 flex flex-col gap-1.5">
                {templates.map((row) => {
                  const key = rowId(row)
                  const on = key !== undefined && key === selectedKey
                  return (
                    <button
                      key={key ?? row.name}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => pick(row)}
                      /*  The board's own asymmetry: the selected row is the blue
                       *  tint behind a 2px blue line, the rest are the card fill
                       *  behind a 1px border, and both are 52px tall. Not a
                       *  solid navy fill - the rail stays legible as a list, and
                       *  the tint is the same pair the saved banner uses. */
                      className={
                        'flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded-lg border-solid px-3 py-2 text-start ' +
                        (on
                          ? 'border-2 border-salis-blue bg-blue-tint text-salis-blue-ink'
                          : 'border border-border bg-card text-heading')
                      }
                    >
                      <span className="text-sm font-semibold">{bi(row.name, row.nameAr)}</span>
                      <span className="text-xs opacity-85">
                        {`${other(row.name, row.nameAr) ? `${other(row.name, row.nameAr)} · ` : ''}${row.itemCount} ${t('checklist points')}`}
                      </span>
                    </button>
                  )
                })}
              </div>

              {mayCreate ? (
                /*  «+ قالب جديد · New». The board draws a bare button, but a
                 *  template cannot be created empty: `checklistItems` in the
                 *  contract refuses an items array shorter than one ("a
                 *  checklist needs at least one point"), and 0042's CHECK ties
                 *  item_count to the array's length. So the button opens a form
                 *  that takes the name and the first point together, which is
                 *  the smallest thing the server will accept. */
                draftTemplate ? (
                  <div className="mt-2 flex flex-col gap-2">
                    <Input
                      value={draftTemplate.name}
                      onChange={(e) => setDraftTemplate({ ...draftTemplate, name: e.target.value })}
                      aria-label={t('Template name')}
                      placeholder={t('For example: 60-point inspection')}
                    />
                    <Input
                      value={draftTemplate.first}
                      onChange={(e) => setDraftTemplate({ ...draftTemplate, first: e.target.value })}
                      aria-label={t('First point')}
                      placeholder={t('For example: noise when braking')}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="md"
                        onClick={createTemplate}
                        loading={create.isPending}
                        loadingLabel="Creating..."
                        disabled={!draftTemplate.name.trim() || !draftTemplate.first.trim()}
                      >
                        {t('Create template')}
                      </Button>
                      <Button variant="ghost" size="md" onClick={() => setDraftTemplate(null)}>
                        {t('Cancel')}
                      </Button>
                    </div>
                    {create.isError ? (
                      <p role="alert" className="m-0 text-[13px] font-semibold text-salis-orange-ink">
                        {t('That did not save. Check the name and the first point, then try again.')}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <Button
                    variant="secondary"
                    size="md"
                    icon="Plus"
                    className="mt-2 self-start"
                    onClick={() => setDraftTemplate({ name: '', first: '' })}
                  >
                    {t('New template')}
                  </Button>
                )
              ) : null}
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
