# MVP journey manifest

Generated: 2026-12-30 from `project-control/mvp/lib/journeys.mjs`, validated against the screen, API, permission and entity registries. Machine-readable twin: `MVP_JOURNEY_MANIFEST.json`.

**This is a scope manifest, not a certification.** It records which screens, calls, roles, tables, failure states and provider boundaries a journey needs, and which checked-in tests assert parts of it. It does not claim that any journey has been run end to end, that a provider is configured, or that a test passes.

## Totals

| Measure | Count |
|---|---:|
| Journeys | 3 |
| Steps | 33 |
| Screens named by a step | 50 |
| Endpoint calls named by a step | 105 |
| Screens in the scope ledger | 490 |
| Endpoints in the API registry | 1790 |
| MVP screens not named by a step | 273 |
| FULL screens (in the product, not this MVP) | 139 |
| REFERENCE screens | 28 |
| Screens in an explicit exclusion | 77 |

## GP-MVP-01 — Individual to garage

A private customer registers, adds a vehicle, finds a garage, books, receives and approves an estimate, follows the work, pays the invoice and can read the history afterwards.

**Roles:** customer, advisor, frontdesk, accountant · **Screens:** 19 · **Steps:** 8 · **Capabilities:** CAP-BILLING, CAP-CUSTOMERAPP, CAP-IDENTITY, CAP-PORTALS, CAP-VEHICLES, CAP-WEBSITE, CAP-WORKSHOP

**Supporting golden paths (measured elsewhere, not re-run here):** mobile-customer-booking, customer-portal, customer-estimate-approval, new-customer-to-paid-invoice, existing-customer-service

| Step | Screens | Roles | Calls | Failure states | Acceptance checks |
|---|---|---|---|---|---|
| REG-01 — Register and verify the phone | D-CustomerRegister<br/>D-OTPVerification | customer | `POST /api/v1/public/customers/register`<br/>`POST /api/v1/public/customers/verify-otp`<br/>`POST /api/v1/public/customers/resend-otp` | 4 | `server/tests/customer-registration.test.ts`<br/>`server/tests/otp-resend-cooldown.test.ts`<br/>`server/tests/auth.test.ts` |
| REG-02 — Add the vehicle | D-CustomerPortal.Vehicles<br/>D-CustomerApp.Garage | customer, advisor | `POST /api/v1/vehicles`<br/>`GET /api/v1/vehicles`<br/>`PATCH /api/v1/vehicles/:id` | 3 | `server/tests/vehicle-identity.test.ts`<br/>`server/tests/coverage-customers-crm.test.ts` |
| REG-03 — Find a garage | D-PublicPortal.FindGarage<br/>D-CustomerApp.Garage | customer | `GET /api/v1/public/garages` | 2 | `server/tests/public-principal.test.ts`<br/>`app/e2e/customer-portal.spec.ts` |
| REG-04 — Book an appointment | D-CustomerPortal.Booking<br/>D-CustomerApp.Appointments<br/>D-Appointments<br/>D-AppointmentCalendar | customer, advisor, frontdesk | `POST /api/v1/appointments`<br/>`GET /api/v1/appointments`<br/>`PATCH /api/v1/appointments/:id`<br/>`POST /api/v1/appointment-series` | 3 | `server/tests/coverage-appointments.test.ts`<br/>`server/tests/appointment-series.test.ts`<br/>`app/e2e/mobile-customer-booking.spec.ts` |
| REG-05 — Receive and approve the estimate | D-CustomerApproval<br/>D-EstimateDetail<br/>D-CustomerApp.ServiceTracking | customer, advisor | `POST /api/v1/estimates`<br/>`POST /api/v1/estimates/:id/issue-approval-link`<br/>`POST /api/v1/estimates/:id/request-approval-otp`<br/>`POST /api/v1/estimates/:id/verify-approval-otp`<br/>`POST /api/v1/estimates/:id/approve`<br/>`GET /api/v1/public/estimates/:token`<br/>`POST /api/v1/public/estimates/:token/sign` | 4 | `server/tests/estimate-lifecycle.test.ts`<br/>`server/tests/estimate-otp.test.ts`<br/>`server/tests/customer-approval-flow.test.ts`<br/>`app/e2e/customer-estimate-approval.spec.ts` |
| REG-06 — Track the work | D-CustomerApp.ServiceTracking<br/>D-CustomerApp.Notifications | customer | `GET /api/v1/jobs/:id`<br/>`GET /api/v1/customer-app/notifications`<br/>`POST /api/v1/customer-app/notifications/:id/read` | 2 | `server/tests/customer-app.test.ts`<br/>`server/tests/job-tech-tenant.test.ts` |
| REG-07 — Invoice and pay | D-CustomerApp.Orders<br/>D-Invoices<br/>D-Payments<br/>D-Receipts | customer, advisor, accountant | `POST /api/v1/estimates/:id/invoice`<br/>`POST /api/v1/invoices/:id/issue`<br/>`POST /api/v1/invoices/:id/checkout`<br/>`POST /api/v1/invoices/:id/payments`<br/>`POST /api/v1/gateway-payments/:id/confirm`<br/>`GET /api/v1/invoices/:id/payments` | 4 | `server/tests/invoice-payment-flow.test.ts`<br/>`server/tests/payment-idempotency.test.ts`<br/>`server/tests/payments-gateway.test.ts`<br/>`server/tests/estimate-invoice-stage.test.ts`<br/>`app/e2e/new-customer-to-paid-invoice.spec.ts` |
| REG-08 — Read the service history | D-CustomerApp.Orders<br/>D-CustomerApp.Home<br/>D-VehicleDetail | customer | `GET /api/v1/invoices`<br/>`GET /api/v1/jobs`<br/>`GET /api/v1/vehicles/:id` | 2 | `server/tests/customer-app.test.ts`<br/>`server/tests/coverage-jobcards.test.ts` |

**What can go wrong, step by step.**

- **REG-01 — Register and verify the phone**
  - The phone is already registered: registration answers with the existing-account result instead of creating a second customer.
  - The OTP is wrong or expired: the account stays unverified and no session is issued.
  - A resend inside the cooldown window is refused rather than sending another message.
  - The SMS transport is unconfigured (MESSAGING_TRANSPORT defaults to `unconfigured`): no OTP is delivered, and the screen says so instead of reporting a send.
- **REG-02 — Add the vehicle**
  - The plate does not match the Saudi plate shape the contract accepts: the vehicle is refused, not stored as free text.
  - The customer asks for another tenant’s vehicle: row-level security answers not found rather than forbidden.
  - A duplicate vehicle for the same customer is visible in the list rather than silently created twice.
- **REG-03 — Find a garage**
  - No branch has published a location: the list is empty with the empty state, not an error.
  - A coordinate far from every branch returns an empty list; the endpoint does not invent a nearest branch.
- **REG-04 — Book an appointment**
  - The slot is already taken: the booking is refused and the calendar keeps the existing appointment.
  - A transition the appointment lifecycle does not allow (for example completing a cancelled booking) is refused with 422.
  - The reminder is not sent when the messaging transport is unconfigured, and the appointment is still booked.
- **REG-05 — Receive and approve the estimate**
  - The approval link has expired or was revoked: the public estimate page refuses to sign it.
  - The OTP is wrong: the estimate stays `sent`, never `approved`.
  - The customer declines: the estimate moves to `rejected` and a declined-job follow-up is recorded instead of the estimate being deleted.
  - A second approval on an approved estimate is refused by the estimate transition table (`approved` is terminal).
- **REG-06 — Track the work**
  - The job belongs to another customer: the read answers not found, because the customer scope is enforced by row-level security.
  - The customer turned off the channel: no message is sent even when the transport is configured.
- **REG-07 — Invoice and pay**
  - The gateway is unconfigured (PAYMENT_GATEWAY defaults to `unconfigured`): checkout answers unavailable and the invoice stays `unpaid`. No payment row is written and no success is claimed.
  - The same idempotency key is replayed: the first payment is returned, not a second one booked.
  - A part payment moves the invoice `unpaid` to `partial`; it does not close it.
  - ZATCA mode is `off` by default: the invoice is issued locally and no clearance status is claimed.
- **REG-08 — Read the service history**
  - A customer with no completed work sees the empty state, not an error.
  - History never includes another tenant’s rows: the same scope rules apply to the list reads as to the detail reads.

**Data written.** `customers`, `vehicles`, `branches`, `appointments`, `appointment_series`, `estimates`, `estimate_lines`, `job_cards`, `invoices`, `invoice_lines`, `payments`, `receipts`

## GP-MVP-02 — Full garage cycle

The garage takes an appointment through check-in, inspection, diagnosis, estimate and approval, then job card, technician assignment, parts, repair, quality control, invoice, payment and delivery.

**Roles:** frontdesk, advisor, technician, qc, parts, accountant, manager · **Screens:** 28 · **Steps:** 14 · **Capabilities:** CAP-BILLING, CAP-CUSTOMERS, CAP-HR, CAP-INVENTORY, CAP-PORTALS, CAP-VEHICLES, CAP-WORKSHOP

**Supporting golden paths (measured elsewhere, not re-run here):** new-customer-to-paid-invoice, existing-customer-service, technician-job-completion, technician-portal, inventory-consumption, org-branch-setup, user-invitation-rbac

| Step | Screens | Roles | Calls | Failure states | Acceptance checks |
|---|---|---|---|---|---|
| CYC-01 — Appointment | D-Appointments<br/>D-AppointmentCalendar | frontdesk, advisor | `POST /api/v1/appointments`<br/>`GET /api/v1/appointments`<br/>`PATCH /api/v1/appointments/:id` | 2 | `server/tests/coverage-appointments.test.ts`<br/>`app/e2e/workshop-flow.spec.ts` |
| CYC-02 — Check-in and job card | D-WorkshopCheckIn<br/>D-KioskCheckIn<br/>D-JobCards<br/>D-Customers<br/>D-Vehicles | frontdesk, advisor | `GET /api/v1/workshop/check-in-policy`<br/>`POST /api/v1/appointments/:id/job-card`<br/>`POST /api/v1/jobs`<br/>`POST /api/v1/jobs/:id/transition` | 3 | `server/tests/check-in-policy.test.ts`<br/>`server/tests/check-in-policy-rules.test.ts`<br/>`server/tests/job-create-stage-regression.test.ts` |
| CYC-03 — Inspection | D-WorkshopInspection | technician, advisor | `POST /api/v1/job-cards/:id/inspection-findings`<br/>`POST /api/v1/inspection-findings/:id/media`<br/>`POST /api/v1/inspection-media` | 2 | `server/tests/jobcard-evidence.test.ts`<br/>`server/tests/coverage-jobcards.test.ts` |
| CYC-04 — Diagnosis | D-DiagnosticReport<br/>D-OBDDiagnostics | technician | `GET /api/v1/diagnostics/devices/:id/readings`<br/>`GET /api/v1/kb/dtc` | 2 | `server/tests/registers-ah1.test.ts`<br/>`server/tests/coverage-jobcards.test.ts` |
| CYC-05 — Estimate | D-WorkshopEstimate<br/>D-Estimates<br/>D-EstimateDetail | advisor | `POST /api/v1/estimates`<br/>`PATCH /api/v1/estimates/:id`<br/>`POST /api/v1/estimates/:id/apply-discount-code` | 2 | `server/tests/estimate-money.test.ts`<br/>`server/tests/estimate-status-patch-regression.test.ts` |
| CYC-06 — Customer approval | D-CustomerApproval | customer, advisor | `POST /api/v1/estimates/:id/issue-approval-link`<br/>`POST /api/v1/estimates/:id/request-approval-otp`<br/>`POST /api/v1/estimates/:id/verify-approval-otp`<br/>`POST /api/v1/estimates/:id/approve` | 2 | `server/tests/customer-approval-flow.test.ts`<br/>`server/tests/estimate-otp.test.ts` |
| CYC-07 — Job card and stage control | D-JobCards<br/>D-JobCardDetail | advisor, technician | `POST /api/v1/jobs/:id/transition`<br/>`GET /api/v1/jobs/:id/assignment`<br/>`GET /api/v1/jobs/:id/history` | 2 | `server/tests/authz-sod.test.ts`<br/>`server/tests/job-create-stage-regression.test.ts` |
| CYC-08 — Assign the technician | D-Technicians<br/>D-TechnicianSchedule<br/>D-TechnicianPortal | advisor, technician | `POST /api/v1/jobs/:id/assign`<br/>`POST /api/v1/jobs/:id/assignment/respond`<br/>`GET /api/v1/staff-schedules`<br/>`GET /api/v1/technician-profile/me` | 3 | `server/tests/jobs-assign.test.ts`<br/>`server/tests/portal-technician.test.ts`<br/>`server/tests/job-tech-tenant.test.ts` |
| CYC-09 — Parts issue | D-Inventory<br/>D-TechnicianPortal.JobDetail | technician, parts | `POST /api/v1/inventory/:id/reservation`<br/>`POST /api/v1/inventory/:id/movement`<br/>`GET /api/v1/inventory/:id/movements` | 3 | `server/tests/inventory-enforcement.test.ts`<br/>`server/tests/inventory-stock-writes.test.ts`<br/>`app/e2e/inventory-consumption.spec.ts` |
| CYC-10 — Repair and recorded time | D-TechnicianPortal<br/>D-TechnicianPortal.JobDetail<br/>D-JobCardDetail | technician | `POST /api/v1/job-timer/start`<br/>`POST /api/v1/job-timer/stop`<br/>`GET /api/v1/job-timer/current` | 3 | `server/tests/job-timer.test.ts`<br/>`server/tests/portal-technician.test.ts`<br/>`app/e2e/technician-job-completion.spec.ts` |
| CYC-11 — Quality control | D-WorkshopQC | qc, manager | `GET /api/v1/quality-control`<br/>`GET /api/v1/workshop/qc/summary`<br/>`POST /api/v1/jobs/:id/transition`<br/>`POST /api/v1/quality/nonconformities` | 3 | `server/tests/authz-sod.test.ts`<br/>`server/tests/coverage-quality.test.ts`<br/>`server/tests/authz-matrix.test.ts` |
| CYC-12 — Invoice | D-Invoices<br/>D-InvoiceCreate<br/>D-InvoiceDetail | advisor, accountant | `POST /api/v1/estimates/:id/invoice`<br/>`POST /api/v1/invoices/:id/issue`<br/>`GET /api/v1/zatca/submissions` | 3 | `server/tests/estimate-invoice-stage.test.ts`<br/>`server/tests/invoice-summary-rollup.test.ts`<br/>`server/tests/zatca-*` |
| CYC-13 — Payment | D-Payments<br/>D-Receipts | accountant, advisor | `POST /api/v1/invoices/:id/payments`<br/>`POST /api/v1/receipts`<br/>`GET /api/v1/payments` | 3 | `server/tests/payment-idempotency.test.ts`<br/>`server/tests/invoice-payment-flow.test.ts` |
| CYC-14 — Delivery | D-WorkshopDelivery<br/>D-WorkshopSignature | advisor, frontdesk | `POST /api/v1/job-cards/:id/delivery-signoff`<br/>`GET /api/v1/delivery-signoffs/:id/signature`<br/>`POST /api/v1/job-cards/:id/gate-pass`<br/>`POST /api/v1/gate-passes/scan` | 3 | `server/tests/delivery-signoff.test.ts`<br/>`server/tests/coverage-jobcards.test.ts` |

**What can go wrong, step by step.**

- **CYC-01 — Appointment**
  - Two advisors book the same bay and time: one appointment is created and the other is refused.
  - An appointment in a terminal state cannot be moved back into an open state by the transition table.
- **CYC-02 — Check-in and job card**
  - The check-in policy refuses the vehicle (an unresolved declined job on the same plate, for example): check-in is blocked with the policy reason, and no job card is opened.
  - The odometer reading is lower than the last recorded one: it is flagged as a rollback against the tenant’s tolerance instead of overwriting the history.
  - The job starts at stage `checkin`; a transition to any stage the stage table does not allow is refused with 422.
- **CYC-03 — Inspection**
  - An attachment with a storage key that escapes the media root is refused (fail closed). On Windows this path is still the open defect GAP-003 in `project-control/mvp/MVP_GAPS.json`.
  - A finding recorded against a job the caller cannot see answers not found, because the job is scoped before the finding is written.
- **CYC-04 — Diagnosis**
  - No diagnostic device is registered: the readings list is empty and the screen says so rather than showing invented codes.
  - The live OBD bridge has no operator-supplied URL and token: it answers unavailable, and the job continues without live codes.
- **CYC-05 — Estimate**
  - The discount code is unknown, expired or already used: it is refused and the estimate keeps its previous total.
  - Money is integer halalas: a fractional input is refused by the contract rather than rounded silently.
- **CYC-06 — Customer approval**
  - The link is used after revocation or expiry: signing is refused and the estimate stays `sent`.
  - The repair stage is not reachable until the estimate is `approved`; the stage table has `estimate -> repair` only.
- **CYC-07 — Job card and stage control**
  - A skipped stage (repair to delivery without quality control) is refused: `repair -> qc -> delivery` is the declared table.
  - A transition by a role that does not hold the action is refused with 403, not silently dropped.
- **CYC-08 — Assign the technician**
  - A technician assigned outside their branch cannot open the job: branch scope narrows the read.
  - A declined assignment returns the job to the advisor instead of leaving it in a half-assigned state.
  - A second open assignment on the same job is refused by the assignment lifecycle.
- **CYC-09 — Parts issue**
  - A reservation above what is on hand is refused, not back-ordered silently.
  - A consumption that would eat into somebody else’s reservation is refused.
  - A movement without an Idempotency-Key is refused with 400, and a replay books the quantity once.
- **CYC-10 — Repair and recorded time**
  - A second timer while one is running is refused.
  - A technician not assigned to the job cannot start its timer.
  - Starting without an open shift is refused under the default setting.
- **CYC-11 — Quality control**
  - The technician who performed the repair tries to pass the quality gate: refused by segregation of duties.
  - A failed check sends the job back to `repair` (`qc -> repair` is in the stage table); it cannot move to delivery.
  - A nonconformity without an owner stays open and is counted in the quality summary.
- **CYC-12 — Invoice**
  - ZATCA mode is `off` by default: the invoice is issued and no clearance is attempted or claimed.
  - A clearance refused by ZATCA moves the invoice `pending_clearance -> rejected`; the table does not allow a rejected invoice to be paid.
  - An invoice issued twice for the same estimate is refused by the estimate-to-invoice link.
- **CYC-13 — Payment**
  - The gateway is unconfigured: a card checkout is unavailable and only a recorded manual payment can move the invoice.
  - A replayed payment with the same idempotency key books once.
  - A payment larger than the outstanding balance is refused rather than leaving a negative balance.
- **CYC-14 — Delivery**
  - Delivery before quality control is refused by the stage table (`qc -> delivery` only).
  - A sign-off without a signature is refused: the delivery record requires one.
  - A gate pass scanned twice does not release the vehicle twice.

**Data written.** `appointments`, `job_cards`, `inspection_findings`, `inspection_media`, `obd_dtc_readings`, `dtc_codes`, `estimates`, `estimate_lines`, `job_assignment_offers`, `staff_schedules`, `technicians`, `parts`, `inventory_movements`, `job_timer_settings`, `quality_control`, `quality_nonconformities`, `invoices`, `invoice_lines`, `payments`, `receipts`, `delivery_signoffs`, `gate_passes`

## GP-MVP-03 — Garage to supplier

A parts requirement becomes an RFQ, suppliers quote, the garage compares and orders, goods are received into stock, the supplier bills and accounts payable pays.

**Roles:** parts, procurement, manager, supplier, accountant · **Screens:** 13 · **Steps:** 11 · **Capabilities:** CAP-ACCOUNTING, CAP-BILLING, CAP-GOVERNANCE, CAP-INVENTORY, CAP-PLATFORM, CAP-PORTALS, CAP-PROCUREMENT

**Supporting golden paths (measured elsewhere, not re-run here):** parts-procurement, supplier-order, supplier-portal, inventory-receiving, accounting-reconciliation

| Step | Screens | Roles | Calls | Failure states | Acceptance checks |
|---|---|---|---|---|---|
| SUP-01 — Parts requirement | D-Inventory<br/>D-TechnicianPortal.JobDetail | parts, technician | `GET /api/v1/inventory`<br/>`POST /api/v1/procurement/reorder/evaluate`<br/>`GET /api/v1/procurement/reorder/status` | 2 | `server/tests/reorder-procurement.test.ts`<br/>`server/tests/coverage-inventory.test.ts` |
| SUP-02 — Request for quotation | D-PartsNetwork.SendRequest<br/>D-PartsNetwork.Requests | parts, procurement | `POST /api/v1/parts-network/requests`<br/>`GET /api/v1/parts-network/requests` | 2 | `server/tests/parts-network.test.ts`<br/>`app/e2e/parts-procurement.spec.ts` |
| SUP-03 — Supplier quotations | D-PartsNetwork.Quotations<br/>D-SupplierPortal | supplier, parts | `POST /api/v1/parts-network/quotations`<br/>`POST /api/v1/parts-network/quotations/:id/accept`<br/>`GET /api/v1/portal/supplier/overview` | 2 | `server/tests/parts-network-accepted-quotation-regression.test.ts`<br/>`server/tests/portal-supplier.test.ts`<br/>`app/e2e/supplier-portal.spec.ts` |
| SUP-04 — Compare quotations | D-PartsNetwork.Quotations<br/>D-PartsNetwork | parts, procurement | `GET /api/v1/parts-network/quotations`<br/>`GET /api/v1/parts-network/requests/:id` | 2 | `server/tests/parts-network.test.ts`<br/>`app/e2e/parts-procurement.spec.ts` |
| SUP-05 — Purchase order | D-PurchaseOrder<br/>D-ProcurementPortal.Requisitions<br/>D-ApprovalInbox | procurement, manager | `POST /api/v1/procurement/requisitions`<br/>`POST /api/v1/procurement/requisitions/:id/submit`<br/>`POST /api/v1/procurement/requisitions/:id/approve`<br/>`POST /api/v1/procurement/purchase-orders`<br/>`POST /api/v1/procurement/purchase-orders/:id/approve` | 3 | `server/tests/procurement.test.ts`<br/>`server/tests/procurement-writes.test.ts` |
| SUP-06 — Supplier order | D-SupplierPortal<br/>D-SupplierPortal.Orders | supplier, procurement | `POST /api/v1/parts-network/orders`<br/>`GET /api/v1/parts-network/orders`<br/>`GET /api/v1/portal/supplier/overview` | 2 | `server/tests/portal-supplier.test.ts`<br/>`server/tests/parts-network.test.ts`<br/>`app/e2e/supplier-order.spec.ts` |
| SUP-07 — Delivery advice | D-SupplierPortal.Orders | supplier, procurement | `GET /api/v1/procurement/deliveries`<br/>`PATCH /api/v1/parts-network/orders/:id` | 2 | `server/tests/portal-supplier.test.ts`<br/>`app/e2e/supplier-order.spec.ts` |
| SUP-08 — Goods receipt | D-Inventory | parts, procurement | `POST /api/v1/procurement/purchase-orders/:id/receive`<br/>`GET /api/v1/procurement/purchase-orders/:id/lines` | 4 | `server/tests/procurement-receive-regression.test.ts`<br/>`app/e2e/inventory-receiving.spec.ts` |
| SUP-09 — Stock update | D-Inventory | parts | `POST /api/v1/inventory/:id/movement`<br/>`GET /api/v1/inventory/:id/movements` | 2 | `server/tests/inventory-stock-writes.test.ts`<br/>`server/tests/inventory-enforcement.test.ts` |
| SUP-10 — Supplier bill | F-153 | accountant | `POST /api/v1/accounting/supplier-bills`<br/>`POST /api/v1/accounting/supplier-bills/:id/post`<br/>`POST /api/v1/accounting/supplier-bills/:id/void` | 3 | `server/tests/supplier-bills.test.ts`<br/>`app/e2e/accounting-reconciliation.spec.ts` |
| SUP-11 — Accounts payable payment | F-153<br/>D-Payments | accountant, manager | `POST /api/v1/accounting/supplier-bills/:id/payments`<br/>`GET /api/v1/accounting/supplier-bills/:id/payments` | 2 | `server/tests/supplier-bills.test.ts`<br/>`server/tests/coverage-payments-gateway-reads.test.ts` |

**What can go wrong, step by step.**

- **SUP-01 — Parts requirement**
  - An item above its reorder point produces no requirement; the evaluation is empty rather than raising a suggestion.
  - A part that is reserved for another job counts as unavailable in the evaluation.
- **SUP-02 — Request for quotation**
  - A request with no lines is refused.
  - A supplier that is not a member of the network cannot see the request at all.
- **SUP-03 — Supplier quotations**
  - Two quotations on one request are both recorded, and accepting the second is refused once one is accepted.
  - A supplier sees only its own quotations and orders; another supplier’s rows answer not found.
- **SUP-04 — Compare quotations**
  - No supplier has quoted yet: the comparison is empty and says so, rather than showing a placeholder price.
  - Quotations priced in different lead times are shown side by side; the system ranks on price only where the line is comparable.
- **SUP-05 — Purchase order**
  - The raiser tries to approve their own order: refused by segregation of duties.
  - The approval is above the role ceiling: refused, and the request stays awaiting a role that may approve it.
  - A purchase order is raised from a requisition that is not approved: refused.
- **SUP-06 — Supplier order**
  - The supplier is suspended or outside the network: the order cannot be placed against it.
  - An order for a request awarded to a different supplier is refused.
- **SUP-07 — Delivery advice**
  - A partial delivery leaves the order open with the received quantity, rather than closing it.
  - Advice against a cancelled order is refused.
- **SUP-08 — Goods receipt**
  - Receiving more than was ordered is refused unless an authorised caller approves the over-receipt.
  - A replayed receipt with the same idempotency key books the quantity once.
  - Receiving without an idempotency key is refused with 400.
  - Receiving against an order that is already received or closed is refused by the order lifecycle.
- **SUP-09 — Stock update**
  - The on-hand quantity is never written directly: it moves only through a ledger entry, and an edit to the quantity column is refused.
  - A movement against a part in another tenant answers not found.
- **SUP-10 — Supplier bill**
  - A bill that does not match a receipt is refused by the three-way match rather than posted.
  - A posted bill cannot be edited; it is voided and replaced.
  - A bill that has been voided cannot be paid afterwards; the payment is refused and the bill keeps its void status.
- **SUP-11 — Accounts payable payment**
  - A payment against a void or unpaid-posted bill is refused.
  - A part payment leaves the bill with a balance; it does not mark it paid.

**Data written.** `parts`, `reorder_rules`, `parts_network_requests`, `parts_network_quotations`, `requisitions`, `requisition_lines`, `purchase_orders`, `parts_network_orders`, `purchase_order_lines`, `inventory_movements`, `supplier_bills`, `payments`

## MVP screens not named by a journey step

The freeze keeps a capability whole, so the 273 screens below are MVP because their capability is frozen, not because a step above names them. They are listed here by capability so the difference between "on a journey" and "in the MVP" is visible rather than implied.

| Capability | Supporting MVP screens | Count |
|---|---|---:|
| CAP-PLATFORM | D-AdvancedSettings, D-Backup, D-Branches, D-Dashboard, D-Departments, D-ForcePasswordChange, D-GlobalSearch, D-Integrations, D-NotificationCenter, D-OEMIntegrations, D-Organizations, D-PartsNetwork.Incoming, D-PartsNetwork.Members, D-PartsNetwork.Orders, D-PartsSupplyNetwork, D-Profile, D-RolesPermissions, D-Settings, D-Subscription, D-SuperAdmin, D-SystemIntegrations, D-Templates, D-UsersTeams, D-Booking-Services, D-Notification-Settings, D-System-Status, D-My-Training, F-001, F-002, F-003, F-040, F-065, F-071, F-073, F-074, F-087, F-138, F-181, F-190, F-191, F-219, F-221, F-222, F-224, F-225, F-226, F-228, F-229, F-233 | 49 |
| CAP-ACCOUNTING | D-Close-The-Month, D-BankReconciliation, D-ChartOfAccounts, D-Expenses, D-FinancialReports, D-FinancialStatements, D-JournalEntries, D-TaxManagement, D-Supplier-Bill-Detail, D-Odoo-Import, D-Accounting-Config, D-Claim-Settlement, D-ClaimDetail, D-ClaimSubmit, D-Accounting-Dashboard, D-Insurance-Job-Claim, D-Insurance-Settlement, F-146, F-148, F-149, F-150, F-151, F-152, F-154, F-155, F-156, F-157, F-158, F-159, F-160, F-161, F-162, F-163, F-164, F-165, F-167, F-168, F-169, F-170, F-171, F-183, F-184, F-185, F-238 | 44 |
| CAP-WORKSHOP | D-DeclinedJobs, D-CannedJobs, D-HealthCheckReport, D-Smart-Damage-Assessment, D-Blocked-Work, D-Reception-Queue, D-BookAppointment, D-Floor-Board, D-GatePass, D-Quotes, D-Quote-New, D-Fleet-Check-In, D-Fleet-Estimate, D-Fleet-Repair-QC, D-Fleet-Release, F-013, F-014, F-015, F-016, F-017, F-018, F-021, F-022, F-032, F-033, F-035, F-037, F-038, F-042, F-043, F-044, F-045, F-049, F-057, F-058, F-090, F-091, R-job-detail | 38 |
| CAP-PORTALS | D-CustomerPortal, D-ProcurementPortal, D-FleetPortal, D-Parts-Approval, D-Fleet-Manager-Home, D-Fleet-Manager-Approvals, D-Fleet-Manager-Statement, D-Insurer-Review, D-Customer-Claim-Tracker, F-070, F-093, F-094, F-095, F-097, F-098, F-103, F-106, F-107, F-108, F-109, F-110, F-111, F-112, F-113, F-114, F-115, F-116, F-118, F-119, F-120, F-122, F-123, F-124, F-125, F-126, F-236, F-240, F-241 | 38 |
| CAP-IDENTITY | D-AccountLocked, D-BiometricSetup, D-CookiePolicy, D-CreatePIN, D-Error404, D-ForgotPassword, D-InviteAcceptance, D-LanguageSelection, D-Login, D-LogoutConfirmation, D-Maintenance, D-Onboarding, D-OrganizationSelection, D-PrivacyPolicy, D-ProfileCompletion, D-RegionSelection, D-Register, D-ResetPassword, D-RoleSelection, D-SessionExpired, D-SocialLogin, D-Splash, D-SSOLogin, D-TermsConditions, D-TwoFactorVerification, D-Unauthorized, D-Welcome, D-WorkspaceSelection | 28 |
| CAP-PROCUREMENT | D-Purchase-Order-Detail, D-Goods-Receipt, D-Parts-Desk, D-Parts-Receiving, F-056, F-060, F-068, F-069, F-079, F-080, F-081, F-082, F-083, F-084, F-085, F-086, F-088, F-089 | 18 |
| CAP-INVENTORY | D-Parts-Catalogue, D-Part-Detail, F-054, F-055, F-059, F-061, F-062, F-063, F-064, F-066, F-067, F-232 | 12 |
| CAP-VEHICLES | D-FleetContract, D-FleetManagement, D-FleetPlan, F-020, F-023, F-024, F-026, F-027, F-030, F-031, F-039, F-237 | 12 |
| CAP-HR | D-HRReports, D-TechnicianKB, D-Certifications, F-092, F-096, F-099, F-100, F-101, F-105, F-134, F-137, F-139 | 12 |
| CAP-GOVERNANCE | D-AuditLog, F-182, F-186, F-187, F-188, F-189, F-239 | 7 |
| CAP-BILLING | D-InvoicePreview, D-FleetInvoice, D-Daily-Close, D-RecordPayment, D-Fleet-Billing, F-053, F-166 | 7 |
| CAP-CUSTOMERS | D-CustomerDetail, D-CustomerFeedback, D-NewCustomer, F-004 | 4 |
| CAP-WEBSITE | D-PublicPortal.BookDemo, D-PublicPortal.Contact, D-PublicPortal.RequestDemo | 3 |
| CAP-CUSTOMERAPP | D-CustomerApp.Profile | 1 |

## Provider boundaries

Every row is the repository record, not a live test. None of these was exercised in this task.

| Provider | Code default | Alternative | Status | Boundary | Evidence |
|---|---|---|---|---|---|
| Unifonic (SMS / OTP) | `MESSAGING_TRANSPORT=unconfigured` | Twilio, named in the approved PRD §5.2 and not implemented | NOT_ASSESSED (EXT-005) | unconfigured transport raises MessagingUnavailable and the caller records the message as unavailable; no endpoint is guessed and nothing is sent | server/src/integrations/config.ts |
| Moyasar (card payments) | `PAYMENT_GATEWAY=unconfigured` | Stripe, named in the approved PRD §5.3 and not implemented | NOT_ASSESSED (EXT-004) | an unconfigured or mock gateway never reports a captured payment; a checkout answers unavailable and no payment row is written | server/src/integrations/config.ts |
| ZATCA Fatoora (e-invoicing) | `ZATCA_MODE=off` | none — the authority is statutory | NOT_ASSESSED (EXT-003) | with the mode off no document is submitted and no clearance status is claimed; production CSID is absent | server/src/integrations/config.ts, docs/gov-access/REGISTER.md row G-06 |
| On-premises OBD bridge (deployment-owned, not an authority) | `OBD_BRIDGE_URL and OBD_BRIDGE_TOKEN unset` | manual diagnostic entry in the job card | NOT_ASSESSED (MVP-16-OPEN-WORK.md §5.1) | the adapter and its config keys exist, but no live bridge route is in this tree: the implementation is the work MVP-01 records as lost, and the surviving test for it fails at import. An unset URL means unavailable, no reading is invented, and nothing here assumes the bridge exists | server/src/integrations/obd.ts, server/src/integrations/config.ts, MVP-16-OPEN-WORK.md §5.1 |

## Out of scope, kept in the backlog

Nothing here is deleted or hidden: each entry stays visible in the full backlog with its disposition.

| Exclusion | What | Disposition | Screens | Reason |
|---|---|---|---:|---|
| EX-CRM | CRM and sales: leads, campaigns, segments, call centre | NOT_FROZEN | 0 | named by none of the three journeys; kept in the full backlog rather than removed |
| EX-AI | AI and automation surfaces | NOT_FROZEN | 0 | named by none of the three journeys; kept in the full backlog rather than removed |
| EX-REPORTING | Reporting and analytics beyond the workshop reports a journey step reads | NOT_FROZEN | 0 | named by none of the three journeys; kept in the full backlog rather than removed |
| EX-CUSTOMERAPP-ADJACENT | Customer-app insurance, loans, marketplace and wallet screens | NOT_FROZEN | 4 | not on the individual-to-garage journey; insurance is outside the approved MVP (GAP-008) and the other three await an owner decision |
| EX-HR-PAYROLL | Payroll screens and the /api/v1/payroll routes | POST_MVP | 3 | POST_MVP per GAP-007 and BL-EXCL-PAYROLL-DISBURSE |
| EX-HR-ADMIN | HR administration: leave, training, commissions, performance reviews | NOT_FROZEN | 4 | neither minimum mechanics nor payroll; held out pending an owner decision |
| EX-WEBSITE-MARKETING | Marketing content pages of the public site | NOT_FROZEN | 36 | content-only pages; only the acquisition entry (find a garage, request a demo, book a demo, contact) is on a journey |
| EX-PLATFORM-REFERENCE | Reference-only design-system and specification surfaces | REFERENCE_ONLY | 28 | not a business surface; kept as the design system’s own reference set |
| EX-NATIVE | Native iOS and Android build surfaces | NOT_FROZEN | 2 | excluded from the proposed Phase 1 scope (PRD §4.2); owner decision PENDING |

## What is still needed

1. The owner records a scope decision on this manifest (accept / request changes) — `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md` §9.
2. Each journey is run on a staging environment with real persisted data, in Arabic and English, desktop and mobile; the record goes in the golden-path report, not here.
3. Provider access (ZATCA, Moyasar, Unifonic) or an explicit decision to certify without it; `docs/gov-access/REGISTER.md` carries the rows.

