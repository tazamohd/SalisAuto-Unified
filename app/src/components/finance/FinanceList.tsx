import { useMemo, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { usePreferences } from '@/providers/PreferencesProvider'
import { downloadCsv, toCsv } from '@/screens/accounting/reporting'

/** The finance list view (finance F1-09, H4): Odoo's list with its search
 *  panel — a search box, filter chips, a group-by, saved favourites, export.
 *
 *  Every finance list (journals, taxes, payment terms, partners) is this one
 *  component over its own rows; the screen says what a filter or a group
 *  means, the list only applies it. It reads what it is given and never adds a
 *  figure up. Favourites are a per-viewer convenience kept in this browser
 *  (`localStorage`, guarded): a lost favourite costs one click to remake. */

export interface FinanceFilter<T> {
  id: string
  /** Already in the viewer's language. */
  label: string
  test: (row: T) => boolean
  /** Filters of one group are alternatives and are OR-ed (Active or
   *  Archived, Sales or Purchase); groups are AND-ed with each other, as in
   *  Odoo's search panel. A filter with no group is a group of its own. */
  group?: string
}

export interface FinanceGroupBy<T> {
  id: string
  label: string
  /** The group a row falls in, already in the viewer's language. */
  key: (row: T) => string
}

export interface FinanceListProps<T> {
  /** Names the favourites store; one per list. */
  listId: string
  rows: readonly T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  /** The text the search box matches, lower-cased by the list. */
  searchText: (row: T) => string
  filters?: FinanceFilter<T>[]
  groupBys?: FinanceGroupBy<T>[]
  /** Export columns: the header and the cell value of each. */
  exportColumns?: { header: string; value: (row: T) => string | number }[]
  exportName?: string
  onRowClick?: (row: T) => void
  loading?: boolean
  empty?: ReactNode
  /** Buttons beside the search box (New, …). */
  actions?: ReactNode
  caption: string
  mobileCard?: (row: T) => ReactNode
}

interface Favourite {
  name: string
  search: string
  filters: string[]
  groupBy: string
}

const storeKey = (listId: string) => `salis.finance-list.${listId}`

function readFavourites(listId: string): Favourite[] {
  try {
    const raw = window.localStorage.getItem(storeKey(listId))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as Favourite[]).filter((f) => typeof f?.name === 'string') : []
  } catch {
    return []
  }
}

function writeFavourites(listId: string, favourites: Favourite[]): void {
  try {
    window.localStorage.setItem(storeKey(listId), JSON.stringify(favourites))
  } catch {
    /* Storage blocked (a private window): the favourite lives for this visit only. */
  }
}

export function FinanceList<T>({
  listId,
  rows,
  columns,
  rowKey,
  searchText,
  filters = [],
  groupBys = [],
  exportColumns,
  exportName,
  onRowClick,
  loading,
  empty,
  actions,
  caption,
  mobileCard,
}: FinanceListProps<T>) {
  const { t } = usePreferences()
  const [search, setSearch] = useState('')
  const [active, setActive] = useState<readonly string[]>([])
  const [groupBy, setGroupBy] = useState('')
  const [favourites, setFavourites] = useState<Favourite[]>(() => readFavourites(listId))
  const [favouriteName, setFavouriteName] = useState('')

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const groups = new Map<string, FinanceFilter<T>[]>()
    for (const f of filters) {
      if (!active.includes(f.id)) continue
      const group = f.group ?? `filter:${f.id}`
      groups.set(group, [...(groups.get(group) ?? []), f])
    }
    const chosen = [...groups.values()]
    return rows.filter(
      (row) =>
        (!needle || searchText(row).toLowerCase().includes(needle)) &&
        chosen.every((alternatives) => alternatives.some((f) => f.test(row))),
    )
  }, [rows, search, active, filters, searchText])

  const grouping = groupBys.find((g) => g.id === groupBy)
  const groups = useMemo(() => {
    if (!grouping) return null
    const byKey = new Map<string, T[]>()
    for (const row of shown) {
      const key = grouping.key(row)
      byKey.set(key, [...(byKey.get(key) ?? []), row])
    }
    return [...byKey.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [shown, grouping])

  const toggle = (id: string) =>
    setActive((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const saveFavourite = () => {
    const name = favouriteName.trim()
    if (!name) return
    const next = [...favourites.filter((f) => f.name !== name), { name, search, filters: [...active], groupBy }]
    setFavourites(next)
    writeFavourites(listId, next)
    setFavouriteName('')
  }
  const applyFavourite = (name: string) => {
    const favourite = favourites.find((f) => f.name === name)
    if (!favourite) return
    setSearch(favourite.search)
    setActive(favourite.filters.filter((id) => filters.some((f) => f.id === id)))
    setGroupBy(groupBys.some((g) => g.id === favourite.groupBy) ? favourite.groupBy : '')
  }
  const removeFavourite = (name: string) => {
    const next = favourites.filter((f) => f.name !== name)
    setFavourites(next)
    writeFavourites(listId, next)
  }

  const exportRows = () => {
    if (!exportColumns) return
    downloadCsv(
      `${exportName ?? listId}.csv`,
      toCsv(
        exportColumns.map((c) => c.header),
        shown.map((row) => exportColumns.map((c) => c.value(row))),
      ),
    )
  }

  const table = (subset: readonly T[], key: string) => (
    <DataTable
      key={key}
      caption={caption}
      columns={columns}
      rows={subset}
      rowKey={rowKey}
      onRowClick={onRowClick}
      loading={loading}
      mobileCard={mobileCard}
      empty={empty ?? <EmptyState icon="Search" title={t('No results')} />}
    />
  )

  return (
    <div className="flex flex-col gap-4" data-finance-list={listId}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Search')}</span>
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('Search')} inputSize="sm" />
        </label>
        {groupBys.length > 0 && (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">{t('Group By')}</span>
            <Select size="md" aria-label={t('Group By')} value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
              <option value="">{t('None')}</option>
              {groupBys.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </Select>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Favorites')}</span>
          <Select size="md" aria-label={t('Favorites')} value="" onChange={(e) => applyFavourite(e.target.value)}>
            <option value="">—</option>
            {favourites.map((f) => (
              <option key={f.name} value={f.name}>
                {f.name}
              </option>
            ))}
          </Select>
        </label>
        {exportColumns && (
          <Button variant="secondary" size="sm" onClick={exportRows} disabled={shown.length === 0}>
            <Icon name="Download" size={14} aria-hidden />
            {t('Export CSV')}
          </Button>
        )}
        {actions}
      </div>

      {filters.length > 0 && (
        <ChipGroup label={t('Filters')} multi>
          {filters.map((f) => (
            <Chip key={f.id} label={f.label} multi selected={active.includes(f.id)} onToggle={() => toggle(f.id)} />
          ))}
          {active.length > 0 && (
            <button type="button" className="cursor-pointer border-none bg-transparent text-xs text-salis-blue" onClick={() => setActive([])}>
              {t('Clear filters')}
            </button>
          )}
        </ChipGroup>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={favouriteName}
          onChange={(e) => setFavouriteName(e.target.value)}
          aria-label={t('Name')}
          placeholder={t('Name')}
          inputSize="sm"
          className="max-w-[200px]"
        />
        <Button variant="ghost" size="sm" onClick={saveFavourite} disabled={!favouriteName.trim()}>
          <Icon name="Star" size={14} aria-hidden />
          {t('Save')}
        </Button>
        {favourites.map((f) => (
          <span key={f.name} className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-muted">
            {f.name}
            <button
              type="button"
              aria-label={`${t('Remove')} ${f.name}`}
              className="cursor-pointer border-none bg-transparent text-muted"
              onClick={() => removeFavourite(f.name)}
            >
              <Icon name="X" size={12} aria-hidden />
            </button>
          </span>
        ))}
      </div>

      {groups
        ? groups.map(([key, subset]) => (
            <section key={key} className="flex flex-col gap-2">
              <h3 className="m-0 text-sm font-bold text-heading">
                {key} <span className="font-normal text-muted">({subset.length})</span>
              </h3>
              {table(subset, key)}
            </section>
          ))
        : table(shown, 'all')}
    </div>
  )
}
