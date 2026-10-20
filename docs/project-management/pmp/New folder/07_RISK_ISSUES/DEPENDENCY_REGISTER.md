# Dependency Register (Risk View)

| | |
|---|---|
| **Project** | SALIS AUTO — Enterprise Garage Management System (GMS) |
| **Document ID** | `07_RISK_ISSUES/DEPENDENCY_REGISTER.md` |
| **Owner** | [Assign Owner] |
| **Status** | Draft |
| **Version** | 0.1 |
| **Last Updated** | 2026-09-12 |

---

## External Dependencies

| Dependency | Provider | Risk if Unavailable |
|---|---|---|
| ZATCA e-invoicing API | ZATCA | Cannot issue compliant invoices |
| TecDoc | TecDoc | Parts catalog/lookup degraded |
| NHTSA VIN decoding | NHTSA (public API) | VIN lookup degraded, US-sourced data only |
| Twilio | Twilio | SMS/WhatsApp notifications fail |
| Stripe | Stripe | Card payment processing fails |
| OpenAI | OpenAI | SAHEL AI features degraded/unavailable |

