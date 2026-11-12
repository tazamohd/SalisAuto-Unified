/** Pieces the four health-group boards share (CRHealth, CRIncident,
 *  CRAnalytics, CRReleases) that neither `components/ui` nor `./parts` has.
 *
 *  - `CrReadState` — the three states every Control Room read has (CRHome's:
 *    loading, not served by this server, failed with retry), plus "no such
 *    record" for a detail screen;
 *  - `CrBoardTabs` — the board's tab-pill row over one panel;
 *  - `CrMeterRow` — a label, a figure and a bar (the «الموارد» panel);
 *  - `CrDetailBack` — a record screen's way back to its list on a wide
 *    screen (the phone's app bar already carries one);
 *  - `useActor` — the operator acting, as the demo store records them. */
import type { ReactNode } from 'react'
import { BackLink } from '@/components/ui/BackLink'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { RepositoryError } from '@/data/repository'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isNotServed } from './data'
import { crHref, type CrKey } from './nav'

/* ------------------------------------------------------------ read state */

/** What a board shows while its read has not produced data. `header` is the
 *  board's own header, drawn above every state. All copy is translated. */
export function CrReadState({
  header,
  query,
  loading,
  notServed,
  failed,
  notFound,
}: {
  header: ReactNode
  query: { isPending: boolean; error: unknown; refetch: () => unknown }
  loading: string
  notServed: { title: string; description: string }
  failed: string
  notFound?: { title: string; description: string; action?: ReactNode }
}) {
  const missing = query.error instanceof RepositoryError && query.error.code === 'not_found'
  return (
    <>
      {header}
      <Card className={query.isPending ? 'p-6' : 'p-4'}>
        {query.isPending ? (
          <Loading label={loading} />
        ) : isNotServed(query.error) ? (
          <EmptyState icon="Server" title={notServed.title} description={notServed.description} />
        ) : missing && notFound ? (
          <EmptyState icon="SearchX" title={notFound.title} description={notFound.description} action={notFound.action} />
        ) : (
          <ErrorState title={failed} onRetry={() => void query.refetch()} />
        )}
      </Card>
    </>
  )
}

/* ------------------------------------------------------------------ tabs */

/** The board's pill tabs; the selected tab's content is `children`. */
export function CrBoardTabs<K extends string>({
  label,
  tabs,
  value,
  onChange,
  children,
  className,
}: {
  /** Already translated. */
  label: string
  tabs: readonly { id: K; label: string }[]
  value: K
  onChange: (tab: K) => void
  children: ReactNode
  className?: string
}) {
  return (
    <Tabs variant="pill" value={value} onChange={(id) => onChange(id as K)} className={cn('flex min-w-0 flex-col gap-3 desktop:gap-4', className)}>
      <TabList label={label}>
        {tabs.map((tab) => (
          <Tab key={tab.id} id={tab.id}>
            {tab.label}
          </Tab>
        ))}
      </TabList>
      <TabPanel id={value} className="flex min-w-0 flex-col gap-3 desktop:gap-4 focus-visible:outline-none">
        {children}
      </TabPanel>
    </Tabs>
  )
}

/* ----------------------------------------------------------------- meter */

/** A label, its figure, and a bar filled to `pct` — orange past its limit. */
export function CrMeterRow({ label, value, pct, attention }: { label: string; value: string; pct: number; attention?: boolean }) {
  const width = Math.max(0, Math.min(100, pct))
  return (
    <div className="flex flex-col gap-1.5 border-t border-border py-2.5 text-sm">
      <div className="flex items-center justify-between gap-2.5">
        <span className="text-muted">{label}</span>
        <span dir="ltr" className={cn('font-mono font-semibold', attention ? 'text-orange-ink' : 'text-heading')}>
          {value}
        </span>
      </div>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-chip">
        <div className={cn('h-full rounded-full', attention ? 'bg-salis-orange' : 'bg-salis-blue')} style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ back */

/** Back to the record's list, on a tablet or desktop. */
export function CrDetailBack({ to, label }: { to: CrKey; label: string }) {
  const isMobile = useIsMobile()
  const href = crHref(to)
  if (isMobile || !href) return null
  return <BackLink to={href} label={label} />
}

/* ----------------------------------------------------------------- actor */

export function useActor(): { name: string } {
  const { userName } = useSession()
  const { t } = usePreferences()
  return { name: userName || t('Platform team') }
}
