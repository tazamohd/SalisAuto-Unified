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

export const REFUSAL_FALLBACK = 'Something went wrong. Please try again.'

/** The server's reason in the reader's language when it sent both halves, else
 *  `undefined` so the caller keeps its own wording. */
export function bilingualReason(cause: unknown, rtl: boolean): string | undefined {
  if (!(cause instanceof RepositoryError) || !cause.messages) return undefined
  return rtl ? cause.messages.ar : cause.messages.en
}

export function refusalText(cause: unknown, t: (source: string) => string, rtl: boolean): string {
  if (cause instanceof RepositoryError) {
    const reason = bilingualReason(cause, rtl)
    if (reason) return reason
    return t(KEY_BY_CODE[cause.code] ?? REFUSAL_FALLBACK)
  }
  return t(REFUSAL_FALLBACK)
}
