/** Store credit rules: granting it from a refund, spending it on an invoice,
 *  paying it out, reversing a pay-out, and freezing (`drizzle/0192`).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()`); the routes
 *  check the grants, impersonation and the Idempotency-Key.
 *
 *  **One lock, one order.** Whoever changes a balance first locks the wallet
 *  row, checks it, posts the entry, then writes the movement and the new
 *  balance. The wallet is locked after the invoice and the credit note and
 *  before the ledger, everywhere, so two payments cannot spend the same credit
 *  and cannot deadlock. A throw anywhere rolls all of it back.
 *
 *  **The invoice module posts; this one keeps the balance.** `settleInvoice`
 *  and the credit-note refunds call `lockForSpend` / `lockForGrant`, post
 *  through `recordAccountPayment` as any tender does, and hand the entry to
 *  `recordMovement`.
 */
import { ulid } from 'ulid'
import { WALLET_MOVEMENTS_SHOWN } from '@salis/contract'
import type {
  CustomerCreditView,
  CustomerWalletView,
  WalletCashOutCreate,
  WalletMovementKind,
  WalletMovementView,
  WalletStatus,
} from '@salis/contract'
import { recordAccountPayment } from '../../accounting/account-payments'
import { partnerFor } from '../../accounting/accounts'
import { ensureCustomerCreditAccount } from '../../accounting/customer-credit'
import { writeAudit } from '../../audit/audit'
import { orgTimeZone } from '../../db/org-timezone'
import type { Database } from '../../db/client'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, notFound } from '../../http/errors'
import { requireApproval } from '../../security/permissions'
import { readOrgDecision } from '../../services/org-decisions'
import * as repo from './customer-wallet.repository'
import type { AgreementRow, MovementRow, WalletRow } from './customer-wallet.repository'

export type { WalletRow } from './customer-wallet.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'customer_wallet'

function refuse(en: string, ar: string, field?: string): ApiError {
  return new ApiError('rule_violated', en, { messages: { en, ar }, ...(field ? { field } : {}) })
}

const sar = (halalas: number) => (halalas / 100).toFixed(2)

/* ──────────────────────────────────────────────────────────────── reads */

function presentMovement(row: MovementRow): WalletMovementView {
  return {
    id: row.id,
    kind: row.kind as WalletMovementKind,
    amountHalalas: row.amountHalalas,
    balanceAfterHalalas: row.balanceAfterHalalas,
    documentCode: row.documentCode,
    method: row.method,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

export async function isStoreCreditOn(tx: Tx, orgId: string): Promise<boolean> {
  return (await readOrgDecision(tx, orgId, 'payments.storeCreditEnabled')) === true
}

/** The staff view. A customer without a wallet reads as zero; a customer of
 *  another workshop, or none, is a 404. A wallet is readable at every branch
 *  even when the customer's own record belongs to another one. */
export async function readWallet(tx: Tx, principal: Principal, customerId: string): Promise<CustomerWalletView> {
  const wallet = await repo.findWallet(tx, principal.orgId, customerId)
  if (!wallet && !(await repo.findCustomer(tx, principal.orgId, customerId))) throw notFound('Customer')
  const rows = wallet ? await repo.listMovements(tx, wallet, WALLET_MOVEMENTS_SHOWN) : []
  const reversed = await repo.reversedAmong(tx, principal.orgId, rows.filter((r) => r.kind === 'cash_out').map((r) => r.id))
  return {
    customerId,
    enabled: await isStoreCreditOn(tx, principal.orgId),
    status: (wallet?.status ?? 'active') as WalletStatus,
    balanceHalalas: wallet?.balanceHalalas ?? 0,
    movements: rows.map((row) => ({ ...presentMovement(row), note: row.note, reversed: reversed.has(row.id) })),
  }
}

/** The customer's own view; null when they have never had credit here. The
 *  wallet is read as the customer. The workshop's switch is not: `r_self` hides
 *  `org_decisions` from customers, so read as them it would always say off. */
export async function readOwnCredit(db: Database, principal: Principal, customerId: string): Promise<CustomerCreditView | null> {
  const { orgId } = principal
  const own = await withTenant(db, principal, async (tx) => {
    const wallet = await repo.findWallet(tx, orgId, customerId)
    return wallet ? { wallet, movements: await repo.listMovements(tx, wallet, WALLET_MOVEMENTS_SHOWN) } : null
  })
  if (!own) return null
  return {
    enabled: await withTenant(db, systemPrincipal(orgId, principal.userId), (tx) => isStoreCreditOn(tx, orgId)),
    balanceHalalas: own.wallet.balanceHalalas,
    status: own.wallet.status as WalletStatus,
    movements: own.movements.map(presentMovement),
  }
}

/* ────────────────────────────────────────────────────── locks and checks */

function requireCustomerRecord(customerId: string | null): string {
  if (customerId) return customerId
  throw refuse(
    'Store credit belongs to a customer record, and this document has none.',
    'رصيد الورشة مرتبط بسجل عميل، وهذا المستند بلا عميل مسجل.',
    'method',
  )
}

async function requireOn(tx: Tx, orgId: string): Promise<void> {
  if (await isStoreCreditOn(tx, orgId)) return
  throw refuse(
    'Store credit is switched off for this workshop.',
    'رصيد الورشة غير مفعّل في هذه الورشة.',
    'method',
  )
}

function assertCovers(wallet: WalletRow | undefined, amountHalalas: number): WalletRow {
  const balance = wallet?.balanceHalalas ?? 0
  if (wallet?.status === 'frozen') {
    throw refuse('This customer\'s store credit is frozen.', 'رصيد هذا العميل مجمّد.', 'method')
  }
  if (!wallet || amountHalalas > balance) {
    throw refuse(
      `The customer has SAR ${sar(balance)} in store credit; SAR ${sar(amountHalalas)} was requested.`,
      `رصيد العميل لدى الورشة ${sar(balance)} ريال، والمطلوب ${sar(amountHalalas)} ريال.`,
      'amountHalalas',
    )
  }
  return wallet
}

/** Locks the wallet a payment will draw on, once it is known to cover it. */
export async function lockForSpend(tx: Tx, principal: Principal, customer: string | null, amountHalalas: number): Promise<WalletRow> {
  const customerId = requireCustomerRecord(customer)
  await requireOn(tx, principal.orgId)
  return assertCovers(await repo.findWallet(tx, principal.orgId, customerId, true), amountHalalas)
}

/** Locks the wallet a refund will be kept in, opening it (and the workshop's
 *  store-credit account) the first time. A frozen wallet still receives; a
 *  deleted customer does not, since nobody could reach that credit. */
export async function lockForGrant(tx: Tx, principal: Principal, customer: string | null): Promise<WalletRow> {
  const customerId = requireCustomerRecord(customer)
  await requireOn(tx, principal.orgId)
  if ((await repo.lockCustomer(tx, principal.orgId, customerId, 'share'))?.deleted) {
    throw refuse(
      'This customer record was deleted, so it cannot hold store credit. Pay the refund another way.',
      'حُذف سجل هذا العميل، فلا يمكن حفظ رصيد له. ادفع الاسترداد بطريقة أخرى.',
      'method',
    )
  }
  await repo.insertWalletIfAbsent(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    customerId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  const wallet = await repo.findWallet(tx, principal.orgId, customerId, true)
  if (!wallet) throw notFound('Customer')
  await ensureCustomerCreditAccount(tx, principal)
  return wallet
}

/* ─────────────────────────────────────────────────────────────── writes */

export interface MovementInput {
  id?: string
  kind: WalletMovementKind
  /** Signed. */
  amountHalalas: number
  journalEntryId: string
  source: string
  sourceId: string
  businessDate: string
  atBranchId: string | null
  documentCode?: string | null
  method?: string | null
  note?: string | null
  reversedMovementId?: string | null
}

/** Writes the movement and the balance it leaves. `wallet` must be the row
 *  this transaction locked. */
export async function recordMovement(tx: Tx, principal: Principal, wallet: WalletRow, input: MovementInput): Promise<MovementRow> {
  const balance = wallet.balanceHalalas + input.amountHalalas
  const movement = await repo.insertMovement(tx, {
    ...input,
    id: input.id ?? ulid(),
    orgId: wallet.orgId,
    branchId: null,
    walletId: wallet.id,
    customerId: wallet.customerId,
    balanceAfterHalalas: balance,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  const updated = await repo.updateWallet(tx, wallet, { balanceHalalas: balance, updatedBy: principal.userId })
  if (!movement || !updated) throw new Error('customer wallet: the locked row vanished under update')
  return movement
}

/** The movement for a credit-note refund kept as credit, shared by the notes
 *  that reverse an invoice and those that reverse a debit note. */
export function keepRefundAsCredit(
  tx: Tx,
  principal: Principal,
  wallet: WalletRow,
  creditNote: { code: string | null; branchId: string | null },
  refund: { id: string; amountHalalas: number; paidOn: string; note: string | null },
  journalEntryId: string,
): Promise<MovementRow> {
  return recordMovement(tx, principal, wallet, {
    kind: 'refund_credit',
    amountHalalas: refund.amountHalalas,
    journalEntryId,
    source: 'credit_note_refund',
    sourceId: refund.id,
    businessDate: refund.paidOn,
    atBranchId: creditNote.branchId,
    documentCode: creditNote.code,
    note: refund.note,
  })
}

async function lockExisting(tx: Tx, principal: Principal, customerId: string): Promise<WalletRow> {
  const wallet = await repo.findWallet(tx, principal.orgId, customerId, true)
  if (!wallet) throw notFound('Store credit')
  return wallet
}

/** Today in the workshop's own time zone. */
async function businessToday(tx: Tx, orgId: string): Promise<string> {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: await orgTimeZone(tx, orgId),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** The branch whose till pays. Cash always leaves one, or the shortfall would
 *  show at a day close with nothing to explain it. */
async function payingBranch(tx: Tx, principal: Principal, method: string): Promise<string | null> {
  const branchId = principal.branchId ?? (await repo.soleBranch(tx, principal.orgId))
  if (branchId || method !== 'Cash') return branchId
  throw refuse(
    'Your account belongs to no branch, so the cash has no drawer to leave. Pay by bank transfer, or ask someone at the branch to pay it out.',
    'حسابك غير مرتبط بفرع، فلا يوجد درج يخرج منه النقد. اصرفه بتحويل بنكي، أو اطلب من موظف في الفرع صرفه.',
    'method',
  )
}

/** Pays credit out: Dr store credit / Cr cash or outstanding payments. Works
 *  with the switch off, because the money is owed either way. The approval
 *  ceiling is judged on everything paid out of this wallet today, so a large
 *  amount cannot be split into small ones. */
export async function cashOut(
  tx: Tx,
  principal: Principal,
  customerId: string,
  input: WalletCashOutCreate,
  meta: AuditMeta,
): Promise<CustomerWalletView> {
  const wallet = assertCovers(await lockExisting(tx, principal, customerId), input.amountHalalas)
  const today = await businessToday(tx, principal.orgId)
  requireApproval(principal, (await repo.paidOutOnDay(tx, wallet, today)) + input.amountHalalas)
  await ensureCustomerCreditAccount(tx, principal)

  const id = ulid()
  const atBranch = { ...principal, branchId: await payingBranch(tx, principal, input.method) }
  const partner = await partnerFor(tx, { orgId: principal.orgId, customerId })
  const payment = await recordAccountPayment(tx, atBranch, {
    paymentType: 'outbound',
    partnerType: 'customer',
    partnerRowId: partner?.id ?? null,
    linePartnerId: partner?.id ?? customerId,
    method: input.method,
    amountHalalas: input.amountHalalas,
    paymentDate: today,
    memo: input.note ?? null,
    reference: input.reference ?? null,
    counterpart: { role: 'customerCredit' },
    posting: { source: 'wallet_cash_out', sourceId: id, ref: null, narration: 'Store credit paid out', name: 'Store credit paid out' },
    source: 'wallet_cash_out',
    sourceId: id,
  })
  await recordMovement(tx, principal, wallet, {
    id,
    kind: 'cash_out',
    amountHalalas: -input.amountHalalas,
    journalEntryId: payment.moveId,
    source: 'wallet_cash_out',
    sourceId: id,
    businessDate: today,
    atBranchId: atBranch.branchId,
    method: input.method,
    note: input.note ?? null,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: ENTITY,
    entityId: wallet.id,
    before: { balanceHalalas: wallet.balanceHalalas },
    after: { balanceHalalas: wallet.balanceHalalas - input.amountHalalas, movementId: id, method: input.method },
    reason: input.note ?? null,
    ...meta,
  })
  return readWallet(tx, principal, customerId)
}

/** Puts a pay-out made by mistake back: the money returns the way it left, as
 *  a new payment, entry and movement. The original stays as it was. */
export async function reverseCashOut(
  tx: Tx,
  principal: Principal,
  customerId: string,
  movementId: string,
  reason: string,
  meta: AuditMeta,
): Promise<CustomerWalletView> {
  const wallet = await lockExisting(tx, principal, customerId)
  const original = await repo.findMovement(tx, wallet, movementId)
  if (!original) throw notFound('Movement')
  if (original.kind !== 'cash_out' || !original.method) {
    throw refuse(
      'Only a pay-out can be reversed here. Correct a payment or a refund on its own document.',
      'يمكن إلغاء الصرف فقط من هنا. صحّح الدفعة أو الاسترداد على مستنده.',
    )
  }
  if ((await repo.reversedAmong(tx, principal.orgId, [original.id])).size > 0) {
    const en = 'This pay-out has already been reversed.'
    throw new ApiError('conflict', en, { messages: { en, ar: 'أُلغي هذا الصرف من قبل.' } })
  }
  if (principal.scope === 'branch' && original.atBranchId && original.atBranchId !== principal.branchId) {
    throw refuse(
      'Another branch paid this out. Reverse it from that branch, where the money returns.',
      'صُرف هذا المبلغ من فرع آخر. ألغِه من ذلك الفرع حيث يعود المال.',
    )
  }
  await ensureCustomerCreditAccount(tx, principal)

  const amount = -original.amountHalalas
  const id = ulid()
  const today = await businessToday(tx, principal.orgId)
  const partner = await partnerFor(tx, { orgId: principal.orgId, customerId })
  /* Back into the till it left, whichever branch the manager signs in from. */
  const atBranch = { ...principal, branchId: original.atBranchId }
  const payment = await recordAccountPayment(tx, atBranch, {
    paymentType: 'inbound',
    partnerType: 'customer',
    partnerRowId: partner?.id ?? null,
    linePartnerId: partner?.id ?? customerId,
    method: original.method,
    amountHalalas: amount,
    paymentDate: today,
    memo: reason,
    counterpart: { role: 'customerCredit' },
    posting: {
      source: 'wallet_cash_out_reversal',
      sourceId: id,
      ref: null,
      narration: 'Store credit pay-out reversed',
      name: 'Store credit pay-out reversed',
    },
    source: 'wallet_cash_out_reversal',
    sourceId: id,
  })
  await recordMovement(tx, principal, wallet, {
    id,
    kind: 'reversal',
    amountHalalas: amount,
    journalEntryId: payment.moveId,
    source: 'wallet_cash_out_reversal',
    sourceId: id,
    businessDate: today,
    atBranchId: original.atBranchId,
    method: original.method,
    note: reason,
    reversedMovementId: original.id,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'cancel',
    entity: ENTITY,
    entityId: wallet.id,
    before: { balanceHalalas: wallet.balanceHalalas },
    after: { balanceHalalas: wallet.balanceHalalas + amount, movementId: id, reversedMovementId: original.id },
    reason,
    ...meta,
  })
  return readWallet(tx, principal, customerId)
}

/** Freezes or unfreezes. Setting the state it already has changes nothing. */
export async function setWalletStatus(
  tx: Tx,
  principal: Principal,
  customerId: string,
  status: WalletStatus,
  reason: string,
  meta: AuditMeta,
): Promise<CustomerWalletView> {
  const wallet = await lockExisting(tx, principal, customerId)
  if (wallet.status !== status) {
    await repo.updateWallet(tx, wallet, { status, updatedBy: principal.userId })
    await writeAudit(tx, {
      actor: principal,
      action: 'transition',
      entity: ENTITY,
      entityId: wallet.id,
      before: { status: wallet.status },
      after: { status },
      reason,
      ...meta,
    })
  }
  return readWallet(tx, principal, customerId)
}

/** Refuses to mirror an entry a wallet movement stands on: the ledger would
 *  move and the customer's balance would not. */
export async function assertNotWalletEntry(tx: Tx, orgId: string, entry: { id: string; code: string }): Promise<void> {
  if (!(await repo.hasMovementOnEntry(tx, orgId, entry.id))) return
  throw refuse(
    `${entry.code} moved a customer's store credit and cannot be reversed here. Reverse a pay-out from the customer's page.`,
    `حرّك القيد ${entry.code} رصيد عميل لدى الورشة، فلا يمكن عكسه من هنا. ألغِ الصرف من صفحة العميل.`,
  )
}

/** Refuses a hand-written line on the store-credit account: it moves only with
 *  a customer's wallet. */
export async function assertNoCreditAccountLine(tx: Tx, orgId: string, accountCodes: readonly string[]): Promise<void> {
  const code = await repo.creditAccountCode(tx, orgId)
  if (code === null || !accountCodes.includes(code)) return
  throw refuse(
    `Account ${code} holds customers' store credit and only changes when a customer's credit does.`,
    `الحساب ${code} يحمل رصيد العملاء لدى الورشة، ولا يتغير إلا بتغير رصيد عميل.`,
    'lines',
  )
}

/** Refuses to delete a customer the workshop still owes credit. The record is
 *  locked before the wallet, as a grant does, so the two cannot cross. */
export async function assertNoCreditOwed(tx: Tx, orgId: string, customerId: string): Promise<void> {
  await repo.lockCustomer(tx, orgId, customerId, 'no key update')
  const balance = (await repo.findWallet(tx, orgId, customerId, true))?.balanceHalalas ?? 0
  if (balance === 0) return
  throw refuse(
    `This customer still has SAR ${sar(balance)} in store credit. Pay it out before deleting them.`,
    `لا يزال لهذا العميل رصيد قدره ${sar(balance)} ريال لدى الورشة. اصرفه قبل حذفه.`,
  )
}

/** Refuses to move the store-credit role to another account while customers
 *  are owed credit: the debt would stay behind on the old one. */
export async function assertCreditAccountMovable(tx: Tx, orgId: string): Promise<void> {
  const owed = await repo.totalBalance(tx, orgId)
  if (owed === 0) return
  throw refuse(
    `Customers hold SAR ${sar(owed)} in store credit on this account, so it cannot be changed.`,
    `للعملاء رصيد قدره ${sar(owed)} ريال على هذا الحساب، فلا يمكن تغييره.`,
    'customerCreditAccountId',
  )
}

/* ────────────────────────────────────────────────────── the daily check */

const ALERT_ACTION = 'escalate'
const ALERT_EVERY_MS = 24 * 60 * 60 * 1000

export interface CreditMismatch extends AgreementRow {
  accountCode: string
}

/** Compares the wallets, their movements and the store-credit account. When
 *  they disagree it writes that to the audit trail and returns the figures —
 *  once a day at most. It corrects nothing: which of the three is wrong is a
 *  person's call. */
export async function findNewMismatch(tx: Tx, principal: Principal, now: Date): Promise<CreditMismatch | null> {
  const { orgId } = principal
  const figures = await repo.readAgreement(tx, orgId)
  const agrees =
    figures.walletsOff === 0 &&
    figures.walletsHalalas === figures.movementsHalalas &&
    figures.walletsHalalas === figures.ledgerHalalas
  if (agrees) return null
  if (await repo.hasRecentAlert(tx, orgId, ALERT_ACTION, new Date(now.getTime() - ALERT_EVERY_MS))) return null
  await writeAudit(tx, { actor: principal, action: ALERT_ACTION, entity: ENTITY, entityId: null, after: figures, source: 'job' })
  return { ...figures, accountCode: (await repo.creditAccountCode(tx, orgId)) ?? '' }
}

/** The organizations the daily check visits (platform scope). */
export function orgsToCheck(tx: Tx): Promise<string[]> {
  return repo.orgsWithWallets(tx)
}
