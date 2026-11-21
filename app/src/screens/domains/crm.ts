/** Screens owned by agent 09 — Customers / CRM.
 *
 *  Customers, vehicles, fleets and their detail pages; leads, opportunities, campaigns, segments and CRM tasks.
 *
 *  Nobody else edits this file. `screens/registry.ts` composes it with the other
 *  domains and refuses to let two of them claim the same screen name, which is
 *  why ten agents can add routes at once without meeting in `routes/index.tsx`.
 *
 *  A bare component renders in the operational shell. Use the object form to say
 *  otherwise — `shell: null` for a screen with no chrome, or a shell component
 *  this domain owns and imports here. */
import type { DomainScreens } from '../registry'
import { CustomerDetail } from '../registry/CustomerDetail'
import { VehicleDetail } from '../registry/VehicleDetail'
import { CustomerFeedback } from '../registry/CustomerFeedback'
import { FleetContract } from '../registry/FleetContract'
import { FleetPlan } from '../registry/FleetPlan'
import { FleetInvoice } from '../registry/FleetInvoice'
import { FleetPortal } from '../registry/FleetPortal'
import { NewCustomer } from '../registry/NewCustomer'
import { LeadDetail } from '../crm/LeadDetail'
import { CRMCalendar } from '../crm/CRMCalendar'
import { CustomersList } from '../crm/CustomersList'
import { CustomerReviews } from '../crm/CustomerReviews'
import { CustomerLtvAnalysis } from '../crm/CustomerLtvAnalysis'
// ── BLK-013 wave 2 · pack AG ──
import { AppointmentReminders } from '../crm/AppointmentReminders'

export const SCREENS: DomainScreens = {
  CustomerDetail,
  VehicleDetail,
  CustomerFeedback,
  FleetContract,
  // Workshop flow · fleet: the account's bulk-maintenance and statement pages.
  FleetPlan,
  FleetInvoice,
  // The fleet manager's own portal: awaiting estimates, vehicles in the workshop, budget.
  FleetPortal,
  /* PLAN.md §2 class B′: the «Add New Customer» modal of `Customers`, with
   * its vehicle, carved into a page under the canvas name. */
  NewCustomer,
  LeadDetail,
  CRMCalendar,
  'Customers-List': CustomersList,
  'Customer-Reviews-Ratings': CustomerReviews,
  'Customer-LTV-Analysis': CustomerLtvAnalysis,
  // ── BLK-013 wave 2 · pack AG ──
  // Graduated from a declarative FeatureDef onto appointment_reminders.
  'Appointment-Reminders': AppointmentReminders,
}
