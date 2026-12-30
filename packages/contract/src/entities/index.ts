export * from './common'
export * from './branch'
export * from './customer'
export * from './vehicle'
export * from './vehicle-party'
export * from './appointment'
export * from './jobCard'
export * from './estimate'
export * from './customer-signature'
export * from './invoice'
export * from './journal'
export * from './journal-search'
export * from './creditNote'
export * from './debitNote'
export * from './payment'
export * from './part'
export * from './crm'
export * from './declined-job'
export * from './inspection'
export * from './inspection-points'
export * from './job-total'
export * from './job-card-note'
export * from './repair-guide'
export * from './technician-skills'
export * from './diagnostics'
export * from './approval'
export * from './arrivalSignoff'
export * from './deliverySignoff'
/* -- MM-09: QR gate pass — the one-time release of a vehicle from the yard -- */
export * from './gatePass'
/* -- end MM-09 -- */
export * from './odometer'
export * from './cannedJob'
export * from './service-catalog'
export * from './fleet'
export * from './fleet-portal'
export * from './department'
export * from './technician'
export * from './feedback'
export * from './reviews'
export * from './campaign-sends'
export * from './public'
export * from './bankStatement'
export * from './bank-reconciliation'
export * from './savedReport'
export * from './insurance'
export * from './loan'
export * from './hr'
export * from './procurement'
export * from './warranty'
/* -- GL-07: customer part warranties and supplier/OEM claims -- */
export * from './partWarranty'
/* -- end GL-07 -- */
export * from './notification'
export * from './parts-network'
export * from './warehouse'
export * from './training'
export * from './certification'
export * from './training-session'
export * from './dashboard-widget'
export * from './subscription'
export * from './org-decisions'
export * from './budget'
/* -- finance F1-01: chart of accounts (Odoo account.account) and account groups -- */
export * from './account'
export * from './finance-template'
export * from './move'
export * from './partner'
export * from './payment-term'
export * from './tax'
export * from './payment-method-line'
export * from './account-payment'
export * from './partial-reconcile'
/* -- finance F1-09: trial balance by period and the General Ledger -- */
export * from './ledger-report'
/* -- finance F2-07: manual journal entries, reversals and the period lock -- */
export * from './ledger'
/* -- finance F2-08: the year-end close, the one posting exempt from the lock -- */
export * from './year-end'
export * from './reorder'
export * from './portal'
/* -- F-226: per-user language/theme, following the account across devices -- */
export * from './user-preferences'
export * from './compliance'
export * from './workshop-ops'
export * from './admin-platform'
export * from './ai'
// ── BLK-013 wave 2 · pack AH1 ──
export * from './csv'
export * from './data-import'
export * from './import-templates'
export * from './odoo-import'
export * from './payment-token'
export * from './customer-app'
export * from './card-payments'
export * from './customer-work'
export * from './customer-booking'
// ── MM-08 · customer notification preferences and marketing consent ──
export * from './customer-notification-preferences'
// ── BLK-013 wave 2 · pack AG ──
export * from './crm-loyalty'
// ── BLK-013 wave 2 · pack AD ──
export * from './vin'
export * from './vin-service'
export * from './routing'
export * from './towing'
export * from './vehicle-health'
export * from './document-expiry'
export * from './maintenance-schedule'
export * from './fuel-log'
export * from './service-reminder'
export * from './estimate-video'
export * from './oem-subscription'
// ── BLK-013 wave 2 · pack AH2 ──
export * from './document-template'
export * from './document-template-starters'
export * from './document'
/* `documentUpdate` is named explicitly rather than left to the star export.
 * `document-expiry` used to declare a second shape by that name — the one
 * this file's writers (`writers-admin.ts`) and the screens do not use — and
 * two star exports of one name are an ambiguity the compiler refuses. The
 * expiry entity keeps its own shapes under their own names now
 * (`vehicleDocumentUpdate`), so the document's stays reachable under the one
 * name everyone already imports it by. */
export { documentUpdate } from './document'
export type { DocumentUpdate } from './document'
export * from './franchise'
export * from './workshop-tool'
export * from './sales-playbook'
export * from './sales-target'
// ── BLK-013 wave 2 · pack AC ──
export * from './workshop-ops'
// ── MVP-12 · Quality Control (F-045) ──
export * from './quality-control'
/* ── BLK-013 pack P: settings ── */
export * from './org-settings'
/* ── end pack P ── */
/* ── BLK-013 pack Q: platform administration ── */
export * from './organization'
/* ── end pack Q ── */
/* ── BLK-013 pack R: call center ── */
export * from './call-log'
/* ── end pack R ── */
/* ── BLK-013 pack S: accounts payable & refunds ── */
export * from './supplierBill'
/* ── end pack S ── */

/* ── finance F2-09: aging and the partner ledger ── */
export * from './aging'
/* ── end F2-09 ── */
/* ── BLK-013 pack T: time & attendance ── */
export * from './time-clock'
/* ── end pack T ── */
/* ── CC-01: per-job timer with pause reasons ── */
export * from './job-timer'
/* ── end CC-01 ── */
/* ── BLK-013 pack U: staff scheduling & reviews ── */
export * from './staff'
export * from './rotation'
/* ── end pack U ── */
export * from './push'
export * from './ai'
export * from './commission'

/* ── RBAC matrix (admin) ── */
export * from './rbac-matrix'
export * from './user-access'
/* ── end RBAC matrix ── */
export * from './auth'
/* ── OC-06: the admin IP allowlist ── */
export * from './admin-ip-allowlist'
/* ── end OC-06 ── */
export * from './emerging'
export * from './expense'

/* ── GV-02: vehicle and driver document verification ── */
export * from './document-verification'
/* ── end GV-02 ── */
/* -- MM-11: promotions and discount codes -- */
export * from './promotion'
/* -- end MM-11 -- */
/* -- MM-01: driver master record -- */
export * from './driver'
/* -- end MM-01 -- */
/* -- CC-10: blocked work, reception queue, waiting-room display -- */
export * from './workshop-floor'
/* -- end CC-10 -- */
/* -- GL-05: technician part requests -- */
export * from './job-part-request'
/* -- end GL-05 -- */
/* -- V5-01: business registration and verification states -- */
export * from './registration'
/* -- end V5-01 -- */
/* -- V5-03: the Integration Center's one status model -- */
export * from './integration-center'
export * from './card-accounts'
export * from './parts-catalog'
/* -- end V5-03 -- */
/* -- V5-04: data retention policies and the data-class taxonomy -- */
export * from './retention'
/* -- end V5-04 -- */
/* -- OC-03: consent and data-subject erasure -- */
export * from './erasure-request'
/* -- end OC-03 -- */

/* -- OC-07: support impersonation and time-limited accounts -- */
export * from './impersonation'
/* -- end OC-07 -- */
/* -- MM-05: per-vehicle cost of ownership -- */
export * from './vehicle-cost'
/* -- end MM-05 -- */

/* -- repair authorization workspace: insurer-funded repairs, stage by stage -- */
export * from './repair-case'
/* -- end repair authorization -- */
/* -- V5-02: brand identity and the branded document engine -- */
export * from './brand-profile'
/* -- end V5-02 -- */
/* -- OC-03: PDPL consent register and data-subject requests -- */
export * from './pdpl'
/* -- end OC-03 -- */
/* ── V5-09: workflow definitions and runs ── */
export * from './workflow'
/* ── D-26: the Workflow Builder's canvas-document collection ── */
export * from './workflow-definition'
/* -- MVP-27: pilot onboarding — opening balances — */
export * from './opening-balance'
/* -- end MVP-27 -- */

/* -- MVP-26 · C050: observability posture and the alert catalogue -- */
export * from './observability'
/* -- end MVP-26 -- */

/* ── Brief 4: shareable vehicle service history ── */
export * from './vehicle-history-share'
/* -- end shareable vehicle service history -- */
/* -- V5-SEG: saved customer segments -- */
export * from './customer-segment'
/* -- end V5-SEG -- */
/* -- 2030-XBS: stock per branch and the cross-branch view -- */
export * from './branch-stock'
/* -- end 2030-XBS -- */
// ── Workshop Flow · settings & HR ──
export * from './system-status'
// ── Workshop Flow · finance ──
export * from './daily-close'
/* -- Design port T10: ZATCA administration, read side -- */
export * from './zatca-admin'
/* -- end ZATCA administration -- */
/* -- Job core C1/C2: payer, estimate versions, approvals, QC rounds -- */
export * from './job-core'
/* -- Spare parts flow (C4): requests, RFQs, quotes, customer approval, GRN, 3-way match -- */
export * from './parts-flow'
/* -- Billing core (C3): invoice kind, billing status, allocations, exposure, short pay -- */
export * from './billing'
/* -- Fleet (C5) and insurance (C6) payer flows -- */
export * from './fleet-flow'
export * from './insurance-flow'
/* -- HR: employee cost breakdown -- */
export * from './employee-cost'
/* -- end employee cost breakdown -- */
/* BOARD-049: the technicians and bays board. */
export * from './technician-board'
export * from './technician-kpis'
/* BOARD-011: the staff customer list and its figures. */
export * from './customer-register'
export * from './customer-note'
export * from './vehicle-register'
export * from './audit-phrases'
