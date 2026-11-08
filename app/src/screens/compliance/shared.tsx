import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EndpointRef } from '@/components/ui/EndpointRef'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { orgDecisionsApi, type OrgDecisionRow } from '@/data/repository'
import { RepositoryError, useUpdate } from '@/data/useCollection'
import type { CollectionKey } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { rowId } from '../registry/writes'

/** Shared pieces of the compliance registers (BLK-013 wave 2, pack AF):
 *  status pills in the brand's two hues, the lifecycle buttons that read a
 *  register's transition table, and the notes a screen shows where a figure
 *  needs the server or an organization decision it does not have. */

/** `[background, foreground]` — blue, orange, navy, bright blue and neutral
 *  only; the palette has no green, red or yellow. Orange is "needs action". */
export const TONES = {
  blue: ['var(--tint-blue)', 'var(--salis-blue)'],
  orange: ['var(--tint-orange)', 'var(--salis-orange)'],
  navy: ['var(--tint-navy)', 'var(--salis-navy)'],
  bright: ['var(--tint-bright)', 'var(--salis-blue-bright)'],
  neutral: ['var(--tint-neutral)', 'var(--text-muted)'],
} as const
export type Tone = keyof typeof TONES

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const [background, color] = TONES[tone]
  return (
    <Badge background={background} color={color}>
      {children}
    </Badge>
  )
}

/** `YYYY-MM-DD`, pinned left-to-right so an Arabic page does not reorder it. */
export function IsoDate({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-muted">—</span>
  return (
    <span dir="ltr" className="font-mono text-[12.5px] text-body">
      {value.slice(0, 10)}
    </span>
  )
}

/** Today as `YYYY-MM-DD` (UTC), the server's own convention for dates. */
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

/** `"18,400.50"` → `1840050` halalas, by string rather than floating point so
 *  no amount picks up a rounding error on its way to a `bigint` column. `null`
 *  for anything that is not a non-negative amount with at most two decimals. */
export function sarInputToHalalas(input: string): number | null {
  const cleaned = input.replace(/SAR/gi, '').replace(/[\s,٬،]/g, '').trim()
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned)
  if (!match) return null
  const whole = Number(match[1])
  const fraction = Number((match[2] ?? '').padEnd(2, '0'))
  const halalas = whole * 100 + fraction
  return Number.isSafeInteger(halalas) ? halalas : null
}

/** `1840050` → `"18400.50"`, for putting a stored amount back into a field. */
export function halalasToSarInput(halalas: number | null | undefined): string {
  if (halalas == null) return ''
  const whole = Math.floor(halalas / 100)
  const fraction = halalas % 100
  return fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(2, '0')}`
}

/** `1840050` → `"18,400.5 SAR"`, the contract's own formatter's shape. */
export function formatHalalas(halalas: number): string {
  const sar = halalas / 100
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(sar)} SAR`
}

/** Why the headline figures are absent on a build with no API, rather than
 *  counted from the rows this build holds. */
export function ServerTotalsNote({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Totals are computed by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t('Overdue, due and expiring are derived from recorded dates over every record, so they need a server aggregate this build has no API for:')}{' '}
          <EndpointRef value={endpoint} className="text-[11px]" />
          {'. '}
          {t('The records below are real.')}
        </p>
      </div>
    </div>
  )
}

/** A figure that depends on an organization decision nobody has made yet. */
export function DecisionNote({ decision, children }: { decision: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-inset px-4 py-3 text-[13px]">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-orange p-2 text-salis-orange">
        <Icon name="Settings" size={16} />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-heading">
          {t('Not configured')} <span dir="ltr" className="font-mono text-[12px] text-muted">{decision}</span>
        </p>
        <p className="mt-0.5 text-muted">{children}</p>
      </div>
    </div>
  )
}

/** A stated absence: a figure the design shows that nothing records. */
export function NotTrackedNote({ children }: { children: ReactNode }) {
  return <p className="m-0 text-[12.5px] text-muted">{children}</p>
}

/** The lifecycle buttons for one row: one per move the register's transition
 *  table allows from the row's current status, and none otherwise. The server
 *  enforces the same table; these only offer what it will accept. */
export function TransitionActions<S extends string>({
  collection,
  row,
  status,
  table,
  labels,
  rowLabel,
}: {
  collection: CollectionKey
  row: unknown
  status: S
  table: Readonly<Record<S, readonly S[]>>
  labels: Readonly<Partial<Record<S, string>>>
  /** Names the row in each button's accessible label. */
  rowLabel: string
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const update = useUpdate(collection)
  const refreshReports = useRefreshReports()
  const [busy, setBusy] = useState<S | null>(null)
  const next = table[status] ?? []
  if (next.length === 0) return null

  const move = async (to: S) => {
    const id = rowId(row)
    if (!id) return
    setBusy(to)
    try {
      await update.mutateAsync({ id, patch: { status: to } as never })
      await refreshReports()
      toast.show({ title: t('Status updated'), description: rowLabel })
    } catch (cause) {
      toast.show({
        title: t('Could not update the status'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      {next.map((to) => {
        const label = t(labels[to] ?? to)
        return (
          <Button
            key={to}
            size="sm"
            variant="subtle"
            disabled={busy !== null}
            onClick={() => void move(to)}
            aria-label={`${label}: ${rowLabel}`}
          >
            {busy === to ? t('Updating...') : label}
          </Button>
        )
      })}
    </>
  )
}

/** Refetches every compliance aggregate after a write. The collection hooks
 *  refresh their own list; the server-side figures (overdue counts, next due
 *  dates, this month's totals) are separate queries and would otherwise show
 *  the state from before the write. */
export function useRefreshReports(): () => Promise<void> {
  const client = useQueryClient()
  return async () => {
    await client.invalidateQueries({ queryKey: ['compliance-report'] })
  }
}

/** One organization setting, live only. `null` data on a build with no API:
 *  a configured value with no organization behind it would be the invented
 *  business value the settings seam refuses. */
export function useOrgDecision(key: string) {
  const query = useQuery({
    queryKey: ['org-decisions'],
    queryFn: () => orgDecisionsApi!.list(),
    enabled: orgDecisionsApi !== null,
  })
  const row: OrgDecisionRow | undefined = query.data?.rows.find((r) => r.key === key)
  return { ...query, row }
}

/** Sets one organization setting and refreshes everything that reads it. */
export function useSetOrgDecision(key: string, refresh: readonly (readonly unknown[])[]) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (value: unknown) => orgDecisionsApi!.set(key, value),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['org-decisions'] })
      for (const queryKey of refresh) await client.invalidateQueries({ queryKey: [...queryKey] })
    },
  })
}

/** A single whole-number organization setting, set inline by someone holding
 *  the governing module's `e`. */
export function NumberSettingForm({
  settingKey,
  label,
  current,
  min,
  max,
  refresh,
}: {
  settingKey: string
  label: string
  current: number | null
  min: number
  max: number
  refresh: readonly (readonly unknown[])[]
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const set = useSetOrgDecision(settingKey, refresh)
  const [value, setValue] = useState(current === null ? '' : String(current))
  const parsed = Number(value)
  const valid = /^\d+$/.test(value.trim()) && parsed >= min && parsed <= max

  const save = async () => {
    if (!valid) return
    try {
      await set.mutateAsync(parsed)
      toast.show({ title: t('Setting saved'), description: t(label) })
    } catch (cause) {
      toast.show({
        title: t('Could not save the setting'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t(label)}</span>
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          inputMode="numeric"
          dir="ltr"
          inputSize="sm"
          aria-label={t(label)}
          className="w-28 font-mono"
        />
      </label>
      <Button size="sm" onClick={() => void save()} disabled={!valid || set.isPending}>
        {set.isPending ? t('Saving...') : t('Save Setting')}
      </Button>
    </div>
  )
}
