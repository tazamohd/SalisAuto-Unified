/** The average open job cards per technician, for the technician directory and
 *  the operational report (LIVE-D07). One function, so the two screens cannot
 *  show different averages of the same people.
 *
 *  A technician whose cards the reader may not see (`jobs` null) is left out of
 *  the average rather than counted as idle. */
export function averageOpenJobs(technicians: readonly { jobs: number | null }[]): number {
  const known = technicians.flatMap((tech) => (tech.jobs === null ? [] : [tech.jobs]))
  return known.length ? known.reduce((sum, jobs) => sum + jobs, 0) / known.length : 0
}
