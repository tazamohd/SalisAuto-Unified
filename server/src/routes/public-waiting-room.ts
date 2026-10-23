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
 */
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { WAITING_ROOM_STAGES, waitingRoomBoard, type WaitingRoomBoard } from '@salis/contract'
import { jobCards, receptionQueueEntries, waitingRoomDisplays } from '../db/schema'
import { applyTenantContext, type Principal, type Tx } from '../db/tenant'
import { badRequest } from '../http/errors'
import type { Database } from '../db/client'

export interface PublicWaitingRoomRouteDeps {
  db: Database
}

/** The cross-tenant hash lookup. `orgId` is a placeholder: the row's org is
 *  what this read finds out. */
const lookupPrincipal: Principal = {
  userId: 'public-waiting-room-lookup',
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'customer',
  scope: 'external',
  name: 'waiting-room lookup',
}

/** The board's own context: the display's org and branch, read-only by
 *  policy (0108). */
export function boardPrincipal(orgId: string, branchId: string): Principal {
  return {
    userId: 'public-waiting-room',
    orgId,
    branchId,
    role: 'customer',
    scope: 'external',
    name: 'waiting-room board',
  }
}

const tokenParam = z.object({ token: z.string().min(16).max(256) })

/** How many jobs a board lists. A lobby screen is read from across a room. */
const BOARD_JOB_LIMIT = 60

/** Today's tickets still in the lobby. */
const BOARD_TICKET_STATUSES = ['waiting', 'called'] as const

async function readBoard(tx: Tx, token: string, now = new Date()): Promise<WaitingRoomBoard | null> {
  await applyTenantContext(tx, lookupPrincipal)
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const [display] = await tx
    .select({
      orgId: waitingRoomDisplays.orgId,
      branchId: waitingRoomDisplays.branchId,
      label: waitingRoomDisplays.label,
      revokedAt: waitingRoomDisplays.revokedAt,
    })
    .from(waitingRoomDisplays)
    .where(and(eq(waitingRoomDisplays.tokenHash, tokenHash), isNull(waitingRoomDisplays.deletedAt)))
    .limit(1)
  if (!display || display.revokedAt) return null

  await applyTenantContext(tx, boardPrincipal(display.orgId, display.branchId))

  const jobs = await tx
    .select({ code: jobCards.code, stage: jobCards.stage })
    .from(jobCards)
    .where(
      and(
        eq(jobCards.branchId, display.branchId),
        isNull(jobCards.deletedAt),
        inArray(jobCards.stage, [...WAITING_ROOM_STAGES]),
      ),
    )
    .orderBy(asc(jobCards.createdAt))
    .limit(BOARD_JOB_LIMIT)

  const tickets = await tx
    .select({ ticketNumber: receptionQueueEntries.ticketNumber, status: receptionQueueEntries.status })
    .from(receptionQueueEntries)
    .where(
      and(
        eq(receptionQueueEntries.branchId, display.branchId),
        eq(receptionQueueEntries.serviceDate, sql`(now() at time zone 'Asia/Riyadh')::date`),
        isNull(receptionQueueEntries.deletedAt),
        inArray(receptionQueueEntries.status, [...BOARD_TICKET_STATUSES]),
      ),
    )
    .orderBy(asc(receptionQueueEntries.ticketNumber))

  const board = waitingRoomBoard.safeParse({
    label: display.label,
    generatedAt: now.toISOString(),
    jobs,
    tickets,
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

      const board = await deps.db.transaction((tx) => readBoard(tx as Tx, parsed.data.token))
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
