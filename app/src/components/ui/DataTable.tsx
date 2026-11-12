import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Card } from './Card'
import { EmptyState, Skeleton } from './States'
import { Pagination, type PaginationProps } from './Pagination'
import { ScrollRegion } from './ScrollRegion'
import { Icon } from './Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCard, MobileList } from '@/components/shell/MobileShell'

// Re-exported: `EmptyState` lived here while tables were its only caller, and
// screens still import it from this module.
export { EmptyState }

export type SortValue = string | number | boolean | null | undefined

/** Column definition. `header` is an English source string — it gets
 *  translated at render, so callers pass plain text. */
export interface Column<TRow> {
  header: string
  /** Stable identifier used by sorting and its test hooks. */
  key?: string
  /** Cell content. Return a node, not a string, when it needs a badge. */
  cell: (row: TRow) => ReactNode
  /** Supplying a value makes the column sortable. */
  sortValue?: (row: TRow) => SortValue
  numeric?: boolean
  /** Latin-only content (ids, plates, SKUs, VINs) — pins the cell LTR and
   *  renders it monospaced, so Arabic pages don't reorder the characters. */
  code?: boolean
  className?: string
}

interface SortState {
  key: string
  dir: 'asc' | 'desc'
}

const DEFAULT_PAGE_SIZE = 25

function compareValues(a: SortValue, b: SortValue): number {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b)
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
}

/** Persisted row-height preference shared by every table. */
export function DensityToggle() {
  const { t, density, toggleDensity } = usePreferences()
  const compact = density === 'compact'
  const label = compact ? 'Comfortable table rows' : 'Compact table rows'
  return (
    <button
      type="button"
      onClick={toggleDensity}
      aria-label={t(label)}
      title={t(label)}
      className="inline-flex h-9 w-9 flex-shrink-0 cursor-pointer items-center justify-center rounded border border-border bg-card text-muted transition-colors hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
    >
      <Icon name={compact ? 'Rows3' : 'LayoutList'} size={16} />
    </button>
  )
}

/** Every list screen in the design, in both its layouts.
 *
 *  Desktop renders the bordered table. Below 860px it renders the mobile
 *  design's stacked card list instead — those are genuinely different layouts
 *  in the bundle, not a narrowed table, so a horizontally-scrolling table would
 *  not be the designed mobile screen. Pass `mobileCard` to describe a row's
 *  card body; without it the table falls back to horizontal scroll.
 *
 *  Sorting is local to the rows supplied by the screen. Without an explicit
 *  server-pagination prop, long local lists receive a 25-row pager; an external
 *  pager always owns slicing because its rows are already the requested page. */
export function DataTable<TRow>({
  columns,
  rows,
  rowKey,
  onRowClick,
  loading,
  empty,
  footer,
  className,
  mobileCard,
  caption,
  pagination,
  defaultSort,
  toolbar,
  stickyHeader = true,
}: {
  columns: readonly Column<TRow>[]
  rows: readonly TRow[]
  rowKey: (row: TRow, index: number) => string
  onRowClick?: (row: TRow) => void
  loading?: boolean
  /** Shown when `rows` is empty. Defaults to a generic message. */
  empty?: ReactNode
  footer?: ReactNode
  className?: string
  /** Row body for the mobile card layout. */
  mobileCard?: (row: TRow) => ReactNode
  /** Names the table for assistive tech — an English source string, translated. */
  caption?: string
  /** When set, the caller owns the current page and its change handler. */
  pagination?: PaginationProps
  defaultSort?: SortState
  toolbar?: ReactNode
  stickyHeader?: boolean
}) {
  const { t, density } = usePreferences()
  const isMobile = useIsMobile()
  const [sort, setSort] = useState<SortState | null>(defaultSort ?? null)
  const [page, setPage] = useState(1)

  const sortedRows = useMemo(() => {
    if (!sort) return [...rows]
    const column = columns.find((entry) => entry.sortValue && (entry.key === sort.key || entry.header === sort.key))
    if (!column?.sortValue) return [...rows]
    return rows
      .map((row, index) => ({ row, index }))
      .sort((a, b) => {
        const result = compareValues(column.sortValue!(a.row), column.sortValue!(b.row))
        return (sort.dir === 'asc' ? result : -result) || a.index - b.index
      })
      .map(({ row }) => row)
  }, [columns, rows, sort])

  const internallyPaged = !pagination && sortedRows.length > DEFAULT_PAGE_SIZE
  const totalPages = Math.max(1, Math.ceil(sortedRows.length / DEFAULT_PAGE_SIZE))
  const visibleRows = internallyPaged
    ? sortedRows.slice((page - 1) * DEFAULT_PAGE_SIZE, page * DEFAULT_PAGE_SIZE)
    : sortedRows
  const pageProps: PaginationProps | undefined = pagination ?? (internallyPaged
    ? { page, pageSize: DEFAULT_PAGE_SIZE, total: sortedRows.length, onPageChange: setPage }
    : undefined)

  useEffect(() => {
    if (!pagination && page > totalPages) setPage(totalPages)
  }, [pagination, page, totalPages])

  const changeSort = (column: Column<TRow>) => {
    if (!column.sortValue) return
    const key = column.key ?? column.header
    setSort((current) => ({
      key,
      dir: current && (current.key === key || current.key === column.header) && current.dir === 'asc' ? 'desc' : 'asc',
    }))
    setPage(1)
  }

  const toolbarRow = toolbar ? <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">{toolbar}</div> : null

  if (isMobile && mobileCard) {
    if (loading) {
      return (
        <>
          {toolbarRow}
          <MobileList>
            {Array.from({ length: 5 }, (_, index) => (
              <MobileCard key={index}>
                <Skeleton className="w-2/3" />
                <Skeleton className="h-3" />
              </MobileCard>
            ))}
          </MobileList>
        </>
      )
    }
    if (!sortedRows.length) {
      return <>{toolbarRow}<Card className="p-6">{empty ?? <EmptyState />}</Card></>
    }
    return (
      <>
        {toolbarRow}
        <MobileList>
          {visibleRows.map((row) => {
            const index = rows.indexOf(row)
            return (
              <MobileCard
                key={rowKey(row, index)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {mobileCard(row)}
              </MobileCard>
            )
          })}
          {pageProps ? <Pagination {...pageProps} className="px-4 py-3" /> : null}
          {footer}
        </MobileList>
      </>
    )
  }

  return (
    <Card data-testid="data-table" className={cn('overflow-hidden', className)}>
      {toolbarRow}
      <ScrollRegion label={caption ?? 'Scrollable table'}>
        <table className="w-full border-collapse font-ui text-sm text-heading">
          {caption ? <caption className="sr-only">{t(caption)}</caption> : null}
          <thead>
            <tr>
              {columns.map((column, index) => {
                const key = column.key ?? column.header
                const active = Boolean(sort && (sort.key === key || sort.key === column.header))
                return (
                  <th
                    key={key}
                    scope="col"
                    aria-sort={column.sortValue ? (active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
                    className={cn(
                      'h-11 whitespace-nowrap border-b border-border px-6 text-xs font-semibold uppercase tracking-[.05em] text-muted',
                      column.numeric ? 'text-end' : 'text-start',
                      stickyHeader && 'sticky top-0 z-sticky bg-card',
                    )}
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        data-testid={`data-table-sort-${column.key ?? index}`}
                        onClick={() => changeSort(column)}
                        className={cn(
                          'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded border-none bg-transparent p-0 font-semibold uppercase tracking-[.05em] text-muted hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue',
                          column.numeric && 'w-full justify-end',
                        )}
                      >
                        {t(column.header)}
                        <Icon name={active ? (sort!.dir === 'asc' ? 'ArrowUp' : 'ArrowDown') : 'ArrowUpDown'} size={12} />
                      </button>
                    ) : t(column.header)}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows columns={columns.length} />
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-12">
                  {empty ?? <EmptyState />}
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => {
                const index = rows.indexOf(row)
                return (
                  <tr
                    key={rowKey(row, index)}
                    data-testid="data-table-row"
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={onRowClick ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onRowClick(row)
                      }
                    } : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    role={onRowClick ? 'row' : undefined}
                    className={cn(
                      'transition-colors duration-150',
                      onRowClick && 'cursor-pointer hover:bg-salis-blue/[.04] focus-visible:bg-salis-blue/[.08] focus-visible:outline-none',
                    )}
                  >
                    {columns.map((column, columnIndex) => (
                      <td
                        key={column.key ?? `${column.header}-${columnIndex}`}
                        dir={column.code ? 'ltr' : undefined}
                        className={cn(
                          'border-b border-border px-6 align-middle',
                          density === 'compact' ? 'py-2' : 'py-3',
                          column.numeric && 'text-end',
                          column.code && 'font-mono text-[13px]',
                          column.className,
                        )}
                      >
                        {translateCell(column.cell(row), column.code ? undefined : t)}
                      </td>
                    ))}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </ScrollRegion>
      {pageProps ? <Pagination {...pageProps} className="px-6 py-4" /> : null}
      {footer}
    </Card>
  )
}

function SkeletonRows({ columns }: { columns: number }) {
  return (
    <>
      {Array.from({ length: 5 }, (_, row) => (
        <tr key={row}>
          {Array.from({ length: columns }, (_, column) => (
            <td key={column} className="border-b border-border px-6 py-3">
              <Skeleton />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/** The "Showing 1–5 of 27" + page buttons footer under a table. */
export function TableFooter({ summary, children }: { summary: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-5 pt-4 sm:px-6">
      <span className="text-[13px] text-muted">{summary}</span>
      {children ? <div className="flex gap-1.5">{children}</div> : null}
    </div>
  )
}

/** A cell that is a bare string is usually a value a reader should see in
 *  their language — a status ("unpaid"), a category, a date ("Jul 15, 2026"),
 *  a quantity ("85 tons") — so it goes through `t()`, which knows all four.
 *  Record data (a name, a plate) simply has no entry and passes through. A
 *  `code` column is an identifier and is never looked up. */
function translateCell(cell: ReactNode, t?: (source: string) => string): ReactNode {
  return t && typeof cell === 'string' ? t(cell) : cell
}
