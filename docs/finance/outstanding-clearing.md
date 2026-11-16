# Clearing an outstanding payment onto the bank — open questions

**Status: not built.** This file records a gap the bank-reconciliation work ran
into, so the next person does not have to rediscover it from the refusal
message.

## What exists

`accounting/payment-methods.ts` resolves a payment's method to a liquidity
target. A method line that carries a `payment_account_id` clears immediately:
`recordAccountPayment` posts to that account and the payment is `paid`. Every
other method line — in the seeded setup that is `Bank transfer`, `Cheque`,
`Mada`, `Visa`, `Mastercard`, `Credit` — has no payment account, so the posting
goes to the organization's **outstanding receipts** or **outstanding payments**
account (`1900` / `2900` in the garage template, both `asset_current`) and the
payment stays `in_process`.

Nothing moves it from there to the bank. There is no second posting, no
clearing route and no screen.

## Why reconciliation cares

A bank statement line is matched to a book entry and **nothing is posted**,
because the book entry's own posting is what moved the bank balance. For an
`in_process` payment that premise is false: its money is on an outstanding
account, and flagging a statement line against it would report the line
reconciled while the bank account's book balance had not moved and the
outstanding account stayed dirty.

`POST /bank-statements/:id/match` therefore refuses such a payment (422), and
the match queue does not offer it. The route's rule is the honest one it can
state today: a payment is matchable only when its own posting has a leg on an
`asset_cash` account.

## The open questions

1. **Who clears, and when?** On matching the statement line (the reconciliation
   is the evidence the bank cleared it), or as its own action an accountant
   takes, with reconciliation left as a pure flag?
2. **What does the clearing entry look like?** Dr bank / Cr outstanding
   receipts for an inbound payment, and the mirror for outbound — on the
   statement line's date, or the payment's? The statement date is what the bank
   says happened; the payment date is what the books already recorded.
3. **Which bank account?** The method line names none, which is why the money
   is outstanding in the first place. The statement line names one by label
   (`bank_statements.bank_account`), which is free text, not an account id.
4. **What should the payment's state become?** `paid` is the obvious answer and
   it is also what an immediate method produces, so a reader cannot then tell a
   cleared card batch from a cash sale without reading the postings.
5. **And what undoes it** when a statement line's match is removed, or the line
   is deleted? A clearing entry is a real posting and would need a reversal,
   under the period lock, which the match flag does not.
6. **Bank fees netted into a settlement.** A card batch arrives net of the
   acquirer's fee, so the statement line and the outstanding balance differ by
   the fee. Whether the clearing entry books that difference to an expense, and
   on whose authority, is undecided.

Until these are answered the refusal stands. Nothing here should be guessed in
code: a clearing entry posted on a guess moves real money in the books.
