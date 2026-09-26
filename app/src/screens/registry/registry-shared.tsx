import { useMemo, useState, type ReactNode } from 'react'
import { EmptyState } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Helpers shared by the registry screens in `Registries.tsx`, moved here
 *  verbatim when merging main's customer pagination took that file past the
 *  1,000-line ceiling. Private to this directory; not a screen. */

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

/** Small helper for the search-filter every registry uses. */
export function useSearch<TRow>(rows: readonly TRow[], fields: (row: TRow) => (string | number)[]) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((row) =>
      fields(row).some((value) => String(value).toLowerCase().includes(needle))
    )
  }, [rows, query, fields])
  return { query, setQuery, filtered }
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

