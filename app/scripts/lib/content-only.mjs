/** The CONTENT_ONLY rules, split out of `build-registry.mjs` so a test can show
 *  each one firing and not firing (`tests/unit/content-only.test.ts`).
 *
 *  CONTENT_ONLY names an auth or public screen that renders fixed content and
 *  reads no collection by design. Two things follow from that, and both live
 *  here:
 *
 *  1. The guard. The label is a claim about the source, so the source decides
 *     it: a screen whose own body — or a local helper it calls — uses
 *     `useList`, `useGet`, `useCreate`, `useCollection`, `Collection<T>` or
 *     `fetch(` reads or writes data, and can never carry CONTENT_ONLY however
 *     its surface is labelled. That keeps the ladder rule below from being
 *     self-awarded by a screen that quietly talks to the server.
 *
 *  2. The ladder rule (DECISIONS.md, 2026-11-29, pending owner approval).
 *     Loading, empty and error are states of a read. A content-only page has
 *     no read, so the data rung is satisfied by construction and the three
 *     states are 'N/A' rather than owed forever. Every other rung — content
 *     assertion, component test, desktop/tablet/mobile, Arabic, RTL, axe,
 *     success state — is unchanged. Scoped to the `auth` surface: the public
 *     marketing pages also carry CONTENT_ONLY, but widening the rule to them
 *     moves 36 screens the change was not reviewed for.
 */

/** A data call, matched on the call or the type, never on a word in prose. */
export const DATA_CALL = /\buse(?:List|Get|Create|Collection)\s*[<(]|\bCollection\s*</
export const FETCH_CALL = /(?<![\w.])fetch\s*\(/

/** Surfaces the ladder rule applies to. */
export const CONTENT_ONLY_LADDER_SURFACES = new Set(['auth'])

/** Does this source text make a data call itself? */
export const callsData = (src) => DATA_CALL.test(src) || FETCH_CALL.test(src)

/** Does `body` make a data call, directly or through a local helper it calls?
 *  `helpers` maps a file-local function name to its source; followed
 *  transitively, each helper at most once. */
export function fetchesData(body, helpers = new Map()) {
  const seen = new Set()
  const stack = [body]
  while (stack.length) {
    const src = stack.pop()
    if (callsData(src)) return true
    for (const [name, helperSrc] of helpers) {
      if (seen.has(name)) continue
      if (new RegExp(`\\b${name}\\s*\\(|<${name}\\b`).test(src)) {
        seen.add(name)
        stack.push(helperSrc)
      }
    }
  }
  return false
}

/** May this entry carry CONTENT_ONLY? Its surface (or named exemption) says it
 *  is a content surface, and its source makes no data call. */
export const mayCarryContentOnly = ({ contentSurface, fetches }) => Boolean(contentSurface) && !fetches

/** Does the ladder rule apply to this entry? */
export const contentOnlyLadder = (e) =>
  Array.isArray(e.flags) && e.flags.includes('CONTENT_ONLY') && CONTENT_ONLY_LADDER_SURFACES.has(e.surface)

/** The load states a content-only entry records: an owed state becomes 'N/A';
 *  one the screen genuinely renders stays 'DONE'. */
export const contentOnlyLoadState = (state) => (state === 'MISSING' ? 'N/A' : state)
