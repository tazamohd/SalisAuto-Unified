# Estimate Approval Workflow

This document describes the two-phase estimate approval process in SALIS AUTO: first the internal approval by authorized staff, then the customer's electronic signature approval via SMS.

---

## Overview

An estimate goes through two approval gates before repair can begin:

```
Advisor creates estimate
    --> Internal approval (amount vs. ceiling check)
        --> Customer approval (SMS link, OTP, e-signature)
            --> Repair begins
```

---

## Phase 1: Internal Approval

### Estimate Creation

The Service Advisor creates the estimate on the **Workshop Estimate** screen (`/workshop-estimate`) after the Technician completes the inspection.

The estimate contains:

| Section | Fields |
|---|---|
| Parts | Description, quantity, unit price per part |
| Labour | Description, hours, hourly rate |
| Summary | Parts subtotal + Labour subtotal = Subtotal |
| Tax | VAT at 15% (ZATCA-mandated) |
| Total | Grand total in SAR |

### Ceiling Check

When the Advisor clicks **Approve** or **Submit**, the system checks the grand total against the Advisor's approval ceiling:

| Role's Ceiling | Estimate Total | Result |
|---|---|---|
| SAR 5,000 (Advisor) | SAR 1,546.75 | Advisor can approve directly |
| SAR 5,000 (Advisor) | SAR 12,000 | Routed to Approval Inbox |
| SAR 50,000 (Manager) | SAR 12,000 | Manager can approve |
| SAR 50,000 (Manager) | SAR 75,000 | Routed to Owner |

The check uses the `canApprove(role, amount)` function which verifies two things:

1. **Authority**: Does the role hold the `approve` (`a`) action on the `estimates` module?
2. **Ceiling**: Is the amount within the role's SAR limit?

Both must be true. A role with the approve action but a SAR 0 ceiling (like QC Inspector) can approve non-financial items (e.g., quality pass) but not estimates.

### Approval Ceilings Reference

| Role | Ceiling (SAR) | Can Approve Estimates? |
|---|---|---|
| Owner / CEO | Unlimited | Yes |
| Super Admin | Unlimited | No (not in tenant scope) |
| Branch Manager | 50,000 | Yes |
| Accountant | 25,000 | Yes |
| Procurement Agent | 20,000 | Yes |
| HR Manager | 15,000 | Yes |
| Storekeeper | 10,000 | Yes |
| Service Advisor | 5,000 | Yes |
| Technician | 0 | No |
| QC Inspector | 0 | No |
| Receptionist | 0 | No |
| Call Center Agent | 0 | No |

### Approval Inbox

Route: `/approval-inbox`

When an estimate exceeds the creator's ceiling, it appears in the **Approval Inbox** of roles with sufficient authority.

Each inbox item shows:

- **Reference number**: Estimate ID
- **Customer and vehicle**: Who the estimate is for
- **Amount (SAR)**: Total displayed in JetBrains Mono font
- **Status badge**: Pending, Approved, Rejected
- **Your authority**: Whether the amount is within your ceiling

#### Approving

1. Open the Approval Inbox.
2. Click an item to review the full estimate with line items.
3. Verify the parts and labour are reasonable for the work described.
4. Click **Approve**.
5. The estimate moves to customer approval (Phase 2).

#### Rejecting

1. Open the item in the Approval Inbox.
2. Click **Reject**.
3. A modal asks for the rejection reason (required).
4. Enter the reason and confirm.
5. The Service Advisor is notified and can revise and resubmit.

#### Escalating

If the estimate exceeds your ceiling:

- The **Approve** button is replaced with **Escalate** (disabled).
- A message explains: "Above your approval limit (SAR X). Requires higher authority."
- The item remains in the inbox for a role with sufficient ceiling.

### Segregation of Duties

The person who **created** the estimate cannot be the person who **approves** it. This is enforced server-side:

- The server reads the estimate's `submittedBy` from the audit trail.
- If the current user matches, the approve action is refused with a 403.
- The Approval Inbox displays a banner: "Segregation of duties: approval is checked server-side."

This means:
- An Advisor who created an estimate within their ceiling still cannot approve it.
- The estimate must go to another authorized person (another Advisor, the Manager, or the Owner).

---

## Phase 2: Customer Approval (E-Signature)

After internal approval, the customer must authorize the work. This is done through a secure SMS-based approval flow.

### Generating the Approval Link

The Service Advisor opens the estimate and clicks **Send approval link** on the action bar. The system:

1. Mints a **single-use 24-hour link** bound to this estimate's current version.
2. The plaintext token is shown to the advisor **once**; only its SHA-256 is stored.
3. An SMS is sent to the customer's registered phone number containing the link.
4. While the link is still active, the customer receives up to two reminder SMSes (at 8h and 16h after issue).

If the advisor issues a fresh link (e.g. the estimate was revised), the prior active link is invalidated atomically (`used_at` set, `consumed_by_action = 'superseded'`).

### Link States

| State | Customer Sees |
|---|---|
| Active | The estimate page, with the approval flow |
| Expired (>24h) | "This approval link has expired." — advisor must re-issue |
| Used (signed) | "This approval link has already been used." |
| Revoked | The same "expired/used" surface — the page renders an error, never a partial flow |
| Stale (estimate was revised) | "Estimate was updated. Ask the advisor to issue a fresh link." |

### Customer's Experience

#### Step 1: Open the Link

The customer taps the SMS link and the **Customer Approval** screen (`/estimate-approval?token=…`) loads the estimate context: code, version, valid-until, vehicle, plate, advisor, and the line items.

#### Step 2: Review Line Items

Each line item is displayed as a card showing:

| Field | Description |
|---|---|
| Item description | What part or service is included |
| Quantity | Number of units |
| Unit price (SAR) | Cost per unit |
| Line total (SAR) | `qty × unit` — server-computed, never browser-summed |
| Urgency badge | Color-coded priority |

Urgency levels:

| Level | Color | Meaning |
|---|---|---|
| Critical | Orange | Safety-related, should not be deferred |
| Due now | Blue | Recommended for this visit |
| Advisory | Grey | Can be deferred to a future visit |

#### Step 3: Select or Defer Items

Each line item has a **checkbox**. The customer can:

- **Check** items they approve for this visit.
- **Uncheck** items they want to defer to later.
- Critical items are pre-checked and flagged if unchecked.

The **revised total** updates as items are selected or deselected, including a "Deferred" line and a clear "Approving SAR X of SAR Y" indicator on the approve button.

#### Step 4: Sign

The customer picks one of two surfaces — both are legally binding and recorded as evidence:

- **Draw**: a `<canvas>` with pointer/touch input. The capture is serialised as an SVG `d` path (text, replayable, capped at 8 KB).
- **Type**: typed full name + a "I confirm my typed name is my legally binding signature" consent checkbox. A preview renders the name in the cursive typeface.

Either path is sufficient. Whichever the customer used is recorded in `approval_evidence.signature_shape` for audit.

#### Step 5: OTP Verification

1. The customer taps **Send one-time code**.
2. A 6-digit OTP is sent to the customer's registered phone number.
3. The customer enters the OTP in the input field.
4. The server verifies and returns a `challengeId` — the customer never sees this id, but the next step sends it back so `/sign` cannot be reached without verifying the OTP first.

OTP states (identical to the staff-side OTP flow):

| State | What the Customer Sees |
|---|---|
| Idle | "Send verification code" button |
| Requesting | Loading spinner while the SMS is being sent |
| Sent | "Code sent to +966 XXXX XXX" (last 3 digits only — the full number is not echoed) |
| Verifying | Loading spinner while the code is verified |
| Verified | Green checkmark, signature ready |
| Rejected | "Invalid code, please try again" |
| Unavailable | "SMS service not connected" (honest gap — the system says so rather than pretending) |

#### Step 6: Choose an Action

Three buttons, each with its own server-side effect:

| Action | Server effect | Required input |
|---|---|---|
| **Approve** | Estimate → `approved`. Job card unblocked to Repair. Signed PDF emailed. | Line selection (default: all) |
| **Request changes** | Estimate stays `sent`. Advisor is notified, revises, re-issues. | A reason (free text) |
| **Decline** | Estimate → `rejected`. Job card goes to delivery collection. | A reason (free text) |

Each button is disabled until **all three** prerequisites are met: signed, OTP-verified, and (for `request_changes` / `decline`) a reason typed.

#### Step 7: Confirmation

- The customer's sign + OTP challenge id + chosen action land in `approval_evidence` as one append-only row.
- The link's `used_at` is set atomically with the evidence insert, in the same transaction as the estimate status flip.
- The customer sees a confirmation screen ("Work approved" / "Estimate declined" / "Change requested") with the estimate code, vehicle, total and resulting status.

### Advisor Side After Approval

The estimate detail screen shows the new status (`approved` / `rejected`) and the audit trail records the customer's evidence row. A re-issued estimate (because the customer picked "Request changes") has a fresh link bound to its new `version` — the prior token is dead.

### What If the Customer Does Not Respond?

If the customer does not open the link or complete the approval:

- The estimate remains in "Pending Customer Approval" status.
- The Service Advisor can see this status on the Job Detail screen.
- The Advisor may contact the customer directly by phone to discuss.
- A new SMS can be sent if the original link expired.

---

## Estimate Statuses

| Status | Meaning |
|---|---|
| Draft | Being prepared by the Advisor |
| Pending Approval | Submitted for internal approval |
| Internally Approved | Approved by authorized staff, awaiting customer |
| Pending Customer | SMS sent, waiting for customer response |
| Customer Approved | Customer signed, repair can begin |
| Rejected | Rejected by internal approver (reason provided) |
| Expired | Time limit passed without approval |
| Revised | Original rejected, new version submitted |

---

## Complete Flow Diagram

```
Advisor creates estimate
    |
    v
Amount <= Advisor ceiling (SAR 5,000)?
    |                    |
   YES                  NO
    |                    |
    v                    v
Advisor approves     Routes to Approval Inbox
(if not self-submit)     |
    |                    v
    |              Manager/Owner reviews
    |                    |
    |              Approve or Reject
    |                    |
    v                    v
Generate signed URL
    |
    v
SMS to customer phone
    |
    v
Customer opens link
    |
    v
Reviews and selects line items
    |
    v
Enters OTP code
    |
    v
Signs on canvas
    |
    v
Estimate = customer_approved
    |
    v
Job transitions to Repair
```

---

## Troubleshooting

| Issue | Cause | Resolution |
|---|---|---|
| "Above your approval limit" | Estimate total exceeds your ceiling | Wait for a higher-authority approver |
| Cannot approve own estimate | Segregation of duties | Another authorized person must approve |
| Customer did not receive SMS | Phone number incorrect or SMS service down | Verify phone number; check SMS service status |
| OTP shows "unavailable" | SMS provider not configured | Contact system administrator |
| Customer cannot sign | Browser incompatibility | Try a different browser; ensure JavaScript is enabled |

---

## Related Guides

- [Job Lifecycle](job-lifecycle.md) -- where estimate approval fits in the overall flow
- [Invoice & Payment](invoice-payment.md) -- what happens after the work is complete
- [Workshop Staff Guide](../guides/workshop-staff-guide.md) -- Advisor and Technician workflows
- [Customer App Guide](../portals/customer-app-guide.md) -- the customer's perspective
- [Owner & Super Admin Guide](../guides/owner-superadmin-guide.md) -- final approval authority
