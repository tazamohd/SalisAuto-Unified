import { Route } from 'react-router'
import type { ScreenEntry } from '@/screens/registry'
import { RequireAccess } from './RequireAccess'

/** The job timer and its supervisor queue (CC-01): portal screens with no
 *  design or feature-map entry, so neither `SCREENS` nor `SPEC_SCREENS` gives
 *  them a route. Without one, the job screen's «Pause» and «Open the job
 *  timer» links fell through to the 404 — and the job-timer screen is the
 *  only place a running timer can be paused or stopped. */
const JOB_TIMER_ROUTES = [
  { name: 'Technician-Portal-Job-Timer', path: '/technician-portal-job-timer' },
  { name: 'Supervisor-Job-Timer-Approvals', path: '/supervisor-job-timer-approvals' },
] as const

/** The route elements for the job timer, gated and in the screen's own chrome
 *  (the portals barrel gives both `PortalShell`). */
export function jobTimerRouteElements(entries: Readonly<Record<string, ScreenEntry | undefined>>) {
  return JOB_TIMER_ROUTES.map(({ name, path }) => {
    const entry = entries[name]
    const Screen = entry?.component
    return (
      <Route
        key={name}
        path={path}
        element={
          <RequireAccess screen={name} shell={entry?.shell}>
            {Screen ? <Screen /> : null}
          </RequireAccess>
        }
      />
    )
  })
}
