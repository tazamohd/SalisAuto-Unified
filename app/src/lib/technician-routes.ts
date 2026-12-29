/** The pages that have a technician version (audit RT5).
 *
 *  One list, read by the route guard and by the links and search results that
 *  would otherwise offer a technician the workshop's copy of the page.
 *
 *  The job card pages are not here. The technician's job page does not yet do
 *  everything a technician may do on the card (notes, replaced parts, promised
 *  time, the link into each stage), so a card link opens the card itself,
 *  inside the technician's menu. */
const TECHNICIAN_VERSIONS: Readonly<Record<string, { screen: string; route: string }>> = {
  '/dashboard': { screen: 'TechnicianPortal', route: '/technician-portal' },
  '/job-cards': { screen: 'Technician-Portal-My-Jobs', route: '/technician-portal-my-jobs' },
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
