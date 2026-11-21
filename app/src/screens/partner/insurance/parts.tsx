/** What the seven insurer boards repeat. The panels, stat rows, filter cards,
 *  link rows, switch rows and the undo toast are the Control Room's own
 *  (`screens/control-room/parts`) — the same board vocabulary, imported rather
 *  than redrawn. What is here is what those do not cover:
 *
 *  - `InsGate` — the loading / not-served / failed states around a read;
 *  - `InsHeader` — the page header every state shares;
 *  - `InsTabs` — the segmented view switch (pill tabs);
 *  - `InsRows` — a list of queue lines, each with its one action that turns
 *    into its outcome in place and raises the Undo toast. */
import { useState, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Tab, TabList, Tabs } from '@/components/ui/Tabs'
import type { InsBoard } from '@/data/repository/apis-insurer-portal'
import type { InsQueueRow } from '@/data/repository/rows-insurer-portal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from '@/components/ui/Icon'
import { StatusChip } from '@/components/ui/StatusChip'
import { cn } from '@/lib/cn'
import { useUndoToast } from '@/screens/control-room/parts'
import { isNotServed, useInsActions } from './data'
import { useInsText, type InsChipView } from './text-insurer'

/** A page header with the title and the line under it already translated at
 *  the call site, so each literal reaches the Arabic gate. */
export function InsHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <PageHeader title={title} subtitle={subtitle} primaryAction={action} />
}

/** Renders `children` once the read has data; says plainly when it is still
 *  loading, when the server does not serve it, and when it failed. */
export function InsGate<T>({
  query,
  header,
  children,
}: {
  query: UseQueryResult<T>
  header: ReactNode
  children: (data: T) => ReactNode
}) {
  const { t } = usePreferences()

  if (query.isPending) {
    return (
      <>
        {header}
        <Card className="p-6">
          <Loading label={t('Reading the claims portal…')} />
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
              title={t('This server does not serve the claims portal yet')}
              description={t('The boards are read from the insurer API. Nothing is shown here rather than invented figures.')}
            />
          ) : (
            <ErrorState title={t('Could not read the claims portal')} onRetry={() => void query.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <>{children(query.data)}</>
}

/** The view switch under the header: one pill tab per view, one selected. */
export function InsTabs({
  label,
  tabs,
  value,
  onChange,
}: {
  /** Already translated: names the tab list for assistive tech. */
  label: string
  tabs: readonly { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <Tabs variant="pill" value={value} onChange={onChange}>
      <TabList label={label}>
        {tabs.map((tab) => (
          <Tab key={tab.id} id={tab.id}>
            {tab.label}
          </Tab>
        ))}
      </TabList>
    </Tabs>
  )
}

/** The lines of one board. A line's action is taken in the demo store; the
 *  line then shows what happened and the toast offers Undo. */
export function InsRows({
  board,
  rows,
  outcomes,
}: {
  board: InsBoard
  rows: readonly InsQueueRow[]
  outcomes: Readonly<Record<string, boolean>>
}) {
  const { t } = usePreferences()
  const text = useInsText()
  const say = useUndoToast()
  const { actOnRow } = useInsActions()
  const [busy, setBusy] = useState<string | null>(null)

  const run = async (row: InsQueueRow, title: string, outcome: string) => {
    setBusy(row.id)
    try {
      const done = await actOnRow.mutateAsync({ board, rowId: row.id })
      say(`${title} · ${outcome}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  if (rows.length === 0) {
    return <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
  }

  return (
    <>
      {rows.map((row) => {
        const title = text.rowTitle(row)
        const outcome = row.outcome ? text.outcome(row.outcome) : undefined
        const taken = Boolean(outcomes[row.id])
        const actionable = row.action !== null && outcome !== undefined && !taken
        return (
          <InsActionRow
            key={row.id}
            title={title}
            subtitle={text.rowSubtitle(row)}
            chip={row.chip ? text.chip(row.chip) : undefined}
            value={row.amountHalalas !== null ? formatHalalas(row.amountHalalas, { bare: true }) : (row.figure ?? undefined)}
            action={
              actionable && row.action && outcome
                ? { label: text.action(row.action), busy: busy === row.id, onClick: () => void run(row, title, outcome) }
                : undefined
            }
            outcome={taken && outcome ? outcome : undefined}
          />
        )
      })}
    </>
  )
}

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

/** One queue line: title and chip, a muted line, a figure, and the one action
 *  that becomes «✓ outcome» in place. The Control Room's `CrActionRow`, with a
 *  chip that can be the solid orange. */
function InsActionRow({
  title,
  subtitle,
  chip,
  value,
  action,
  outcome,
}: {
  title: string
  subtitle: string
  chip?: InsChipView
  value?: string
  action?: { label: string; onClick: () => void; busy?: boolean }
  outcome?: string
}) {
  return (
    <div className="flex min-h-[60px] flex-wrap items-center gap-2.5 border-t border-border py-2">
      <span className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-heading">{title}</span>
          {chip ? (
            <StatusChip tone={chip.tone} className={chip.hot ? 'bg-salis-orange text-on-orange' : undefined}>
              {chip.label}
            </StatusChip>
          ) : null}
        </span>
        <span className="text-xs text-muted">{subtitle}</span>
      </span>
      {value ? (
        <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
          {value}
        </span>
      ) : null}
      {outcome ? (
        <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold text-blue-ink">
          <Icon name="Check" size={16} />
          {outcome}
        </span>
      ) : action ? (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.busy}
          aria-busy={action.busy || undefined}
          className={cn(
            'inline-flex h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-salis-blue bg-salis-blue px-3.5 text-[13px] font-semibold text-white',
            'transition-[filter] duration-200 hover:brightness-[.96] active:brightness-[.92] disabled:cursor-progress disabled:opacity-70',
            FOCUS,
          )}
        >
          {action.label}
        </button>
      ) : null}
    </div>
  )
}
