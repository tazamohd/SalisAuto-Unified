import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { PageHeader, type PageHeaderProps } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'

/** Header for a list screen: title, inline search, and actions.
 *
 *  The older registry header, kept for its ~a dozen call sites and restyled
 *  to the Workshop Flow scale — Montserrat 34/40/700 (24/32 on a phone), the
 *  module name above it in 14px muted, and the 44px inset `Search`. New list
 *  screens use `ListPage`, which puts the search in the table's toolbar as the
 *  design does. */
export function ListPageHeader({
  title,
  subtitle,
  search,
  actions,
}: {
  title: string
  /** Module name shown above the title, as the accounting screens do. */
  subtitle?: string
  /** Wire up the filter box. Omit for lists with no search. */
  search?: { value: string; onChange: (next: string) => void; placeholder?: string }
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        {subtitle ? <p className="m-0 text-sm text-muted">{subtitle}</p> : null}
        <h1 className="m-0 font-display text-2xl font-bold leading-8 text-heading desktop:text-[34px] desktop:leading-[40px]">
          {title}
        </h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {search ? (
          <Search
            value={search.value}
            onChange={search.onChange}
            placeholder={search.placeholder}
            className="w-full sm:w-[260px]"
          />
        ) : null}
        {actions}
      </div>
    </div>
  )
}

/** A table card's toolbar row — search, filter buttons — lined off from the
 *  table under it. Pass it as `DataTable`'s `toolbar`. */
export function ListToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-3 border-b border-border px-6 py-4', className)}>
      {children}
    </div>
  )
}

/** The list-screen frame from the Workshop Flow job-card list:
 *
 *    page header (breadcrumb · title + English · actions)
 *    [notices]   — offline, read-only, a failed refresh
 *    [filters]   — the status pills / `FilterChips` row
 *    content     — normally one `DataTable` with a `ListToolbar`
 *
 *  Sections sit 24px apart. Width and outer padding are the app shell's
 *  (`max-w-[1240px]`, 32×40, 16 on a phone) — adding them here too would
 *  double them. Loading, empty and error belong to the table, which renders
 *  each in place so the header and filters never jump. */
export function ListPage({
  header,
  notices,
  filters,
  children,
  className,
}: {
  header: PageHeaderProps
  notices?: ReactNode
  filters?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-6', className)}>
      <PageHeader {...header} />
      {notices}
      {filters}
      {children}
    </div>
  )
}
