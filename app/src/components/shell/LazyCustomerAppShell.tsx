import { Suspense, lazy, type ReactNode } from 'react'
import { RouteLoader } from './RouteLoader'

/** The customer app's chrome loads with the customer app, not with the entry
 *  chunk: no other role ever draws it. */
const CustomerAppShellChunk = lazy(() =>
  import('./CustomerAppShell').then((m) => ({ default: m.CustomerAppShell })),
)

export function CustomerAppShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<RouteLoader />}>
      <CustomerAppShellChunk>{children}</CustomerAppShellChunk>
    </Suspense>
  )
}
