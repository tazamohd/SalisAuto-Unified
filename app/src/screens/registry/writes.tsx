import { Icon } from '@/components/ui/Icon'
import { ServerValidationError } from '@/components/ui/Form'
import { isLive } from '@/data/repository'
import { RepositoryError } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The three things every write on a registry screen has to get right, in one
 *  place so the customer and vehicle forms cannot get them right differently. */

/** The ULID a mutation addresses a row by.
 *
 *  `RowOf<K>` is derived from the fixture tables in `data/generated`, which
 *  carry the columns the design bundle drew and not the entity metadata the API
 *  adds, so `_id` is not on the type even though every row the API returns has
 *  one. `useCollection`'s own `identify` does the same widening for the same
 *  reason. */
export function rowId(row: unknown): string | undefined {
  const candidate = row as { _id?: string; id?: string } | null | undefined
  if (typeof candidate?._id === 'string') return candidate._id
  return typeof candidate?.id === 'string' ? candidate.id : undefined
}

/** A validated form body, as the mutation hooks want it.
 *
 *  Same gap in the other direction: the body carries columns the API accepts
 *  (`email`, `mileageKm`, `customerId`) that the fixture-derived row type does
 *  not name. The cast is deliberate and narrow — the *shape* is guaranteed by
 *  the contract schema the values were just parsed through, which is a stronger
 *  guarantee than the row type would have given. */
export function asPatch<TRow>(values: object): Partial<TRow> {
  return values as unknown as Partial<TRow>
}

/** Turns a rejection the server attributed to a field into the error the form
 *  system puts on that field. Returns `undefined` when there is no field to
 *  attach it to, so the caller can raise it at form level instead.
 *
 *  The API sends `error.field` for anything its Zod guard refuses, and — since
 *  the audit H4/B1 fix — for a duplicate phone, plate or SKU, which arrives as
 *  a 409 with both languages of "this phone already exists" on the control
 *  that caused it. `rtl` picks the session's language; when the caller does
 *  not pass it (most call sites predate the parameter), the document's own
 *  direction answers the same question (audit M1 — a bilingual refusal showed
 *  its English half in an Arabic session). A refusal with no bilingual pair
 *  stays the server's English sentence here; `Field` runs it through
 *  `fieldErrorText`, which localizes the known generated shapes at render. */
export function serverFieldError(cause: unknown, rtl?: boolean): ServerValidationError | undefined {
  if (!(cause instanceof RepositoryError) || !cause.field) return undefined
  // `a.b` paths come from nested bodies; the form addresses top-level controls.
  const field = cause.field.split('.')[0]
  const arabic =
    rtl ?? (typeof document !== 'undefined' && document.documentElement.dir === 'rtl')
  const message = cause.messages ? (arabic ? cause.messages.ar : cause.messages.en) : cause.message
  return new ServerValidationError({ [field]: message })
}

/** A column the server derives and a freshly-created row does not carry yet.
 *
 *  `useCreate` shows the submitted values immediately and replaces them with
 *  the server's answer a moment later, so between those two frames a customer
 *  has a name and a phone but no lifetime spend, no vehicle count and no last
 *  visit. Reading one of those straight through crashed the table on the first
 *  render after a save. An em dash is what the record actually knows. */
export const UNKNOWN = '—'

export function derived(value: string | number | undefined | null): string {
  return value === undefined || value === null || value === '' ? UNKNOWN : String(value)
}

/** The demo-build refusal a save path raises before an implementation detail
 *  can surface (SAL-05): a seeded demo row has no id, and "this record has no
 *  id" is our vocabulary, not the user's — the honest answer is that the demo
 *  build cannot save at all. A no-op when the API is configured, so live saves
 *  fall through to the id guard and the server behind it. */
export function refuseDemoWrite(t: (source: string) => string): void {
  if (isLive) return
  throw new Error(t("This build shows demo data. Saving needs the workshop's server, which this build is not connected to."))
}

/** A `RepositoryError`'s message in the session's language: the bilingual
 *  `messages` pair when the thrower supplied one (the fixture repository's
 *  refusals do), else the message through `t` — known copy translates, and
 *  server-authored text passes through unchanged. `undefined` for anything
 *  that is not a `RepositoryError`, so a caller keeps its existing fallback. */
export function repositoryMessage(
  cause: unknown,
  t: (source: string) => string,
  rtl: boolean,
): string | undefined {
  if (!(cause instanceof RepositoryError)) return undefined
  if (cause.messages) return rtl ? cause.messages.ar : cause.messages.en
  return t(cause.message)
}

/** Says so when this build has no API behind it.
 *
 *  `VITE_API_URL` unset means the fixture repository, which refuses writes by
 *  design rather than mutating an array and reporting a success the next reload
 *  would contradict. Telling the user before they fill the form in beats
 *  letting them find out on submit. */
export function NoWritesNotice() {
  const { t } = usePreferences()
  if (isLive) return null
  return (
    <p className="flex items-start gap-2 rounded border border-border bg-inset px-3 py-2 text-[13px] text-body">
      <Icon name="Info" size={15} className="mt-0.5 flex-shrink-0 text-muted" />
      {t("This build shows demo data. Saving needs the workshop's server, which this build is not connected to.")}
    </p>
  )
}
