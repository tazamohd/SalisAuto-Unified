/** Filing a notification into a customer's in-app inbox — and the one seam a
 *  push transport (B3) will attach to later.
 *
 *  Every customer notification is written through `fileCustomerNotification`,
 *  in the caller's transaction, so the inbox row and the business effect that
 *  caused it land or roll back together. That is the whole of what happens
 *  today: the row is the notification, and the customer app reads it.
 *
 *  **Push is not implemented, and nothing here pretends it is.** When a push
 *  transport exists it subscribes here: `CustomerInboxSubscriber.filed` is
 *  called with the committed row, after the transaction that wrote it commits
 *  (a push for a notification that then rolled back would tell a customer about
 *  something that never happened). The subscriber list is empty in every
 *  deployment this code has run in, so no delivery is attempted and none is
 *  recorded — there is deliberately no `deliveries` table until a transport
 *  exists to write one, because a delivery log with no sender would be a log of
 *  sends that did not happen.
 */
import { ulid } from 'ulid'
import type { CustomerNotificationCategory } from '@salis/contract'
import { customerNotifications } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'

export interface FileCustomerNotification {
  customerId: string
  category: CustomerNotificationCategory
  title: string
  body: string
  link?: string | null
}

export type CustomerNotificationRow = typeof customerNotifications.$inferSelect

/** What a push (or any other out-of-app) transport implements to hear about a
 *  filed notification. Called after commit, never inside the transaction. */
export interface CustomerInboxSubscriber {
  readonly name: string
  filed(row: CustomerNotificationRow): Promise<void>
}

/** Empty by design — see the header. A push transport registers itself here;
 *  until one does, filing a notification delivers it in-app and nowhere else. */
export const CUSTOMER_INBOX_SUBSCRIBERS: readonly CustomerInboxSubscriber[] = []

/** Writes the inbox row. Org-level (`branch_id` null) so a customer reaches it
 *  whichever branch their session carries. */
export async function fileCustomerNotification(
  tx: Tx,
  principal: Principal,
  input: FileCustomerNotification,
): Promise<CustomerNotificationRow> {
  const [row] = await tx
    .insert(customerNotifications)
    .values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      customerId: input.customerId,
      category: input.category,
      title: input.title,
      body: input.body,
      link: input.link ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!row) throw new Error('customer notification insert returned no row')
  return row
}

/** Hands a committed row to every subscriber. A subscriber failing never
 *  un-files the notification — the in-app row is the notification. */
export async function announceFiled(
  row: CustomerNotificationRow,
  subscribers: readonly CustomerInboxSubscriber[] = CUSTOMER_INBOX_SUBSCRIBERS,
): Promise<void> {
  for (const subscriber of subscribers) {
    try {
      await subscriber.filed(row)
    } catch {
      /* Deliberately swallowed: out-of-app delivery is best-effort on top of
       * the inbox, and a transport that exists will log its own failures. */
    }
  }
}
