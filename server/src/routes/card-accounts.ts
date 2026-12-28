/** A workshop's card payment accounts, and which branch each one serves.
 *
 *    GET    /card-accounts                         the accounts, and every branch's link
 *    POST   /card-accounts                         add one: a name and its three keys
 *    PATCH  /card-accounts/:id                     rename it
 *    PUT    /card-accounts/:id/keys                replace its keys
 *    POST   /card-accounts/:id/check               ask Moyasar whether the keys work
 *    PUT    /card-accounts/:id/enabled             take new payments, or stop
 *    PUT    /card-accounts/:id/closed              close it, keys kept for refunds; or open it again
 *    DELETE /card-accounts/:id                     remove one that never took a payment
 *    PUT    /card-accounts/branches/:branchId      link a branch to an account, or to none
 *
 *  `settings:v` reads. Every write needs `settings:e` AND the workshop's owner,
 *  signed in as themselves: these accounts decide whose bank the money reaches.
 *  Each write is logged and answers with the whole setup. No key value is ever
 *  returned. The rules are `modules/payments/card-account.service.ts`. */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  branchCardAccountInput,
  branchCardAccountParams,
  cardAccountClosedInput,
  cardAccountCreateInput,
  cardAccountKeysInput,
  cardAccountParams,
  cardAccountRenameInput,
  cardAccountSwitchInput,
  type CardAccountsSetup,
} from '@salis/contract'
import type { z } from 'zod'
import { withTenant, type Principal } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest, forbidden } from '../http/errors'
import * as cards from '../modules/payments/card-account.service'
import { requirePermission } from '../security/permissions'

const MODULE = 'settings'

function refusePortal(principal: Principal): void {
  if (principal.scope !== 'self' && principal.scope !== 'external') return
  throw forbidden({
    en: 'Card accounts are set up by the workshop’s own staff.',
    ar: 'يضبط حسابات البطاقات موظفو الورشة أنفسهم.',
  })
}

/** Who may write is settled before the body is read. */
function owner(request: FastifyRequest): Principal {
  const principal = principalOf(request)
  requirePermission(principal, MODULE, 'e')
  refusePortal(principal)
  cards.assertWorkshopOwner(principal)
  return principal
}

/** The refusal names the field and never repeats what was typed: a body here
 *  may hold a key. */
function parse<T extends z.ZodTypeAny>(schema: T, value: unknown): z.output<T> {
  const parsed = schema.safeParse(value ?? {})
  if (parsed.success) return parsed.data
  throw badRequest('This field is missing or not valid.', parsed.error.issues[0]?.path.join('.'))
}

const idOf = (request: FastifyRequest) => parse(cardAccountParams, request.params).id

export function registerCardAccountRoutes(app: FastifyInstance, deps: cards.CardAccountDeps): void {
  app.get('/card-accounts', async (request): Promise<CardAccountsSetup> => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    refusePortal(principal)
    return withTenant(deps.db, principal, (tx) => cards.cardAccountsSetup(deps, tx, principal))
  })

  app.post('/card-accounts', async (request, reply): Promise<CardAccountsSetup> => {
    const principal = owner(request)
    const setup = await cards.addCardAccount(deps, principal, parse(cardAccountCreateInput, request.body), metaOf(request))
    reply.code(201)
    return setup
  })

  app.patch('/card-accounts/:id', async (request): Promise<CardAccountsSetup> => {
    const principal = owner(request)
    const { name } = parse(cardAccountRenameInput, request.body)
    return cards.renameCardAccount(deps, principal, idOf(request), name, metaOf(request))
  })

  app.put('/card-accounts/:id/keys', async (request): Promise<CardAccountsSetup> => {
    const principal = owner(request)
    const { keys } = parse(cardAccountKeysInput, request.body)
    return cards.replaceCardAccountKeys(deps, principal, idOf(request), keys, metaOf(request))
  })

  app.post('/card-accounts/:id/check', async (request): Promise<CardAccountsSetup> => {
    const principal = owner(request)
    return cards.checkCardAccount(deps, principal, idOf(request), metaOf(request))
  })

  app.put('/card-accounts/:id/enabled', async (request): Promise<CardAccountsSetup> => {
    const principal = owner(request)
    const { enabled } = parse(cardAccountSwitchInput, request.body)
    return cards.setCardAccountEnabled(deps, principal, idOf(request), enabled, metaOf(request))
  })

  app.put('/card-accounts/:id/closed', async (request): Promise<CardAccountsSetup> => {
    const principal = owner(request)
    const { closed } = parse(cardAccountClosedInput, request.body)
    return cards.setCardAccountClosed(deps, principal, idOf(request), closed, metaOf(request))
  })

  app.delete('/card-accounts/:id', async (request): Promise<CardAccountsSetup> => {
    const principal = owner(request)
    return cards.removeCardAccount(deps, principal, idOf(request), metaOf(request))
  })

  app.put('/card-accounts/branches/:branchId', async (request): Promise<CardAccountsSetup> => {
    const principal = owner(request)
    const { branchId } = parse(branchCardAccountParams, request.params)
    const { accountId } = parse(branchCardAccountInput, request.body)
    return cards.linkBranch(deps, principal, branchId, accountId, metaOf(request))
  })
}
