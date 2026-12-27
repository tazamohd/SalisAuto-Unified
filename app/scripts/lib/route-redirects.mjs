/** The duplicate-concept routes, old address to canonical one, read from the
 *  file the router reads (`src/routes/redirects.tsx`). Keys that are not routes
 *  (`$comment`) are dropped. */
import fs from 'node:fs'

const table = JSON.parse(fs.readFileSync(new URL('../../route-redirects.json', import.meta.url), 'utf8'))

export const ROUTE_REDIRECTS = Object.fromEntries(Object.entries(table).filter(([from]) => from.startsWith('/')))
