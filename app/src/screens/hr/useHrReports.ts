import { useQuery } from '@tanstack/react-query'
import { hrReports, type TimesheetSummary } from '@/data/repository'

/** The server-computed staff-productivity totals (§A10), read through TanStack
 *  Query — the same shape `useFinanceReports` and `useCrmReports` use.
 *
 *  No fixture fallback: `hrReports` is null on a build with no API, so the hook
 *  stays disabled and the caller shows the honest note. Hours per employee
 *  across every entry is a cross-record sum the server owns; the client
 *  displays what this returns and never adds up the page of timesheets it
 *  happens to hold. */
export function useTimesheetSummary() {
  return useQuery<TimesheetSummary>({
    queryKey: ['hr-report', 'timesheet-summary'],
    queryFn: () => hrReports!.timesheetSummary(),
    enabled: hrReports !== null,
  })
}
