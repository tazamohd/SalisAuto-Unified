# Supplier order notification — open questions

**Status:** OPEN · **Added:** 2026-12-08 (CAP-PROCUREMENT) · **Register row:** G-32

## What exists today

A purchase order is **published to the supplier inside SALIS AUTO**. The action is
`POST /api/v1/procurement/purchase-orders/:id/send` (`server/src/routes/procurement.ts`):
it moves an approved order to `sent`, and that is where our code stops.

The supplier reads it from `GET /portal/supplier/overview`
(`server/src/routes/portal.ts`), which is narrowed by `r_external`
(`server/drizzle/0069_portal_scopes.sql`) to the orders whose `supplier_id` is
that login's supplier **and** whose status is `sent` or later. The screen is
`app/src/screens/portals/vendor/VendorSupplierPortal.tsx`.

So the handoff is real and it is inside our own product: the buyer presses
**Send to supplier**, and the order becomes visible to the supplier's portal.

## What does not exist

**No message reaches the supplier.** Nothing in this tree sends an email, an SMS
or a WhatsApp message to a supplier about a purchase order:

- `server/src/integrations/email.ts` (`EmailSender`, register row G-27) exists
  and is unconfigured — it is used for staff invitations, password resets and
  receipts, never for a purchase order.
- `server/src/integrations/messaging.ts` (`MessagingTransport`, register row
  G-26) exists and is unconfigured — it carries one-time codes, campaigns and
  reminders, never a purchase order.

No supplier-notification port was written, and no provider, endpoint, field name
or signing scheme was guessed. A supplier who does not open the portal learns
nothing, and the buyer has no evidence that the supplier saw the order.

## Open questions

1. **Which channel is promised to the supplier?** If the purchase order is
   "sent to the supplier" on the buyer's screen, is the portal the delivery
   channel by contract, or is a message expected as well? The answer decides
   whether this is a gap to close or a wording to fix.
2. **What is the state when the order is sent?** Today `sent` means "published
   in the portal". If a message is also sent, `sent` would no longer be a fact
   about the order — it would be a fact about a transmission, and the receiving
   screen would have to say which one it means.
3. **Is a delivery receipt or a read confirmation needed?** A buyer who wants to
   know the supplier has seen the order needs an acknowledgement the system can
   evidence. Nothing in the current flow produces one, and no such field was
   added to the order.
4. **Duplicate commitment.** If both a portal publication and a message exist,
   the buyer may send twice, and the supplier may treat two messages as two
   orders. A single idempotent "issue" action (the audit vocabulary already has
   `issue` for exactly this) would need to own both.
5. **Who may send on the buyer's behalf?** `procurement:e` (the procurement
   officer) sends today; `procurement:a` approves. A supplier relationship where
   the buyer wants the *supplier* to pull the order rather than push it would
   invert that, and would change the portal scopes with it.
6. **Language and tax.** A message to a supplier would carry the order total in
   halalas, the expected date and the delivery branch. In Arabic, and with the
   VAT treatment the supplier's own invoice will carry (G-06), that text needs
   an owner — no copy has been written here.
