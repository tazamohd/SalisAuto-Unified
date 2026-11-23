import { Navigate, Route } from 'react-router'
import redirectTable from '../../route-redirects.json'

/** Duplicate-concept routes that hand off to their canonical screen. The table
 *  is shared with the smoke runner and the redirect spec
 *  (`e2e/redirects.spec.ts`), so all three read one list. */
const REDIRECTS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(redirectTable as Record<string, string>).filter(([from]) => from.startsWith('/')),
)

/** The `<Route>` that sends `route` on to its canonical screen, or null when it
 *  has none. `replace`, so Back never lands on the loser. */
export function redirectRoute(key: string, route: string) {
  const to = REDIRECTS[route]
  return to ? <Route key={key} path={route} element={<Navigate to={to} replace />} /> : null
}
