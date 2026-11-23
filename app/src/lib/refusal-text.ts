import { RepositoryError, type RepositoryErrorCode } from '@/data/repository/types'

/** What a screen says when a read or a write is refused, in the reader's
 *  language.
 *
 *  `RepositoryError.message` is the server's English sentence, so passing it
 *  straight to an ErrorState or a toast shows English to an Arabic reader.
 *  When the server sent the reason in both languages (`messages`), that is
 *  used. Otherwise the error's code picks a catalogue key, and anything
 *  unrecognised falls back to a generic key. The server's own sentence never
 *  reaches the screen untranslated. */
const KEY_BY_CODE: Partial<Record<RepositoryErrorCode, string>> = {
  network: 'The server could not be reached.',
  unauthenticated: 'Your session has ended. Sign in again.',
  forbidden: 'Your role cannot change this. Ask the workshop owner.',
  not_found: 'This record could not be found. It may have been removed.',
  version_conflict: 'This was changed somewhere else. Reload the page and try again.',
  conflict: 'This was changed somewhere else. Reload the page and try again.',
  validation_failed: 'The server refused one of the values. Check them and try again.',
  bad_request: 'The server refused one of the values. Check them and try again.',
  rule_violated: 'The server refused this because of a workshop rule.',
  approval_required: 'This needs an approval before it can go ahead.',
  rate_limited: 'Too many attempts. Wait a minute and try again.',
  external_dependency_unavailable: 'The server needs a provider that is not configured for this.',
}

/** The HTTP status decides when the code is one this client does not map —
 *  a server can grow a new code faster than this file learns it, and the
 *  status still says which family the refusal belongs to. Reuses the exact
 *  sentences of `KEY_BY_CODE` so the Arabic catalogue needs each only once. */
const KEY_BY_STATUS: Record<number, string> = {
  401: 'Your session has ended. Sign in again.',
  403: 'Your role cannot change this. Ask the workshop owner.',
  404: 'This record could not be found. It may have been removed.',
  409: 'This was changed somewhere else. Reload the page and try again.',
  422: 'The server refused one of the values. Check them and try again.',
  429: 'Too many attempts. Wait a minute and try again.',
}

const SERVER_FAULT = 'The server hit a problem. Try again in a moment.'

export const REFUSAL_FALLBACK = 'Something went wrong. Please try again.'

export function refusalText(cause: unknown, t: (source: string) => string, rtl: boolean): string {
  if (cause instanceof RepositoryError) {
    const both = cause.messages
    if (both) return rtl ? both.ar : both.en
    return t(KEY_BY_CODE[cause.code] ?? REFUSAL_FALLBACK)
  }
  return t(REFUSAL_FALLBACK)
}

/** The codes whose server sentence is worth showing beside the generic line.
 *
 *  A refused business rule (422), a conflict (409), a segregation-of-duties
 *  403 — for these the server's `message` names *which* rule refused
 *  ("you performed the repair on this job card, so you may not also pass its
 *  quality check"), and hiding it behind "the server refused this" is a
 *  downgrade (same reasoning as `transitionFailureMessage` in
 *  screens/workshop/api.ts). Excluded: `network` and 5xx `internal`, whose
 *  messages carry nothing a user can act on; `unauthenticated` and
 *  `not_found`, whose generic lines already say everything the server knows. */
const DETAIL_WORTH_SHOWING = new Set<RepositoryErrorCode>([
  'bad_request',
  'validation_failed',
  'forbidden',
  'conflict',
  'version_conflict',
  'idempotency_conflict',
  'rule_violated',
  'approval_required',
  'plan_limit_exceeded',
  'feature_not_enabled',
  'rate_limited',
  'unsupported',
])

/** The sentence `http.ts` synthesises when the server sent no envelope — it
 *  repeats the status and nothing else, so it never earns a second line. */
const SYNTHESISED = /^Request failed with status \d+\.$/

export interface RefusalToastContent {
  title: string
  description?: string
}

/** What a toast says about a refusal nobody translated for a specific screen.
 *
 *  Resolution order (H2, live-platform audit 22–23 Nov):
 *  1. the server's own bilingual `messages` — the only party that knows which
 *     rule refused, already in both languages;
 *  2. the catalogue line for the error's `code`;
 *  3. the catalogue line for the HTTP status, when the code is one this
 *     client does not map;
 *  4. a 5xx/unknown fallback.
 *  When the code is in `DETAIL_WORTH_SHOWING` and the server wrote a real
 *  sentence (not the synthesised status line), that sentence rides along as
 *  the description under the translated title. */
export function refusalToastContent(
  cause: unknown,
  t: (source: string) => string,
  rtl: boolean,
): RefusalToastContent {
  if (!(cause instanceof RepositoryError)) return { title: t(REFUSAL_FALLBACK) }
  if (cause.messages) return { title: rtl ? cause.messages.ar : cause.messages.en }

  const key =
    KEY_BY_CODE[cause.code] ??
    (cause.status !== undefined ? KEY_BY_STATUS[cause.status] : undefined) ??
    (cause.status !== undefined && cause.status >= 500 ? SERVER_FAULT : REFUSAL_FALLBACK)

  const detail =
    DETAIL_WORTH_SHOWING.has(cause.code) && cause.message && !SYNTHESISED.test(cause.message)
      ? cause.message
      : undefined

  return detail ? { title: t(key), description: detail } : { title: t(key) }
}
