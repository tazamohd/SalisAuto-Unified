/** Workshop operations and floor screens: the service bays, checklists, tyre and
 *  vehicle storage, live tracking, quality control and the floor boards.
 *
 *  A barrel of its own because a barrel is a chunk. These screens lived in
 *  `domains/workshop`, whose chunk reached the ceiling in
 *  `scripts/check-bundle.mjs`; the answer there is to split, not to widen. */
import type { DomainScreens } from '../registry'
// ── BLK-013 wave 2 · pack AC ──
import { ServiceBayDashboard } from '../workshop-ops/ServiceBayDashboard'
import { ComputerVisionQC } from '../workshop-ops/ComputerVisionQC'
import { VehicleChecklist } from '../workshop-ops/VehicleChecklist'
import { DigitalVehicleWalkaround } from '../workshop-ops/DigitalVehicleWalkaround'
import { ServiceTemplates } from '../workshop-ops/ServiceTemplates'
import { TireManagement } from '../workshop-ops/TireManagement'
import { VehicleStorage } from '../workshop-ops/VehicleStorage'
import { LiveServiceTracking } from '../workshop-ops/LiveServiceTracking'
import { QualityControl } from '../quality-control/QualityControl'
// ── CC-10 · workshop floor ──
import { BlockedWork } from '../workshop-ops/BlockedWork'
import { ReceptionQueue } from '../workshop-ops/ReceptionQueue'
import { FloorBoard } from '../workshop-ops/FloorBoard'

export const SCREENS: DomainScreens = {
  // ── BLK-013 wave 2 · pack AC ──
  // Workshop operations A graduated from the feature kit to real screens
  // (Loaner-Vehicles stays in the workshop barrel).
  'Service-Bay-Dashboard': ServiceBayDashboard,
  'Computer-Vision-QC': ComputerVisionQC,
  'Vehicle-Checklist': VehicleChecklist,
  'Digital-Vehicle-Walkaround': DigitalVehicleWalkaround,
  'Service-Templates': ServiceTemplates,
  'Tire-Management': TireManagement,
  'Vehicle-Storage': VehicleStorage,
  'Live-Service-Tracking': LiveServiceTracking,
  // ── BLK-013 wave 2 · pack AH1 ──
  // Quality-Control graduated from the feature kit to a real screen reading
  // the quality_control register (jobcards module).
  'Quality-Control': QualityControl,
  // ── CC-10 · workshop floor ──
  // No design or feature-map entry exists for these two, so they are routed
  // explicitly in routes/index.tsx rather than through SCREENS / SPEC_SCREENS.
  'Blocked-Work': BlockedWork,
  'Reception-Queue': ReceptionQueue,
  // The stage board of every car on the floor, routed the same way.
  'Floor-Board': FloorBoard,
}
