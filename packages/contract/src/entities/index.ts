export * from './common'
export * from './branch'
export * from './customer'
export * from './vehicle'
export * from './vehicle-party'
export * from './appointment'
export * from './jobCard'
export * from './estimate'
export * from './invoice'
export * from './creditNote'
export * from './debitNote'
export * from './payment'
export * from './part'
export * from './crm'
export * from './declined-job'
export * from './inspection'
export * from './approval'
export * from './deliverySignoff'
/* -- MM-09: QR gate pass — the one-time release of a vehicle from the yard -- */
export * from './gatePass'
/* -- end MM-09 -- */
export * from './odometer'
export * from './cannedJob'
export * from './fleet'
export * from './department'
export * from './feedback'
export * from './public'
export * from './bankStatement'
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
export * from './dashboard-widget'
export * from './subscription'
export * from './org-decisions'
export * from './budget'
/* Phase 1 of the finance plan (docs/plans/FINANCE_ODOO_PARITY_PLAN.md): the
 * chart of accounts, manual journal entries and the fiscal period lock. */
export * from './ledger'
/* -- finance F1-01: chart of accounts (Odoo account.account) and account groups -- */
export * from './account'
/* `./ledger` and `./account` both declare the account write schemas, because
 * Phase 1 made the existing chart writable and finance F1-01 then replaced it
 * with Odoo's model. Two `export *`s declaring the same four names is an
 * ambiguous re-export: TypeScript drops them from the barrel and every
 * importer fails, which is what `coa-writers.ts` and `AccountFormModal` did
 * after the two lines met in a merge.
 *
 * F1-01 wins, explicitly rather than by file order. Its `accountCreate` is the
 * wider schema (`nameAr`, `reconcile`, `currency`, `deprecated`, `note`,
 * `groupId`), it is what `coa-writers.ts` and the ported form are built on,
 * and `type` is no longer an input at all — the `drizzle/0147` trigger derives
 * it from `accountType`.
 *
 * Phase 1's versions are left declared in `./ledger`, unexported from here and
 * marked there, rather than deleted: they differ in one rule that is a real
 * decision, not a detail. Phase 1 kept `code` and `type` out of
 * `accountUpdate` entirely, so re-coding any account was refused at the
 * boundary; F1-01 allows it until the account has journal lines. Phase 1's own
 * server tests assert the stricter rule and now encode a superseded one. */
export { accountCreate, accountUpdate, type AccountCreate, type AccountUpdate } from './account'
export * from './reorder'
export * from './portal'
export * from './compliance'
export * from './workshop-ops'
export * from './admin-platform'
export * from './ai'
// ── BLK-013 wave 2 · pack AH1 ──
export * from './csv'
export * from './data-import'
export * from './payment-token'
export * from './customer-app'
export * from './customer-work'
// ── MM-08 · customer notification preferences and marketing consent ──
export * from './customer-notification-preferences'
// ── BLK-013 wave 2 · pack AG ──
export * from './crm-loyalty'
// ── BLK-013 wave 2 · pack AD ──
export * from './vin'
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
/* ── BLK-013 pack T: time & attendance ── */
export * from './time-clock'
/* ── end pack T ── */
/* ── CC-01: per-job timer with pause reasons ── */
export * from './job-timer'
/* ── end CC-01 ── */
/* ── BLK-013 pack U: staff scheduling & reviews ── */
export * from './staff'
/* ── end pack U ── */
export * from './push'
export * from './ai'
export * from './commission'

/* ── RBAC matrix (admin) ── */
export * from './rbac-matrix'
export * from './user-access'
/* ── end RBAC matrix ── */
/* ── OC-06: the admin IP allowlist ── */
export * from './admin-ip-allowlist'
/* ── end OC-06 ── */
export * from './emerging'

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
/* ── Brief 4: shareable vehicle service history ── */
export * from './vehicle-history-share'
/* -- end shareable vehicle service history -- */
/* -- V5-SEG: saved customer segments -- */
export * from './customer-segment'
/* -- end V5-SEG -- */
/* -- 2030-XBS: stock per branch and the cross-branch view -- */
export * from './branch-stock'
/* -- end 2030-XBS -- */
/* ── Finance parity phase 2: payment terms, aging, partner ledger, allocation ── */
export * from './receivables'
/* ── end phase 2 ── */
/* ── Finance parity phase 3: bank statement import and the match queue ── */
export * from './bank-reconciliation'
/* ── end phase 3 ── */
// ── Workshop Flow · settings & HR ──
export * from './system-status'
// ── Workshop Flow · finance ──
export * from './daily-close'
/* -- Design port T10: ZATCA administration, read side -- */
export * from './zatca-admin'
/* -- end ZATCA administration -- */
