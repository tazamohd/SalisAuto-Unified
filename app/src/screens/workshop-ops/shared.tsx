import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { RepositoryError, useUpdate } from '@/data/useCollection'
import type { CollectionKey, PeriodParams } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { rowId } from '../registry/writes'

/** Shared pieces of the pack AC workshop-operation screens (BLK-013 wave 2):
 *  the caller's own day and month as a period, the page frame, stage and
 *  state pills in the brand's two hues, and lifecycle buttons that read a
 *  register's transition table and refresh the server aggregates after a
 *  move. */

/** Every pack AC aggregate lives under this query key, so one invalidation
 *  after a write refreshes all of them. */
export const OPS_KEY = 'workshop-ops'

export function useRefreshOps(): () => Promise<void> {
  const client = useQueryClient()
  return async () => {
    await client.invalidateQueries({ queryKey: [OPS_KEY] })
  }
}

/** The signed-in user's own calendar day, as two instants. "Today" on these
 *  screens is the user's day, not a zone the server would have to guess. */
export function localDay(now = new Date()): PeriodParams {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return { from: start.toISOString(), to: end.toISOString() }
}

/** The user's own calendar month so far and to its end. */
export function localMonth(now = new Date()): PeriodParams {
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  return { from: start.toISOString(), to: end.toISOString() }
}

/** The user's local date as `YYYY-MM-DD`. */
export function localDate(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** `125` → `2h 05m`, `40` → `40m`. Digits pinned LTR by the caller. */
export function duration(minutes: number | null | undefined): string {
  if (minutes == null) return '—'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `${hours}h ${String(minutes % 60).padStart(2, '0')}m`
  return `${Math.floor(hours / 24)}d ${hours % 24}h`
}

/** `510` → `08:30`, a wall-clock minute of the day. */
export function clock(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}

/** A timestamp in the user's locale, LTR-pinned. */
export function When({ value }: { value: string | null | undefined }) {
  const { language } = usePreferences()
  if (!value) return <span className="text-muted">—</span>
  const text = new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
  return <span dir="ltr">{text}</span>
}

/** A code or plate, pinned LTR and monospaced. */
export function Code({ children }: { children: ReactNode }) {
  return (
    <span dir="ltr" translate="no" className="font-mono text-[12.5px]">
      {children}
    </span>
  )
}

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

export const STAGE_LABEL: Record<string, string> = {
  checkin: 'Check-in',
  inspection: 'Inspection',
  estimate: 'Estimate',
  repair: 'Repair',
  qc: 'Quality Check',
  delivery: 'Ready for Delivery',
  invoiced: 'Invoiced',
  closed: 'Closed',
}

export function StagePill({ stage }: { stage: string }) {
  const { t } = usePreferences()
  const tone: Tone = stage === 'qc' ? 'orange' : stage === 'delivery' ? 'navy' : stage === 'repair' ? 'bright' : 'blue'
  return <Pill tone={tone}>{t(STAGE_LABEL[stage] ?? stage)}</Pill>
}

/** Header, mobile or desktop, and the page column. */
export function OpsPage({
  icon,
  title,
  subtitle,
  action,
  children,
}: {
  icon: string
  title: string
  subtitle: string
  action?: ReactNode
  children: ReactNode
}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon={icon} title={t(title)} subtitle={t(subtitle)} />
        {action}
        {children}
      </div>
    )
  }
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon={icon} title={t(title)} subtitle={t(subtitle)} />
        {action}
      </div>
      {children}
    </div>
  )
}

/** A figure the design shows that nothing records, said in words. */
export function NotRecorded({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 flex items-start gap-1.5 text-[12.5px] text-muted">
      <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      <span>{children}</span>
    </p>
  )
}

/** One button per move a register's transition table allows from the row's
 *  current status. The server enforces the same table. */
export function MoveButtons<S extends string>({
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
  rowLabel: string
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const update = useUpdate(collection)
  const refresh = useRefreshOps()
  const [busy, setBusy] = useState<S | null>(null)
  const next = table[status] ?? []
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
