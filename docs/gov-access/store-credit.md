# Store credit — what must be asked before it is switched on

**Status:** internal. Written on 2026-12-24 by the session that built store credit (D-230).

**Nothing here was called.** No authority, bank or payment provider was contacted, and no credential is held. The readings below are of published text and are not legal advice.

---

## 1. What the code does

A refund already owed on an issued credit note can be kept by the workshop as the customer's credit, used on a later invoice of the same workshop, or paid out in cash or by bank transfer. It is a liability of that workshop (account 2310). The account holds nothing else: other postings to it are refused. A cash pay-out leaves a branch's drawer, so a user with no branch can pay out only by bank transfer when the workshop has several branches. There is no top-up, no transfer between customers, no use at another workshop and no expiry.

Our code stops at `server/src/modules/customer-wallet/customer-wallet.service.ts`. The switch is `payments.storeCreditEnabled`, off until a workshop's owner turns it on.

## 2. Questions for SAMA, or a payments lawyer

1. Is one workshop's own store credit a Limited Network Service under the Implementing Regulations (Articles 7(10) and 49), or outside them?
2. If registration is needed, who registers: each workshop, or SALIS AUTO?
3. Refund credit here can be paid out as cash, while Article 1 describes a closed-loop balance as one that cannot be redeemed for cash. Does that change the answer? **This one should be answered before any workshop switches store credit on.**

## 3. Question for ZATCA, or a tax adviser

Keeping an already credited amount as store credit is built with no VAT effect of its own: the credit note reversed the original VAT, and the later invoice charges VAT in full. Is that right?

Top-ups are not built. Whether a named customer's top-up is a voucher or an advance payment must be answered first.

## 4. If the answer to question 3 is no

Pay-outs are one route, `POST /customers/:id/wallet/cash-out`, and one method of the service. Credit already owed would still have to be returned to the customer.
