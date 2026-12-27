/** Which actions a supplier bill offers this user, in this state (RAC9).
 *
 *  The one place the Accounts Payable board and the bill form decide it, held
 *  to the server's own gates (`server/src/routes/payables.ts`):
 *
 *   - post          accounting:a, within the ceiling, not by whoever recorded
 *                   or edited the bill, net within the received value
 *   - pay           payments:c + accounting:v + approvals:a, below the ceiling,
 *                   not while support is impersonating the user
 *   - void a draft  accounting:e
 *   - void a posted accounting:a, within the ceiling
 *
 *  The two screens used to gate all of these on `accounting:e`, which the
 *  owner does not hold (`vax`), so the person who may post saw no Post.
 *
 *  An action the role is not granted is null and is not drawn. One the role
 *  holds but the server would refuse on this bill is drawn disabled, with the
 *  reason. The server re-checks every one. */
import type { PayablesSummary, SupplierBillRow } from '@/data/repository'

/** Why a granted action is not available on this bill. `checking` and `not
 *  checked` are not refusals: the server's standing is still loading, or could
 *  not be read, so nobody yet knows what it would say. */
export type BillActionBlock =
  | 'checking'
  | 'not checked'
  | 'role'
  | 'impersonating'
  | 'ceiling'
  | 'authored'
  | 'over billed'

export interface BillAction {
  block: BillActionBlock | null
}

export interface BillActions {
  post: BillAction | null
  pay: BillAction | null
  void: BillAction | null
}

type Can = (module: string, action: 'v' | 'c' | 'e' | 'a') => boolean

export function billActions({
  bill,
  can,
  authority,
  authorityFailed = false,
  overBilled = false,
}: {
  bill: Pick<SupplierBillRow, '_id' | 'status' | 'grossHalalas' | 'paidHalalas'>
  can: Can
  /** The caller's standing as the server reports it; undefined until loaded. */
  authority: PayablesSummary['authority'] | undefined
  /** The standing could not be read, as against still loading. */
  authorityFailed?: boolean
  /** The net is above the linked order's received value not yet billed. */
  overBilled?: boolean
}): BillActions {
  const ceiling = authority?.ceilingHalalas ?? null
  const withinCeiling = ceiling === null || bill.grossHalalas <= ceiling
  const draft = bill.status === 'draft'
  const open = bill.status === 'posted' || bill.status === 'partially_paid'
  const authored = bill._id !== undefined && (authority?.authoredDraftIds ?? []).includes(bill._id)

  const unknown: BillActionBlock = authorityFailed ? 'not checked' : 'checking'

  const postBlock = (): BillActionBlock | null => {
    if (!authority) return unknown
    if (!authority.canPost) return 'role'
    if (!withinCeiling) return 'ceiling'
    if (authored) return 'authored'
    return overBilled ? 'over billed' : null
  }
  const payBlock = (): BillActionBlock | null => {
    if (!authority) return unknown
    if (authority.payBlockedByImpersonation) return 'impersonating'
    if (!authority.canPay) return 'role'
    /* The ceiling is on the running paid total, so once it is reached no
     * further amount is accepted; below it, the pay form bounds the amount. */
    return ceiling !== null && bill.paidHalalas >= ceiling ? 'ceiling' : null
  }
  const voidDraftBlock = (): BillActionBlock | null => {
    if (!authority) return unknown
    return authority.canEdit ? null : 'role'
  }
  const voidPostedBlock = (): BillActionBlock | null => {
    if (!authority) return unknown
    if (!authority.canPost) return 'role'
    return withinCeiling ? null : 'ceiling'
  }

  const mayPay = can('payments', 'c') && can('accounting', 'v') && can('approvals', 'a')
  return {
    post: draft && can('accounting', 'a') ? { block: postBlock() } : null,
    pay: open && mayPay ? { block: payBlock() } : null,
    void:
      draft && can('accounting', 'e')
        ? { block: voidDraftBlock() }
        : bill.status === 'posted' && can('accounting', 'a')
          ? { block: voidPostedBlock() }
          : null,
  }
}

/** The sentence for a block; `role` differs per action. The ceiling's figure
 *  is the caller's to format, so it arrives already written. */
export function blockReason(
  block: BillActionBlock | null,
  words: { t: (key: string) => string; role: string; ceilingNote: string },
): string | undefined {
  switch (block) {
    case null:
      return undefined
    case 'checking':
      return words.t('Checking what you can do with this bill...')
    case 'not checked':
      return words.t('What you can do with this bill could not be checked. Try again.')
    case 'impersonating':
      return words.t('Supplier payments cannot be recorded while acting as another user. End the impersonation first.')
    case 'role':
      return words.t(words.role)
    case 'ceiling':
      return words.ceilingNote
    case 'authored':
      return words.t('You recorded or edited this bill, so someone else must post it.')
    case 'over billed':
      return words.t('The bill is for more than the received value not yet billed.')
  }
}
