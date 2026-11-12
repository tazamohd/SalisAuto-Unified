/** Reading a JSX element's own props out of TSX source, from a plain node
 *  script with no parser. Used by `build-registry.mjs`; pinned by
 *  `tests/unit/jsx-props.test.ts` against the shapes screens actually use.
 */

/** The top-level props on each `<Tag …>` in `src`, name → value text.
 *
 *  Walks from the tag name to the `>` that closes the opening tag, skipping
 *  anything inside `{…}` or a quoted attribute. That depth tracking is the
 *  whole point: an arrow function in a prop (`rowKey={(u) => u.id}`) or a
 *  nested element (`empty={<EmptyState … />}`) carries its own `>`, and a
 *  regex that stopped at the first one would read the wrong props, or props
 *  that belong to a child. Only names at depth 0 are the tag's own. */
export function jsxTagProps(src, tag) {
  const found = []
  for (const m of src.matchAll(new RegExp(`<${tag}\\b`, 'g'))) {
    /* name → raw value text (`{…}` contents or quoted string), or `true`
     * for a bare boolean attribute. */
    const props = new Map()
    let depth = 0
    let quote = null
    let name = ''
    let pending = null // prop whose value is being read
    let value = ''
    for (let i = m.index + m[0].length; i < src.length; i++) {
      const c = src[i]
      if (quote) {
        if (c === quote) { quote = null; if (!depth && pending) { props.set(pending, value); pending = null } }
        else if (pending) value += c
        continue
      }
      if (depth) {
        /* A comment's apostrophe is not a quote (`{/* don't *\/}`). */
        if (c === '/' && (src[i + 1] === '*' || src[i + 1] === '/')) {
          const close = src[i + 1] === '*' ? src.indexOf('*/', i + 2) + 1 : src.indexOf('\n', i)
          i = close > 0 ? close : src.length
          continue
        }
        if (c === '{') depth++
        else if (c === '}' && --depth === 0) { if (pending) { props.set(pending, value.trim()); pending = null }; continue }
        if (pending) value += c
        if (c === '"' || c === "'" || c === '`') quote = c
        continue
      }
      if (c === '{') { depth = 1; value = ''; continue }
      if (c === '"' || c === "'") { quote = c; value = ''; continue }
      if (c === '>' || (c === '/' && src[i + 1] === '>')) break
      if (/[\w-]/.test(c)) { name += c; continue }
      if (c === '=' && name) { pending = name; name = ''; continue }
      if (name) { props.set(name, true); name = '' }
    }
    if (name) props.set(name, true)
    found.push(props)
  }
  return found
}

/** Does this file hand `DataTable` a live `loading` flag?
 *
 *  `DataTable` (components/ui/DataTable.tsx) renders skeleton rows on desktop
 *  and skeleton cards on a phone while `loading` is true — the table's own
 *  loading state, shown in place of the rows it is waiting for. A screen that
 *  wires its read's pending flag into it (`UsersTeams`: `loading={loadingUsers}`)
 *  has a loading state; it simply is not spelled `<Loading` or `isLoading` in
 *  its own file, so `stateImplemented`'s string test never saw it. A literal `false` is
 *  not a loading state and is not credited. */
export const passesTableLoading = (src) =>
  jsxTagProps(src, 'DataTable').some((props) => {
    const value = props.get('loading')
    return value !== undefined && value !== 'false'
  })

/** `ScreenFrame` derives both its loading skeleton and retryable error panel
 *  from the query result passed to this prop (components/shell/ScreenFrame.tsx).
 *  A missing or explicitly null/false query does not wire either state. */
export const passesScreenFrameQuery = (src) =>
  jsxTagProps(src, 'ScreenFrame').some((props) => {
    const queryValue = props.get('query')
    return queryValue !== undefined && queryValue !== 'null' && queryValue !== 'false'
  })
