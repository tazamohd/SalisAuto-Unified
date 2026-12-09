/** The data half of a server-searched picker (DEF-008).
 *
 *  A picker over "the customers" cannot hold the customers: the API pages every
 *  list, at most `MAX_PAGE_SIZE` rows at a time, so a picker built on one list
 *  read — even the newest 200 — cannot reach the 201st. This hook asks the
 *  server instead: the typed term goes out as `q` (debounced, so a word is one
 *  request rather than one per keystroke) and the server searches every row.
 *
 *  With no term it offers the newest few records, which is what a picker opened
 *  without typing is most likely to want (the customer registered a minute ago
 *  at the counter). Previous results stay on screen while the next ones load. */
import { useMemo } from 'react'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import type { CollectionKey, Query } from './repository'
import { useCollection } from './useCollection'

export interface ServerSearchOptions {
  /** How many matches to offer. A picker is not a registry; a short list that
   *  invites a longer term beats a long one to scroll. */
  limit?: number
  debounceMs?: number
  /** Hold the read until the picker is on screen (a closed modal asks nothing). */
  enabled?: boolean
  /** Narrow the search server-side (`filter[field]=value`) — the job-card
   *  picker lists one customer's vehicles this way. Pass a memoized object:
   *  the query is rebuilt whenever this reference changes. */
  filter?: Query['filter']
}

export const SERVER_SEARCH_LIMIT = 20

export function useServerSearch<K extends CollectionKey>(
  key: K,
  term: string,
  options: ServerSearchOptions = {},
) {
  const needle = useDebouncedValue(term.trim(), options.debounceMs ?? 250)
  const limit = options.limit ?? SERVER_SEARCH_LIMIT
  const filter = options.filter
  const query = useMemo<Query>(
    () => ({
      pageSize: limit,
      sort: 'createdAt:desc',
      ...(filter ? { filter } : {}),
      ...(needle ? { q: needle } : {}),
    }),
    [limit, needle, filter],
  )
  const result = useCollection(key, query, { keepPrevious: true, enabled: options.enabled ?? true })
  return {
    rows: result.data ?? [],
    /** True while the settled term's answer is still on its way — including
     *  the debounce, so "Searching…" shows from the first keystroke. */
    searching: result.isFetching || needle !== term.trim(),
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  }
}
