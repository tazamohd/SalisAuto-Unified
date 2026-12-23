import { isValidElement, useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Card } from './Card'
import { Button } from './Button'
import { EmptyState, Skeleton } from './States'
import { Pagination, type PaginationProps } from './Pagination'
import { ScrollRegion } from './ScrollRegion'
import { MonoId } from './MonoId'
import { PlateTag } from './PlateTag'
import { Money } from './Money'
import { StatusChip, statusTone } from './StatusChip'
import { BulkActionBar, type BulkAction } from './BulkActionBar'
import { Icon } from './Icon'
import { ListToolbar } from '@/components/shell/ListPage'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCard, MobileList } from '@/components/shell/MobileShell'

// Re-exported: `EmptyState` lived here while tables were its only caller, and
// screens still import it from this module.
export { EmptyState }
export type { BulkAction }

/** What a column holds, which decides how a bare value renders (master §5,
 *  §9). A cell that returns a node is always rendered as given.
 *
 *  - `id`     string → `MonoId` (mono 14/600, LTR; a link with `to`)
 *  - `plate`  string → `PlateTag`
 *  - `money`  integer halalas (`number`/`bigint`) → `Money`, at the column's
 *             end edge — the left in RTL, where the master puts totals
 *  - `status` string → `StatusChip`, toned by `statusTone`, text translated
 *  - `date`   string → translated, one line
 *  - `text`   the default: a string is translated, record data passes through */
export type ColumnKind = 'id' | 'plate' | 'money' | 'status' | 'text' | 'date'

export type SortDirection = 'ascending' | 'descending'
export interface SortState {
  key: string
  direction: SortDirection
}

export type SortValue = string | number | bigint | boolean | null | undefined

/** Column definition. `header` is an English source string — it gets
 *  translated at render, so callers pass plain text. In an Arabic session the
 *  header is two lines, Arabic over the English (master §5). */
export interface Column<TRow> {
  header: string
  /** Stable identifier used by sorting and its test hooks. */
  key?: string
  /** Cell content. Return a node, not a string, when it needs a badge. */
  cell: (row: TRow) => ReactNode | bigint
  /** Right-align the column, as a count or an amount. Same as `align: 'end'`. */
  numeric?: boolean
  /** Latin-only content (ids, plates, SKUs, VINs) — pins the cell LTR and
   *  renders it monospaced, so Arabic pages don't reorder the characters. */
  code?: boolean
  kind?: ColumnKind
  /** `kind: 'id'` only: the record the ID opens. */
  to?: (row: TRow) => string
  /** Makes the header a sort button. The value identifies the column in
   *  `sort` / `onSortChange`. A column with only `sortValue` is sortable too,
   *  under its `key` (or `header`). */
  sortKey?: string
  /** Sort the rows on the client by this value. Omit for a server-sorted
   *  list: the table then only reports the click through `onSortChange`. */
  sortValue?: (row: TRow) => SortValue
  /** Cell and header alignment. `money` columns default to `end`. */
  align?: 'start' | 'end'
  className?: string
}

const DEFAULT_PAGE_SIZE = 25

/** The sort a client-sorted table opens with. `dir` is the older spelling of
 *  `direction`; `key` is the column's `sortKey`, `key` or `header`. */
export interface DefaultSort {
  key: string
  direction?: SortDirection
  dir?: 'asc' | 'desc'
}

function normalizeSort(sort: DefaultSort | undefined): SortState | null {
  if (!sort) return null
  const descending = sort.direction ? sort.direction === 'descending' : sort.dir === 'desc'
  return { key: sort.key, direction: descending ? 'descending' : 'ascending' }
}

/** What a column is sorted under: its `sortKey`, else its `key`, else its
 *  header text. */
function sortId<TRow>(column: Column<TRow>): string {
  return column.sortKey ?? column.key ?? column.header
}

function isSortable<TRow>(column: Column<TRow>): boolean {
  return Boolean(column.sortKey || column.sortValue)
}

function sortMatches<TRow>(column: Column<TRow>, key: string): boolean {
  return sortId(column) === key || column.header === key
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

export interface TableSelection {
  /** Keys from `rowKey`. */
  selected: ReadonlySet<string>
  onChange: (next: ReadonlySet<string>) => void
  /** What the navy bulk bar offers while rows are selected. */
  actions: readonly BulkAction[]
}

/** The designed "nothing matches" row: title, one line, and «مسح الفلاتر ·
 *  Clear filters» when the emptiness comes from the filters. English sources. */
export interface TableEmptyState {
  title: string
  description?: string
  onClearFilters?: () => void
}

/** Every list screen in the design, in both its layouts.
 *
 *  Desktop renders the bordered table. Below 860px it renders the mobile
 *  design's stacked card list instead — those are genuinely different layouts
 *  in the bundle, not a narrowed table, so a horizontally-scrolling table would
 *  not be the designed mobile screen. Pass `mobileCard` to describe a row's
 *  card body; without it the table falls back to horizontal scroll. The card
 *  list has no sort headers or checkboxes — the phone design filters by chips
 *  and acts on one card at a time.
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
  emptyState,
  footer,
  className,
  mobileCard,
  caption,
  pagination,
  sort: sortProp,
  onSortChange,
  defaultSort,
  selection,
  minWidth,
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
  /** The designed empty row. Used when `empty` is not given. */
  emptyState?: TableEmptyState
  footer?: ReactNode
  className?: string
  /** Row body for the mobile card layout. */
  mobileCard?: (row: TRow) => ReactNode
  /** Names the table for assistive tech — an English source string, translated. */
  caption?: string
  /** When set, the caller owns the current page and its change handler. */
  pagination?: PaginationProps
  /** Controlled sort. Omit to let the table keep its own. */
  sort?: SortState | null
  onSortChange?: (next: SortState) => void
  /** The sort a client-sorted table opens with (uncontrolled use). */
  defaultSort?: DefaultSort
  /** A checkbox column and the navy bulk-action bar. */
  selection?: TableSelection
  /** Below this width (px) the table scrolls inside its card instead of
   *  crushing its columns. */
  minWidth?: number
  /** Search and filter controls inside the card, above the table — the
   *  design's toolbar row. Pass a `ListToolbar` for the lined-off row; any
   *  other node is laid out in a padded, wrapping row. On a phone it sits
   *  above the card list, so the search never disappears with the table. */
  toolbar?: ReactNode
  /** Keep the header row pinned while the table scrolls. Default on. */
  stickyHeader?: boolean
}) {
  const { t, language, density } = usePreferences()
  const isMobile = useIsMobile()
  const [ownSort, setOwnSort] = useState<SortState | null>(() => normalizeSort(defaultSort))
  const [page, setPage] = useState(1)
  const sort = sortProp === undefined ? ownSort : sortProp

  // Each row keeps its index in `rows`, so `rowKey` sees the same index
  // whatever the sort or the page.
  const ordered = useMemo(() => {
    const indexed = rows.map((row, index) => ({ row, index }))
    const column = sort ? columns.find((c) => c.sortValue && sortMatches(c, sort.key)) : undefined
    if (!sort || !column?.sortValue) return indexed
    const value = column.sortValue
    const factor = sort.direction === 'ascending' ? 1 : -1
    return indexed.sort(
      (a, b) => factor * compareValues(value(a.row), value(b.row), language) || a.index - b.index
    )
  }, [rows, columns, sort, language])

  const internallyPaged = !pagination && ordered.length > DEFAULT_PAGE_SIZE
  const totalPages = Math.max(1, Math.ceil(ordered.length / DEFAULT_PAGE_SIZE))
  const visible = internallyPaged
    ? ordered.slice((page - 1) * DEFAULT_PAGE_SIZE, page * DEFAULT_PAGE_SIZE)
    : ordered
  const pageProps: PaginationProps | undefined =
    pagination ??
    (internallyPaged
      ? { page, pageSize: DEFAULT_PAGE_SIZE, total: ordered.length, onPageChange: setPage }
      : undefined)

  useEffect(() => {
    if (!pagination && page > totalPages) setPage(totalPages)
  }, [pagination, page, totalPages])

  const emptyNode =
    empty ??
    (emptyState ? <TableEmpty state={emptyState} /> : <EmptyState />)

  const toolbarRow =
    toolbar == null || toolbar === false ? null : isValidElement(toolbar) && toolbar.type === ListToolbar ? (
      toolbar
    ) : (
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">{toolbar}</div>
    )

  const withToolbar = (content: ReactNode) =>
    toolbarRow ? (
      <div className="flex flex-col gap-3">
        <Card className="overflow-hidden">{toolbarRow}</Card>
        {content}
      </div>
    ) : (
      content
    )

  if (isMobile && mobileCard) {
    if (loading) {
      return withToolbar(
        <MobileList>
          {Array.from({ length: 5 }, (_, index) => (
            <MobileCard key={index}>
              <Skeleton className="w-2/3" />
              <Skeleton className="h-3" />
            </MobileCard>
          ))}
        </MobileList>
      )
    }
    if (!ordered.length) {
      /* The footer stays, as it does on desktop: it can carry totals that
       * hold even when no row matches (a statement's closing balance). */
      return withToolbar(
        footer ? (
          <div className="flex flex-col gap-3">
            <Card className="p-6">{emptyNode}</Card>
            {footer}
          </div>
        ) : (
          <Card className="p-6">{emptyNode}</Card>
        ),
      )
    }
    return withToolbar(
      <MobileList>
        {visible.map(({ row, index }) => (
          <MobileCard
            key={rowKey(row, index)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            {mobileCard(row)}
          </MobileCard>
        ))}
        {pageProps ? <Pagination {...pageProps} className="px-4 py-3" /> : null}
        {footer}
      </MobileList>
    )
  }

  function toggleSort(column: Column<TRow>) {
    const key = sortId(column)
    const next: SortState =
      sort && sortMatches(column, sort.key)
        ? { key, direction: sort.direction === 'ascending' ? 'descending' : 'ascending' }
        : { key, direction: 'ascending' }
    if (sortProp === undefined) setOwnSort(next)
    setPage(1)
    onSortChange?.(next)
  }

  const keys = visible.map(({ row, index }) => rowKey(row, index))
  const selected = selection?.selected
  const selectedOnPage = selected ? keys.filter((key) => selected.has(key)).length : 0
  const allSelected = keys.length > 0 && selectedOnPage === keys.length

  function setSelected(key: string, on: boolean) {
    if (!selection) return
    const next = new Set(selection.selected)
    if (on) next.add(key)
    else next.delete(key)
    selection.onChange(next)
  }

  function toggleAll() {
    if (!selection) return
    const next = new Set(selection.selected)
    for (const key of keys) {
      if (allSelected) next.delete(key)
      else next.add(key)
    }
    selection.onChange(next)
  }

  const span = columns.length + (selection ? 1 : 0)

  return (
    <Card data-testid="data-table" className={cn('overflow-hidden', className)}>
      {selection ? (
        <BulkActionBar
          count={selection.selected.size}
          actions={selection.actions}
          onClear={() => selection.onChange(new Set())}
        />
      ) : null}
      {toolbarRow}
      <ScrollRegion label={caption ?? 'Scrollable table'}>
        <table
          className="w-full border-collapse font-ui text-sm text-heading"
          style={minWidth ? { minWidth } : undefined}
        >
          {caption ? <caption className="sr-only">{t(caption)}</caption> : null}
          <thead>
            <tr className="bg-inset dark:bg-chip">
              {selection ? (
                <th scope="col" className="w-[60px] border-b border-border py-1 ps-4">
                  <SelectBox
                    checked={allSelected}
                    indeterminate={selectedOnPage > 0 && !allSelected}
                    onChange={toggleAll}
                    label={t('Select all')}
                  />
                </th>
              ) : null}
              {columns.map((column, columnIndex) => {
                const sortable = isSortable(column)
                const active = sortable && Boolean(sort && sortMatches(column, sort.key))
                const end = alignOf(column) === 'end'
                return (
                  <th
                    key={column.key ?? `${column.header}-${columnIndex}`}
                    scope="col"
                    aria-sort={sortable ? (active ? sort?.direction : 'none') : undefined}
                    className={cn(
                      'whitespace-nowrap border-b border-border px-3 py-1.5 align-middle font-semibold first:ps-6 last:pe-6',
                      end ? 'text-end' : 'text-start',
                      stickyHeader && 'sticky top-0 z-sticky bg-inset dark:bg-chip'
                    )}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        data-testid={`data-table-sort-${column.key ?? columnIndex}`}
                        onClick={() => toggleSort(column)}
                        className={cn(
                          '-mx-1.5 inline-flex min-h-11 items-center gap-1.5 rounded px-1.5 text-start font-semibold text-heading',
                          'transition-colors duration-200 hover:bg-row-hover',
                          'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'
                        )}
                      >
                        <HeaderLabel label={t(column.header)} source={column.header} />
                        <SortIcon direction={active ? sort?.direction : undefined} />
                      </button>
                    ) : (
                      <span className="inline-flex min-h-11 items-center">
                        <HeaderLabel label={t(column.header)} source={column.header} />
                      </span>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody aria-busy={loading || undefined}>
            {loading ? (
              <SkeletonRows columns={span} />
            ) : ordered.length === 0 ? (
              <tr>
                <td colSpan={span} className="px-6 py-12">
                  {emptyNode}
                </td>
              </tr>
            ) : (
              visible.map(({ row }, position) => {
                const key = keys[position]
                const isSelected = selected?.has(key) ?? false
                return (
                  <tr
                    key={key}
                    data-testid="data-table-row"
                    /* A click on a control inside the row is that control's
                     * click: a link in a cell must not also open the row, or
                     * the row's destination would replace the link's. */
                    onClick={
                      onRowClick
                        ? (event: React.MouseEvent<HTMLTableRowElement>) => {
                            const target = event.target as HTMLElement | null
                            if (target?.closest('a, button, input, select, textarea, [role="button"]')) return
                            onRowClick(row)
                          }
                        : undefined
                    }
                    onKeyDown={
                      onRowClick
                        ? (event: KeyboardEvent<HTMLTableRowElement>) => {
                            // Only the row's own keys: Enter on a button or a
                            // checkbox inside the row belongs to that control.
                            if (event.target !== event.currentTarget) return
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              onRowClick(row)
                            }
                          }
                        : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                    // Not `role="button"`: an Actions column's real `<button>`s
                    // sit inside this row, and a widget role (button, link, …)
                    // may not contain another interactive widget — axe's
                    // `nested-interactive` rule, and screen readers disagree on
                    // what happens when it does. `role="row"` is what a `<tr>`
                    // already is implicitly; naming it keeps `tabIndex` and the
                    // key handler above meaningful to assistive tech without
                    // claiming a role that conflicts with its own children.
                    role={onRowClick ? 'row' : undefined}
                    className={cn(
                      'transition-colors duration-200 hover:bg-row-hover motion-reduce:transition-none',
                      isSelected && 'bg-blue-tint hover:bg-blue-tint',
                      onRowClick &&
                        'cursor-pointer focus-visible:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-salis-blue'
                    )}
                  >
                    {selection ? (
                      <td
                        className="border-b border-border py-1 ps-4"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <SelectBox
                          checked={isSelected}
                          onChange={() => setSelected(key, !isSelected)}
                          label={`${t('Select')} ${key}`}
                        />
                      </td>
                    ) : null}
                    {columns.map((column, columnIndex) => (
                      <td
                        key={column.key ?? `${column.header}-${columnIndex}`}
                        dir={column.code ? 'ltr' : undefined}
                        className={cn(
                          'border-b border-border px-3 align-middle first:ps-6 last:pe-6',
                          density === 'compact' ? 'h-11 py-2' : 'h-14 py-3',
                          alignOf(column) === 'end' && 'text-end',
                          column.code && 'font-mono text-[13px]',
                          column.className
                        )}
                      >
                        {renderCell(column, row, t)}
                      </td>
                    ))}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </ScrollRegion>
      {pageProps ? (
        <Pagination {...pageProps} className="border-t border-border px-6 py-4" />
      ) : null}
      {footer}
    </Card>
  )
}

function alignOf<TRow>(column: Column<TRow>): 'start' | 'end' {
  return column.align ?? (column.numeric || column.kind === 'money' ? 'end' : 'start')
}

/** Arabic over its English in an Arabic session; one line otherwise, and one
 *  line for a header that has no translation (a branch name is record data).
 *
 *  The English line is `translate="no"` — it is English on purpose, and a
 *  page translator turning it Arabic would print the header twice — and
 *  `aria-hidden`: the header's accessible name stays the
 *  reading language's word, which is what a screen reader in that language
 *  should say and what the screens' tests look headers up by. */
function HeaderLabel({ label, source }: { label: string; source: string }) {
  const { rtl } = usePreferences()
  const english = rtl && label !== source
  return (
    <span className="flex flex-col leading-5">
      <span>{label}</span>
      {english ? (
        <span lang="en" translate="no" aria-hidden="true" className="text-xs font-normal leading-4 text-muted">
          {source}
        </span>
      ) : null}
    </span>
  )
}

function SortIcon({ direction }: { direction?: SortDirection }) {
  const path =
    direction === 'ascending'
      ? 'M12 19V5 M5 12l7-7 7 7'
      : direction === 'descending'
        ? 'M12 5v14 M19 12l-7 7-7-7'
        : 'M8 9l4-4 4 4 M16 15l-4 4-4-4'
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('flex-shrink-0', direction ? 'text-link' : 'text-muted')}
    >
      <path d={path} />
    </svg>
  )
}

/** A 44px hit area around an 18px checkbox. */
function SelectBox({
  checked,
  indeterminate,
  onChange,
  label,
}: {
  checked: boolean
  indeterminate?: boolean
  onChange: () => void
  label: string
}) {
  return (
    <label className="flex h-11 w-11 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        checked={checked}
        ref={(element) => {
          if (element) element.indeterminate = Boolean(indeterminate)
        }}
        onChange={onChange}
        aria-label={label}
        className="m-0 h-[18px] w-[18px] cursor-pointer accent-salis-blue"
      />
    </label>
  )
}

function TableEmpty({ state }: { state: TableEmptyState }) {
  const { t } = usePreferences()
  return (
    <div role="status">
      <EmptyState
        icon="Search"
        title={state.title}
        description={state.description}
        action={
          state.onClearFilters ? (
            <Button variant="secondary" className="min-h-11" onClick={state.onClearFilters}>
              {t('Clear filters')}
            </Button>
          ) : undefined
        }
      />
    </div>
  )
}

/** Missing values sort last in ascending order; strings collate in the
 *  session's language with digit runs compared as numbers. Exported for a
 *  screen that pages its own rows: it must sort the whole list, not the page. */
export function compareValues(a: SortValue, b: SortValue, language: string): number {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b)
  if (typeof a === 'string' || typeof b === 'string' || typeof a === 'boolean' || typeof b === 'boolean') {
    return String(a).localeCompare(String(b), language, { numeric: true, sensitivity: 'base' })
  }
  return a < b ? -1 : a > b ? 1 : 0
}

/** A bare value renders by the column's `kind`; a node renders as given.
 *
 *  A bare string is usually a value a reader should see in their language — a
 *  status ("unpaid"), a category, a date ("Jul 15, 2026"), a quantity ("85
 *  tons") — so it goes through `t()`, which knows all four. Record data (a
 *  name, a plate) simply has no entry and passes through. A `code`, `id` or
 *  `plate` column is an identifier and is never looked up. */
function renderCell<TRow>(column: Column<TRow>, row: TRow, t: (source: string) => string): ReactNode {
  const value = column.cell(row)
  if (typeof value === 'bigint') {
    return column.kind === 'money' ? <Money halalas={value} /> : String(value)
  }
  switch (column.kind) {
    case 'id':
      return typeof value === 'string' ? <MonoId id={value} to={column.to?.(row)} /> : value
    case 'plate':
      return typeof value === 'string' ? <PlateTag plate={value} /> : value
    case 'money':
      if (typeof value === 'number') return <Money halalas={value} className="font-semibold" />
      return typeof value === 'string' ? (
        <span dir="ltr" className="font-mono font-semibold">
          {value}
        </span>
      ) : (
        value
      )
    case 'status':
      return typeof value === 'string' ? (
        <StatusChip tone={statusTone(value)}>{t(value)}</StatusChip>
      ) : (
        value
      )
    case 'date':
      return typeof value === 'string' ? <span className="whitespace-nowrap">{t(value)}</span> : value
    default:
      return !column.code && typeof value === 'string' ? t(value) : value
  }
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
