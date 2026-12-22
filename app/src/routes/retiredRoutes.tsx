/** A retired screen's URL, answered with the screen that replaced it.
 *
 *  The old job screen's address is in old bookmarks, in printed job cards and
 *  in messages already sent, so it answers with the job card detail rather
 *  than a 404 (4.1.1) — a card the reader can open is more use than a dead end.
 *
 *  The id the link carried travels with it: a redirect that drops `?id=` lands
 *  on the job card list instead of the card the caller asked for.
 *
 *  Its own file because `routes/index.tsx` is at the 1,000-line budget
 *  `check-ux-ratchet` holds every source file to. The `<Navigate>` itself stays
 *  in the route table: the registry and the route gate both read that file's
 *  text to tell a redirect from a screen, and a redirect written out of sight
 *  would be counted as a screen of its own.
 */
import { useLocation } from 'react-router'
import type { ScreenMeta } from '@/data/types'

/** Where the old job screen's URL goes: the job card detail that replaced it,
 *  with the id the link carried still attached.
 *
 *  A custom hook because it reads the location — the redirect has to know
 *  the query the caller arrived with.
 */
export function useRetiredJobDetailUrl(screens: readonly ScreenMeta[]): string {
  const location = useLocation()
  const destination = screens.find((screen) => screen.name === 'JobCardDetail')?.route ?? '/job-card-detail'
  return `${destination}${location.search}`
}
