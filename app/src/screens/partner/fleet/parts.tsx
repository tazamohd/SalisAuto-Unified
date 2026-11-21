/** What every Fleet Partner board repeats.
 *
 *  The board furniture — the filter cards, the titled panel, the label/value
 *  line, the queue line with one action that turns into its outcome — is the
 *  Control Room's, because the fleet boards draw the same shapes; it is reused
 *  from there rather than re-drawn. What is here is the fleet's own:
 *
 *  - `FltBoundary` — loading, not-served-by-this-server and failed-with-retry,
 *    so no screen invents figures when the read did not come back;
 *  - `FltLines` + `useFltRun` — a queue of lines and the read→act→undo loop
 *    that turns a line's action into «✓ outcome» in place with a toast. */
import { useState, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import type { StatusTone } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrActionRow, useUndoToast } from '@/screens/control-room/parts'
import { isNotServed, useFltActions } from './data'

/** One line of a queue, already in words. */
export interface FltLine {
  id: string
  title: string
  subtitle: string
  chip?: { label: string; tone: StatusTone } | undefined
  /** An amount, already formatted. */
  value?: string | undefined
  /** The action label and what the line reads once taken; both translated. */
  action?: { label: string; outcome: string } | undefined
  /** True once the action has been taken. */
  done: boolean
}

/** The read states every screen owes: pending, not served, failed, then the
 *  screen. `header` is drawn in all of them so the page never loses its title. */
export function FltBoundary<T>({
  query,
  header,
  children,
}: {
  query: UseQueryResult<T, unknown>
  header: ReactNode
  children: (data: T) => ReactNode
}) {
  const { t } = usePreferences()
  if (query.isPending) {
    return (
      <>
        {header}
        <Card className="p-6">
          <Loading label={t('Reading the fleet portal…')} />
        </Card>
      </>
    )
  }
  if (query.isError) {
    return (
      <>
        {header}
        <Card className="p-4">
          {isNotServed(query.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve the fleet portal yet')}
              description={t('The vehicles, approvals and statements are read from the fleet API. Nothing is shown here rather than invented figures.')}
            />
          ) : (
            <ErrorState title={t('Could not read the fleet portal')} onRetry={() => void query.refetch()} />
          )}
        </Card>
      </>
    )
  }
  return <>{children(query.data)}</>
}

/** Takes a line's action, raises the toast with Undo, and says so plainly when
 *  it did not go through. */
export function useFltRun() {
  const { t } = usePreferences()
  const say = useUndoToast()
  const { act } = useFltActions()
  const [busy, setBusy] = useState<string | null>(null)

  const run = async (line: FltLine) => {
    if (!line.action) return
    setBusy(line.id)
    try {
      const done = await act.mutateAsync(line.id)
      say(`${line.title} · ${line.action.outcome}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }
  return { busy, run }
}

/** A panel's queue; an empty queue says so in the design's words. */
export function FltLines({ lines, onRun, busy }: { lines: readonly FltLine[]; onRun: (line: FltLine) => void; busy: string | null }) {
  const { t } = usePreferences()
  if (!lines.length) {
    return <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
  }
  return (
    <>
      {lines.map((line) => (
        <CrActionRow
          key={line.id}
          title={line.title}
          subtitle={line.subtitle}
          chip={line.chip}
          value={line.value}
          outcome={line.done ? line.action?.outcome : undefined}
          action={
            line.action && !line.done
              ? { label: line.action.label, busy: busy === line.id, onClick: () => onRun(line) }
              : undefined
          }
        />
      ))}
    </>
  )
}
