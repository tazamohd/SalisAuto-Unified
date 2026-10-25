import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { EmptyState } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import type { CollectionKey, Query } from '@/data/repository'

/** Helpers shared by the registry screens in `Registries.tsx`, moved here
 *  verbatim to keep that file under the 1,000-line ceiling
 *  (`check-ux-ratchet.mjs`). Private to this directory; not a screen. */

/** The row-level actions column every writable registry carries.
 *
 *  Edit and delete are separate grants in the matrix (`e` and `d`), and only
 *  the owner and the manager hold `d` on customers and vehicles — an advisor or
 *  a front-desk user can add and correct records but not remove them. The
 *  buttons follow that rather than showing a control the server would refuse. */
export function RowActions({
  onEdit,
  onDelete,
  label,
}: {
  onEdit?: () => void
  onDelete?: () => void
  /** The record's own name, so the two icon buttons are distinguishable to a
   *  screen reader in a table of twenty identical pairs. */
  label: string
}) {
  const { t } = usePreferences()
  if (!onEdit && !onDelete) return null
  return (
    <div className="flex items-center justify-end gap-1">
      {onEdit ? (
        <button
          type="button"
          aria-label={`${t('Edit')} ${label}`}
          onClick={(event) => {
            event.stopPropagation()
            onEdit()
          }}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted transition-colors duration-150 hover:bg-inset hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
        >
          <Icon name="Pencil" size={15} />
        </button>
      ) : null}
      {onDelete ? (
        <button
          type="button"
          aria-label={`${t('Delete')} ${label}`}
          onClick={(event) => {
            event.stopPropagation()
            onDelete()
          }}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted transition-colors duration-150 hover:bg-inset hover:text-salis-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
        >
          <Icon name="Trash2" size={15} />
        </button>
      ) : null}
    </div>
  )
}

/** One page of a registry — the server's own default page size. */
const REGISTRY_PAGE_SIZE = 25

/** The search-and-page path every registry shares: searched and paged **on the
 *  server** (DEF-002 for customers, DEF-008 for the rest).
 *
 *  These lists used to be page 1 of `useCollection(key)` — 25 rows — sieved in
 *  the browser, so a record past row 25 could be neither seen nor found by
 *  searching once a shop had more than one page of it. Now the search box's
 *  text goes out as `q` and the server searches its configured columns across
 *  every row (`server/src/registry.ts` `search`: plate, make & model, owner and
 *  VIN for vehicles; code, customer and vehicle for estimates; name and
 *  specialty for technicians; name and contact for fleets) and reports the real
 *  total; the table shows one page of it with a pager. A new search starts at
 *  page 1. `keepPrevious` keeps the current rows on screen while the next page
 *  or search result loads, instead of flashing the loading state on every
 *  keystroke. `filter` is sent as `filter[field]=value` (equality, on the
 *  collection's `filterable` columns). */
export function useRegistryPage<K extends CollectionKey>(key: K, filter?: Query['filter']) {
  const [query, setQueryText] = useState('')
  const [page, setPage] = useState(1)
  const setQuery = useCallback((value: string) => {
    setQueryText(value)
    setPage(1)
  }, [])
  const listQuery = useMemo<Query>(
    () => ({
      page,
      pageSize: REGISTRY_PAGE_SIZE,
      ...(query.trim() ? { q: query.trim() } : {}),
      ...(filter && Object.keys(filter).length > 0 ? { filter } : {}),
    }),
    [page, query, filter],
  )
  const paged = usePagedCollection(key, listQuery, { keepPrevious: true })
  const rows = (paged.data?.rows ?? []) as readonly RowOf<K>[]
  const total = paged.data?.page.total ?? rows.length
  const pagination =
    total > REGISTRY_PAGE_SIZE
      ? { page, pageSize: REGISTRY_PAGE_SIZE, total, totalIsLowerBound: paged.data?.page.totalIsLowerBound, onPageChange: setPage }
      : undefined
  return {
    query,
    setQuery,
    rows,
    total,
    pagination,
    /** Back to page 1 — for a filter change, which narrows the set. */
    firstPage: () => setPage(1),
    isLoading: paged.isLoading,
    isError: paged.isError,
    error: paged.error,
    refetch: paged.refetch,
  }
}

export function NoMatches({ query, icon, title, description, action }: {
  query: string
  icon: string
  title: string
  description: string
  /** Offered only when the list is genuinely empty — a search that matched
   *  nothing is fixed by changing the search, not by creating a record. */
  action?: ReactNode
}) {
  const { t } = usePreferences()
  return query ? (
    <EmptyState
      icon="SearchX"
      title={t('No results')}
      description={t('Nothing matches the current filters.')}
    />
  ) : (
    <EmptyState icon={icon} title={t(title)} description={t(description)} action={action} />
  )
}
