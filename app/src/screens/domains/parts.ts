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
import { PartsAvailability } from '../parts/PartsAvailability'
import { BarcodeScanner } from '../parts/BarcodeScanner'
import { Interactive3DParts } from '../parts/Interactive3DParts'
import { PurchaseOrdersList } from '../parts/PurchaseOrdersList'
import { PartsCatalogue } from '../parts/PartsCatalogue'
import {
  PartsNetworkDashboard,
  PartsNetworkRequests,
  PartsNetworkIncoming,
} from '../network/PartsNetwork'
// ── Workshop Flow · parts ──
import { PartDetail } from '../parts/PartDetail'
import { PartsQuotes } from '../network/PartsQuotes'
// ── Workshop Flow · spare parts flow (P1–P3) ──
import { PartsDesk } from '../parts/PartsDesk'
import { PartsApproval } from '../parts/PartsApproval'
import { PartsReceiving } from '../parts/PartsReceiving'
import { CustomerAppShell } from '@/components/shell/LazyCustomerAppShell'

export const SCREENS: DomainScreens = {
  InventoryReports,
  'Inventory-Management': InventoryManagement,
  'Internal-Warehouse': InternalWarehouse,
  'Spare-Parts': SparePartsList,
  'Parts-Marketplace': PartsMarketplace,
  'Dynamic-Pricing': DynamicPricing,
  Suppliers: SuppliersList,
  'Automated-Reordering': AutomatedReordering,
  // BLK-013 wave 2 (pack AB): the feature-map auto-reorder route is the same
  // capability as Automated-Reordering — one reorderRules collection, one
  // evaluation — so both names mount the one component rather than two that
  // could disagree about what a reorder rule is.
  'Parts-Auto-Reorder': AutomatedReordering,
  'Parts-Availability': PartsAvailability,
  'Barcode-Scanner': BarcodeScanner,
  'Interactive-3D-Parts': Interactive3DParts,
  'Purchase-Orders': PurchaseOrdersList,
  /* TecDoc parts catalogue: the boundary screen — status, the server's own
   * refusal, the lookup log, and a part's catalogue references. */
  'Parts-Catalogue': PartsCatalogue,
  // These three feature-map routes duplicated PartsNetwork.tsx's own
  // dashboard/requests/incoming screens under a second, spec-only path —
  // right down to a second copy of the same fabricated fixture rows
  // PartsNetwork.tsx already had converted to an honest gap state
  // (project-control/SOURCE_RECONCILIATION.md, BLK-004 wave 1). Point them
  // at the real, already-fixed components instead of maintaining two.
  'Parts-Network-Dashboard': PartsNetworkDashboard,
  'Parts-Network-My-Requests': PartsNetworkRequests,
  'Parts-Network-Incoming-Requests': PartsNetworkIncoming,
  // ── Workshop Flow · parts ── routed by path parameter (PARTS_FLOW_ROUTES)
  'Part-Detail': PartDetail,
  'Parts-Quotes': PartsQuotes,
  // ── Workshop Flow · spare parts flow (P1–P3) ── routed by PARTS_FLOW_ROUTES
  'Parts-Desk': PartsDesk,
  'Parts-Receiving': PartsReceiving,
  // The customer's approval renders in the customer frame, not the operational shell.
  'Parts-Approval': { component: PartsApproval, shell: CustomerAppShell },
}
