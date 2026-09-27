import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { EndpointRef } from '@/components/ui/EndpointRef'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import type { CollectionKey } from '@/data/repository'
import { RepositoryError, useUpdate } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { rowId } from '../registry/writes'

/** Shared pieces of the vehicle & mobility screens (BLK-013 wave 2, pack AD).
 *  The status pill, date, decision note and inline setting form are the
 *  compliance registers' own (`../compliance/shared`), re-exported so the two
 *  families look and behave alike; what is specific here is that every write
 *  refreshes the *mobility* read models, which are separate queries. */
export {
  DecisionNote,
  IsoDate,
  NotTrackedNote,
  NumberSettingForm,
  Pill,
  formatHalalas,
  halalasToSarInput,
  sarInputToHalalas,
  todayIso,
  useSetOrgDecision,
  type Tone,
} from '../compliance/shared'

/** The query-key root of every mobility read model. */
export const MOBILITY_REPORT = 'mobility-report'

/** Refetches every mobility aggregate after a write — availability, days
 *  stored, tread state and the rest are separate queries from the lists and
 *  would otherwise show the state from before the write. */
export function useRefreshMobility(): () => Promise<void> {
  const client = useQueryClient()
  return async () => {
    await client.invalidateQueries({ queryKey: [MOBILITY_REPORT] })
  }
}

/** Why the headline figures are absent on a build with no API, rather than
 *  counted from the rows this build holds. */
export function MobilityTotalsNote({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name="Info" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t('Figures are computed by the server')}</p>
        <p className="mt-0.5 text-muted">
          {t('These figures are derived over every record in scope, so they need a server read model this build has no API for:')}{' '}
          <EndpointRef value={endpoint} className="text-[11px]" />
          {'. '}
          {t('The records below are real.')}
        </p>
      </div>
    </div>
  )
}

/** The lifecycle buttons for one row: one per move the register's transition
 *  table allows, skipping any move that needs readings (those open a form).
 *  The server enforces the same table; these only offer what it will accept. */
export function StatusMoves<S extends string>({
  collection,
  row,
  status,
  table,
  labels,
  rowLabel,
  skip = [],
}: {
  collection: CollectionKey
  row: unknown
  status: S
  table: Readonly<Record<S, readonly S[]>>
  labels: Readonly<Partial<Record<S, string>>>
  rowLabel: string
  skip?: readonly S[]
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const update = useUpdate(collection)
  const refresh = useRefreshMobility()
  const [busy, setBusy] = useState<S | null>(null)
  const next = (table[status] ?? []).filter((to) => !skip.includes(to))
  if (next.length === 0) return null

  const move = async (to: S) => {
    const id = rowId(row)
    if (!id) return
    setBusy(to)
    try {
      await update.mutateAsync({ id, patch: { status: to } as never })
      await refresh()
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

/** Whole kilometres, pinned left-to-right. */
export function Km({ value }: { value: number | null | undefined }) {
  const { t } = usePreferences()
  if (value == null) return <span className="text-muted">—</span>
  return (
    <span>
      <span dir="ltr" className="font-mono">
        {new Intl.NumberFormat('en-US').format(value)}
      </span>{' '}
      {t('km')}
    </span>
  )
}

/** A fuel reading in eighths, as read off the gauge. */
export function Fuel({ eighths }: { eighths: number | null | undefined }) {
  if (eighths == null) return <span className="text-muted">—</span>
  return (
    <span dir="ltr" className="font-mono">
      {eighths}/8
    </span>
  )
}

/** Tenths of a millimetre shown as millimetres, without floating point. */
export function tenthsToMm(tenths: number): string {
  return `${Math.floor(tenths / 10)}.${tenths % 10}`
}

export function Mm({ tenths }: { tenths: number | null | undefined }) {
  const { t } = usePreferences()
  if (tenths == null) return <span className="text-muted">—</span>
  return (
    <span>
      <span dir="ltr" className="font-mono">
        {tenthsToMm(tenths)}
      </span>{' '}
      {t('mm')}
    </span>
  )
}

/** `"1.6"` / `"16"` / `"3"` millimetres → tenths (`16`, `160`, `30`), by
 *  string, so no reading picks up a floating-point error. */
export function mmInputToTenths(input: string): number | null {
  const match = /^(\d{1,2})(?:[.,](\d))?$/.exec(input.trim())
  if (!match) return null
  return Number(match[1]) * 10 + Number(match[2] ?? '0')
}

/** A date-time as `YYYY-MM-DD HH:MM` (UTC), pinned left-to-right. */
export function Stamp({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-muted">—</span>
  return (
    <span dir="ltr" className="font-mono text-[12.5px] text-body">
      {value.slice(0, 16).replace('T', ' ')}
    </span>
  )
}
