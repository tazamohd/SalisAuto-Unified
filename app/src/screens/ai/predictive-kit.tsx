/** Pieces the pack AJ forecasting, recommendation and pricing screens share
 *  (BLK-013 wave 2): AI Scheduling, Smart Assignment, Predictive Diagnostics,
 *  Predictive Maintenance, Smart Parts Recommender / Recommendations, Smart
 *  Inventory Forecasting, Dynamic Pricing and Intelligent Price Optimizer.
 *
 *  None of these screens runs a model — there is none in this system. Each
 *  reads a server aggregate through `predictiveApi` (`data/repository.ts`) that
 *  names its deterministic method and echoes every organization setting it
 *  ran on. `MethodNote` states the method on screen; `SettingsPanel` shows
 *  each parameter, its `[D]` decision when unset, and lets a person holding the
 *  governing module's `e` set it. Nothing here chooses a value. */
import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { orgDecisionsApi, type PredictiveSetting } from '@/data/repository'
import { RepositoryError } from '@/data/useCollection'

/** Header in the layout the viewport wants, and the page's vertical rhythm. */
export function PredictivePage({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: string
  title: string
  subtitle: string
  children: ReactNode
}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <MobilePageHeader icon={icon} title={t(title)} subtitle={t(subtitle)} />
      ) : (
        <PageHeader icon={icon} title={t(title)} subtitle={t(subtitle)} />
      )}
      {children}
    </div>
  )
}

/** The method behind every figure on the screen, in one sentence. */
export function MethodNote({ children }: { children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Calculator" size={16} />
      </span>
      <p className="m-0 min-w-0 text-[13px] text-muted">
        <span className="font-semibold text-heading">{t('Method:')}</span> {children}
      </p>
    </div>
  )
}

/** Basis points as a percentage with up to two decimals. */
export function pct(bps: number | null | undefined): string {
  if (bps == null) return '—'
  return `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 2)}%`
}

/** Minutes past midnight as `HH:MM`. */
export function clock(minute: number | null | undefined): string {
  if (minute == null) return '—'
  const h = Math.floor(minute / 60)
  const m = minute % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** A figure pinned left-to-right so Arabic pages do not reorder it. */
export function Num({ children }: { children: ReactNode }) {
  return (
    <span dir="ltr" className="font-mono text-[12.5px]">
      {children}
    </span>
  )
}

export type SettingSpec =
  | { setting: PredictiveSetting; label: string; module: string; kind: 'number'; min: number; max: number; unit?: string }
  | { setting: PredictiveSetting; label: string; module: string; kind: 'select'; options: readonly { value: string; label: string }[] }
  | { setting: PredictiveSetting; label: string; module: string; kind: 'list' }
  | { setting: PredictiveSetting; label: string; module: string; kind: 'readonly'; display: (value: unknown) => string }

function display(spec: SettingSpec, t: (s: string) => string): string {
  const value = spec.setting.value
  if (value === null) return ''
  switch (spec.kind) {
    case 'select':
      return t(spec.options.find((o) => o.value === value)?.label ?? String(value))
    case 'list':
      return Array.isArray(value) ? value.join(', ') : String(value)
    case 'readonly':
      return spec.display(value)
    default:
      return `${String(value)}${spec.unit ? ` ${t(spec.unit)}` : ''}`
  }
}

function SettingEditor({ spec, refresh }: { spec: SettingSpec; refresh: readonly unknown[] }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const initial =
    spec.setting.value === null ? '' : Array.isArray(spec.setting.value) ? spec.setting.value.join(', ') : String(spec.setting.value)
  const [draft, setDraft] = useState(initial)
  const [saving, setSaving] = useState(false)

  let parsed: unknown = null
  let valid = false
  if (spec.kind === 'number') {
    const n = Number(draft)
    valid = /^-?\d+$/.test(draft.trim()) && n >= spec.min && n <= spec.max
    parsed = n
  } else if (spec.kind === 'select') {
    valid = spec.options.some((o) => o.value === draft)
    parsed = draft
  } else if (spec.kind === 'list') {
    const items = draft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    valid = items.length > 0
    parsed = items
  }

  const save = async () => {
    if (!valid || !orgDecisionsApi) return
    setSaving(true)
    try {
      await orgDecisionsApi.set(spec.setting.key, parsed)
      await client.invalidateQueries({ queryKey: ['org-decisions'] })
      await client.invalidateQueries({ queryKey: [...refresh] })
      toast.show({ title: t('Setting saved'), description: t(spec.label) })
    } catch (cause) {
      toast.show({
        title: t('Could not save the setting'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {spec.kind === 'select' ? (
        <Select value={draft} onChange={(event) => setDraft(event.target.value)} aria-label={t(spec.label)}>
          <option value="">{t('Choose…')}</option>
          {spec.options.map((o) => (
            <option key={o.value} value={o.value}>
              {t(o.label)}
            </option>
          ))}
        </Select>
      ) : (
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          inputMode={spec.kind === 'number' ? 'numeric' : undefined}
          dir="ltr"
          inputSize="sm"
          aria-label={t(spec.label)}
          className={spec.kind === 'number' ? 'w-28 font-mono' : 'w-64'}
        />
      )}
      <Button size="sm" onClick={() => void save()} disabled={!valid || saving} aria-label={`${t('Save Setting')} · ${t(spec.label)}`}>
        {saving ? t('Saving...') : t('Save Setting')}
      </Button>
    </div>
  )
}

/** Every parameter a screen runs on: its value, or "not configured" with the
 *  decision id. Editable inline by whoever holds the governing module's `e`
 *  (the server enforces the same rule on `PUT /org-decisions/:key`). */
export function SettingsPanel({
  title,
  specs,
  refresh,
}: {
  title: string
  specs: readonly SettingSpec[]
  refresh: readonly unknown[]
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const [editing, setEditing] = useState(false)
  const anyEditable = specs.some((s) => s.kind !== 'readonly' && can(s.module, 'e'))
  const unset = specs.filter((s) => !s.setting.configured)
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 flex items-center gap-2 text-[14px] font-semibold text-heading">
          <Icon name="SlidersHorizontal" size={16} className="text-salis-blue" />
          {t(title)}
        </h2>
        {anyEditable && orgDecisionsApi ? (
          <Button size="sm" variant="outline" onClick={() => setEditing((e) => !e)}>
            {editing ? t('Done') : t('Edit parameters')}
          </Button>
        ) : null}
      </div>
      {unset.length > 0 ? (
        <p className="mb-0 mt-2 flex items-start gap-2 text-[12.5px] text-body">
          <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange" />
          {t('Parameters marked "Not configured" are decisions the organization has not taken yet. Figures that need them are left out rather than guessed.')}
        </p>
      ) : null}
      <dl className="m-0 mt-3 grid gap-3 sm:grid-cols-2">
        {specs.map((spec) => (
          <div key={spec.setting.key} className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2">
            <dt className="text-[12px] font-medium text-muted">{t(spec.label)}</dt>
            <dd className="m-0 flex flex-wrap items-center gap-2 text-[13px] text-heading">
              {spec.setting.configured ? (
                <span dir="ltr" className="font-mono">
                  {display(spec, t)}
                </span>
              ) : (
                <span className="font-semibold text-salis-orange">{t('Not configured')}</span>
              )}
              <span dir="ltr" translate="no" className="font-mono text-[11px] text-muted">
                {spec.setting.decision}
              </span>
            </dd>
            {editing && spec.kind !== 'readonly' && can(spec.module, 'e') ? (
              <SettingEditor spec={spec} refresh={refresh} />
            ) : null}
          </div>
        ))}
      </dl>
    </Card>
  )
}

/** A readable label for a job service value. */
export const SERVICE_LABELS: Record<string, string> = {
  maintenance: 'Maintenance',
  repair: 'Repair',
  diagnostic: 'Diagnostic',
  inspection: 'Inspection',
  tire_service: 'Tire service',
  body_paint: 'Body & paint',
  ac_service: 'A/C service',
  oil_change: 'Oil change',
}
