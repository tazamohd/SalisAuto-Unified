/** Screens owned by agent 08 — Workshop / Mini ERP.
 *
 *  The connected check-in → inspection → estimate → job card → QC → delivery → invoice chain, plus diagnostics, the approval inbox and the technician schedule.
 *
 *  Nobody else edits this file. `screens/registry.ts` composes it with the other
 *  domains and refuses to let two of them claim the same screen name, which is
 *  why ten agents can add routes at once without meeting in `routes/index.tsx`.
 *
 *  A bare component renders in the operational shell. Use the object form to say
 *  otherwise — `shell: null` for a screen with no chrome, or a shell component
 *  this domain owns and imports here. */
import type { DomainScreens } from '../registry'
import { TechnicianShell } from '@/components/shell/TechnicianShell'
import { JobCardDetail } from '../workshop/JobCardDetail'
import { ApprovalInbox } from '../workshop/ApprovalInbox'
import { DeclinedJobs } from '../workshop/DeclinedJobs'
import { CannedJobs } from '../workshop/CannedJobs'
import { EstimateDetail } from '../workshop/EstimateDetail'
import { AppointmentCalendar } from '../workshop/AppointmentCalendar'
import { TechnicianSchedule } from '../workshop/TechnicianSchedule'
import { TechnicianKB } from '../workshop/TechnicianKB'
import { OBDDiagnostics } from '../workshop/OBDDiagnostics'
import { DiagnosticReport } from '../workshop/DiagnosticReport'
import { WorkshopReports } from '../workshop/WorkshopReports'
import { CustomerApproval } from '../workshop/CustomerApproval'
import { WorkshopCalendar } from '../workshop/WorkshopCalendar'
import { VehiclesList } from '../workshop/VehiclesList'
import { VehicleHistory } from '../workshop/VehicleHistory'
import { VehicleInspections } from '../workshop/VehicleInspections'
import { FleetTracking } from '../workshop/FleetTracking'
import { TowingAssistance } from '../workshop/TowingAssistance'
import { LoanerVehicles } from '../fleet/LoanerVehicles'
import { TowingServices } from '../fleet/TowingServices'
// ── MM-04: the fuel log ──
import { FuelLog } from '../fleet/FuelLog'
// ── MM-05: per-vehicle cost of ownership ──
import { VehicleCostReport } from '../workshop/VehicleCostReport'
// ── BLK-013 wave 2 · pack AD ──
import { VinDecoder } from '../workshop/VinDecoder'
import { VehicleHealthMonitoring } from '../workshop/VehicleHealthMonitoring'
import { DiagnosticsObdHub } from '../workshop/DiagnosticsObdHub'
import { VideoEstimates } from '../workshop/VideoEstimates'
import { RoutingOptimizer } from '../workshop/RoutingOptimizer'
import { OemSoftwareSubscriptions } from '../admin/OemSoftwareSubscriptions'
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
import { BookAppointment } from '../workshop/BookAppointment'

export const SCREENS: DomainScreens = {
  JobCardDetail,
  ApprovalInbox,
  DeclinedJobs,
  CannedJobs,
  EstimateDetail,
  AppointmentCalendar,
  /* The technician's own two screens wear the technician's chrome (4.3.3 ·
   * RT5): the schedule and the knowledge base are workshop screens that the
   * technician opens from their own workspace, and they used to break out of
   * the portal shell into the operational one. The shell is role-aware, so the
   * service advisor who plans the week still gets the operational chrome. */
  TechnicianSchedule: { component: TechnicianSchedule, shell: TechnicianShell },
  TechnicianKB: { component: TechnicianKB, shell: TechnicianShell },
  OBDDiagnostics,
  DiagnosticReport,
  WorkshopReports,
  CustomerApproval,
  'Workshop-Calendar': WorkshopCalendar,
  'Vehicles-List': VehiclesList,
  'Vehicle-History': VehicleHistory,
  'Vehicle-Inspections': VehicleInspections,
  'Fleet-Tracking': FleetTracking,
  'Towing-Assistance': TowingAssistance,
  // Fleet-service feature-map screens graduated from the generic kit to their
  // real implementations, alongside the Fleet-Tracking / Towing-Assistance family.
  'Loaner-Vehicles': LoanerVehicles,
  'Towing-Services': TowingServices,
  // ── MM-04: the fuel log ──
  // The fills each vehicle was put in, and the reconciliation that reads them
  // back. Reads the `fuelLogs` collection and the server's reconciliation
  // report; the CSV import is a bespoke endpoint.
  'Fuel-Log': FuelLog,
  // ── MM-05: the per-vehicle cost report ──
  // What keeping a vehicle running has cost, per vehicle and per fleet. Reads
  // the server's `GET /vehicle-costs` aggregate; the screen displays it and
  // never sums a money column itself.
  'Vehicle-Cost-Report': VehicleCostReport,
  // ── BLK-013 wave 2 · pack AD ──
  // Feature-map screens graduated from the generic kit (their FeatureDefs are
  // removed from screens/feature/definitions.ts) onto real collections.
  'VIN-Decoder': VinDecoder,
  'Vehicle-Health-Monitoring': VehicleHealthMonitoring,
  'Diagnostics-OBD-Hub': DiagnosticsObdHub,
  'Video-Estimates': VideoEstimates,
  'Routing-Optimizer': RoutingOptimizer,
  'OEM-Software-Subscriptions': OemSoftwareSubscriptions,
  // ── BLK-013 wave 2 · pack AC ──
  // Workshop operations A graduated from the feature kit to real screens
  // (Loaner-Vehicles above was already mapped; it now reads real data too).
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
  // BookAppointment.dc.html — the booking form as a page, routed in FLOOR_ROUTES.
  BookAppointment,
}
