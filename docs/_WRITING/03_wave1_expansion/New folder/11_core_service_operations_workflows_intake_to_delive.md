# Core Service Operations Workflows Intake To Delive

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/core_service_operations_workflows_intake_to_delivery_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto's core service operations are organised around a top-level Customer Journey — **Intake → Service → Quality → Delivery** — that decomposes into ten reusable workflow primitives: Appointment Booking, Vehicle Check-In, Job Card Lifecycle, Smart Technician Assignment, Parts Ordering, Quality Control, Invoice & Payment, Customer Portal Self-Service, Blockchain Service History, and the cross-cutting 18-group navigation. Each primitive is a well-defined pipeline with documented states, integration points, exception paths, and AI assistance where applicable. Job cards move through a six-state lifecycle (Draft → Pending Approval → In Progress → QC Check → Ready → Completed) with explicit handoffs at every transition. Three AI features are continuously embedded in the operational flows: Smart Assignment scores technicians at 94% accuracy in under one second; Smart Parts Recommendations match against 10 million-plus parts at 96% accuracy in under 500 milliseconds; Computer Vision QC inspects tyre tread, brake pad wear, fluid levels, damage, and corrosion at 91% accuracy in under three seconds. Saudi-specific compliance — VAT 15% auto-calculation, Base64-encoded TLV ZATCA QR code, 15

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

Vehicle Check-In with LPR, Walkaround, Damage Assessment 4. Job Card Six-State Lifecycle 5. Smart Technician Assignment 6. Parts Ordering and Multi-Supplier Sourcing 7.

## 2. Source-document key facts

Quality Control Inspection 8. Invoice & Payment with ZATCA 9. Customer Portal Self-Service and Public Tracking 10. Blockchain Service History 11.

## 3. Technical surface area

18 Workflow-Based Navigation Groups 12. Real-Time Updates, Audit Logging, and Cross-Role Handoffs 13. Practical End-to-End Use Case 14. Sources & Audiences --- The platform's operational backbone is a single high-level map that every staff role and every customer interaction can be located on.

## 4. Operational workflows

``` INTAKE → SERVICE → QUALITY → DELIVERY │ │ │ │ Appointment Job Card Inspection Invoice Booking Execution & QC & Payment ``` Each of the four phases corresponds to one or more workflow primitives. **Intake** covers Appointment Booking and Vehicle Check-In. **Service** covers Job Card execution including Smart Assignment, Parts Ordering, and the work itself. **Quality** covers the QC Inspection.

## 5. Compliance and audit posture

**Delivery** covers Invoice & Payment plus the customer handover. The Customer Portal Self-Service surface and the Blockchain Service History layer are cross-cutting; they observe and record the journey rather than block it. The journey is **role-orchestrated** by humans (Service Advisors, Technicians, QC Inspectors, Accountants) and **assisted** by AI at three optimal points: AI Service Advisor and Smart Assignment at Intake → Service handoff, Smart Parts Recommendation during Service, and Computer Vision QC at Quality. The result is a workflow where AI accelerates routine decisions but never replaces human accountability — the QC sign-off, the customer-facing communication, and the invoice approval all remain human actions.

## 6. Risk and exposure analysis

--- Appointments are the universal starting point. SalisAuto ingests appointment requests from four channels into one unified pipeline. ``` ┌──────────────────┐ │ Walk-In │ → Reception desk → direct entry └──────────────────┘ ┌──────────────────┐ │ Phone │ → Call Center Agent → CRM └──────────────────┘ ┌──────────────────┐ │ Online (Portal) │ → /client/appointments → self-service └──────────────────┘ ┌──────────────────┐ │ Mobile (PWA) │ → app or WhatsApp Business API └──────────────────┘ │ ▼ ┌────────────────────────────────────────────────┐ │ Customer Request │ │ → Check Available Slots │ │ → Assign Bay & Technician │ │ → Create Appointment │ │ → SMS / Email / WhatsApp Confirmation │ │ → Sync to Google Calendar │ └────────────────────────────────────────────────┘ ``` Walk-ins are entered by the Receptionist at the front desk. Phone bookings flow through the Call Center module, with calls optionally recorded and logged in the CRM.

## 7. Stakeholder map

Online bookings come through the customer portal at `/client/appointments`. Mobile bookings come through the PWA — frequently initiated via WhatsApp template messages — and feed the same pipeline. The "Check Available Slots" step is AI-assisted. The slot optimizer weighs: - **Historical duration** of the requested service type for the requested vehicle make / model.

## 8. Implementation checklist

- **Vehicle type and complexity** — newer / electric / luxury vehicles may require specialist time. - **Bay availability** with appropriate equipment (e.g., alignment rack, lift capacity). - **Technician schedules** including certifications matching the work. - **Parts availability** — if parts must be ordered, the optimizer schedules for next day.

## 9. KPIs and observability

Patterns the optimizer favours: - **Quick services → morning** when bays turn over quickly and the shop is fresh. - **Complex repairs → afternoon** so a half-finished engine doesn't block a morning bay. - **Parts-required jobs → next day** to avoid mid-job stalls. This optimisation runs on every booking request and is exposed at `/ai-scheduling`; the recommended slots are surfaced to the customer in the portal or to the agent during phone booking.

## 10. Roadmap and open questions

On commit, the system writes the appointment, syncs to Google Calendar if the customer or staff connection is enabled, and dispatches multi-channel confirmation: SMS (Twilio, +966 formatted), email (GetResponse), and WhatsApp (Business API). Standard reminder schedule: 24 hours before, 2 hours before, with the customer able to confirm, reschedule, or cancel from the message. - **No availability** in requested window → optimizer suggests next 3 available slots. - **Customer requests specific technician** → optimizer respects preference and surfaces only that technician's slots, falling back to closest match if unavailable.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Core Service Operations Workflows Intake To Delive surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Core Service Operations Workflows Intake To Delive module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Core Service Operations Workflows Intake To Delive architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Core Service Operations Workflows Intake To Delive` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/core_service_operations_workflows_intake_to_delivery_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
