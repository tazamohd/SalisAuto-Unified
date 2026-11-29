<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/control.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - the docs/ tree
       - tools/docs/lib/structure.mjs
       - tools/docs/lib/migration.mjs
-->

# API and integration

**Status:** GENERATED · **Sources as of:** 2026-11-29

The API surface, per domain, generated from the routers.

## In this section

| Document | Title | Kind |
| --- | --- | --- |
| [`API_OVERVIEW.md`](API_OVERVIEW.md) | API overview | generated |
| [`endpoints/-dynamic-MODULE-FOR-KIND-input-kind-.md`](endpoints/-dynamic-MODULE-FOR-KIND-input-kind-.md) | API — (dynamic: MODULE_FOR_KIND[input.kind]) | generated |
| [`endpoints/-dynamic-MODULE-FOR-KIND-row-kind-as-BrandedKind-.md`](endpoints/-dynamic-MODULE-FOR-KIND-row-kind-as-BrandedKind-.md) | API — (dynamic: MODULE_FOR_KIND[row.kind as BrandedKind]) | generated |
| [`endpoints/accounting.md`](endpoints/accounting.md) | API — accounting | generated |
| [`endpoints/admin.md`](endpoints/admin.md) | API — admin | generated |
| [`endpoints/ai.md`](endpoints/ai.md) | API — ai | generated |
| [`endpoints/aiadmin.md`](endpoints/aiadmin.md) | API — aiadmin | generated |
| [`endpoints/appointments.md`](endpoints/appointments.md) | API — appointments | generated |
| [`endpoints/approvals.md`](endpoints/approvals.md) | API — approvals | generated |
| [`endpoints/audit.md`](endpoints/audit.md) | API — audit | generated |
| [`endpoints/auth.md`](endpoints/auth.md) | API — auth | generated |
| [`endpoints/bi.md`](endpoints/bi.md) | API — bi | generated |
| [`endpoints/callcenter.md`](endpoints/callcenter.md) | API — callcenter | generated |
| [`endpoints/compliance.md`](endpoints/compliance.md) | API — compliance | generated |
| [`endpoints/crm.md`](endpoints/crm.md) | API — crm | generated |
| [`endpoints/customer.md`](endpoints/customer.md) | API — customer | generated |
| [`endpoints/customers.md`](endpoints/customers.md) | API — customers | generated |
| [`endpoints/dashboard.md`](endpoints/dashboard.md) | API — dashboard | generated |
| [`endpoints/def-module.md`](endpoints/def-module.md) | API — def.module | generated |
| [`endpoints/departments.md`](endpoints/departments.md) | API — departments | generated |
| [`endpoints/emerging.md`](endpoints/emerging.md) | API — emerging | generated |
| [`endpoints/estimates.md`](endpoints/estimates.md) | API — estimates | generated |
| [`endpoints/execreports.md`](endpoints/execreports.md) | API — execreports | generated |
| [`endpoints/hr.md`](endpoints/hr.md) | API — hr | generated |
| [`endpoints/insurance.md`](endpoints/insurance.md) | API — insurance | generated |
| [`endpoints/inventory.md`](endpoints/inventory.md) | API — inventory | generated |
| [`endpoints/invoices.md`](endpoints/invoices.md) | API — invoices | generated |
| [`endpoints/jobcards.md`](endpoints/jobcards.md) | API — jobcards | generated |
| [`endpoints/module.md`](endpoints/module.md) | API — module | generated |
| [`endpoints/network.md`](endpoints/network.md) | API — network | generated |
| [`endpoints/parts.md`](endpoints/parts.md) | API — parts | generated |
| [`endpoints/payments.md`](endpoints/payments.md) | API — payments | generated |
| [`endpoints/performance.md`](endpoints/performance.md) | API — performance | generated |
| [`endpoints/platform.md`](endpoints/platform.md) | API — platform | generated |
| [`endpoints/portalcustomer.md`](endpoints/portalcustomer.md) | API — portalcustomer | generated |
| [`endpoints/portals.md`](endpoints/portals.md) | API — portals | generated |
| [`endpoints/portalsupplier.md`](endpoints/portalsupplier.md) | API — portalsupplier | generated |
| [`endpoints/portaltech.md`](endpoints/portaltech.md) | API — portaltech | generated |
| [`endpoints/procurement.md`](endpoints/procurement.md) | API — procurement | generated |
| [`endpoints/quality.md`](endpoints/quality.md) | API — quality | generated |
| [`endpoints/safety.md`](endpoints/safety.md) | API — safety | generated |
| [`endpoints/settings.md`](endpoints/settings.md) | API — settings | generated |
| [`endpoints/spec-module.md`](endpoints/spec-module.md) | API — spec.module | generated |
| [`endpoints/superadmin.md`](endpoints/superadmin.md) | API — superadmin | generated |
| [`endpoints/technicians.md`](endpoints/technicians.md) | API — technicians | generated |
| [`endpoints/timeclock.md`](endpoints/timeclock.md) | API — timeclock | generated |
| [`endpoints/vehicles.md`](endpoints/vehicles.md) | API — vehicles | generated |
| [`endpoints/workshop.md`](endpoints/workshop.md) | API — workshop | generated |
| [`EXTERNAL_DEPENDENCY_AUDIT.md`](EXTERNAL_DEPENDENCY_AUDIT.md) | SALIS AUTO — external dependency audit | authored |
| [`PROVIDERS.md`](PROVIDERS.md) | External providers | authored |
| [`SALIS_EXTERNAL_API_CATALOGUE.md`](SALIS_EXTERNAL_API_CATALOGUE.md) | SALIS AUTO — External API Catalogue | authored |

## Canonical registers

The documents here are views; these are the sources. When a number disagrees, the register wins.

- [`project-control/API_REGISTRY.json`](../../project-control/API_REGISTRY.json)

## Pre-existing material destined for this section

| Document | Title | Disposition |
| --- | --- | --- |
| [`docs/api.md`](../api.md) | SALIS AUTO — API Reference | `UPDATE` → [`API_OVERVIEW.md`](API_OVERVIEW.md) |
| [`docs/gov-access/accounting-erp-export.md`](../gov-access/accounting-erp-export.md) | Accounting / ERP export — open questions | `KEEP` |
| [`docs/gov-access/admin-ip-allowlist.md`](../gov-access/admin-ip-allowlist.md) | OC-06 — administrator IP allowlist: open questions | `KEEP` |
| [`docs/gov-access/auth-device-history.md`](../gov-access/auth-device-history.md) | Sign-in device history — open questions | `KEEP` |
| [`docs/gov-access/bank-feed.md`](../gov-access/bank-feed.md) | Live bank feed — open questions | `KEEP` |
| [`docs/gov-access/branded-documents.md`](../gov-access/branded-documents.md) | Branded documents and ZATCA — open questions (V5-02) | `KEEP` |
| [`docs/gov-access/commercial-registry.md`](../gov-access/commercial-registry.md) | Commercial registry / licence check — open questions | `KEEP` |
| [`docs/gov-access/control-room-signup-review.md`](../gov-access/control-room-signup-review.md) | Control Room sign-up review — open questions | `KEEP` |
| [`docs/gov-access/customer-segments.md`](../gov-access/customer-segments.md) | Customer segments and marketing consent — open questions (V5-SEG) | `KEEP` |
| [`docs/gov-access/document-expiry.md`](../gov-access/document-expiry.md) | Document expiry alerts (MM-02) — open questions | `KEEP` |
| [`docs/gov-access/driver-licence-and-iqama.md`](../gov-access/driver-licence-and-iqama.md) | Driver licence and residence permit — open questions | `KEEP` |
| [`docs/gov-access/employee-performance-kpis.md`](../gov-access/employee-performance-kpis.md) | Employee performance KPIs — open questions | `KEEP` |
| [`docs/gov-access/field-encryption.md`](../gov-access/field-encryption.md) | Field-level encryption — open questions (OC-02) | `KEEP` |
| [`docs/gov-access/identity-verification.md`](../gov-access/identity-verification.md) | Identity verification — open questions | `KEEP` |
| [`docs/gov-access/impersonation-audit-retention.md`](../gov-access/impersonation-audit-retention.md) | Impersonation audit rows and PDPL retention — open questions | `KEEP` |
| [`docs/gov-access/inbound-messaging.md`](../gov-access/inbound-messaging.md) | Inbound messaging — open questions | `KEEP` |
| [`docs/gov-access/integration-center.md`](../gov-access/integration-center.md) | Integration Center — open questions | `KEEP` |
| [`docs/gov-access/ledger-immutability.md`](../gov-access/ledger-immutability.md) | Ledger immutability — open questions | `KEEP` |
| [`docs/gov-access/maps-geocoding-routing.md`](../gov-access/maps-geocoding-routing.md) | Maps, geocoding and routing — two separate dependencies | `KEEP` |
| [`docs/gov-access/marketing-consent-pdpl.md`](../gov-access/marketing-consent-pdpl.md) | Marketing consent as PDPL evidence — open questions | `KEEP` |
| [`docs/gov-access/messaging-and-otp.md`](../gov-access/messaging-and-otp.md) | Outbound SMS, WhatsApp and one-time codes — open questions | `KEEP` |
| [`docs/gov-access/mm-13-entry.md`](../gov-access/mm-13-entry.md) | mm-13-entry.md | `KEEP` |
| [`docs/gov-access/mojaz-inspection-records.md`](../gov-access/mojaz-inspection-records.md) | Mojaz — periodic technical inspection records | `KEEP` |
| [`docs/gov-access/moroor-traffic-records.md`](../gov-access/moroor-traffic-records.md) | Moroor (General Department of Traffic) — traffic records and report references | `KEEP` |
| [`docs/gov-access/mvp-canvas-dependencies.md`](../gov-access/mvp-canvas-dependencies.md) | MVP design canvas — open questions for dependencies without an earlier row | `KEEP` |
| [`docs/gov-access/najm-accident-reports.md`](../gov-access/najm-accident-reports.md) | Najm — accident reports and liability determination | `KEEP` |
| [`docs/gov-access/native-store-release.md`](../gov-access/native-store-release.md) | Native store release — Google Play Console and App Store Connect — open questions | `KEEP` |
| [`docs/gov-access/obd-bridge.md`](../gov-access/obd-bridge.md) | The on-prem OBD scan-tool bridge — open questions | `KEEP` |
| [`docs/gov-access/object-storage.md`](../gov-access/object-storage.md) | Object storage and the local document volume — open questions | `KEEP` |
| [`docs/gov-access/online-payment.md`](../gov-access/online-payment.md) | Online payment of an invoice balance | `KEEP` |
| [`docs/gov-access/part-warranty.md`](../gov-access/part-warranty.md) | Part warranties and supplier/OEM claims: open questions (GL-07) | `KEEP` |
| [`docs/gov-access/payer-payment-rails.md`](../gov-access/payer-payment-rails.md) | Payer payment rails — SADAD, mada, Apple Pay for fleet statements and insurance deductibles | `KEEP` |
| [`docs/gov-access/payment-acceptance.md`](../gov-access/payment-acceptance.md) | Payment acceptance — decision pack, operator run and evidence | `KEEP` |
| [`docs/gov-access/pdpl-attendance-location.md`](../gov-access/pdpl-attendance-location.md) | PDPL and the attendance punch (CC-05) | `KEEP` |
| [`docs/gov-access/pdpl-consent-requests.md`](../gov-access/pdpl-consent-requests.md) | PDPL consent register and access/correction requests — open questions | `KEEP` |
| [`docs/gov-access/pdpl-retention.md`](../gov-access/pdpl-retention.md) | PDPL data retention — open questions | `KEEP` |
| [`docs/gov-access/platform-integration-health.md`](../gov-access/platform-integration-health.md) | Platform integration health (Control Room · health group) | `KEEP` |
| [`docs/gov-access/REGISTER.md`](../gov-access/REGISTER.md) | Government access register | `KEEP` |
| [`docs/gov-access/store-tax-invoices.md`](../gov-access/store-tax-invoices.md) | Tax invoices for store orders — ZATCA, and the Salla order link | `KEEP` |
| [`docs/gov-access/supplier-payment-capture.md`](../gov-access/supplier-payment-capture.md) | Supplier payment capture — what the boundary is and what is still open | `KEEP` |
| [`docs/gov-access/tam-unidentified-service.md`](../gov-access/tam-unidentified-service.md) | "TAM" — named in the V5-22 brief, not identifiable from this repository | `KEEP` |
| [`docs/gov-access/taqdeer-damage-estimates.md`](../gov-access/taqdeer-damage-estimates.md) | Taqdeer — damage estimates and repair-cost assessment | `KEEP` |
| [`docs/gov-access/tecdoc.md`](../gov-access/tecdoc.md) | TecDoc parts catalogue (TecAlliance) — open questions | `KEEP` |
| [`docs/gov-access/telephony.md`](../gov-access/telephony.md) | Inbound telephony / CTI — open questions | `KEEP` |
| [`docs/gov-access/tool-calibration.md`](../gov-access/tool-calibration.md) | Tool calibration and metrology — open questions (G-08) | `KEEP` |
| [`docs/gov-access/transactional-email.md`](../gov-access/transactional-email.md) | Transactional email relay — open questions | `KEEP` |
| [`docs/gov-access/vehicle-driver-documents.md`](../gov-access/vehicle-driver-documents.md) | Vehicle and driver documents — open questions for an official source | `KEEP` |
| [`docs/gov-access/whatsapp-template-review.md`](../gov-access/whatsapp-template-review.md) | WhatsApp template review, announcements and ticket conversations (Control Room) | `KEEP` |
| [`docs/gov-access/workshop-floor-pdpl.md`](../gov-access/workshop-floor-pdpl.md) | Workshop floor (CC-10): open PDPL questions | `KEEP` |
| [`docs/gov-access/workshop-vehicle-external-dependencies.md`](../gov-access/workshop-vehicle-external-dependencies.md) | Workshop & vehicle external dependencies — the seven future/external screens | `KEEP` |
| [`docs/gov-access/zatca-billing-core.md`](../gov-access/zatca-billing-core.md) | ZATCA and billing core (C3): open questions | `KEEP` |
| [`docs/gov-access/zatca-tax-mode.md`](../gov-access/zatca-tax-mode.md) | ZATCA tax mode and readiness — what is decided, what is built, what is blocked | `KEEP` |
| [`docs/INTEGRATIONS.md`](../INTEGRATIONS.md) | Integrations | `KEEP` |
| [`docs/management/integration-management-plan.md`](../management/integration-management-plan.md) | SALIS AUTO -- Integration Management Plan | `MOVE` |
| [`docs/system/api-versioning.md`](../system/api-versioning.md) | SALIS AUTO -- API Versioning Strategy | `MOVE` |
| [`docs/system/integration/payment-gateway.md`](../system/integration/payment-gateway.md) | Payment Gateway | `MOVE` |
| [`docs/system/integration/third-party-services.md`](../system/integration/third-party-services.md) | Third-Party Services | `MOVE` |
| [`docs/system/integration/zatca-integration.md`](../system/integration/zatca-integration.md) | ZATCA Integration | `MOVE` |

Dispositions come from the [migration ledger](../00_DOCUMENT_CONTROL/MIGRATION_LEDGER.md); the reasoning is in the [migration manifest](../00_DOCUMENT_CONTROL/DOCUMENTATION_MIGRATION_MANIFEST.md). Material moves one section per change so each move stays reviewable.

## Around this section

- Previous: [System design](../16_SYSTEM_DESIGN/README.md)
- Next: [Database](../18_DATABASE/README.md)
- [Documentation index](../00_DOCUMENT_CONTROL/DOCS_INDEX.md) · [Gap report](../00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) · [Owner actions](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md)
