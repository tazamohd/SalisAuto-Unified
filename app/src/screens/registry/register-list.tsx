import { useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { PageMeta } from '@/data/repository/types'
import type { CollectionKey } from '@/data/repository'
import { queryKeys, usePagedCollection } from '@/data/useCollection'
import { workshopDay, formatDate } from '@/lib/formatDate'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'

/** What the Customers and Vehicles lists share: a searched, narrowed and paged
 *  read of a staff register, and how the two write a count and a visit. */

const PAGE_SIZE = 25
const NUMBER = new Intl.NumberFormat('en-US')
export const formatCount = (value: number) => NUMBER.format(value)

/** Both reads of a register are cached under the collection's own key, so
 *  saving or deleting a record refreshes them like every other list of it. */
export const registerKey = (collection: CollectionKey) => [...queryKeys.all(collection), 'register'] as const

type RegisterRead<View extends string, Row> = (query: {
  page: number
  pageSize: number
  q?: string
  view: View
}) => Promise<{ rows: Row[]; page: PageMeta }>

/** The rows on screen. `read` is the server's register, or null in the demo
 *  build, which lists the fixtures instead, narrowed by `fixtureFilter`. */
export function useRegisterList<View extends string, Row>(
  collection: CollectionKey,
  view: View,
  read: RegisterRead<View, Row> | null,
  fixtureFilter?: Record<string, string>,
) {
  const [query, setQueryText] = useState('')
  /* The page belongs to the view and the search it was opened in: changing
   * either starts again at the first, and so does coming back to it. */
  const [opened, setOpened] = useState({ of: '', page: 1 })
  const q = query.trim()
  const of = `${view}\n${q}`
  if (opened.of !== of) setOpened({ of, page: 1 })
  const page = opened.of === of ? opened.page : 1

  const register = useQuery({
    queryKey: [...registerKey(collection), { page, view, q }],
    queryFn: () => read!({ page, pageSize: PAGE_SIZE, view, ...(q ? { q } : {}) }),
    enabled: read !== null,
    placeholderData: keepPreviousData,
  })
  const fixtureQuery = useMemo(
    () => ({ page, pageSize: PAGE_SIZE, ...(q ? { q } : {}), ...(fixtureFilter ? { filter: fixtureFilter } : {}) }),
    [page, q, fixtureFilter],
  )
  const fixtures = usePagedCollection(collection, fixtureQuery, { enabled: read === null, keepPrevious: true })
  const shown = read ? register : fixtures

  const rows = (shown.data?.rows ?? []) as readonly Row[]
  const total = shown.data?.page.total ?? rows.length
  const totalIsLowerBound = Boolean(shown.data?.page.totalIsLowerBound)
  return {
    query,
    setQuery: setQueryText,
    rows,
    total,
    totalIsLowerBound,
    pagination:
      total > PAGE_SIZE
        ? {
            page,
            pageSize: PAGE_SIZE,
            total,
            totalIsLowerBound,
            onPageChange: (next: number) => setOpened({ of, page: next }),
          }
        : undefined,
    isLoading: shown.isLoading,
    isError: shown.isError,
    error: shown.error,
    refetch: shown.refetch,
  }
}

/** A one-row read of the fixtures, for its total. */
export function useFixtureCount(collection: CollectionKey, enabled: boolean, filter?: Record<string, string>) {
  const counted = usePagedCollection(collection, filter ? { pageSize: 1, filter } : { pageSize: 1 }, { enabled })
  const page = counted.data?.page
  return page ? `${formatCount(page.total)}${page.totalIsLowerBound ? '+' : ''}` : null
}

/** «25 of 3,104 shown». */
export function ShownCount({ shown, total, totalIsLowerBound }: { shown: number; total: number; totalIsLowerBound: boolean }) {
  const { t } = usePreferences()
  return (
    <span className="text-[13px] text-muted">
      <span dir="ltr" className="font-mono">{formatCount(shown)}</span> {t('of')}{' '}
      <span dir="ltr" className="font-mono">{`${formatCount(total)}${totalIsLowerBound ? '+' : ''}`}</span> {t('shown')}
    </span>
  )
}

/** A visit as these lists say it: today, yesterday, or the date on the
 *  workshop's own calendar. */
export function useVisitDay(): (at: string | null) => string | null {
  const { t, language } = usePreferences()
  const timeZone = useWorkshopTimeZone()
  return (at) => {
    const day = workshopDay(at, timeZone)
    if (!day) return null
    if (day === workshopToday(timeZone)) return t('Today')
    if (day === workshopToday(timeZone, new Date(Date.now() - 86_400_000))) return t('Yesterday')
    return formatDate(day, language)
  }
}
