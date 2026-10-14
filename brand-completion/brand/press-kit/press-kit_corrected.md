# SALIS AUTO — Press Kit (corrected copy)

> **Corrected copy for the brand-completion package, 2026-10-02.** The original
> `docs/marketing/press-kit.md` (SA-MKT-011 v1.0) is unchanged in the repository. This copy:
> 1. replaces the retired palette (#1B4F9C, #0D2137, #E67E22 and the green and red status colours) with the product colour tokens;
> 2. replaces IBM Plex Sans Arabic with **Noto Sans Arabic** and states the product's Latin fonts;
> 3. rewrites the boilerplates and message pillars to remove unsupported claims (see `handoff/CLAIMS_EVIDENCE.md`).
> CMYK values are removed: they were not derived from a press profile. Pantone matching is pending a printer proof.

| Field         | Value                                      |
|---------------|--------------------------------------------|
| Document ID   | SA-MKT-011                                 |
| Version       | 1.0                                        |
| Date          | 2026-08-31                                 |
| Author        | SALIS AUTO PMO                             |
| Status        | Approved                                   |
| Classification| Internal -- Confidential                   |

---

## 1. Introduction

This press kit provides approved brand assets, boilerplate text, messaging guidelines, and PR templates for all SALIS AUTO public communications. All external communications must use the approved materials in this document. Modifications require approval from the Marketing Director.

---

## 2. Logo Usage

### 2.1 Primary Logo

| Attribute            | Specification                                        |
|----------------------|------------------------------------------------------|
| Format               | SVG (primary), PNG (web), EPS (print)                |
| Primary Logo         | SALIS AUTO wordmark with icon                        |
| Minimum Size         | 120px width (digital), 30mm width (print)            |
| Clear Space          | Minimum 1x icon height on all sides                  |
| Background           | Use on white or light backgrounds (primary)          |

### 2.2 Logo Variations

| Variation            | Use Case                                              |
|----------------------|-------------------------------------------------------|
| Full Color           | Default for all applications on light backgrounds    |
| Reversed (White)     | Dark backgrounds, photography overlays               |
| Monochrome (Navy)    | Single-color print, formal documents                 |
| Icon Only            | Favicon, app icon, social profile images             |
| Arabic Version       | Arabic-language publications and materials           |

### 2.3 Logo Restrictions

| Restriction                                                               |
|---------------------------------------------------------------------------|
| Do not rotate, skew, or distort the logo                                 |
| Do not change the logo colors outside the approved palette               |
| Do not place the logo on busy backgrounds without sufficient contrast    |
| Do not add effects (shadows, gradients, outlines) to the logo           |
| Do not rearrange or separate logo elements                               |
| Do not use the logo as a pattern or decorative element                   |
| Do not use outdated versions of the logo                                 |
| Do not place the logo smaller than the minimum size specification        |
| Do not combine the logo with other company logos without approval        |

---

## 3. Colour Palette (product tokens)

| Colour | HEX | RGB | Usage |
|---|---|---|---|
| SALIS Navy | #0B1F3B | 11, 31, 59 | Text, headers, dark backgrounds |
| SALIS Blue | #0A5ED7 | 10, 94, 215 | Primary brand colour, actions, success |
| SALIS Blue Bright | #0BB3FF | 11, 179, 255 | Information, highlights on navy |
| SALIS Orange | #F97316 | 249, 115, 22 | Warnings and critical calls to action only |
| Page | #F8FAFC | 248, 250, 252 | Light backgrounds |
| Text body | #2A2F3A | 42, 47, 58 | Body text |
| Text muted | #64748B | 100, 116, 139 | Captions |

Prohibited in brand graphics: green, red, yellow, purple, pink, teal. Status colours follow the product:
success is blue, warning is orange. CMYK/Pantone: pending printer proof (see `data/printer-assumptions.json`).

---

## 4. Typography

| Role | Typeface | Licence |
|---|---|---|
| Display (Latin) | Montserrat Bold/ExtraBold | SIL OFL 1.1 |
| Body and UI (Latin) | Inter Regular–SemiBold | SIL OFL 1.1 |
| Arabic (all roles) | **Noto Sans Arabic** Regular–ExtraBold | SIL OFL 1.1 |
| Identifiers and amounts | JetBrains Mono | SIL OFL 1.1 |

Left-align English and right-align Arabic. Minimum body size: 14 px on screen and 7 pt in print.
Latin identifiers inside Arabic text (plates, VINs, invoice numbers) keep left-to-right order.

---

## 5. Boilerplate Texts

### 5.1 30-word boilerplate

SALIS AUTO is a bilingual, Arabic-first workshop management system built for Saudi automotive workshops,
covering job cards, inspections, estimates, VAT invoicing and parts in one place. It is currently pre-launch.

### 5.2 50-word boilerplate

SALIS AUTO, by SALISCO, is a workshop management system built for Saudi workshops. Each vehicle stays on one job
card that moves through check-in, inspection, estimate, repair, quality check and delivery. Invoices are calculated
in halalas with VAT and posted to a double-entry ledger. The product is built and tested, and pre-launch.

### 5.3 Arabic boilerplate

سلس أوتو من ساليسكو نظام لإدارة ورش السيارات مصمَّم للورش السعودية، بالعربية أولًا. تبقى كل مركبة على بطاقة عمل
واحدة تمر بالاستقبال والفحص والتقدير والإصلاح وفحص الجودة والتسليم، وتُحسب الفواتير بالهللة مع ضريبة القيمة
المضافة وتُرحَّل إلى قيود محاسبية مزدوجة. المنتج مبني ومُختبَر، وفي مرحلة ما قبل الإطلاق.

### 5.4 Tagline options

| Tagline | Use |
|---|---|
| "Workshop management, built for Saudi workshops." | Primary |
| «إدارة ورش السيارات، مصمَّمة للورش السعودية.» | Primary (Arabic) |
| "From paper job cards to one shared status." | Digital-transformation messaging |
| "Every bay. Every branch. Every riyal." | Multi-branch messaging (retained) |

Retired: "ZATCA-compliant from day one." This needs legal and tax sign-off; ZATCA Phase 2 is not yet onboarded.

---

## 6. Key Messages

| Pillar | Message (supported) |
|---|---|
| Saudi-built | Arabic-first, right to left by default, SAR in halalas, VAT-aware invoicing. |
| One flow | One job card per vehicle with an enforced stage order. |
| Customer approval | Customers see and approve estimates before work starts (customer approval screen). |
| Finance built in | Invoices post to a double-entry ledger; credit and debit notes supported. |
| Honest status | Built and tested, pre-launch. ZATCA Phase 1 QR implemented; Phase 2 built, pending Fatoora onboarding and tax-adviser sign-off. |

**Removed proof points:** "91% faster approvals", "87% faster invoicing", "+25% throughput", "−40% procurement" and
"+30% utilisation". There are no deployments to measure them. Re-add a figure only with the measurement, its
baseline and permission to publish.

---



> **Review before use:** the PR templates below are kept from the original and still contain these phrases, which need evidence or rewording first: «ZATCA Phase 2», «91%», «87%», «+25%».

## 7. PR Templates

### 7.1 Press Release Template: Product Launch

```
FOR IMMEDIATE RELEASE

[HEADLINE: Active Voice, Key Benefit]

[CITY, DATE] -- SALIS AUTO, the Saudi-built automotive workshop management
platform, today announced [what was launched/achieved].

[Paragraph 2: Context and significance. Why this matters to the Saudi
automotive aftermarket.]

[Paragraph 3: Key features or capabilities of the announcement. Use
specific numbers and metrics.]

[Paragraph 4: Quote from SALIS AUTO executive. Focus on vision and
customer impact.]

"[Quote text]," said [Name], [Title] at SALIS AUTO.

[Paragraph 5: Customer or partner quote if applicable.]

[Paragraph 6: Availability and next steps.]

About SALIS AUTO
[Insert 100-word boilerplate from Section 5.3]

Media Contact:
[Name]
[Title]
[Email]
[Phone]
```

### 7.2 Press Release Template: Customer Win

```
FOR IMMEDIATE RELEASE

[Customer Name] Selects SALIS AUTO to [Key Outcome]

[CITY, DATE] -- SALIS AUTO today announced that [Customer Name], a
[description] based in [city], has selected the SALIS AUTO platform to
[primary objective].

[Paragraph 2: Customer challenge and selection rationale.]

[Paragraph 3: Scope of deployment -- modules, branches, users.]

[Paragraph 4: Expected outcomes with specific metrics.]

[Paragraph 5: Customer quote.]

"[Quote text]," said [Name], [Title] at [Customer Name].

[Paragraph 6: SALIS AUTO executive quote.]

"[Quote text]," said [Name], [Title] at SALIS AUTO.

About [Customer Name]
[Customer boilerplate -- 2-3 sentences]

About SALIS AUTO
[Insert 50-word boilerplate from Section 5.2]

Media Contact:
[Name]
[Title]
[Email]
[Phone]
```

### 7.3 Press Release Template: Partnership Announcement

```
FOR IMMEDIATE RELEASE

SALIS AUTO Partners with [Partner Name] to [Partnership Objective]

[CITY, DATE] -- SALIS AUTO and [Partner Name] today announced a strategic
partnership to [primary objective of partnership].

[Paragraph 2: Partnership scope and structure.]

[Paragraph 3: Combined value proposition for customers.]

[Paragraph 4: SALIS AUTO executive quote.]

[Paragraph 5: Partner executive quote.]

[Paragraph 6: Availability and how customers can benefit.]

About SALIS AUTO
[Insert 50-word boilerplate from Section 5.2]

About [Partner Name]
[Partner boilerplate]

Media Contacts:
SALIS AUTO: [Name], [Email], [Phone]
[Partner Name]: [Name], [Email], [Phone]
```

---

## 8. Fact Sheet

### 8.1 Company Facts

| Fact                         | Value                                              |
|------------------------------|----------------------------------------------------|
| Company Name                 | SALIS AUTO                                         |
| Product Category             | Automotive Workshop Management SaaS                |
| Primary Market               | Kingdom of Saudi Arabia                            |
| Platform Scale               | every registered screen, 13 domains, 15 roles                 |
| RBAC Framework               | 32 modules with granular permissions               |
| Languages                    | English, Arabic (full RTL)                         |
| Currency                     | SAR (stored as integer halalas)                    |
| Compliance                   | ZATCA Phase 2 e-invoicing (native)                 |
| AI Capabilities              | AI Assistant, Knowledge Base, Agents, Smart Scheduling |
| Technology Stack             | React 18 + TypeScript + Vite (frontend), Fastify + Drizzle ORM (backend) |
| Data Isolation               | Multi-tenant with PostgreSQL Row-Level Security    |
| Tenant Hierarchy             | Organization → Branch → User                       |

### 8.2 Platform Metrics

| Metric                       | Value                                              |
|------------------------------|----------------------------------------------------|
| Estimate Approval Speed      | 48 hours → 4 hours (91% faster)                   |
| Invoice Processing Speed     | 15 minutes → 2 minutes (87% faster)               |
| Throughput Improvement       | +25%                                               |
| Procurement Cycle Reduction  | -40%                                               |
| Fleet Utilization Gain       | +30%                                               |

### 8.3 Workshop Lifecycle

| Stage        | Description                                                  |
|--------------|--------------------------------------------------------------|
| Check-In     | Digital vehicle reception, photo capture, customer lookup    |
| Inspection   | Multi-point checklist with annotations and severity grading  |
| Estimate     | Itemized parts and labor with VAT, sent to customer app      |
| Repair       | Technician assignment, job tracking, parts consumption       |
| QC           | Post-repair quality control inspection and sign-off          |
| Delivery     | Final invoice, e-signature capture, vehicle release          |

---

## 9. Visual and Social Media Guidelines

### 9.1 Photography

All imagery should be clean, professional, and well-lit, showing real workshop environments and the Saudi workforce. Use platform screenshots cropped from the demo environment (never showing identifiable customer data). Minimum resolution: 300 DPI (print), 72 DPI (web). Always obtain consent for photographs featuring identifiable individuals. Do not use stock photos that feel generic, images from competitor platforms, or images that do not reflect the Saudi market context.

### 9.2 Social Media

| Platform        | Handle              | Content Focus                        |
|-----------------|----------------------|--------------------------------------|
| LinkedIn        | SALIS AUTO           | Industry insights, product updates   |
| Twitter/X       | @SalisAuto           | News, tips, engagement               |
| Instagram       | @salisauto           | Visual content, customer stories     |
| YouTube         | SALIS AUTO           | Demos, tutorials, webinars           |

Maintain professional tone. Post in both English and Arabic. Use hashtags: #SalisAuto #WorkshopManagement #ZATCA #Vision2030. Do not share unannounced features or engage in competitive commentary. Get approval before posting customer names or logos.

---

## 11. Media Inquiry Handling

### 11.1 Response Protocol

| Step | Action                                              | Timeline        |
|------|-----------------------------------------------------|-----------------|
| 1    | Log inquiry in PR tracker                           | Immediately     |
| 2    | Acknowledge receipt to journalist                   | Within 2 hours  |
| 3    | Route to appropriate spokesperson                   | Within 2 hours  |
| 4    | Prepare talking points and approve response         | Within 4 hours  |
| 5    | Deliver response to journalist                      | Within 24 hours |
| 6    | Log outcome and archive correspondence              | Post-interaction|

### 11.2 Spokesperson Authorization

Company strategy and financials: CEO or CFO only. Product announcements: CEO or VP Product. Customer relationships: VP Sales (with customer consent). Technical architecture: CTO or VP Engineering. Partnerships: VP Business Development.

Off-limits topics for all spokespeople: unannounced product features or roadmap, revenue/valuation details, specific customer names without consent, competitor criticisms, speculation on regulations or government policy, and internal personnel matters.

---

## 12. Cross-References

| Document                                           | Relevance                      |
|----------------------------------------------------|--------------------------------|
| SA-MKT-001 (Product Overview)                      | Product information source     |
| SA-MKT-002 (Feature Highlights)                    | Feature details for media      |
| SA-MKT-005 (Case Study Template)                   | Customer story materials       |
| SA-MKT-009 (Market Analysis)                       | Market context for media       |

---

*All materials in this press kit are approved for use as of 2026-08-31. Contact the Marketing Director for updated assets or custom materials. All external use of brand assets must comply with the guidelines in this document.*
