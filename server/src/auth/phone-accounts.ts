/** Phone sign-in when one number holds accounts in several organizations.
 *
 *  `users.phone` is unique inside an organization, not across them: a customer
 *  registered at two workshops, or an advisor who is also a customer elsewhere,
 *  is one phone and two accounts. A correct code proves the phone and says
 *  nothing about which account was meant, so the server never picks. It answers
 *  with the organizations and a short ticket, and opens a session only once one
 *  of them is named (`POST /auth/verify-otp/organization`).
 *
 *  - Organizations are named only to a caller whose code was just verified.
 *  - A ticket is good once. It carries the verified challenge's attempt count,
 *    which nothing else moves after verification, and spending it is one
 *    conditional update of that count, so two requests cannot both win.
 *  - The account is read again when it is chosen, so one disabled, or whose
 *    number moved, since the list was shown is refused. */
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm'
import { accountExpired, type PhoneSignInOption } from '@salis/contract'
import type { Tx } from '../db/tenant'
import { organizations, otpChallenges, users } from '../db/schema'
import type { OrgChoiceTicket } from './tokens'

type UserRow = typeof users.$inferSelect

export interface PhoneAccount {
  user: UserRow
  /** Could this account open a session now? Status, end date and its
   *  organization's standing, the refusals every sign-in ends in. */
  usable: boolean
  option: PhoneSignInOption
}

/** Every live account holding `phone`, or the one in `orgId` when given. */
export async function phoneAccounts(tx: Tx, phone: string, orgId?: string): Promise<PhoneAccount[]> {
  const rows = await tx
    .select({
      user: users,
      orgName: organizations.name,
      orgNameAr: organizations.nameAr,
      orgStatus: organizations.status,
      orgDeletedAt: organizations.deletedAt,
    })
    .from(users)
    .innerJoin(organizations, eq(organizations.id, users.orgId))
    .where(and(eq(users.phone, phone), isNull(users.deletedAt), orgId ? eq(users.orgId, orgId) : undefined))
    .orderBy(asc(organizations.name), asc(users.id))
  return rows.map(({ user, orgName, orgNameAr, orgStatus, orgDeletedAt }) => ({
    user,
    usable:
      user.status === 'active' && !accountExpired(user.expiresAt) && orgStatus === 'active' && !orgDeletedAt,
    option: { orgId: user.orgId, name: orgName, nameAr: orgNameAr, role: user.role },
  }))
}

/** What a ticket for this just-verified challenge has to carry. */
export async function ticketFor(tx: Tx, challengeId: string, phone: string): Promise<OrgChoiceTicket> {
  const [row] = await tx
    .select({ attempts: otpChallenges.attempts })
    .from(otpChallenges)
    .where(eq(otpChallenges.id, challengeId))
    .limit(1)
  if (!row) throw new Error('A challenge verified a moment ago is gone.')
  return { challengeId, phone, attempts: row.attempts }
}

/** Uses the ticket up. False when it already was. */
export async function spendTicket(tx: Tx, ticket: OrgChoiceTicket): Promise<boolean> {
  const spent = await tx
    .update(otpChallenges)
    .set({ attempts: ticket.attempts + 1 })
    .where(
      and(
        eq(otpChallenges.id, ticket.challengeId),
        eq(otpChallenges.destination, ticket.phone),
        eq(otpChallenges.attempts, ticket.attempts),
        isNotNull(otpChallenges.verifiedAt),
      ),
    )
    .returning({ id: otpChallenges.id })
  return spent.length === 1
}
