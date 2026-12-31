/** TanStack Query bindings for the repository seam.
 *
 *  Persistence logic lives here and nowhere else — a visual component should
 *  never know about cache keys, rollback or version conflicts. Update, delete
 *  and bulk follow the shape required by the optimistic-update rule: apply,
 *  then on success reconcile, on failure roll back **and** surface the error,
 *  then invalidate. Create has no complete row to apply until the server
 *  answers, so it adds the row then (see `useCreate`). The UI is never left
 *  showing a state the server rejected.
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseMutationResult,
} from '@tanstack/react-query'
import { BULK_MAX_IDS } from '@contract'
import {
  repository,
  RepositoryError,
  type Collection,
  type CollectionKey,
  type MutationOptions,
  type PageMeta,
  type Paged,
  type Query,
  type Repository,
} from './repository'

/** The largest `pageSize` the API will accept.
 *
 *  `packages/contract/src/envelope.ts` is the authority: `listQuery` caps
 *  `pageSize` at 200, and a larger value is refused outright with
 *  `bad_request` — not clamped. Four screens asked for 500, so against a live
 *  API every invoice reported "No line items" and "No payments yet" beside a
 *  subtotal the server had computed correctly, and after a payment the screen
 *  warned that its own payments did not add up. A request the server rejects
 *  looks exactly like a collection that is empty.
 *
 *  Transcribed rather than imported, because the app deliberately does not
 *  depend on `@salis/contract` (see `screens/finance/money.ts` for the same
 *  decision). `tests/unit/page-size-parity.test.ts` imports the contract
 *  schema and asserts the two agree, so this copy cannot drift silently.
 *  **If that parity test is deleted, this constant goes with it.**
 *
 *  It is a ceiling, not a promise: a collection with more rows than this is
 *  truncated, so it suits a bounded child list (an invoice's lines) and not an
 *  unbounded one. */
export const MAX_PAGE_SIZE = 200

/** The row type a collection yields. */
export type RowOf<K extends CollectionKey> =
  Repository[K] extends Collection<infer TRow> ? TRow : never

type WritableRow<K extends CollectionKey> = RowOf<K> & {
  _id?: string
  _version?: number
}

/** Cache keys. A list is `[key]` or `[key, query]`, a single row is
 *  `[key, 'entity', id]` — all under the `[key]` prefix, so invalidating a
 *  collection reaches every view of it. */
export const queryKeys = {
  list: (key: CollectionKey, query?: Query) =>
    query && Object.keys(query).length > 0 ? ([key, query] as const) : ([key] as const),
  entity: (key: CollectionKey, id: string) => [key, 'entity', id] as const,
  all: (key: CollectionKey) => [key] as const,
}

/** Options for the list hooks. Both are optional, so every two-argument call
 *  site is unchanged.
 *
 *  - `enabled`: hold the read until its input exists (a panel keyed on a
 *    record's name waits for the record).
 *  - `keepPrevious`: keep showing the previous page while the next page or
 *    search result loads, instead of flashing a loading state — the paged
 *    list pattern (`StaffDirectory`, `Customers`). */
export interface ListOptions {
  enabled?: boolean
  keepPrevious?: boolean
}

/** Reads **page 1** of a collection through the repository seam.
 *
 *  `const { data: jobs = [] } = useCollection('jobs')`
 *
 *  Returns the rows, not the pagination envelope, because that is what every
 *  call site wants and what they were written against. `usePagedCollection`
 *  exposes the envelope for a screen that paginates.
 *
 *  **This is one page of a paged API, not the collection.** With no
 *  `pageSize` the server sends its default of 25 rows (the demo fixture sends
 *  everything, which is why the difference never shows without a live API).
 *  So it must never be used to resolve a route parameter: a record past row 25
 *  is simply absent, and a detail screen that `.find()`s its id in these rows
 *  answers "not found" after a reload (DEF-002). Resolve a record with
 *  `useRecord` / `useEntity`, and search with the `q` parameter so the server
 *  searches every row. */
export function useCollection<K extends CollectionKey>(key: K, query?: Query, opts?: ListOptions) {
  const retry = useRetryRule()
  return useQuery<Paged<RowOf<K>>, RepositoryError, readonly RowOf<K>[]>({
    queryKey: queryKeys.list(key, query),
    queryFn: () =>
      (repository[key] as Collection<RowOf<K>>).list(query) as Promise<Paged<RowOf<K>>>,
    select: (paged) => paged.rows,
    enabled: opts?.enabled ?? true,
    retry,
    ...(opts?.keepPrevious ? { placeholderData: keepPreviousData } : {}),
  })
}

/** The same read, keeping the `{ rows, page }` envelope. */
export function usePagedCollection<K extends CollectionKey>(key: K, query?: Query, opts?: ListOptions) {
  const retry = useRetryRule()
  return useQuery<Paged<RowOf<K>>, RepositoryError>({
    queryKey: queryKeys.list(key, query),
    queryFn: () =>
      (repository[key] as Collection<RowOf<K>>).list(query) as Promise<Paged<RowOf<K>>>,
    enabled: opts?.enabled ?? true,
    retry,
    ...(opts?.keepPrevious ? { placeholderData: keepPreviousData } : {}),
  })
}

/** Every row of a collection, for the few screens that compute over the whole
 *  set rather than show a page — the chart of accounts rolls each group's
 *  balance up from every account beneath it, and a total made from page 1
 *  alone would be wrong without looking wrong. Reads pages of `MAX_PAGE_SIZE`
 *  one after another until a page comes back short. It does not trust the
 *  envelope's `totalPages`: the server stops counting at its count ceiling
 *  and marks the total `totalIsLowerBound`, so a collection past the ceiling
 *  would end early. `maxPages` stops a runaway collection holding the screen
 *  open. The cache key stays under `[key]`, so invalidating the collection
 *  reaches it. */
export function useWholeCollection<K extends CollectionKey>(
  key: K,
  query?: Query,
  opts?: ListOptions & { maxPages?: number },
) {
  const base: Query = { ...(query ?? {}), pageSize: MAX_PAGE_SIZE }
  const maxPages = opts?.maxPages ?? 50
  const retry = useRetryRule()
  return useQuery<readonly RowOf<K>[], RepositoryError>({
    queryKey: [key, base, 'whole'] as const,
    queryFn: async () => {
      const collection = repository[key] as Collection<RowOf<K>>
      const rows: RowOf<K>[] = []
      for (let page = 1; page <= maxPages; page += 1) {
        const next = (await collection.list({ ...base, page })) as Paged<RowOf<K>>
        rows.push(...next.rows)
        if (next.rows.length < MAX_PAGE_SIZE) break
      }
      return rows
    },
    enabled: opts?.enabled ?? true,
    retry,
  })
}

/** Errors that are the server's final answer about a record. Retrying them
 *  three times with backoff (TanStack's default, which the app client keeps)
 *  only delays a "not found" screen by seconds and sends the same refused
 *  request again. A network failure or a 5xx is still retried. */
const FINAL_ERRORS: ReadonlySet<string> = new Set([
  'not_found',
  'forbidden',
  'unauthenticated',
  'bad_request',
  'validation_failed',
])

type RetryRule = (failureCount: number, error: RepositoryError) => boolean

/** Never retries a final answer; otherwise defers to whatever the
 *  QueryClient's defaults say (3 in the app, `false` in the test harness), so
 *  a per-query rule does not quietly override the client's policy. */
function useRetryRule(): RetryRule {
  const fallback = useQueryClient().getDefaultOptions().queries?.retry
  return (failureCount, error) => {
    if (error instanceof RepositoryError && FINAL_ERRORS.has(error.code)) return false
    if (typeof fallback === 'boolean') return fallback
    if (typeof fallback === 'number') return failureCount < fallback
    if (typeof fallback === 'function') return Boolean(fallback(failureCount, error))
    return failureCount < 3
  }
}

/** One record by id — the ULID, or the business code the design shows. */
export function useEntity<K extends CollectionKey>(key: K, id: string | undefined) {
  const retry = useRetryRule()
  return useQuery<RowOf<K>, RepositoryError>({
    queryKey: queryKeys.entity(key, id ?? ''),
    queryFn: () => (repository[key] as Collection<RowOf<K>>).get(id as string),
    enabled: Boolean(id),
    retry,
  })
}

export interface RecordOptions<K extends CollectionKey> {
  /** The field a link may name the record by instead of its id — a
   *  customer's `name`, a vehicle's `plate`. Used only when the id lookup
   *  answers `not_found`: several collections (customers, vehicles, leads,
   *  fleets) have no business-code column on the server, the demo fixtures
   *  carry no id at all, and the design links by `?name=` / `?plate=`. */
  naturalKey?: (row: RowOf<K>) => string | undefined
  /** False on a screen that acts on the record: with no `ref` it then reads
   *  nothing, rather than the first record on file, which nobody chose
   *  (API-043). Default true. */
  orFirst?: boolean
}

export interface RecordResult<TRow> {
  data: TRow | undefined
  isLoading: boolean
  isError: boolean
  error: RepositoryError | null
  refetch: () => void
}

/** The record a detail screen's route parameter names — fetched, never
 *  searched for in a page of a list (DEF-002).
 *
 *  1. `ref` goes to `GET /:collection/:ref`, which the server resolves by
 *     ULID or business code.
 *  2. If the server says `not_found` (or `bad_request`: the ref is not a
 *     shape it accepts) and the caller gave a `naturalKey`, the server is
 *     searched with `q = ref` at the page-size ceiling and the exact match on
 *     the natural key is taken. This keeps `?name=` / `?plate=` links working
 *     on every row, not only the first 25.
 *  3. With no `ref` at all, the first row of page 1 — the design's own
 *     "no id, show the first record" behaviour. That read shares its cache
 *     with `useCollection(key)`. With `orFirst: false` there is no such read
 *     and no record.
 *
 *  A miss with no natural key is not an error: `data` is undefined and
 *  `isError` false, so the screen shows its own "not found" state rather than
 *  "couldn't load". Every cache key used here sits under `[key]`, so the
 *  mutation hooks' `invalidateQueries(queryKeys.all(key))` refetches it. */
export function useRecord<K extends CollectionKey>(
  key: K,
  ref: string | null | undefined,
  opts?: RecordOptions<K>,
): RecordResult<RowOf<K>> {
  const retry = useRetryRule()
  const collection = repository[key] as Collection<RowOf<K>>
  const id = ref || undefined
  const naturalKey = opts?.naturalKey
  const orFirst = opts?.orFirst ?? true

  const byId = useQuery<RowOf<K>, RepositoryError>({
    queryKey: queryKeys.entity(key, id ?? ''),
    queryFn: () => collection.get(id as string),
    enabled: Boolean(id),
    retry,
  })
  const missed = byId.error?.code === 'not_found' || byId.error?.code === 'bad_request'

  const byNameQuery: Query = { q: id ?? '', pageSize: MAX_PAGE_SIZE }
  const byName = useQuery<Paged<RowOf<K>>, RepositoryError, RowOf<K> | undefined>({
    queryKey: queryKeys.list(key, byNameQuery),
    queryFn: () => collection.list(byNameQuery) as Promise<Paged<RowOf<K>>>,
    enabled: Boolean(id && naturalKey && missed),
    select: (paged) => paged.rows.find((row) => naturalKey?.(row) === id),
    retry,
  })

  const first = useQuery<Paged<RowOf<K>>, RepositoryError, RowOf<K> | undefined>({
    queryKey: queryKeys.list(key),
    queryFn: () => collection.list(undefined) as Promise<Paged<RowOf<K>>>,
    enabled: !id && orFirst,
    select: (paged) => paged.rows[0],
  })

  /* A read that is switched off still hands back what another screen left in
     the cache, so nothing of `first` may be passed on here. */
  if (!id && !orFirst) {
    return { data: undefined, isLoading: false, isError: false, error: null, refetch: () => undefined }
  }
  if (!id) {
    return {
      data: first.data,
      isLoading: first.isLoading,
      isError: first.isError,
      error: first.error,
      refetch: () => void first.refetch(),
    }
  }
  if (byId.data !== undefined) {
    return { data: byId.data, isLoading: false, isError: false, error: null, refetch: () => void byId.refetch() }
  }
  if (missed && naturalKey) {
    return {
      data: byName.data,
      isLoading: byName.isPending,
      isError: byName.isError,
      error: byName.error,
      refetch: () => {
        void byId.refetch()
        void byName.refetch()
      },
    }
  }
  if (missed) {
    return { data: undefined, isLoading: false, isError: false, error: null, refetch: () => void byId.refetch() }
  }
  return {
    data: undefined,
    isLoading: byId.isLoading,
    isError: byId.isError,
    error: byId.error,
    refetch: () => void byId.refetch(),
  }
}

/** Every cached list for a collection, captured before an optimistic write so
 *  a rejection can put all of them back exactly as they were. */
type ListSnapshot<K extends CollectionKey> = [readonly unknown[], Paged<RowOf<K>> | undefined][]

function snapshotLists<K extends CollectionKey>(
  client: QueryClient,
  key: K,
): ListSnapshot<K> {
  return client
    .getQueriesData<Paged<RowOf<K>>>({ queryKey: queryKeys.all(key) })
    .map(([queryKey, data]) => [queryKey, data])
}

function restoreLists<K extends CollectionKey>(client: QueryClient, snapshot: ListSnapshot<K>) {
  for (const [queryKey, data] of snapshot) {
    client.setQueryData(queryKey, data)
  }
}

/** `pageDelta` is the change to each list's total: one number for every list,
 *  or a function of the rows when it depends on what the list already holds. */
function patchLists<K extends CollectionKey>(
  client: QueryClient,
  key: K,
  apply: (rows: readonly RowOf<K>[]) => readonly RowOf<K>[],
  pageDelta: number | ((rows: readonly RowOf<K>[]) => number) = 0,
) {
  for (const [queryKey, data] of client.getQueriesData<Paged<RowOf<K>>>({
    queryKey: queryKeys.all(key),
  })) {
    if (!data || !Array.isArray(data.rows)) continue
    const delta = typeof pageDelta === 'function' ? pageDelta(data.rows) : pageDelta
    const page: PageMeta = {
      ...data.page,
      total: Math.max(0, data.page.total + delta),
    }
    client.setQueryData(queryKey, { rows: apply(data.rows), page })
  }
}

/** Applies a patch to a row without assuming the row is a plain object — the
 *  `services` collection is a tuple, and spreading one would silently produce
 *  an object that no longer renders. */
function merge<TRow>(row: TRow, patch: Partial<TRow>): TRow {
  if (Array.isArray(row)) return row
  return { ...(row as object), ...(patch as object) } as TRow
}

function identify(row: unknown): string | undefined {
  const candidate = row as { _id?: string; id?: string } | null
  return candidate?._id ?? (typeof candidate?.id === 'string' ? candidate.id : undefined)
}

export interface MutationContext<K extends CollectionKey> {
  snapshot: ListSnapshot<K>
}

export interface UseCreateInput<K extends CollectionKey> {
  input: Partial<RowOf<K>>
  options?: MutationOptions
}

/** Creates a row and adds it to every cached list once the server answers.
 *
 *  Unlike update and delete, nothing is shown before the answer. All this
 *  build holds until then is the form's input, and that is not a row: it has
 *  no id, no code, no status and no totals, because the server sets them. It
 *  used to be put in the lists while the save was in flight, and every screen
 *  that reads such a field from its rows crashed on it (the bookings list and
 *  the payroll runs on `status`, the leads board on `value`). The form that
 *  sent the create shows that it is saving; a refused create has nothing to
 *  roll back. */
export function useCreate<K extends CollectionKey>(
  key: K,
): UseMutationResult<RowOf<K>, RepositoryError, UseCreateInput<K>> {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ input, options }: UseCreateInput<K>) =>
      (repository[key] as Collection<RowOf<K>>).create(input, options),

    onSuccess(created) {
      const id = identify(created)
      /* A list re-read while the save was in flight can hold the row already. */
      const holds = (rows: readonly RowOf<K>[]) => id !== undefined && rows.some((row) => identify(row) === id)
      patchLists<K>(
        client,
        key,
        (rows) => (holds(rows) ? rows.map((row) => (identify(row) === id ? created : row)) : [...rows, created]),
        (rows) => (holds(rows) ? 0 : 1),
      )
      if (id) client.setQueryData(queryKeys.entity(key, id), created)
    },

    onSettled() {
      /* The server is the authority on order, filters, totals and counts, so
       * the lists are always replaced by a real read. */
      void client.invalidateQueries({ queryKey: queryKeys.all(key) })
    },
  })
}

export interface UseUpdateInput<K extends CollectionKey> {
  id: string
  patch: Partial<RowOf<K>>
  options?: MutationOptions
}

/** Updates a row optimistically.
 *
 *  If the caller does not pass a version, the version of the cached row is
 *  claimed — so two people editing the same record still produce a 409 for the
 *  second rather than a silent overwrite. */
export function useUpdate<K extends CollectionKey>(
  key: K,
): UseMutationResult<RowOf<K>, RepositoryError, UseUpdateInput<K>, MutationContext<K>> {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch, options }: UseUpdateInput<K>) => {
      const cached = findCached<K>(client, key, id)
      const version = options?.version ?? (cached as WritableRow<K> | undefined)?._version
      return (repository[key] as Collection<RowOf<K>>).update(id, patch, {
        ...options,
        ...(version === undefined ? {} : { version }),
      })
    },

    async onMutate({ id, patch }) {
      await client.cancelQueries({ queryKey: queryKeys.all(key) })
      const snapshot = snapshotLists<K>(client, key)
      patchLists<K>(client, key, (rows) =>
        rows.map((row) => (identify(row) === id ? merge(row, patch) : row)),
      )
      const cached = client.getQueryData<RowOf<K>>(queryKeys.entity(key, id))
      if (cached) client.setQueryData(queryKeys.entity(key, id), merge(cached, patch))
      return { snapshot }
    },

    onError(_error, variables, context) {
      if (context) restoreLists<K>(client, context.snapshot)
      void client.invalidateQueries({ queryKey: queryKeys.entity(key, variables.id) })
    },

    onSuccess(updated, variables) {
      patchLists<K>(client, key, (rows) =>
        rows.map((row) => (identify(row) === variables.id ? updated : row)),
      )
      client.setQueryData(queryKeys.entity(key, variables.id), updated)
    },

    onSettled() {
      void client.invalidateQueries({ queryKey: queryKeys.all(key) })
    },
  })
}

export interface UseDeleteInput {
  id: string
}

export function useDelete<K extends CollectionKey>(
  key: K,
): UseMutationResult<void, RepositoryError, UseDeleteInput, MutationContext<K>> {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: UseDeleteInput) => (repository[key] as Collection<RowOf<K>>).delete(id),

    async onMutate({ id }) {
      await client.cancelQueries({ queryKey: queryKeys.all(key) })
      const snapshot = snapshotLists<K>(client, key)
      patchLists<K>(client, key, (rows) => rows.filter((row) => identify(row) !== id), -1)
      return { snapshot }
    },

    onError(_error, _variables, context) {
      if (context) restoreLists<K>(client, context.snapshot)
    },

    onSuccess(_result, variables) {
      client.removeQueries({ queryKey: queryKeys.entity(key, variables.id) })
    },

    onSettled() {
      void client.invalidateQueries({ queryKey: queryKeys.all(key) })
    },
  })
}

export type BulkAction<K extends CollectionKey> =
  | { kind: 'update'; ids: readonly string[]; patch: Partial<RowOf<K>> }
  | { kind: 'delete'; ids: readonly string[] }

/** Bulk update and bulk delete over a selection.
 *
 *  Both are optimistic and both roll back as one: a partial rollback would
 *  leave the table showing some rows changed and some not, which is worse than
 *  either outcome.
 *
 *  The API takes at most `BULK_MAX_IDS` ids a request, so a larger selection
 *  goes as consecutive batches and succeeds only once every batch has. If one
 *  fails part-way, the rollback below restores the snapshot and the settle
 *  re-reads the server, so the batches that did land show as they are. */
export function useBulk<K extends CollectionKey>(
  key: K,
): UseMutationResult<RowOf<K>[] | void, RepositoryError, BulkAction<K>, MutationContext<K>> {
  const client = useQueryClient()
  return useMutation({
    async mutationFn(action: BulkAction<K>): Promise<RowOf<K>[] | void> {
      const collection = repository[key] as Collection<RowOf<K>>
      const batches: (readonly string[])[] = []
      for (let start = 0; start < action.ids.length; start += BULK_MAX_IDS) {
        batches.push(action.ids.slice(start, start + BULK_MAX_IDS))
      }
      if (action.kind === 'update') {
        const updated: RowOf<K>[] = []
        for (const ids of batches) updated.push(...(await collection.bulkUpdate(ids, action.patch)))
        return updated
      }
      for (const ids of batches) await collection.bulkDelete(ids)
    },

    async onMutate(action) {
      await client.cancelQueries({ queryKey: queryKeys.all(key) })
      const snapshot = snapshotLists<K>(client, key)
      const selected = new Set(action.ids)
      if (action.kind === 'update') {
        patchLists<K>(client, key, (rows) =>
          rows.map((row) => {
            const id = identify(row)
            return id && selected.has(id) ? merge(row, action.patch) : row
          }),
        )
      } else {
        patchLists<K>(
          client,
          key,
          (rows) =>
            rows.filter((row) => {
              const id = identify(row)
              return !id || !selected.has(id)
            }),
          -action.ids.length,
        )
      }
      return { snapshot }
    },

    onError(_error, _action, context) {
      if (context) restoreLists<K>(client, context.snapshot)
    },

    onSettled(_result, _error, action) {
      for (const id of action.ids) {
        void client.invalidateQueries({ queryKey: queryKeys.entity(key, id) })
      }
      void client.invalidateQueries({ queryKey: queryKeys.all(key) })
    },
  })
}

function findCached<K extends CollectionKey>(
  client: QueryClient,
  key: K,
  id: string,
): RowOf<K> | undefined {
  const single = client.getQueryData<RowOf<K>>(queryKeys.entity(key, id))
  if (single) return single
  /* A page caches its envelope; `useWholeCollection` caches the bare rows. */
  type Cached = Paged<RowOf<K>> | readonly RowOf<K>[]
  for (const [, data] of client.getQueriesData<Cached>({ queryKey: queryKeys.all(key) })) {
    const rows = Array.isArray(data) ? data : (data as Paged<RowOf<K>> | undefined)?.rows
    const found = rows?.find((row: RowOf<K>) => identify(row) === id)
    if (found) return found
  }
  return undefined
}

/** A version conflict is the one mutation failure a screen must handle rather
 *  than merely report: the user's edit is intact, but it was written against a
 *  row that has moved. */
export function isConflict(error: unknown): error is RepositoryError {
  return error instanceof RepositoryError && error.code === 'version_conflict'
}

export { RepositoryError }
export type { Query, Paged, PageMeta, MutationOptions }
