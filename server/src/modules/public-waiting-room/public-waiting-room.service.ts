/** The waiting-room board's rules (CC-10): resolving a display token to its
 *  display, and reading that branch's floor under the board's own context.
 *
 *  Queries live in `public-waiting-room.repository.ts`. Why the lookup and
 *  the board run under two different principals, and what a public screen may
 *  show, is written at the top of `routes/public-waiting-room.ts`; the route
 *  also parses the result through the contract before it is sent.
 */
import { createHash } from 'node:crypto'
import { WAITING_ROOM_STAGES } from '@salis/contract'
import { applyTenantContext, type Principal, type Tx } from '../../db/tenant'
import * as repo from './public-waiting-room.repository'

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
 *  policy (0134). */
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

/** How many jobs a board lists. A lobby screen is read from across a room. */
const BOARD_JOB_LIMIT = 60

/** Today's tickets still in the lobby. */
const BOARD_TICKET_STATUSES = ['waiting', 'called'] as const

export interface WaitingRoomBoardFacts {
  label: string
  jobs: { code: string; stage: string }[]
  tickets: { ticketNumber: number; status: string }[]
}

/** The board behind a token, or `null` when the token is unknown or revoked
 *  (the same answer for both: a revoked link must not confirm it once existed).
 *  Moves the transaction's tenant context twice, so it must be handed a
 *  transaction of its own. */
export async function readWaitingRoomBoard(tx: Tx, token: string): Promise<WaitingRoomBoardFacts | null> {
  await applyTenantContext(tx, lookupPrincipal)
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const display = await repo.findDisplayByTokenHash(tx, tokenHash)
  if (!display || display.revokedAt) return null

  await applyTenantContext(tx, boardPrincipal(display.orgId, display.branchId))

  const jobs = await repo.listBoardJobs(tx, display.branchId, WAITING_ROOM_STAGES, BOARD_JOB_LIMIT)
  const tickets = await repo.listBoardTickets(tx, display.branchId, BOARD_TICKET_STATUSES)
  return { label: display.label, jobs, tickets }
}
