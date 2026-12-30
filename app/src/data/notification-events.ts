/** The titles the server files product events under (`EVENT_TITLES` in
 *  `server/src/notifications/events.ts`). A notification row is stored once, in
 *  English, so each reader sees it in their own language: the Notification
 *  Center passes the title through `t()`, and the Arabic for each is in
 *  `ar-supplement.ts`. The message is the record's reference — a job code, an
 *  invoice number, a SKU — and needs no translation.
 *
 *  `tests/unit/notification-events.test.ts` keeps this list in step with the
 *  server's, so a new event cannot land with an untranslated title. */
export const NOTIFICATION_EVENT_TITLES = [
  'Job ready for delivery',
  'Customer approved an estimate',
  'Fleet approved an estimate',
  'Fleet declined an estimate',
  'Fleet asked about an estimate',
  'Invoice paid in full',
  'A customer left a low rating',
  'Part at or below its reorder point',
  'Vehicle service is due',
  'Vehicle service is overdue',
  /* ── CC-03: the technician answers an assignment (W9 · N20) ── */
  'Technician accepted an assigned job',
  'Technician rejected an assigned job',
  'Technician asked for a change on a job',
  'Your change request was answered',
  /* ── end CC-03 ── */
  'A document is close to its expiry date',
  'A staff certificate is close to its expiry date',
  'A driver document is close to its expiry date',
  /* ── service reminders (N24): the kilometre bound arrived ── */
  'A vehicle service reminder is due',
  /* ── end service reminders ── */
  /* ── stuck-job escalation ── */
  'A job is stuck at its stage',
  /* ── ZATCA time limits and certificate ── */
  'A tax document is close to its ZATCA time limit',
  'A tax document is past its ZATCA time limit',
  'The e-invoicing certificate has under 30 days left',
] as const
