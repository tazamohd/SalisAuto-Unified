/** Screens owned by agent 10 — Parts / Inventory.
 *
 *  Stock invariants, reservations and movements: inventory, spare parts, warehouses, the parts marketplace and the parts network.
 *
 *  Nobody else edits this file. `screens/registry.ts` composes it with the other
 *  domains and refuses to let two of them claim the same screen name, which is
 *  why ten agents can add routes at once without meeting in `routes/index.tsx`.
 *
 *  A bare component renders in the operational shell. Use the object form to say
 *  otherwise — `shell: null` for a screen with no chrome, or a shell component
 *  this domain owns and imports here. */
import type { DomainScreens } from '../registry'
import { InventoryReports } from '../feature/InventoryReports'
import { InventoryManagement } from '../inventory/InventoryManagement'
import { InternalWarehouse } from '../inventory/InternalWarehouse'
import { SparePartsList } from '../parts/SparePartsList'
import { PartsMarketplace } from '../parts/PartsMarketplace'
import { DynamicPricing } from '../parts/DynamicPricing'
import { SuppliersList } from '../parts/SuppliersList'
import { AutomatedReordering } from '../parts/AutomatedReordering'
import { BarcodeScanner } from '../parts/BarcodeScanner'
import { PartsAvailability } from '../parts/PartsAvailability'
import { Interactive3DParts } from '../parts/Interactive3DParts'
import { PurchaseOrdersList } from '../parts/PurchaseOrdersList'
import {
  PartsNetworkDashboard,
  PartsNetworkRequests,
  PartsNetworkIncoming,
} from '../network/PartsNetwork'

export const SCREENS: DomainScreens = {
  InventoryReports,
  'Inventory-Management': InventoryManagement,
  'Internal-Warehouse': InternalWarehouse,
  'Spare-Parts': SparePartsList,
  'Parts-Marketplace': PartsMarketplace,
  'Dynamic-Pricing': DynamicPricing,
  Suppliers: SuppliersList,
  'Automated-Reordering': AutomatedReordering,
  /* F-056. The feature-map route `/parts-auto-reorder` is the spec-only name
   * for the same reorder-rules collection F-060 already reads. Registering it
   * here lets the route graduate from the kit to the real screen — the same
   * pattern the three PartsNetwork aliases below use. */
  'Parts-Auto-Reorder': AutomatedReordering,
  'Barcode-Scanner': BarcodeScanner,
  'Interactive-3D-Parts': Interactive3DParts,
  'Purchase-Orders': PurchaseOrdersList,
  // These three feature-map routes duplicated PartsNetwork.tsx's own
  // dashboard/requests/incoming screens under a second, spec-only path —
  // right down to a second copy of the same fabricated fixture rows
  // PartsNetwork.tsx already had converted to an honest gap state
  // (project-control/SOURCE_RECONCILIATION.md, BLK-004 wave 1). Point them
  // at the real, already-fixed components instead of maintaining two.
  'Parts-Network-Dashboard': PartsNetworkDashboard,
  'Parts-Network-My-Requests': PartsNetworkRequests,
  'Parts-Network-Incoming-Requests': PartsNetworkIncoming,
  'Parts-Availability': PartsAvailability,
}
