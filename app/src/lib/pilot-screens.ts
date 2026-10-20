/** The screens a pilot workshop touches on a phone, in the order of the day:
 *  intake → inspection → estimate → approval → repair → QC → delivery →
 *  invoice → payment. These are the screens MVP-25 verified at 390px, and the
 *  only ones the phone touch-target rule in `styles/index.css` applies to.
 *
 *  Names are SCREEN_MODULE names, the same keys `RequireAccess` is given. */
export const PILOT_SCREENS: ReadonlySet<string> = new Set([
  'Dashboard',
  'Appointments',
  'WorkshopCheckIn',
  'WorkshopInspection',
  'Customers',
  'CustomerDetail',
  'Vehicles',
  'VehicleDetail',
  'JobCards',
  'JobCardDetail',
  'JobDetail',
  'TechnicianPortal.JobDetail',
  'WorkshopEstimate',
  'Estimates',
  'EstimateDetail',
  'ApprovalInbox',
  'CustomerApproval',
  'WorkshopSignature',
  'WorkshopQC',
  'WorkshopDelivery',
  'InvoiceCreate',
  'Invoices',
  'InvoiceDetail',
  'Payments',
])
