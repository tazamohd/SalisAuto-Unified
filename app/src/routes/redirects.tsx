import { Navigate, Route } from 'react-router'
import redirectTable from '../../route-redirects.json'

/** The duplicate-concept routes and the canonical screen each hands off to.
 *
 *  `app/route-redirects.json` is the one list: the registry generator, the
 *  smoke runner and `e2e/redirects.spec.ts` read the same file, so none of
 *  them can disagree with the router. Its `$comment` key is not a route. */
export const ROUTE_REDIRECTS: ReadonlyMap<string, string> = new Map(
  Object.entries(redirectTable).filter(([from]) => from.startsWith('/')),
)

/** Where `route` hands off to, or undefined when it renders its own screen. */
export function canonicalRouteOf(route: string): string | undefined {
  return ROUTE_REDIRECTS.get(route)
}

/** One `<Route>` per retired address. `replace`, so Back never lands on it.
 *  No guard here: the canonical route runs its own `RequireAccess`. */
export function redirectRouteElements() {
  return [...ROUTE_REDIRECTS].map(([from, to]) => (
    <Route key={from} path={from} element={<Navigate to={to} replace />} />
  ))
}
