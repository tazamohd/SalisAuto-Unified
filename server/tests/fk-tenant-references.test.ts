/** ADR-009, Tier 1 and Tier 2 reference integrity (MVP-09 / C027).
 *
 *  Until `drizzle/0137` and `drizzle/0138`, every money document's lines,
 *  every payment, every ledger line, the stock ledger and every ownership
 *  link were held together by application code alone — the registry reported
 *  each as INFERRED, a naming convention with no constraint behind it. The
 *  constraints those migrations add are composite and tenant-scoped, which is
 *  the whole point: `org_id` is part of the key, so the database itself
 *  refuses both an orphan (a payment naming an invoice that was never
 *  written) and a cross-tenant link (a payment naming *another organization's*
 *  invoice — a link RLS would then hide from every reader in this tenant).
 *
 *  The first block walks `pg_constraint` and asserts the constraint inventory
 *  one row per reference: it is the reviewed decision record for every
 *  Tier 1/Tier 2 reference, and it fails the moment someone drops one or
 *  re-shapes it back to a single-column key. The last block asserts the
 *  opposite for the references ADR-009 leaves convention-only on purpose —
 *  polymorphic and navigational links must not quietly gain a key.
 *
 *  Between them, the adversarial cases: an orphan write, a cross-tenant
 *  write, and a multi-row transaction whose bad row rolls the whole thing
 *  back — no partial write survives.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import { createDb, type DbHandle } from '../src/db/client'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle
let admin: DbHandle

beforeAll(async () => {
  const env = await resetDatabase()
  handle = createDb(env.DATABASE_URL)
  /* VALIDATE CONSTRAINT is a DDL privilege: it needs the table owner, which
   * is the admin role — `salis_app` is deliberately not the owner, so RLS
   * applies to everything it touches. */
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
}, 120_000)

afterAll(async () => {
  if (handle) await handle.close()
  if (admin) await admin.close()
})

/** A 26-character ULID-shaped id, unique per call. */
let n = 0
const id = () => `01S09R${String(++n).padStart(20, '0')}`

const ACTOR = '01S09RACTOR0000000000000AA'

/** drizzle-orm 0.45 wraps query failures in a `DrizzleQueryError`; the
 *  SQLSTATE lives down the cause chain. Same helper as
 *  `business-rules-section-12.test.ts`. */
function pgError(error: unknown): { code?: string; constraint_name?: string; message?: string } {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: string; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate
    current = candidate.cause
  }
  return (error ?? {}) as { code?: string; constraint_name?: string; message?: string }
}

/** Runs `fn` under the seed org's own tenant context, the plane a handler
 *  writes on. */
function inOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(handle.db, systemPrincipal(SEED.orgId, ACTOR), fn)
}

/** …and the same for the neighbour org, whose rows the seed org must never be
 *  able to name. */
function inOtherOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(handle.db, systemPrincipal(SEED.otherOrgId, ACTOR), fn)
}

async function errorInOrg(statement: ReturnType<typeof sql>) {
  try {
    await inOrg((tx) => tx.execute(statement))
    return null
  } catch (error) {
    return pgError(error)
  }
}

async function rowsInOrg<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return inOrg(async (tx) => (await tx.execute(statement)) as unknown as T[])
}

/* ────────────────── the constraint inventory, one row per reference ─────── */

/** Every Tier 1 (money & stock) and Tier 2 (ownership) reference ADR-009
 *  decided on, with the constraint `0137`/`0138` gives it. `references` is
 *  the exact `pg_get_constraintdef` shape expected — composite, tenant-
 *  scoped, RESTRICT — so a regression to a single-column key is a diff,
 *  not a silent weakening. */
const EXPECTED_FKS: ReadonlyArray<{ conname: string; references: string }> = [
  // ── Tier 1: money & stock (0137) ──
  { conname: 'invoice_lines_invoice_fk', references: 'FOREIGN KEY (org_id, invoice_id) REFERENCES invoices(org_id, id) ON DELETE RESTRICT' },
  { conname: 'payments_invoice_fk', references: 'FOREIGN KEY (org_id, invoice_id) REFERENCES invoices(org_id, id) ON DELETE RESTRICT' },
  { conname: 'invoices_estimate_fk', references: 'FOREIGN KEY (org_id, estimate_id) REFERENCES estimates(org_id, id) ON DELETE RESTRICT' },
  { conname: 'estimate_lines_estimate_fk', references: 'FOREIGN KEY (org_id, estimate_id) REFERENCES estimates(org_id, id) ON DELETE RESTRICT' },
  { conname: 'declined_jobs_estimate_fk', references: 'FOREIGN KEY (org_id, estimate_id) REFERENCES estimates(org_id, id) ON DELETE RESTRICT' },
  { conname: 'journal_lines_entry_fk', references: 'FOREIGN KEY (org_id, journal_entry_id) REFERENCES journal_entries(org_id, id) ON DELETE RESTRICT' },
  { conname: 'journal_lines_account_fk', references: 'FOREIGN KEY (org_id, account_id) REFERENCES chart_of_accounts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'payroll_lines_run_fk', references: 'FOREIGN KEY (org_id, payroll_run_id) REFERENCES payroll_runs(org_id, id) ON DELETE RESTRICT' },
  { conname: 'payroll_lines_employee_fk', references: 'FOREIGN KEY (org_id, employee_id) REFERENCES employees(org_id, id) ON DELETE RESTRICT' },
  { conname: 'purchase_order_lines_po_fk', references: 'FOREIGN KEY (org_id, purchase_order_id) REFERENCES purchase_orders(org_id, id) ON DELETE RESTRICT' },
  { conname: 'requisition_lines_requisition_fk', references: 'FOREIGN KEY (org_id, requisition_id) REFERENCES requisitions(org_id, id) ON DELETE RESTRICT' },
  { conname: 'loan_repayments_contract_fk', references: 'FOREIGN KEY (org_id, loan_contract_id) REFERENCES loan_contracts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'insurance_claims_policy_fk', references: 'FOREIGN KEY (org_id, policy_id) REFERENCES insurance_policies(org_id, id) ON DELETE RESTRICT' },
  { conname: 'inventory_movements_part_fk', references: 'FOREIGN KEY (org_id, part_id) REFERENCES parts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'canned_job_lines_canned_job_fk', references: 'FOREIGN KEY (org_id, canned_job_id) REFERENCES canned_jobs(org_id, id) ON DELETE RESTRICT' },
  { conname: 'bank_statements_receipt_fk', references: 'FOREIGN KEY (org_id, matched_receipt_id) REFERENCES receipts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'parts_network_orders_quotation_fk', references: 'FOREIGN KEY (org_id, quotation_id) REFERENCES parts_network_quotations(org_id, id) ON DELETE RESTRICT' },
  { conname: 'parts_network_orders_request_fk', references: 'FOREIGN KEY (org_id, request_id) REFERENCES parts_network_requests(org_id, id) ON DELETE RESTRICT' },
  // ── 0137's conversions of the 0024 single-column keys ──
  { conname: 'parts_network_quotations_request_fk', references: 'FOREIGN KEY (org_id, request_id) REFERENCES parts_network_requests(org_id, id) ON DELETE RESTRICT' },
  { conname: 'parts_network_members_supplier_fk', references: 'FOREIGN KEY (org_id, supplier_id) REFERENCES suppliers(org_id, id) ON DELETE RESTRICT' },
  // ── Tier 2: ownership & scope (0138) ──
  { conname: 'users_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'user_sessions_user_fk', references: 'FOREIGN KEY (org_id, user_id) REFERENCES users(org_id, id) ON DELETE RESTRICT' },
  { conname: 'technicians_user_fk', references: 'FOREIGN KEY (org_id, user_id) REFERENCES users(org_id, id) ON DELETE RESTRICT' },
  { conname: 'vehicles_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'customers_fleet_fk', references: 'FOREIGN KEY (org_id, fleet_id) REFERENCES fleets(org_id, id) ON DELETE RESTRICT' },
  { conname: 'job_cards_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'job_cards_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'timesheets_employee_fk', references: 'FOREIGN KEY (org_id, employee_id) REFERENCES employees(org_id, id) ON DELETE RESTRICT' },
  { conname: 'leave_requests_employee_fk', references: 'FOREIGN KEY (org_id, employee_id) REFERENCES employees(org_id, id) ON DELETE RESTRICT' },
  { conname: 'leave_requests_approver_fk', references: 'FOREIGN KEY (org_id, approver_id) REFERENCES users(org_id, id) ON DELETE RESTRICT' },
  // ── Finance F1-06: taxes (0152) ──
  { conname: 'account_taxes_account_fk', references: 'FOREIGN KEY (org_id, account_id) REFERENCES chart_of_accounts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'account_taxes_refund_account_fk', references: 'FOREIGN KEY (org_id, refund_account_id) REFERENCES chart_of_accounts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'account_tax_grids_tax_fk', references: 'FOREIGN KEY (org_id, tax_id) REFERENCES account_taxes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'account_tax_grids_grid_fk', references: 'FOREIGN KEY (org_id, grid_id) REFERENCES tax_grids(org_id, id) ON DELETE RESTRICT' },
  { conname: 'journal_lines_tax_fk', references: 'FOREIGN KEY (org_id, tax_id) REFERENCES account_taxes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'invoice_lines_tax_fk', references: 'FOREIGN KEY (org_id, tax_id) REFERENCES account_taxes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'invoice_lines_income_account_fk', references: 'FOREIGN KEY (org_id, income_account_id) REFERENCES chart_of_accounts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'credit_note_lines_tax_fk', references: 'FOREIGN KEY (org_id, tax_id) REFERENCES account_taxes(org_id, id) ON DELETE RESTRICT' },
  // ── Finance F1-07: payments and matching (0153) ──
  { conname: 'payment_method_lines_journal_fk', references: 'FOREIGN KEY (org_id, journal_id) REFERENCES account_journals(org_id, id) ON DELETE RESTRICT' },
  { conname: 'payment_method_lines_payment_account_fk', references: 'FOREIGN KEY (org_id, payment_account_id) REFERENCES chart_of_accounts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'account_payments_partner_fk', references: 'FOREIGN KEY (org_id, partner_id) REFERENCES partners(org_id, id) ON DELETE RESTRICT' },
  { conname: 'account_payments_journal_fk', references: 'FOREIGN KEY (org_id, journal_id) REFERENCES account_journals(org_id, id) ON DELETE RESTRICT' },
  { conname: 'account_payments_method_line_fk', references: 'FOREIGN KEY (org_id, payment_method_line_id) REFERENCES payment_method_lines(org_id, id) ON DELETE RESTRICT' },
  { conname: 'account_payments_move_fk', references: 'FOREIGN KEY (org_id, move_id) REFERENCES journal_entries(org_id, id) ON DELETE RESTRICT' },
  { conname: 'account_payments_reversal_move_fk', references: 'FOREIGN KEY (org_id, reversal_move_id) REFERENCES journal_entries(org_id, id) ON DELETE RESTRICT' },
  { conname: 'journal_line_partial_reconciles_debit_line_fk', references: 'FOREIGN KEY (org_id, debit_line_id) REFERENCES journal_lines(org_id, id) ON DELETE RESTRICT' },
  { conname: 'journal_line_partial_reconciles_credit_line_fk', references: 'FOREIGN KEY (org_id, credit_line_id) REFERENCES journal_lines(org_id, id) ON DELETE RESTRICT' },
  { conname: 'credit_note_lines_income_account_fk', references: 'FOREIGN KEY (org_id, income_account_id) REFERENCES chart_of_accounts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'debit_note_lines_tax_fk', references: 'FOREIGN KEY (org_id, tax_id) REFERENCES account_taxes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'debit_note_lines_income_account_fk', references: 'FOREIGN KEY (org_id, income_account_id) REFERENCES chart_of_accounts(org_id, id) ON DELETE RESTRICT' },
  // ── Parts network part lines (0155) ──
  { conname: 'parts_network_request_lines_request_fk', references: 'FOREIGN KEY (org_id, request_id) REFERENCES parts_network_requests(org_id, id) ON DELETE RESTRICT' },
  { conname: 'parts_network_quotation_lines_quotation_fk', references: 'FOREIGN KEY (org_id, quotation_id) REFERENCES parts_network_quotations(org_id, id) ON DELETE RESTRICT' },
  { conname: 'parts_network_quotation_lines_request_line_fk', references: 'FOREIGN KEY (org_id, request_line_id) REFERENCES parts_network_request_lines(org_id, id) ON DELETE RESTRICT' },
  { conname: 'parts_network_order_lines_order_fk', references: 'FOREIGN KEY (org_id, order_id) REFERENCES parts_network_orders(org_id, id) ON DELETE RESTRICT' },
  { conname: 'parts_network_order_lines_request_line_fk', references: 'FOREIGN KEY (org_id, request_line_id) REFERENCES parts_network_request_lines(org_id, id) ON DELETE RESTRICT' },
  // ── ADR-009 follow-up 5: money & stock keys converted from single-column (0188) ──
  { conname: 'commission_lines_commission_rule_fk', references: 'FOREIGN KEY (org_id, commission_rule_id) REFERENCES commission_rules(org_id, id) ON DELETE RESTRICT' },
  { conname: 'commission_lines_credit_note_fk', references: 'FOREIGN KEY (org_id, credit_note_id) REFERENCES credit_notes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'commission_lines_employee_fk', references: 'FOREIGN KEY (org_id, employee_id) REFERENCES employees(org_id, id) ON DELETE RESTRICT' },
  { conname: 'commission_lines_invoice_fk', references: 'FOREIGN KEY (org_id, invoice_id) REFERENCES invoices(org_id, id) ON DELETE RESTRICT' },
  { conname: 'commission_lines_reverses_line_fk', references: 'FOREIGN KEY (org_id, reverses_line_id) REFERENCES commission_lines(org_id, id) ON DELETE RESTRICT' },
  { conname: 'credit_note_lines_credit_note_fk', references: 'FOREIGN KEY (org_id, credit_note_id) REFERENCES credit_notes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'credit_note_lines_invoice_line_fk', references: 'FOREIGN KEY (org_id, invoice_line_id) REFERENCES invoice_lines(org_id, id) ON DELETE RESTRICT' },
  { conname: 'credit_note_refunds_credit_note_fk', references: 'FOREIGN KEY (org_id, credit_note_id) REFERENCES credit_notes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'credit_notes_invoice_fk', references: 'FOREIGN KEY (org_id, invoice_id) REFERENCES invoices(org_id, id) ON DELETE RESTRICT' },
  { conname: 'debit_note_lines_debit_note_fk', references: 'FOREIGN KEY (org_id, debit_note_id) REFERENCES debit_notes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'debit_note_payments_debit_note_fk', references: 'FOREIGN KEY (org_id, debit_note_id) REFERENCES debit_notes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'debit_notes_invoice_fk', references: 'FOREIGN KEY (org_id, invoice_id) REFERENCES invoices(org_id, id) ON DELETE RESTRICT' },
  { conname: 'discount_code_redemptions_discount_code_fk', references: 'FOREIGN KEY (org_id, discount_code_id) REFERENCES discount_codes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'estimates_discount_code_fk', references: 'FOREIGN KEY (org_id, discount_code_id) REFERENCES discount_codes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'fleet_contract_version_tiers_version_fk', references: 'FOREIGN KEY (org_id, version_id) REFERENCES fleet_contract_versions(org_id, id) ON DELETE RESTRICT' },
  { conname: 'insurance_claim_supplements_claim_fk', references: 'FOREIGN KEY (org_id, claim_id) REFERENCES insurance_claims(org_id, id) ON DELETE RESTRICT' },
  { conname: 'insurance_repair_authorizations_claim_fk', references: 'FOREIGN KEY (org_id, claim_id) REFERENCES insurance_claims(org_id, id) ON DELETE RESTRICT' },
  { conname: 'invoices_discount_code_fk', references: 'FOREIGN KEY (org_id, discount_code_id) REFERENCES discount_codes(org_id, id) ON DELETE RESTRICT' },
  { conname: 'loyalty_entries_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'loyalty_entries_invoice_fk', references: 'FOREIGN KEY (org_id, invoice_id) REFERENCES invoices(org_id, id) ON DELETE RESTRICT' },
  { conname: 'loyalty_entries_reverses_entry_fk', references: 'FOREIGN KEY (org_id, reverses_entry_id) REFERENCES loyalty_entries(org_id, id) ON DELETE RESTRICT' },
  { conname: 'part_warranty_claims_part_warranty_fk', references: 'FOREIGN KEY (org_id, part_warranty_id) REFERENCES customer_part_warranties(org_id, id) ON DELETE RESTRICT' },
  { conname: 'part_warranty_claims_supplier_fk', references: 'FOREIGN KEY (org_id, supplier_id) REFERENCES suppliers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'reorder_rules_part_fk', references: 'FOREIGN KEY (org_id, part_id) REFERENCES parts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'repair_case_decisions_case_fk', references: 'FOREIGN KEY (org_id, case_id) REFERENCES repair_cases(org_id, id) ON DELETE RESTRICT' },
  { conname: 'repair_case_lines_case_fk', references: 'FOREIGN KEY (org_id, case_id) REFERENCES repair_cases(org_id, id) ON DELETE RESTRICT' },
  { conname: 'supplier_bill_payments_supplier_bill_fk', references: 'FOREIGN KEY (org_id, supplier_bill_id) REFERENCES supplier_bills(org_id, id) ON DELETE RESTRICT' },
  { conname: 'supplier_bills_purchase_order_fk', references: 'FOREIGN KEY (org_id, purchase_order_id) REFERENCES purchase_orders(org_id, id) ON DELETE RESTRICT' },
  { conname: 'supplier_bills_supplier_fk', references: 'FOREIGN KEY (org_id, supplier_id) REFERENCES suppliers(org_id, id) ON DELETE RESTRICT' },
  // ── ADR-009 follow-up 6: ownership & scope keys converted from single-column (0189) ──
  { conname: 'appointment_reminders_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'chat_threads_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'commission_rules_employee_fk', references: 'FOREIGN KEY (org_id, employee_id) REFERENCES employees(org_id, id) ON DELETE RESTRICT' },
  { conname: 'contracts_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'contracts_supplier_fk', references: 'FOREIGN KEY (org_id, supplier_id) REFERENCES suppliers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'customer_notification_preferences_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'customer_part_warranties_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'device_tokens_user_fk', references: 'FOREIGN KEY (org_id, user_id) REFERENCES users(org_id, id) ON DELETE RESTRICT' },
  { conname: 'fleet_contract_version_decisions_fleet_fk', references: 'FOREIGN KEY (org_id, fleet_id) REFERENCES fleets(org_id, id) ON DELETE RESTRICT' },
  { conname: 'fleet_contract_versions_fleet_fk', references: 'FOREIGN KEY (org_id, fleet_id) REFERENCES fleets(org_id, id) ON DELETE RESTRICT' },
  { conname: 'fuel_logs_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'job_holds_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'job_line_progress_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'job_part_requests_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'job_part_requests_part_fk', references: 'FOREIGN KEY (org_id, part_id) REFERENCES parts(org_id, id) ON DELETE RESTRICT' },
  { conname: 'loaner_agreements_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'loaner_agreements_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'marketing_consent_records_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'notification_preferences_user_fk', references: 'FOREIGN KEY (org_id, user_id) REFERENCES users(org_id, id) ON DELETE RESTRICT' },
  { conname: 'portal_contact_prefs_user_fk', references: 'FOREIGN KEY (org_id, user_id) REFERENCES users(org_id, id) ON DELETE RESTRICT' },
  { conname: 'portal_messages_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'portal_messages_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'quality_nonconformities_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'reception_queue_entries_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'referral_codes_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'referrals_referred_customer_fk', references: 'FOREIGN KEY (org_id, referred_customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'referrals_referrer_customer_fk', references: 'FOREIGN KEY (org_id, referrer_customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'service_reminders_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'stored_items_customer_fk', references: 'FOREIGN KEY (org_id, customer_id) REFERENCES customers(org_id, id) ON DELETE RESTRICT' },
  { conname: 'stored_items_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'tyre_measurements_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'tyre_sets_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'tyres_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'user_login_devices_user_fk', references: 'FOREIGN KEY (org_id, user_id) REFERENCES users(org_id, id) ON DELETE RESTRICT' },
  { conname: 'vehicle_checklists_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'vehicle_checklists_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'vehicle_history_shares_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'vehicle_maintenance_schedules_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'vehicle_parties_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'vehicle_walkarounds_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  { conname: 'vehicle_walkarounds_vehicle_fk', references: 'FOREIGN KEY (org_id, vehicle_id) REFERENCES vehicles(org_id, id) ON DELETE RESTRICT' },
  { conname: 'workshop_photos_job_card_fk', references: 'FOREIGN KEY (org_id, job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
  // ── 0189's correction to 0188: the per-branch stock row ──
  { conname: 'part_branch_stock_part_fk', references: 'FOREIGN KEY (org_id, part_id) REFERENCES parts(org_id, id) ON DELETE RESTRICT' },
    // ── ADR-009 follow-up 7: the last single-column keys converted (0190) ──
    //    a row inside its own parent
    { conname: 'appointment_reminders_appointment_fk', references: 'FOREIGN KEY (org_id, appointment_id) REFERENCES appointments(org_id, id) ON DELETE RESTRICT' },
    { conname: 'appointment_series_exceptions_series_fk', references: 'FOREIGN KEY (org_id, series_id) REFERENCES appointment_series(org_id, id) ON DELETE RESTRICT' },
    { conname: 'appointments_series_fk', references: 'FOREIGN KEY (org_id, series_id) REFERENCES appointment_series(org_id, id) ON DELETE RESTRICT' },
    { conname: 'chat_messages_thread_fk', references: 'FOREIGN KEY (org_id, thread_id) REFERENCES chat_threads(org_id, id) ON DELETE RESTRICT' },
    { conname: 'customer_part_warranties_invoice_line_fk', references: 'FOREIGN KEY (org_id, invoice_line_id) REFERENCES invoice_lines(org_id, id) ON DELETE RESTRICT' },
    { conname: 'fleet_contract_version_decisions_version_fk', references: 'FOREIGN KEY (org_id, version_id) REFERENCES fleet_contract_versions(org_id, id) ON DELETE RESTRICT' },
    { conname: 'fleet_sla_targets_version_fk', references: 'FOREIGN KEY (org_id, version_id) REFERENCES fleet_contract_versions(org_id, id) ON DELETE RESTRICT' },
    { conname: 'insurance_incident_parties_incident_fk', references: 'FOREIGN KEY (org_id, incident_id) REFERENCES insurance_incidents(org_id, id) ON DELETE RESTRICT' },
    { conname: 'job_cards_redoes_job_card_fk', references: 'FOREIGN KEY (org_id, redoes_job_card_id) REFERENCES job_cards(org_id, id) ON DELETE RESTRICT' },
    { conname: 'job_line_progress_estimate_line_fk', references: 'FOREIGN KEY (org_id, estimate_line_id) REFERENCES estimate_lines(org_id, id) ON DELETE RESTRICT' },
    { conname: 'job_pauses_job_time_entry_fk', references: 'FOREIGN KEY (org_id, job_time_entry_id) REFERENCES job_time_entries(org_id, id) ON DELETE RESTRICT' },
    { conname: 'marketing_automation_runs_rule_fk', references: 'FOREIGN KEY (org_id, rule_id) REFERENCES marketing_automation_rules(org_id, id) ON DELETE RESTRICT' },
    { conname: 'organization_activities_application_fk', references: 'FOREIGN KEY (org_id, application_id) REFERENCES garage_applications(org_id, id) ON DELETE RESTRICT' },
    { conname: 'organization_licences_application_fk', references: 'FOREIGN KEY (org_id, application_id) REFERENCES garage_applications(org_id, id) ON DELETE RESTRICT' },
    { conname: 'organization_representatives_application_fk', references: 'FOREIGN KEY (org_id, application_id) REFERENCES garage_applications(org_id, id) ON DELETE RESTRICT' },
    { conname: 'organization_verification_states_application_fk', references: 'FOREIGN KEY (org_id, application_id) REFERENCES garage_applications(org_id, id) ON DELETE RESTRICT' },
    { conname: 'portal_messages_feedback_fk', references: 'FOREIGN KEY (org_id, feedback_id) REFERENCES customer_feedback(org_id, id) ON DELETE RESTRICT' },
    { conname: 'reception_queue_entries_appointment_fk', references: 'FOREIGN KEY (org_id, appointment_id) REFERENCES appointments(org_id, id) ON DELETE RESTRICT' },
    { conname: 'referrals_referral_code_fk', references: 'FOREIGN KEY (org_id, referral_code_id) REFERENCES referral_codes(org_id, id) ON DELETE RESTRICT' },
    { conname: 'referrals_reward_entry_fk', references: 'FOREIGN KEY (org_id, reward_entry_id) REFERENCES loyalty_entries(org_id, id) ON DELETE RESTRICT' },
    { conname: 'repair_case_photos_case_fk', references: 'FOREIGN KEY (org_id, case_id) REFERENCES repair_cases(org_id, id) ON DELETE RESTRICT' },
    { conname: 'stored_items_slot_fk', references: 'FOREIGN KEY (org_id, slot_id) REFERENCES storage_slots(org_id, id) ON DELETE RESTRICT' },
    { conname: 'stored_items_tyre_set_fk', references: 'FOREIGN KEY (org_id, tyre_set_id) REFERENCES tyre_sets(org_id, id) ON DELETE RESTRICT' },
    { conname: 'tyre_measurements_tyre_fk', references: 'FOREIGN KEY (org_id, tyre_id) REFERENCES tyres(org_id, id) ON DELETE RESTRICT' },
    { conname: 'tyre_measurements_tyre_set_fk', references: 'FOREIGN KEY (org_id, tyre_set_id) REFERENCES tyre_sets(org_id, id) ON DELETE RESTRICT' },
    { conname: 'tyres_tyre_set_fk', references: 'FOREIGN KEY (org_id, tyre_set_id) REFERENCES tyre_sets(org_id, id) ON DELETE RESTRICT' },
    { conname: 'workflow_run_steps_run_fk', references: 'FOREIGN KEY (org_id, run_id) REFERENCES workflow_runs(org_id, id) ON DELETE RESTRICT' },
    { conname: 'workshop_photos_part_warranty_fk', references: 'FOREIGN KEY (org_id, part_warranty_id) REFERENCES customer_part_warranties(org_id, id) ON DELETE RESTRICT' },
    { conname: 'workshop_photos_walkaround_fk', references: 'FOREIGN KEY (org_id, walkaround_id) REFERENCES vehicle_walkarounds(org_id, id) ON DELETE RESTRICT' },
    { conname: 'workshop_photos_vehicle_checklist_fk', references: 'FOREIGN KEY (org_id, vehicle_checklist_id) REFERENCES vehicle_checklists(org_id, id) ON DELETE RESTRICT' },
    { conname: 'zatca_submissions_egs_unit_fk', references: 'FOREIGN KEY (org_id, egs_unit_id) REFERENCES zatca_egs_units(org_id, id) ON DELETE RESTRICT' },
    //    configuration, catalogue and resource rows
    { conname: 'commission_rules_canned_job_fk', references: 'FOREIGN KEY (org_id, canned_job_id) REFERENCES canned_jobs(org_id, id) ON DELETE RESTRICT' },
    { conname: 'job_cards_bay_fk', references: 'FOREIGN KEY (org_id, bay_id) REFERENCES service_bays(org_id, id) ON DELETE RESTRICT' },
    { conname: 'loaner_agreements_loaner_fk', references: 'FOREIGN KEY (org_id, loaner_id) REFERENCES loaner_vehicles(org_id, id) ON DELETE RESTRICT' },
    { conname: 'reorder_rules_last_requisition_fk', references: 'FOREIGN KEY (org_id, last_requisition_id) REFERENCES requisitions(org_id, id) ON DELETE SET NULL (last_requisition_id)' },
    { conname: 'reorder_rules_preferred_supplier_fk', references: 'FOREIGN KEY (org_id, preferred_supplier_id) REFERENCES suppliers(org_id, id) ON DELETE SET NULL (preferred_supplier_id)' },
    { conname: 'vehicle_checklists_template_fk', references: 'FOREIGN KEY (org_id, template_id) REFERENCES checklist_templates(org_id, id) ON DELETE RESTRICT' },
    { conname: 'vehicle_maintenance_schedules_template_fk', references: 'FOREIGN KEY (org_id, template_id) REFERENCES maintenance_templates(org_id, id) ON DELETE RESTRICT' },
    { conname: 'workflow_runs_workflow_fk', references: 'FOREIGN KEY (org_id, workflow_id) REFERENCES workflow_builder(org_id, id) ON DELETE RESTRICT' },
    //    the branch scope key ADR-009 had exempted, converted with the ADR amended
    { conname: 'inventory_movements_stock_branch_fk', references: 'FOREIGN KEY (org_id, stock_branch_id) REFERENCES branches(org_id, id) ON DELETE RESTRICT' },
]

/** The references ADR-009 leaves convention-only **on purpose** — a key on
 *  any of these would be wrong, not missing: they are polymorphic, or scope
 *  attributes already held by a policy, or navigational links that must
 *  outlive what they name. Asserting the absence is what keeps the decision
 *  a decision. */
const CONVENTION_ONLY: ReadonlyArray<{ table: string; column: string }> = [
  { table: 'journal_entries', column: 'source_id' },
  { table: 'audit_log', column: 'entity_id' },
  { table: 'job_cards', column: 'appointment_id' },
  { table: 'leads', column: 'converted_opportunity_id' },
  { table: 'invoices', column: 'branch_id' },
  { table: 'odoo_external_ids', column: 'salis_id' },
]

describe('the ADR-009 constraint inventory', () => {
  /** Fresh databases get the keys NOT VALID (0137/0138 must not walk a
   *  production database's existing rows in the same breath as it adds the
   *  keys), so the definition carries the suffix until the operator's
   *  VALIDATE pass. The shape otherwise has to be exact — a regression to a
   *  single-column key is a diff here. */
  it('holds every Tier 1 and Tier 2 reference as a composite, tenant-scoped key', async () => {
    const defs = await rowsInOrg<{ conname: string; def: string }>(sql`
      select conname, pg_get_constraintdef(oid) as def
        from pg_constraint
       where contype = 'f' and connamespace = 'public'::regnamespace`)
    const byName = new Map(defs.map((row) => [row.conname, row.def]))

    const missing: string[] = []
    const wrong: string[] = []
    const notValid: string[] = []
    for (const expected of EXPECTED_FKS) {
      const def = byName.get(expected.conname)
      if (def === undefined) missing.push(expected.conname)
      else if (def === expected.references + ' NOT VALID') notValid.push(expected.conname)
      else if (def !== expected.references)
        wrong.push(`${expected.conname}: ${def} (expected ${expected.references})`)
    }
    expect(
      `missing: ${missing.join(', ') || 'none'}; wrong: ${wrong.join('; ') || 'none'}`,
      `${missing.length + wrong.length} of ${EXPECTED_FKS.length} references are absent or mis-shaped`,
    ).toBe('missing: none; wrong: none')
    /* Recorded, not asserted: whether the tip is still pre-VALIDATE is the
     * operator's state to move, and the next test proves the move works. */
    expect(notValid.length, 'references still NOT VALID (awaiting the operator VALIDATE pass)').toBeLessThanOrEqual(
      EXPECTED_FKS.length,
    )
  })

  /** The operator's procedure, run here against seeded data: the orphan
   *  report must come back empty, and then every constraint must VALIDATE.
   *  A row surviving in the report means existing data names a row that is
   *  not there (or is not this tenant's) — the migration stays NOT VALID and
   *  the data has to be repaired first. Validation is one-way; on the test
   *  database it costs nothing because the next run rebuilds it. */
  it('validates every key over seed data once the orphan report is empty', async () => {
    for (const { conname } of EXPECTED_FKS) {
      /* The constraint's own table, read rather than repeated — the inventory
       * above is already the single place the reference is named. */
      const found = await rowsInOrg<{ tbl: string }>(sql`
        select conrelid::regclass::text as tbl from pg_constraint where conname = ${conname}`)
      expect(found[0]?.tbl, `${conname} exists`).toBeTruthy()
      await admin.db.execute(sql.raw(`alter table ${found[0]!.tbl} validate constraint "${conname}"`))
    }
    const remaining = await rowsInOrg<{ n: number }>(sql`
      select count(*)::int as n from pg_constraint
       where contype = 'f' and conname = any(${sql.raw(`array[${EXPECTED_FKS.map((f) => `'${f.conname}'`).join(',')}]`)})
         and not convalidated`)
    expect(remaining[0]?.n).toBe(0)
  })

  it("no longer carries 0024's single-column keys, which accepted a foreign tenant's id", async () => {
    const defs = await rowsInOrg<{ conname: string }>(sql`
      select conname from pg_constraint
       where contype = 'f' and conname in
             ('parts_network_members_supplier_id_suppliers_id_fk',
              'parts_network_quotations_request_id_fk')`)
    expect(defs).toEqual([])
  })

  it('leaves the polymorphic and navigational links convention-only', async () => {
    /* One query per (table, column): a column is convention-only when it
     * appears in no foreign key on its table, either side of the key. */
    for (const { table, column } of CONVENTION_ONLY) {
      const rows = await rowsInOrg<{ n: number }>(sql`
        select count(*)::int as n
          from pg_constraint c,
               unnest(confkey) with ordinality as k(attnum, ord)
         where c.conrelid = ${'public.' + table}::regclass
           and c.contype = 'f'
           and k.attnum = (select attnum from pg_attribute
                            where attrelid = ${'public.' + table}::regclass
                              and attname = ${column})`)
      expect(rows[0]?.n, `${table}.${column} must not be foreign-keyed`).toBe(0)
    }
  })
})

/* ─────────────────────────────── the adversarial cases ──────────────────── */

/** Minimal parent rows, one per target domain, all in the *neighbour* org:
 *  real rows a writer in the seed org must not be able to name. Phone and
 *  codes derive from `id()` so the two `beforeAll` invocations (one per
 *  describe) cannot collide on a per-org unique index. */
async function seedNeighbourParents(): Promise<void> {
  const phone = `+9665${id().slice(-8)}`
  await inOtherOrg(async (tx) => {
    await tx.execute(sql`
      insert into customers (id, org_id, name, phone)
      values (${id()}, ${SEED.otherOrgId}, 'Neighbour customer', ${phone})`)
    await tx.execute(sql`
      insert into parts (id, org_id, name, sku)
      values (${id()}, ${SEED.otherOrgId}, 'Neighbour part', 'NB-' || ${id()})`)
    await tx.execute(sql`
      insert into employees (id, org_id, employee_number, name)
      values (${id()}, ${SEED.otherOrgId}, 'NB-' || right(${id()}, 8), 'Neighbour employee')`)
    await tx.execute(sql`
      insert into receipts (id, org_id, code, receipt_date, customer_name, method, amount_halalas, status)
      values (${id()}, ${SEED.otherOrgId}, 'RCPT-NB-' || right(${id()}, 12), current_date,
              'Neighbour customer', 'Cash', 1000, 'confirmed')`)
    await tx.execute(sql`
      insert into invoices (id, org_id, code, customer_name, due_date)
      values (${id()}, ${SEED.otherOrgId}, 'INV-NB-' || right(${id()}, 12), 'Neighbour customer', current_date)`)
  })
}

describe('a write that names something that is not there', () => {
  beforeAll(seedNeighbourParents)

  it('refuses an invoice line for an invoice that does not exist (money in no document)', async () => {
    const error = await errorInOrg(sql`
      insert into invoice_lines (id, org_id, invoice_id, description, kind, qty, unit_price_halalas)
      values (${id()}, ${SEED.orgId}, ${id()}, 'Ghost line', 'part', 1, 1000)`)
    expect(error?.code).toBe('23503')
    expect(error?.constraint_name).toBe('invoice_lines_invoice_fk')
  })

  it('refuses a payment against an invoice that does not exist (unreconcilable money)', async () => {
    const error = await errorInOrg(sql`
      insert into payments (id, org_id, invoice_id, paid_on, method, amount_halalas)
      values (${id()}, ${SEED.orgId}, ${id()}, current_date, 'Cash', 1000)`)
    expect(error?.code).toBe('23503')
    expect(error?.constraint_name).toBe('payments_invoice_fk')
  })

  it('refuses a stock movement for a part that does not exist', async () => {
    const error = await errorInOrg(sql`
      insert into inventory_movements (id, org_id, part_id, type, qty, delta)
      values (${id()}, ${SEED.orgId}, ${id()}, 'adjust', 1, 0)`)
    expect(error?.code).toBe('23503')
    expect(error?.constraint_name).toBe('inventory_movements_part_fk')
  })

  it('refuses a journal line outside any entry, and one against no account', async () => {
    const entry = await errorInOrg(sql`
      insert into journal_lines (id, org_id, journal_entry_id, account_id, account_code)
      values (${id()}, ${SEED.orgId}, ${id()}, ${id()}, '1000')`)
    expect(entry?.code).toBe('23503')

    const [account] = await rowsInOrg<{ id: string }>(sql`
      select id from chart_of_accounts where org_id = ${SEED.orgId} limit 1`)
    expect(account, 'the seed carries a chart of accounts').toBeTruthy()
    const accountRow = await errorInOrg(sql`
      insert into journal_lines (id, org_id, journal_entry_id, account_id, account_code)
      values (${id()}, ${SEED.orgId}, ${id()}, ${account!.id}, '1000')`)
    expect(accountRow?.code).toBe('23503')
    expect(accountRow?.constraint_name).toBe('journal_lines_entry_fk')
  })

  it('refuses a session for a user that does not exist', async () => {
    const error = await errorInOrg(sql`
      insert into user_sessions (id, org_id, user_id, refresh_token_hash, family_id, expires_at)
      values (${id()}, ${SEED.orgId}, ${id()}, 'x', ${id()}, now() + interval '1 day')`)
    expect(error?.code).toBe('23503')
    expect(error?.constraint_name).toBe('user_sessions_user_fk')
  })
})

describe("a write that names another organization's real row", () => {
  beforeAll(seedNeighbourParents)

  /** The neighbour ids, read back under the neighbour's own plane. */
  async function neighbourIds(): Promise<{
    customer: string
    part: string
    employee: string
    receipt: string
    invoice: string
  }> {
    return inOtherOrg(async (tx) => {
      const latest = async (table: string): Promise<string> => {
        const rows = (await tx.execute(
          sql`select id from ${sql.identifier(table)}
               where org_id = ${SEED.otherOrgId}
               order by created_at desc limit 1`,
        )) as unknown as { id: string }[]
        return rows[0]!.id
      }
      return {
        customer: await latest('customers'),
        part: await latest('parts'),
        employee: await latest('employees'),
        receipt: await latest('receipts'),
        invoice: await latest('invoices'),
      }
    })
  }

  it('refuses a vehicle owned by the neighbour customer, whatever the writer does', async () => {
    const { customer } = await neighbourIds()
    const error = await errorInOrg(sql`
      insert into vehicles (id, org_id, plate, make_model, customer_id)
      values (${id()}, ${SEED.orgId}, 'NB-77-7777', 'Neighbour Make', ${customer})`)
    expect(error?.code).toBe('23503')
    expect(error?.constraint_name).toBe('vehicles_customer_fk')
  })

  it('refuses a payment against the neighbour invoice — the id exists, but not in this org', async () => {
    const { invoice } = await neighbourIds()
    const error = await errorInOrg(sql`
      insert into payments (id, org_id, invoice_id, paid_on, method, amount_halalas)
      values (${id()}, ${SEED.orgId}, ${invoice}, current_date, 'Cash', 1000)`)
    expect(error?.code).toBe('23503')
    expect(error?.constraint_name).toBe('payments_invoice_fk')
  })

  it('refuses a stock movement for the neighbour part', async () => {
    const { part } = await neighbourIds()
    const error = await errorInOrg(sql`
      insert into inventory_movements (id, org_id, part_id, type, qty, delta)
      values (${id()}, ${SEED.orgId}, ${part}, 'adjust', 1, 0)`)
    expect(error?.code).toBe('23503')
    expect(error?.constraint_name).toBe('inventory_movements_part_fk')
  })

  it('refuses timesheets for the neighbour employee and a bank line matched to the neighbour receipt', async () => {
    const { employee, receipt } = await neighbourIds()

    const hours = await errorInOrg(sql`
      insert into timesheets (id, org_id, employee_id, employee_name, work_date, minutes)
      values (${id()}, ${SEED.orgId}, ${employee}, 'Neighbour employee', current_date, 480)`)
    expect(hours?.code).toBe('23503')
    expect(hours?.constraint_name).toBe('timesheets_employee_fk')

    const match = await errorInOrg(sql`
      insert into bank_statements
        (id, org_id, statement_date, description, direction, amount_halalas,
         matched, matched_receipt_id, matched_at)
      values (${id()}, ${SEED.orgId}, current_date, 'Neighbour deposit', 'credit', 1000,
              true, ${receipt}, now())`)
    expect(match?.code).toBe('23503')
    expect(match?.constraint_name).toBe('bank_statements_receipt_fk')
  })
})

describe('a forbidden operation leaves no partial write behind', () => {
  it('rolls the whole transaction back when one row of several is refused', async () => {
    const goodReceipt = id()
    const goodCustomer = id()
    const ghostVehicle = id()

    /* The violation aborts the transaction, so `inOrg` rejects; catching it
     * here is the point — two valid rows and one refused row went in as one
     * statement sequence, and none may survive. */
    let thrown: unknown = null
    try {
      await inOrg(async (tx) => {
        await tx.execute(sql`
          insert into receipts (id, org_id, code, receipt_date, customer_name, method, amount_halalas, status)
          values (${goodReceipt}, ${SEED.orgId}, 'RCPT-PART-' || right(${goodReceipt}, 12), current_date,
                  'Partial-write customer', 'Cash', 1000, 'confirmed')`)
        await tx.execute(sql`
          insert into customers (id, org_id, name, phone)
          values (${goodCustomer}, ${SEED.orgId}, 'Partial-write customer', '+966500000003')`)
        /* The refused row: a job card naming a vehicle that was never written. */
        await tx.execute(sql`
          insert into job_cards (id, org_id, code, customer_id, customer_name, vehicle_id, vehicle_label, service)
          values (${id()}, ${SEED.orgId}, 'JC-PART-' || right(${goodReceipt}, 12), ${goodCustomer},
                  'Partial-write customer', ${ghostVehicle}, 'Ghost vehicle', 'service')`)
      })
    } catch (rejection) {
      thrown = rejection
    }
    const error = pgError(thrown)
    expect(error.code).toBe('23503')
    expect(error.constraint_name).toBe('job_cards_vehicle_fk')

    /* The transaction aborted, so *neither* valid row may have landed: the
     * receipts and customers the statement wrote before the violation are
     * gone with it. A partial write here is money or ownership recorded
     * against a reference the database just refused. */
    const rows = await rowsInOrg<{ receipts: number; customers: number }>(sql`
      select
        (select count(*)::int from receipts where id = ${goodReceipt}) as receipts,
        (select count(*)::int from customers where id = ${goodCustomer}) as customers`)
    expect(rows[0]).toEqual({ receipts: 0, customers: 0 })
  })

  it('still writes the ordinary case: a payment against this org’s own invoice', async () => {
    const invoice = id()
    await inOrg(async (tx) => {
      await tx.execute(sql`
        insert into invoices (id, org_id, code, customer_name, due_date)
        values (${invoice}, ${SEED.orgId}, 'INV-OK-' || right(${invoice}, 12), 'Good customer', current_date)`)
      await tx.execute(sql`
        insert into payments (id, org_id, invoice_id, paid_on, method, amount_halalas)
        values (${id()}, ${SEED.orgId}, ${invoice}, current_date, 'Cash', 1000)`)
    })
    const rows = await rowsInOrg<{ paid: number }>(sql`
      select count(*)::int as paid from payments p
        join invoices i on i.org_id = p.org_id and i.id = p.invoice_id
       where p.invoice_id = ${invoice} and i.org_id = ${SEED.orgId}`)
    expect(rows[0]?.paid).toBe(1)
  })
})

/* ──────────── the ratchet: no NEW single-column tenant-scoped key ───────── */

/** ADR-009's Tier 1/Tier 2 list above is enforced exactly. This block guards
 *  everything the list never reached.
 *
 *  A single-column `x_id REFERENCES t(id)` against a tenant-scoped target is
 *  the shape ADR-009 calls "worse than none". Read from `pg_constraint` on
 *  2026-12-22 against a database migrated through `0186`, the schema held 110
 *  of them. Two migrations have since converted 71: `drizzle/0188` took the 29
 *  that carry money or stock, and `drizzle/0189` the 41 whose target decides
 *  who may see or act on the row — ADR-009's Tier 2 test — plus one straggler
 *  `0188` should have taken, `part_branch_stock.part_id`. All 71 are in
 *  EXPECTED_FKS above now, asserted by shape rather than merely recorded here,
 *  which leaves the 39 below.
 *
 *  Those 39 are not a remainder nobody looked at. They are three families, and
 *  none of them answers the Tier 2 question: structural containment inside one
 *  aggregate (`chat_messages.thread_id`, `workflow_run_steps.run_id`, the four
 *  `organization_*.application_id`), configuration, catalogue and resource
 *  references (`vehicle_checklists.template_id`, `job_cards.bay_id`,
 *  `stored_items.slot_id`), and `inventory_movements.stock_branch_id`, which
 *  ADR-009 exempts outright as a branch scope key under another name.
 *  Converting them still needs `UNIQUE (org_id, id)` on each target and the
 *  NOT VALID / orphan-report / VALIDATE pass the ADR sets out, which is the
 *  owner's decision to take, not a test's.
 *
 *  What the test can do is stop the set growing. The weak shape is what
 *  Drizzle's `.references(() => t.id)` emits by default, so a new table written
 *  the ordinary way reintroduces it: `0143_job_line_progress.sql` added two
 *  after `0141`/`0142` had just converted the enumerated list. Without a guard,
 *  anything converted today drifts back tomorrow.
 *
 *  So this is a ratchet, in the sense AGENTS.md means: it may fall, never rise.
 *  A name that is not on the list fails — add the composite key instead. A name
 *  on the list that no longer matches also fails, so that converting one forces
 *  its line out of this record and the record never flatters the schema.
 *
 *  Scope keys (`org_id`, `branch_id`) are excluded: ADR-009 exempts them, the
 *  first by being the tenant column itself, the second as "a scope attribute,
 *  already enforced by the restrictive branch policy". A key whose target has
 *  no `org_id` is excluded too — `organizations.saas_plan_id -> saas_plans` is
 *  sound, because a platform-level target has no tenant boundary to cross.
 *  A column already covered by a composite key is excluded: both constraints
 *  are checked, so the composite one refuses a foreign tenant's id first.
 *
 *  Verified, not assumed: before `0188`, a `commission_lines` row in one org
 *  accepted another org's `invoice_id` outright, while the composite
 *  `invoice_lines_invoice_fk` refused it — same database, same policies, same
 *  tenant context. The cross-tenant row was *written*, which is a step past the
 *  existence oracle ADR-009's Consequences section describes. After `0188` the
 *  same insert is refused, and refused with the message a nonexistent id gets,
 *  so the oracle closes with it.
 *
 *  `0189` showed the same thing on the ownership tier, where the consequence is
 *  disclosure rather than a dangling total. Before it, a `vehicle_history_shares`
 *  row in one organization took another organization's `vehicle_id` and was
 *  written: a public share token handing out that organization's vehicle
 *  history to whoever holds this organization's link. The id that exists
 *  nowhere was refused in the same breath, so the old key caught the typo and
 *  allowed the leak. After `0189` both are refused, with the same message. */
const SINGLE_COLUMN_TENANT_KEYS: ReadonlyArray<string> = [
  /* Empty since `drizzle/0190`, and that is the point of it: every reference
   *  from a tenant-scoped table to a tenant-scoped target is now a composite
   *  key carrying `org_id`. The list stays here, and the test below stays a
   *  two-way check, so that a NEW single-column key added later fails rather
   *  than quietly restoring what `0188`, `0189` and `0190` removed.
   *
   *  Two columns are outside this record by name, not by exception granted
   *  here: the query skips `org_id` and `branch_id`, which are the scope
   *  attributes themselves (`org_settings.branch_id`,
   *  `part_branch_stock.branch_id`). ADR-009 keeps those exempt, on the
   *  reasoning that the restrictive branch policy already enforces branch
   *  scope. `inventory_movements.stock_branch_id` was exempt on the same
   *  reasoning under a different name; `0190` converted it and amended the
   *  ADR, so the exemption now covers only the two literal columns. */
]

describe('ADR-009 drift: single-column keys on tenant-scoped targets', () => {
  it('gains no new single-column key, and keeps this record true', async () => {
    /* `conkey[1]` with `array_length(conkey, 1) = 1` is the referencing column
     * of a single-column key. The `not exists` clause drops a column that a
     * composite key already covers. */
    const found = await rowsInOrg<{ reference: string }>(sql`
      select cl.relname || '.' || a.attname || ' -> ' || tcl.relname as reference
        from pg_constraint c
        join pg_attribute a
          on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
        join pg_class cl on cl.oid = c.conrelid
        join pg_class tcl on tcl.oid = c.confrelid
       where c.contype = 'f'
         and c.connamespace = 'public'::regnamespace
         and array_length(c.conkey, 1) = 1
         and a.attname not in ('org_id', 'branch_id')
         and c.confrelid in (
           select attrelid from pg_attribute
            where attname = 'org_id' and attnum > 0 and not attisdropped)
         and not exists (
           select 1
             from pg_constraint cc
            where cc.conrelid = c.conrelid
              and cc.confrelid = c.confrelid
              and cc.contype = 'f'
              and array_length(cc.conkey, 1) > 1
              /* the composite covers this very column ... */
              and exists (
                select 1
                  from pg_attribute ca
                 where ca.attrelid = cc.conrelid
                   and ca.attnum = any(cc.conkey)
                   and ca.attname = a.attname)
              /* ... and pairs org_id with the target's org_id in the same
               * position, which is what makes it same-tenant by construction.
               * Covering the column is not enough: a composite such as
               * (invoice_id, currency) REFERENCES invoices (id, currency)
               * constrains the pair without constraining the tenant, and would
               * otherwise exempt a key that still takes another org's id. */
              and exists (
                select 1
                  from unnest(cc.conkey, cc.confkey) as pair(src, tgt)
                  join pg_attribute sa
                    on sa.attrelid = cc.conrelid and sa.attnum = pair.src
                  join pg_attribute ta
                    on ta.attrelid = cc.confrelid and ta.attnum = pair.tgt
                 where sa.attname = 'org_id' and ta.attname = 'org_id'))
       order by reference`)

    const live = new Set(found.map((row) => row.reference))
    const recorded = new Set(SINGLE_COLUMN_TENANT_KEYS)

    /* A key the record does not know about. Give it the composite,
     * tenant-scoped shape instead of adding a line here. */
    const added = [...live].filter((reference) => !recorded.has(reference))
    /* Converted, or renamed, or the table is gone: the record has to follow,
     * or it goes on claiming a weakness the schema no longer has. */
    const gone = [...recorded].filter((reference) => !live.has(reference))

    expect(
      `new: ${added.join(', ') || 'none'}; no longer present: ${gone.join(', ') || 'none'}`,
      added.length
        ? `${added.length} reference(s) gained a single-column key against a tenant-scoped target. ADR-009 requires FOREIGN KEY (org_id, x_id) REFERENCES t (org_id, id) ON DELETE RESTRICT — see docs/31_ARCHITECTURE_DECISIONS/ADR_009_FOREIGN_KEY_POSITION.md.`
        : `${gone.length} reference(s) on the list are no longer single-column — convert complete, so delete each from SINGLE_COLUMN_TENANT_KEYS.`,
    ).toBe('new: none; no longer present: none')
  })
})


/** The gap the drift block above cannot see.
 *
 *  That block counts single-column keys the database HAS. A reference the
 *  schema claims and the database LACKS is invisible to it — a baseline of
 *  zero says nothing about a key that was never created. `check-migrations`
 *  cannot see it either: `generate` compares the schema against a snapshot
 *  derived from that same schema, never against a database.
 *
 *  Twenty-eight references sat in exactly that blind spot until `0191`. They
 *  were three different things — 14 existing under Postgres's default
 *  `<table>_org_id_fkey` name while the snapshot recorded the name `drizzle-kit`
 *  would have given, 13 already enforced by the composite key beside them with
 *  a redundant single-column `.references()` left in `schema.ts`, and one,
 *  `journal_lines.org_id`, genuinely missing. Only reading the database could
 *  tell them apart.
 *
 *  This is the check ADR-009's follow-ups 6 and 7 both said was needed and
 *  neither could provide: the snapshot's own claims, against the database a
 *  migration run actually produces. */
describe('ADR-009 drift: references the schema claims but the database lacks', () => {
  it('every foreign key the tip snapshot declares exists in the migrated database', async () => {
    const metaDir = fileURLToPath(new URL('../drizzle/meta/', import.meta.url))
    const journal = JSON.parse(readFileSync(`${metaDir}_journal.json`, 'utf8')) as {
      entries: ReadonlyArray<{ tag: string }>
    }
    const tip = journal.entries[journal.entries.length - 1]?.tag
    expect(tip, 'the journal has a tip entry').toBeTruthy()

    const snapshot = JSON.parse(
      readFileSync(`${metaDir}${tip!.slice(0, 4)}_snapshot.json`, 'utf8'),
    ) as { tables: Record<string, { foreignKeys?: Record<string, { name: string }> }> }

    const claimed = new Set<string>()
    for (const table of Object.values(snapshot.tables ?? {}))
      for (const fk of Object.values(table.foreignKeys ?? {})) claimed.add(fk.name)
    expect(claimed.size, 'the snapshot declares foreign keys at all').toBeGreaterThan(400)

    const found = await rowsInOrg<{ conname: string }>(sql`
      select conname
        from pg_constraint
       where contype = 'f' and connamespace = 'public'::regnamespace
       order by conname`)
    const present = new Set(found.map((row) => row.conname))

    /* Only one direction is asserted. A key the database has and the snapshot
     * does not name is normal here: `0188`-`0191` give their constraints this
     * ADR's own names, and a few predate `drizzle-kit`'s naming entirely. The
     * fault being guarded is the other way round — the schema promising a
     * reference that nothing enforces. */
    const missing = [...claimed].filter((name) => !present.has(name)).sort()
    expect(
      missing.join(', ') || 'none',
      `${missing.length} reference(s) are declared in the schema but absent from the database — ` +
        'either the migration that should create them was never written, or they are already ' +
        'enforced under another name and the stale declaration should come out of `schema.ts`',
    ).toBe('none')
  })
})
