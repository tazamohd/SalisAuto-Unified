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
import { ServiceBayDashboard } from '../workshop-ops/ServiceBayDashboard'
import { LiveServiceTracking } from '../workshop-ops/LiveServiceTracking'
import { QualityControl } from '../workshop-ops/QualityControl'
import { DigitalVehicleWalkaround, VehicleChecklist, VideoEstimates } from '../workshop-ops/InspectionViews'
import { DiagnosticsObdHub } from '../workshop-ops/DiagnosticsObdHub'
import { OemSoftwareSubscriptions } from '../workshop-ops/OemSoftwareSubscriptions'
import { AppointmentReminders } from '../workshop-ops/AppointmentReminders'
import { VehicleStorage } from '../mobility/VehicleStorage'
import { TireManagement } from '../mobility/TireManagement'
import { VehicleHealthMonitoring } from '../mobility/VehicleHealthMonitoring'
import { VinDecoder } from '../mobility/VinDecoder'

export const SCREENS: DomainScreens = {
  JobCardDetail,
  ApprovalInbox,
  DeclinedJobs,
  CannedJobs,
  EstimateDetail,
  AppointmentCalendar,
  TechnicianSchedule,
  TechnicianKB,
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
  // BLK-013 wave 2 (pack AC): the workshop service-operation feature-map screens,
  // graduated from the kit's zero tiles to recorded data. Service Templates is
  // the canned-job catalogue under its feature-map name — one collection, one
  // component, so the two cannot disagree about what a template is.
  'Service-Templates': CannedJobs,
  'Service-Bay-Dashboard': ServiceBayDashboard,
  'Live-Service-Tracking': LiveServiceTracking,
  'Quality-Control': QualityControl,
  'Video-Estimates': VideoEstimates,
  'Vehicle-Checklist': VehicleChecklist,
  'Digital-Vehicle-Walkaround': DigitalVehicleWalkaround,
  'Diagnostics-OBD-Hub': DiagnosticsObdHub,
  'OEM-Software-Subscriptions': OemSoftwareSubscriptions,
  'Appointment-Reminders': AppointmentReminders,
  // BLK-013 wave 2 (pack AD): four vehicle feature-map screens graduate from
  // the generic kit to real implementations over the mobility registers.
  'Vehicle-Storage': VehicleStorage,
  'Tire-Management': TireManagement,
  'Vehicle-Health-Monitoring': VehicleHealthMonitoring,
  'VIN-Decoder': VinDecoder,
}
