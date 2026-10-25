# 05 — Acquisition website copy and lead-handoff foundation

Author: Manus AI  
Date: 24 October 2026  
Preparation status: **prepared**  
Activation status: **needs human**

## Purpose and decision boundary

This is a ready internal foundation for the acquisition destination and sales handoff in blueprint point 5. It prepares a small bilingual marketing path for the candidate initial audience: established independent Saudi workshops that need controlled job, estimate, parts, invoice, and accountability workflows. Small groups with two or three branches are a secondary candidate audience. Neither segment has been buyer-interview validated, so the copy calls this an intended audience rather than market proof. The purpose is to make a credible walkthrough request possible once accountable humans approve the source, domain, privacy, receiving boundary, product availability, and commercial terms.

No website was built, edited, deployed, or published. No form, email, booking action, CRM, outreach, or lead record was created. No statement below verifies a live domain, a live provider, a production onboarding status beyond the approved qualification, or a working receiving boundary.

## Current source and domain decision

A committed static marketing-site source exists at `sites/salisauto/`. Its configuration declares `https://salisauto.app` as `SITE`, `https://app.salisauto.app` as `APP`, a product-path demo link, and `info@salisauto.app` as `MAIL`; this is repository-source evidence, not verification that any of those addresses are owned, DNS-resolved, deployed, monitored, or reachable. [1] `sites/salisauto/config.mjs:1-7`

The same source contains Vercel and Netlify deployment configuration. The Netlify file describes `sites/salisauto` as a separate marketing-site base directory and runs static build scripts; the Vercel file uses the same build scripts and emits the base directory. Those files demonstrate prepared deployment configuration only. They do not prove a deployed site, a canonical host, a valid certificate, an owner-controlled project, or a current release. [2] `sites/salisauto/netlify.toml:1-17`; [3] `sites/salisauto/vercel.json:1-7`

The site’s own plan calls the marketing and application domains an **assumption pending confirmation**, and explicitly lists confirmation of `salisauto.app` and `app.salisauto.app` as owner-pending. [4] `sites/salisauto/SITE_PLAN.md:5-8,125-137` Therefore the current decision is **not made**: do not treat either URL as canonical or publish, redirect, advertise, index, or bind a form to it.

### Required human decision

The owner must record all of the following before implementation or release:

- The canonical public source: retain `sites/salisauto/`, replace it with an approved source, or designate another maintained surface. This foundation does not select it.
- The canonical public domain, domain registrar/account owner, DNS approver, application subdomain relationship, and environment map.
- The accountable web owner, sales-handoff owner, privacy owner, release approver, and content maintainer.
- The legal/privacy-approved notice, lawful basis, retention/deletion approach, processor/subprocessor scope, and rights-request routing.
- The real receiving boundary: approved endpoint/CRM/mailbox process, authentication, access control, error behavior, and operational coverage.

Until this is decided, use the documents in this pack only internally.

## Source-level intake finding

The inspected static `contact.html` states “No form on this page,” exposes a `mailto:` link, and links its demo CTA to `https://app.salisauto.app/public-portal/book-demo`. [5] `sites/salisauto/contact.html:141-156` It also claims that email reaches a person and that the product route opens a booking page; those are statements in committed source, not proof that email is monitored or the product route accepts, stores, routes, or confirms an enquiry. [5] `sites/salisauto/contact.html:143-155`

A targeted non-recursive text search of only the top level of `app/src` and `server/src` returned no match for the booking path, `book-demo`, “demo request,” or “enquiry.” That command did not recurse into source subdirectories, so it is not evidence that no receiving implementation exists. [6] `.work/marketing-department-build-2026-10-24/05-public-demo-source-matches.txt:1-4` No claim is made here about the behavior of the referenced application route.

The committed static pricing page publishes commercial terms, annual discount, limits, support targets, and availability/SLA-like claims that are outside this workstream’s approved buyer draft. Its terms must not be silently carried into the new copy; it is source evidence of an existing surface requiring commercial/claims review, not approval of a new offer. [7] `sites/salisauto/pricing.html:143-162`

## Minimum information architecture

The launch minimum is deliberately three public routes, plus approved legal/support destinations. A price page, resource library, social links, customer stories, investor/press pages, store pages, and expansion pages are not required to establish a safe acquisition path and should not delay the controlled foundation.

### 1. Home

The home route states who the intended audience is, presents one demonstrable workshop workflow, names controls rather than claimed outcomes, states product availability honestly, and ends in the uniform CTA: **Request a workflow walkthrough / اطلب عرضًا لسير العمل**. It must not imply a booking, demo availability, production service, customer count, performance result, or certification.

### 2. Solution: controlled workshop workflow

The solution route explains a job’s flow from check-in through inspection, estimate, repair, quality check, and delivery. It may state the two approved controls: customer estimate approval before work starts and an independent quality check for the technician’s own repair. It may describe server-side VAT handling, auditability, tenant isolation, and access permissions in qualitative terms. It must retain the approved ZATCA qualification: **“ZATCA Phase 2 pipeline implemented; production onboarding in progress.”** [8] `VERIFIED_CLAIMS.md:36-54,90-103`

### 3. Contact: request a workflow walkthrough

The contact route identifies the request as an enquiry, not a confirmed booking. It gives a minimal data collection purpose, separate marketing permission, a fallback that honestly opens an email draft, and different routes for prospective sales, existing-customer support, partnership/media, and privacy requests. The complete bilingual copy is in [the website-copy draft](05-website-copy-draft.md).

### Required non-page elements

- A language switch that preserves page intent and supports right-to-left Arabic.
- A keyboard-operable, mobile-usable navigation and form flow.
- A visible product-status qualification next to ZATCA-related content; no production assurance before the appropriate owner confirmation.
- A privacy notice and terms destination only after legal/privacy review verifies their copy and linkage.
- Crawler metadata, canonical link, alternate language links, social previews, `robots`, and sitemap only after the canonical domain and release owner are confirmed.
- A “sample data / بيانات توضيحية” label on any public visual that contains figures or imitates a tenant dashboard. [8] `VERIFIED_CLAIMS.md:106-108`

## Product and price readiness

### Product language that can be prepared

The claim register supports qualitative statements about a controlled six-stage workshop lifecycle, estimate approval before work starts, independent quality checking, Arabic/English and right-to-left support, multi-branch handling, database-level tenant isolation, access permissions, audit trail, server-side VAT computation, and the qualified ZATCA implementation wording. These describe demonstrable product behavior rather than customer outcomes. [8] `VERIFIED_CLAIMS.md:36-54,62-73,90-103`

This foundation intentionally avoids public numeric architecture counts because the claim register records prior drift and directs the published value to be registry-derived. It also excludes customer counts, logos, testimonials, quantified time/cost/revenue claims, certification language, availability history, hosting-region claims, encryption-at-rest claims, and “leading”/“all-in-one” language. [8] `VERIFIED_CLAIMS.md:8-10,14-32,56-59,77-86`

The published source itself labels the product “Pre-launch” and “not yet in production with customers.” That is source-level status wording, not a substitute for a release owner’s current product-availability decision. [5] `sites/salisauto/contact.html:192-195`

### Commercial language that can be prepared

Do **not** publish a price or annual-discount promise from this workstream. The only pricing alternatives supplied for department preparation are unapproved proposals owned by workstream 03. They are not application plan IDs, must not weaken tenant isolation, permissions, auditability, or necessary invoicing safeguards, and remain subject to owner, product, cost-to-serve, scope, finance, tax, and legal review. The public pricing evidence establishes that public vendor offers are advertising references, not Saudi suitability, buyer willingness to pay, or a basis for a SalisAuto commitment. [9] `.work/marketing-department-build-2026-10-24/verified-pricing-evidence.md:1-43`

The launch copy should instead say: “Commercial scope and pricing are confirmed in writing after the walkthrough. Prices, if approved for publication, will be shown before applicable VAT.” The Arabic equivalent is supplied in the copy draft. This is transparent without exposing confidential internal guide terms or borrowing unsupported usage, storage, support, SLA, AI, SMS, integration, or custom-work promises.

## Privacy-aware lead intake specification

### Purpose and data minimisation

The intended purpose is to route a prospective workshop’s request for a workflow walkthrough to an accountable sales owner. The form must collect only what that routing requires:

- Name.
- Workshop or business name.
- Business email **or** phone number, with a stated preferred contact method.
- Role or area of responsibility.
- Optional city/region and approximate branch band only if sales genuinely uses it for routing.
- Optional workflow topic / short message.
- Page/language/source metadata captured by the system, not requested from the visitor.

The form must not ask for vehicle data, customer data, employee records, identity documents, tax identifiers, payment credentials, login credentials, production screenshots, files, or detailed operational data. If a visitor volunteers sensitive or personal third-party data in free text, the receiving process needs a documented minimisation and deletion/escalation rule before launch.

### Consent and notice

The form must link to a privacy notice that tells visitors what is collected, why, who receives it, how long it is held, how to exercise rights, and how to ask privacy questions. Legal/privacy approval and native-Arabic review are mandatory before use.

Acknowledgement of the privacy notice may be required only where the legal owner approves that interaction. Promotional email, newsletter, remarketing, and future marketing consent must be an **optional, unticked, separate** choice. An enquiry does not imply marketing permission. Record the notice version, language, capture time, consent selection, source page, and receiving-boundary correlation identifier only after a genuine receipt is accepted.

### Routing and receiving boundary

The form has no approved CRM or API destination yet. Select one owned receiving boundary before implementation; examples are an approved CRM intake endpoint, a controlled sales mailbox parser, or another internally approved system. The selected boundary must document its data controller/processor role, access control, audit log, retention/deletion process, failure handling, and responsible human.

The receiving service must validate required fields server-side, suppress or safely reject malformed submissions, retain a correlation identifier, write the source and consent metadata, route by request type, and expose a verifiable acceptance result to the page. It must not send an email, create a lead, subscribe a visitor, or display a success state merely because the browser pressed a button.

Proposed routing after acceptance:

- **Workflow walkthrough / sales:** sales owner receives the record; marketing operations preserves source/consent metadata.
- **Existing-customer support:** customer-success/support owner; never mix with prospect pipeline by default.
- **Partnership or media:** partnerships/communications owner; no implied sales qualification.
- **Privacy or rights request:** privacy owner; excluded from marketing consent and sales follow-up unless a separate lawful purpose exists.

A named owner, backup owner, handoff timing standard, and escalation rule must be approved before go-live. This pack deliberately does not invent a response-time commitment.

### Exact UI outcomes

Use these messages only after the relevant technical condition is actually true. English and Arabic wording appears in full in the website-copy draft.

- **Accepted success:** only after the real receiving boundary confirms acceptance. It says the request was received for review and explicitly says that it does not confirm a booking.
- **Failed send:** when acceptance did not occur. It says the request was not sent and no information was received; it gives an email-draft fallback.
- **Email draft:** the fallback button says it opens an email draft on the visitor’s device and does not send a message. It must not use “Email us” as a success claim.
- **Validation error:** tells the visitor which required item needs attention and keeps entered non-sensitive values in the browser only as permitted by the approved privacy design.

## Lead lifecycle and human ownership

The proposed lifecycle is deliberately a shared vocabulary, not an installed CRM or a claim that leads currently exist. The blank definition template is [05-lead-lifecycle.csv](05-lead-lifecycle.csv). It separates **received**, **triaged**, **qualified**, **booked**, **held**, **commercial**, **won**, **lost**, **paid**, **onboarding**, **activated**, and **retained**. It does not collapse a request into a customer, a scheduled meeting into a held conversation, a signed decision into payment, or account creation into activation.

The default accountable roles are human roles: sales operations for received/triaged data integrity; sales owner for qualification through commercial, won/lost, and payment confirmation with finance; customer-success owner for onboarding, activation, and retention; marketing operations for attribution/consent stewardship; and a privacy owner for rights requests. The roles need named people and delegation before activation.

Every accepted record must carry at least a source, language, consent status/version, accountable owner, next action, lifecycle state, state-change timestamp, and decision reason where it is qualified, disqualified, won, lost, activated, or retained. No operational record may be seeded from this template.

## End-to-end acceptance checklist — **not run**

No acceptance test was run. The following checklist is explicitly blocked until a canonical source/domain, approved privacy approach, receiving boundary, named human owners, product/price decision, and release authorization are present.

- [ ] Owner selects the canonical source, public domain, application-domain relationship, hosting account, and release owner.
- [ ] Product owner reviews every public claim against the current evidence register and confirms environment-specific availability.
- [ ] Owner/finance/product approve commercial scope and any public price, annual term, implementation, support, usage, and tax language.
- [ ] Legal/privacy owner approves English and Arabic notice, consent, data minimisation, retention/deletion, rights routing, and processor boundary.
- [ ] Native Arabic reviewer approves every Arabic buyer-facing string.
- [ ] Engineering implements the selected receiving boundary, server-side validation, authentication/authorization, error handling, auditing, and no-success-without-acceptance rule.
- [ ] Sales, customer success, marketing operations, finance, partnerships/communications, and privacy have named accountable humans and documented handoffs.
- [ ] A controlled non-production test submits approved synthetic test data through every request type and verifies received → triaged ownership without sending marketing messages or creating unapproved live records.
- [ ] Testers verify the exact English and Arabic success, error, validation, and email-draft messages; a booked request is not labelled held.
- [ ] Testers verify keyboard, mobile, Arabic RTL, language switching, privacy links, consent separation, route-specific ownership, duplicate handling, and audit/retention behavior.
- [ ] Release owner verifies canonical metadata, crawler controls, sitemap/robots, social preview, security headers, approved assets, and rollback path on the selected canonical domain.

## Activation backlog and decision order

1. Owner selects and documents source/domain/hosting authority.
2. Product and evidence owners reconcile the existing static source with the current claims register; suppress unauthorised pages/claims rather than republishing them.
3. Privacy/legal and Arabic reviewers approve the form notice, consent, messages, and retention/routing model.
4. Sales/operations nominate human owners and approve the lifecycle definitions, qualification criteria, and response coverage.
5. Engineering selects and implements the receiving boundary and controlled test path.
6. Finance/product/owner decide whether any pricing page can be published; do not reuse existing static commercial copy by default.
7. Run the gated acceptance checklist with synthetic data; record results and any release decision.

## References

[1] `sites/salisauto/config.mjs:1-7`, “SALIS AUTO site — addresses and the page list,” inspected locally 24 October 2026.

[2] `sites/salisauto/netlify.toml:1-17`, “SALIS AUTO marketing site (salisauto.app),” inspected locally 24 October 2026.

[3] `sites/salisauto/vercel.json:1-7`, Vercel build configuration, inspected locally 24 October 2026.

[4] `sites/salisauto/SITE_PLAN.md:5-8,125-137`, “SALIS AUTO — خطة بنية الموقع والحركة والمشاهد ثلاثية الأبعاد,” inspected locally 24 October 2026.

[5] `sites/salisauto/contact.html:141-195`, committed static contact-page source, inspected locally 24 October 2026.

[6] `.work/marketing-department-build-2026-10-24/05-public-demo-source-matches.txt:1-4`, “targeted public-demo and enquiry source match,” command output saved locally 24 October 2026; scope limitation recorded in text.

[7] `sites/salisauto/pricing.html:143-162`, committed static pricing-page source, inspected locally 24 October 2026.

[8] `VERIFIED_CLAIMS.md:36-54,62-73,77-108`, “SALIS AUTO — Verified Claims Register,” internal source of marketing truth, inspected locally 24 October 2026.

[9] `.work/marketing-department-build-2026-10-24/verified-pricing-evidence.md:1-43`, “Verified public pricing evidence,” observed 24 October 2026; used only for pricing-readiness boundaries.
