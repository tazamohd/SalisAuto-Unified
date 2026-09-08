# salisauto_Integration_Suite_Bundle18 — Index

This bundle documents how SALIS AUTO connects to the outside world: the catalogue of live and planned integrations, the ZATCA Phase 2 e-invoicing integration and the Phase 3 readiness plan, the payments and messaging stack (Stripe, PayPal, Mada, Twilio SMS and WhatsApp Business, push), and the onboarding path for a partner or customer developer who wants to build against the REST API and webhooks. It is written for integration engineers, technical sales engineers, and partner developers. Sources are the integrations and API briefs (10, 28), the API strategy and ZATCA Phase 3 plans (37, 94), and the endpoint catalogues for AI and IoT, marketing and notifications, and compliance.

| File | What it covers |
|---|---|
| `README.md` | This index. |
| `01_integration_catalogue.md` | Every active integration with purpose, sync cadence, auth method, and environment variable names; planned integrations; the public integration surfaces; health monitoring. |
| `02_zatca_e_invoicing_integration_guide.md` | Phase 1 and Phase 2 (Fatoorah) flow inside the product: validate, QR (TLV), submit, clearance; configuration; failure handling; Phase 3 readiness architecture. |
| `03_payments_sms_and_whatsapp_integrations.md` | Stripe, PayPal, Saudi payment methods, webhook verification, refunds; Twilio SMS with +966 enforcement; WhatsApp Business templates; Gmail; push notifications; endpoint security notes. |
| `04_partner_api_onboarding.md` | Authentication modes, namespaces, rate limits, pagination, error envelope, webhooks, sandbox, versioning policy, SDKs, developer portal, and the step-by-step onboarding checklist. |

Environment variable names appear in these documents by name only; values are never recorded here.

See also:
- `../../salisauto_Partner_Enablement_Bundle19/03_integrator_technical_onboarding.md` — the partner-programme side of technical onboarding.
- `../../salisauto_Legal_Compliance_Bundle17/02_zatca_vat_and_zakat_compliance.md` — the regulatory rules behind the ZATCA integration.
- `../salisauto_HelpCenter_Tutorial_Bundle15/04_tutorial_accounting_month_end.md` — the end-user view of ZATCA clearance.
- `../../2/architecture.md` and `../../2/MASTER_ARCHITECTURE.md` — where the integration layer sits in the platform.
