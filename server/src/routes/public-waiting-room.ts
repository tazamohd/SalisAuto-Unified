/** The waiting-room board (CC-10) — `GET /public/waiting-room/:token`.
 *
 *  Unauthenticated: a lobby TV opens the link a manager minted in
 *  `routes/workshop-floor.ts`, with no session. The token is the entire
 *  authentication surface, exactly as on the approval page
 *  (`routes/public-approval.ts`), and this route follows that page's shape:
 *
 *  1. **Lookup** — under `lookupPrincipal` (scope `external`, user
 *     `public-waiting-room-lookup`), the only principal `waiting_room_displays`
 *     opens across tenants, find the display by SHA-256 of the token. Unknown
 *     and revoked are the same 404: a revoked link must not confirm it once
 *     existed.
 *  2. **Board** — the transaction moves to `boardPrincipal(org, branch)` (user
 *     `public-waiting-room`, scope `external`), which `job_cards` and
 *     `reception_queue_entries` open for reading and nothing else does. Every
 *     read below runs in that context, so the board cannot see another
 *     tenant's or another branch's floor. Both `set_config` calls are
 *     transaction-local; nothing after the first statement runs cross-tenant.
 *
 *  ### What the board shows (PDPL)
 *
 *  A job's code and its stage; a ticket's number and whether it has been
 *  called. Never a customer name, a phone, a plate or a vehicle label — a
 *  waiting room is a public place, and the people in it are each other's
 *  strangers. The selects name only those columns, and the response is parsed
 *  through the contract's `.strict()` `waitingRoomBoard` before it is sent, so
 *  a field added here by mistake fails the request rather than reaching the
 *  screen.
 *
 *  The rate limit is generous for a board that polls (one request every 30
 *  seconds is two a minute) and low for anything walking the token space.
 *
 *  The lookup and the board rules live in
 *  `modules/public-waiting-room/public-waiting-room.service.ts`, the queries in
 *  its repository.
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { waitingRoomBoard, type WaitingRoomBoard } from '@salis/contract'
import type { Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import type { Database } from '../db/client'
import * as waitingRoom from '../modules/public-waiting-room/public-waiting-room.service'
import type { WaitingRoomBoardFacts } from '../modules/public-waiting-room/public-waiting-room.service'

export interface PublicWaitingRoomRouteDeps {
  db: Database
}

const tokenParam = z.object({ token: z.string().min(16).max(256) })

function presentBoard(facts: WaitingRoomBoardFacts, now: Date): WaitingRoomBoard {
  const board = waitingRoomBoard.safeParse({
    label: facts.label,
    generatedAt: now.toISOString(),
    jobs: facts.jobs,
    tickets: facts.tickets,
  })
  /* A board that does not fit the strict shape is this server's defect, not
   * the caller's: a plain Error reaches the handler's opaque 500, where a
   * ZodError would answer 400 and name the offending field to a public page. */
  if (!board.success) throw new Error('waiting-room board failed its own contract')
  return board.data
}

export function registerPublicWaitingRoomRoutes(app: FastifyInstance, deps: PublicWaitingRoomRouteDeps): void {
  app.get(
    '/public/waiting-room/:token',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = tokenParam.safeParse(request.params)
      if (!parsed.success) throw badRequest('Expected a display token in the URL.')

      const board = await deps.db.transaction(async (tx) => {
        const now = new Date()
        const facts = await waitingRoom.readWaitingRoomBoard(tx as Tx, parsed.data.token)
        return facts ? presentBoard(facts, now) : null
      })
      /* A board is live data on a public screen: never cached by a proxy, and
       * never kept by the browser once the link is revoked. */
      reply.header('cache-control', 'no-store')
      if (!board) {
        return reply.code(404).send({
          error: { code: 'not_found', message: 'No such waiting-room display.', requestId: request.id },
        })
      }
      return board
    },
  )
}
