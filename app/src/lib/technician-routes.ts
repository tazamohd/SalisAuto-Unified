/** The pages that have a technician version (audit RT5).
 *
 *  One list, read by the route guard and by the links and search results that
 *  would otherwise offer a technician the workshop's copy of the page. A job
 *  card link keeps its query, so it opens the same card. */
const TECHNICIAN_VERSIONS: Readonly<Record<string, { screen: string; route: string }>> = {
  '/dashboard': { screen: 'TechnicianPortal', route: '/technician-portal' },
  '/job-cards': { screen: 'Technician-Portal-My-Jobs', route: '/technician-portal-my-jobs' },
  '/job-card-detail': { screen: 'TechnicianPortal.JobDetail', route: '/technician-portal/job-detail' },
  '/job-detail': { screen: 'TechnicianPortal.JobDetail', route: '/technician-portal/job-detail' },
}

/** The technician's version of the page at `pathname`, however it was typed:
 *  the router matches case and a trailing slash loosely, so this does too. */
export function technicianVersionOf(pathname: string): { screen: string; route: string } | undefined {
  return TECHNICIAN_VERSIONS[pathname.toLowerCase().replace(/\/+$/, '')]
}

/** `to` as `role` should be offered it: the technician's version of the page,
 *  query and hash kept, for a technician; unchanged for everybody else. */
export function routeForRole(to: string, role: string): string {
  if (role !== 'technician') return to
  const path = to.split(/[?#]/)[0] ?? to
  const own = technicianVersionOf(path)
  return own ? own.route + to.slice(path.length) : to
}
