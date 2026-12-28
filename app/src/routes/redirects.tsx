import { Navigate, Route, useLocation } from 'react-router'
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

/** The old address opened with its own query string: `?id=JC-1` lands on the
 *  canonical screen with the same `?id=JC-1`, never on a bare list. */
function RedirectTo({ to }: { to: string }) {
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname: to, search, hash }} replace />
}

/** One `<Route>` per retired address. `replace`, so Back never lands on it.
 *  No guard here: the canonical route runs its own `RequireAccess`. */
export function redirectRouteElements() {
  return [...ROUTE_REDIRECTS].map(([from, to]) => (
    <Route key={from} path={from} element={<RedirectTo to={to} />} />
  ))
}
