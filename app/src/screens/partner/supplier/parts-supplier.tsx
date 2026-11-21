/** What every supplier board repeats: the read states, the two-column page,
 *  and the queue lines with their act → toast → Undo loop.
 *
 *  The panels, filter cards and action row are the Control Room's own
 *  (`screens/control-room/parts`), imported rather than redrawn, so the two
 *  portals' boards stay one visual language. */
import { useState, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Tab, TabList, Tabs } from '@/components/ui/Tabs'
import type { SupQueueRow } from '@/data/repository/rows-supplier-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrActionRow, useUndoToast } from '@/screens/control-room/parts'
import { isNotServed, useSupActions } from './data-supplier'
import { useSupText } from './text-supplier'

/** The board's heading, already translated; its read-state words are shared. */
export interface SupPageLabels {
  title: string
  titleEn: string
  subtitle: string
}

/** Header, then the read states, then `children(data)` once the board is read.
 *  `action` is the header's orange action, offered only when there is data. */
export function SupPage<T>({
  query,
  labels,
  subtitleOf,
  action,
  children,
}: {
  query: UseQueryResult<T, unknown>
  labels: SupPageLabels
  /** A subtitle that depends on the data; falls back to `labels.subtitle`. */
  subtitleOf?: (data: T) => string
  action?: ReactNode
  children: (data: T) => ReactNode
}) {
  const { t } = usePreferences()
  const states = {
    loading: t('Reading this board…'),
    notServedTitle: t('This server does not serve the supplier portal yet'),
    notServedBody: t('The queues and figures are read from the supplier API. Nothing is shown here rather than invented figures.'),
    error: t('Could not read this board'),
  }
  const header = (subtitle: string, primaryAction?: ReactNode) => (
    <PageHeader title={labels.title} titleEn={labels.titleEn} subtitle={subtitle} primaryAction={primaryAction} />
  )

  if (query.isPending) {
    return (
      <>
        {header(labels.subtitle)}
        <Card className="p-6">
          <Loading label={states.loading} />
        </Card>
      </>
    )
  }
  if (query.isError) {
    return (
      <>
        {header(labels.subtitle)}
        <Card className="p-4">
          {isNotServed(query.error) ? (
            <EmptyState icon="Server" title={states.notServedTitle} description={states.notServedBody} />
          ) : (
            <ErrorState title={states.error} onRetry={() => void query.refetch()} />
          )}
        </Card>
      </>
    )
  }
  const data = query.data
  return (
    <>
      {header(subtitleOf ? subtitleOf(data) : labels.subtitle, action)}
      {children(data)}
    </>
  )
}

/** The main column and the side column of a board. */
export function SupColumns({ main, aside }: { main: ReactNode; aside: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">{main}</div>
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">{aside}</div>
    </div>
  )
}

/** Queue lines: each with its one action, which becomes its outcome in place
 *  and raises the toast with Undo. */
export function SupRows({ rows, empty }: { rows: readonly SupQueueRow[]; empty: string }) {
  const { t } = usePreferences()
  const text = useSupText()
  const say = useUndoToast()
  const { act } = useSupActions()
  const [busy, setBusy] = useState<string | null>(null)

  const run = async (row: SupQueueRow) => {
    setBusy(row.id)
    try {
      const done = await act.mutateAsync(row.id)
      say(`${text.title(row)} · ${row.outcome ? text.outcome(row.outcome) : ''}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  if (!rows.length) return <p className="m-0 border-t border-border py-4 text-sm text-muted">{empty}</p>
  return (
    <>
      {rows.map((row) => (
        <CrActionRow
          key={row.id}
          title={text.title(row)}
          subtitle={text.subtitle(row.subtitle)}
          chip={row.chip ? text.chip(row.chip) : undefined}
          value={row.amountHalalas !== null ? formatHalalas(row.amountHalalas, { bare: true }) : undefined}
          outcome={row.done && row.outcome ? text.outcome(row.outcome) : undefined}
          action={row.action && !row.done ? { label: text.action(row.action), busy: busy === row.id, onClick: () => void run(row) } : undefined}
        />
      ))}
    </>
  )
}

/** `all` shows every line; any other key shows the lines tagged with it. */
export function byFilter(rows: readonly SupQueueRow[], key: string): SupQueueRow[] {
  return key === 'all' ? [...rows] : rows.filter((r) => r.filter === key)
}

/** The segmented view switch (`t0`, `t1`, … matching the lines' `filter`). */
export function SupTabs({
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
