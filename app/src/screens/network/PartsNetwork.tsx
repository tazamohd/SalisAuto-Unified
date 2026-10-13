/** The parts-network screens (BLK-004) — a garage-to-garage / garage-to-dealer
 *  parts supply network: who this workshop trades with, what it asked the
 *  network for, what came back, and what an accepted quotation became.
 *
 *  Every view here used to be an honest "no data source yet" shell, because
 *  none of it existed as a collection. All seven now read real data through
 *  `partsNetworkMembers`, `partsNetworkRequests`, `partsNetworkQuotations` and
 *  `partsNetworkOrders`. A view with nothing in it shows an `EmptyState` — a
 *  true statement about the network — rather than a gap card.
 *
 *  **The tenant boundary.** Nothing in this domain crosses it. A member is a
 *  directory entry this workshop keeps about a counterparty, not a window into
 *  another organization's data, and `direction` distinguishes what went out
 *  from what came in. `server/drizzle/0024_parts_network.sql` sets out why
 *  genuine cross-org sharing is deliberately out of scope rather than faked.
 *
 *  **Permissions.** Everything rides the `network` module, which already
 *  expressed parts-network authority: `v` to read, `c` to send a request or
 *  submit a quotation, `e` for the lifecycle moves, `d` to remove, and `a` —
 *  approval authority — to accept a quotation, because that commits money.
 *  `technician` holds nothing on `network`, so none of this is reachable for
 *  one. No grant was widened for this feature.
 */

/* The screens themselves live in `./parts-network/`, split by section; this
 * path stays the barrel the routes and tests import from. */
export {
  PartsNetworkDashboard,
  PartsNetworkRequests,
  PartsNetworkSendRequest,
  PartsNetworkIncoming,
} from './parts-network/requests'
export { PartsNetworkQuotations, PartsNetworkOrders } from './parts-network/trading'
export { PartsNetworkMembers, PartsSupplyNetwork } from './parts-network/members'
