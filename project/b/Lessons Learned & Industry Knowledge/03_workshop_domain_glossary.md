# Workshop Domain Glossary

| | |
|---|---|
| **Audience** | New hires, translators, support agents, product and engineering staff, implementation partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_saudi_aftermarket_industry_knowledge.md](./01_saudi_aftermarket_industry_knowledge.md), [02_lessons_from_deployments.md](./02_lessons_from_deployments.md), `../09_Security & Compliance/02_saudi_compliance_matrix.md`, `../11_Training & Development/` |

## Summary

A bilingual-minded glossary of the terms used in SALIS AUTO documentation, screens, and Saudi workshop practice. Arabic terms are given where the Arabic word is the one customers and regulators use. The full bilingual term sheet is maintained in the workshop domain library and the localisation plan; this document is the working subset every team member should know.

## Workshop operations

| Term | Meaning |
|---|---|
| Job card | The work order for one vehicle visit: tasks, parts, technician, status, photos. Six customer-visible statuses: Pending, In Progress, On Hold, Quality Check, Ready for Pickup, Delivered |
| Estimate (quote) | Priced proposal of parts and labour, sent for approval; converts to a job card or invoice |
| Check-in | Recording mileage, fuel, condition, and photos at drop-off; can be done at the kiosk |
| Digital walkaround | Photo and note record of the vehicle's condition before work starts |
| Bay | A physical work position; bay occupancy is tracked in real time |
| Gate pass | Exit authorisation issued only after an invoice is fully paid; one active pass per invoice; verified by ADMIN, MANAGER, or ADVISOR |
| Tracking link | Public, no-login status page for the customer, delivered by SMS; expires after 7 days |
| Comeback (re-work) | A vehicle returning for the same fault after a service |
| Customer-supplied parts | Parts brought by the customer; affects warranty and margin |
| Labour code | Standard task identifier with Arabic and English names, minutes, skill tier, and upsells |
| Service taxonomy | Four levels: category, group, item, sub-item or labour code |
| Fitment | Which vehicles a part fits by year, make, model, variant |
| OE, OEM-equivalent, aftermarket | Original part number, manufacturer-equivalent number, third-party brand number |
| MOQ | Minimum order quantity from a supplier |
| Auto-reorder rule | Threshold and supplier settings that raise a purchase order automatically |
| VIN | 17-character vehicle identification number; decoded to make, model, and year |
| OBD-II | On-board diagnostics port and protocol used for fault codes |
| ADAS | Advanced driver-assistance systems; calibration after repairs |

## Roles and portals

| Term | Meaning |
|---|---|
| PLATFORM_ADMIN | Operator of the whole platform across garages |
| ADMIN | Garage owner or top administrator for one garage |
| MANAGER | Service or shop manager: operations, finance, analytics, HR |
| ADVISOR | Front-desk service advisor |
| TECHNICIAN | Mechanic; sees own jobs; profile read-only |
| ACCOUNTANT | Finance staff |
| PURCHASE_AGENT, HR_MANAGER, CUSTOMER | Additional role codes; the platform defines 24 professional roles in total |
| Customer portal, VIP client portal, kiosk, technician portal, vendor portal, parts network | The portal surfaces listed in the product fact sheet |
| Plan gating | Menu groups and features unlocked by subscription tier (STARTER, PRO, ENTERPRISE in-app; Basic, Standard, Premium, Enterprise commercially) |
| Feature flag | Per-garage toggle independent of plan |
| Tenant | One garage's isolated data space, keyed by `garageId` |

## Finance and tax

| Term | Arabic | Meaning |
|---|---|---|
| ZATCA | هيئة الزكاة والضريبة والجمارك | Zakat, Tax and Customs Authority; runs e-invoicing and VAT |
| Fatoorah (Fatoora) | فاتورة | ZATCA's e-invoicing programme and portal |
| VAT | ضريبة القيمة المضافة | 15% standard rate |
| Zakat | زكاة | 2.5% on zakatable assets minus liabilities, Hijri-year basis |
| TRN | الرقم الضريبي | 15-digit VAT registration number |
| Simplified tax invoice | فاتورة ضريبية مبسطة | B2C invoice; QR code required; reported within 24 hours in Phase 2 |
| Standard tax invoice | فاتورة ضريبية | B2B invoice; cleared in real time in Phase 2 |
| Credit note, debit note | إشعار دائن، إشعار مدين | Adjustments linked to an original invoice |
| QR TLV | | Tag-length-value QR payload: seller name, TRN, timestamp, total, VAT amount |
| CSID | | Cryptographic stamp identifier; the tenant certificate used to sign invoices |
| Clearance, reporting | | Phase 2 flows for standard and simplified invoices respectively |
| UBL 2.1 | | XML invoice standard ZATCA requires |
| Chart of accounts | دليل الحسابات | Saudi GAAP bilingual: 1000 assets, 2000 liabilities, 3000 equity, 4000 revenue, 5000 expenses |
| Trial balance | ميزان المراجعة | Debits equal credits check before statements |
| AR, AP | ذمم مدينة، ذمم دائنة | Receivables and payables |
| Mada | مدى | Saudi domestic debit card network |
| STC Pay | | Saudi digital wallet |
| SAMA | مؤسسة النقد | Saudi Central Bank; payments regulator |
| Hijri calendar | التقويم الهجري | Islamic calendar used for Zakat and shown alongside Gregorian |

## People and compliance

| Term | Arabic | Meaning |
|---|---|---|
| GOSI | التأمينات الاجتماعية | Social insurance: Saudi 9.75% employee plus 12.5% employer; non-Saudi 2% employer |
| Nitaqat | نطاقات | Saudization tiering programme |
| Saudization | السعودة | Workforce localisation requirement |
| Iqama | إقامة | Residency permit for non-Saudi staff; 60-day renewal alerts |
| End-of-service gratuity | مكافأة نهاية الخدمة | 15 days' salary per year for 2 to 5 years; 30 days per year beyond |
| PDPL | نظام حماية البيانات الشخصية | Saudi Personal Data Protection Law |
| NCA-ECC | | National Cybersecurity Authority Essential Cybersecurity Controls |
| SDAIA | سدايا | Saudi Data and AI Authority; AI ethics principles |
| MoCI | وزارة التجارة | Ministry of Commerce; consumer protection |
| Absher, Tamm | أبشر، تم | Government identity and vehicle services platforms |
| Elm / Yakeen, Wathq | | Identity verification and commercial-registry data services |
| Qiwa, Mudad | قوى، مدد | Labour platform and wage-protection platform |
| TVTC | التدريب التقني والمهني | Technical and Vocational Training Corporation |
| Etimad | اعتماد | Government procurement platform |
| CCHI, Tameeni | | Health-insurance council and insurance comparison platform references |

## Product and platform

| Term | Meaning |
|---|---|
| SALIS AUTO, SalisAuto, SLIS-GMS | Product name; engineering branches use SLIS-GMS |
| PWA | Progressive web app; the technician and customer mobile experience |
| WebSocket | Real-time channel for status updates and dashboards |
| RBAC | Role-based access control |
| RLS | Row-level security; tenant isolation at the database |
| Audit trail (action history) | Immutable log of who did what to which record |
| Blockchain service history | SHA-256-hashed, anchored record of each service event |
| Digital twin | 3D replica of a vehicle with component health |
| Sandbox | Isolated practice tenant with seeded Saudi data; never writes to production |
| Activation | 5 job cards, 1 ZATCA invoice, a second active user, a customer portal view |
| Health score | 0 to 100 tenant score; Green 70+, Yellow 40 to 69, Red below 40 |
| Sev-1 to Sev-4 | Incident severity; Sev-1 means a tenant cannot operate |
| CSAT, NPS | Satisfaction score (1 to 5) and net promoter score (0 to 10 recommend question) |

## Open items

- Confirm Arabic renderings with the localisation team before publishing externally.
- Add terms for tyre, body-shop, and EV-service verticals when those modules ship.
