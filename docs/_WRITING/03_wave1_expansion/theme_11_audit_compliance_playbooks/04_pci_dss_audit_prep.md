# PCI DSS Audit Preparation Playbook

## Executive Summary

PCI DSS (Payment Card Industry Data Security Standard) governs how organisations that touch cardholder data must secure that data. SalisAuto's exposure is intentionally narrow: card data is never stored, processed, or transmitted on SalisAuto infrastructure — Stripe Elements (iframe-based) and PayPal Smart Buttons are embedded in the customer-facing payment page, so the card number is captured directly by the payment processor and SalisAuto receives only a token. This tokenisation pattern reduces SalisAuto's PCI scope to SAQ A (the smallest of the SAQ types) for the bulk of card flow, with a small SAQ A-EP-style risk profile around the redirect surface. This playbook walks through SAQ selection (A, A-EP, D-Merchant), why SalisAuto qualifies for SAQ A and how to keep it there, the cardholder data flow diagram, scoping decisions and segmentation evidence, ASV (Approved Scanning Vendor) quarterly scan evidence, segmentation testing, the 12 PCI requirements mapped to SalisAuto controls, and PCI DSS v4.0 (current as of March 2024) changes that affect annual attestation. The playbook produces a runnable SAQ A submission, including the AoC (Attestation of Compliance), in a 3-day sprint annually. A compliance officer following this playbook should never accidentally drift into SAQ D-Merchant scope.

## Table of Contents

1. PCI DSS — The Standard at a Glance
2. SalisAuto's Card-Data Strategy
3. SAQ Selection — A vs A-EP vs D-Merchant
4. Cardholder Data Flow Diagram
5. Scope Reduction via Tokenisation
6. The 12 PCI Requirements — Mapping
7. ASV Quarterly Scan Evidence
8. Segmentation Testing
9. The AoC (Attestation of Compliance)
10. PCI DSS v4.0 Changes
11. Common Findings & Remediation
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. PCI DSS — The Standard at a Glance

### 1.1 Owner & Scope

PCI DSS is published and maintained by the PCI Security Standards Council (PCI SSC), founded by Visa, Mastercard, Amex, Discover and JCB. The standard applies to any entity that stores, processes, or transmits cardholder data (CHD) — even briefly — and to entities that can affect the security of CHD.

### 1.2 Compliance Levels

Merchant compliance levels are set by card brands:

| Level | Annual transactions (Visa) | Validation |
|-------|---------------------------|-----------|
| 1 | > 6M | Annual on-site QSA assessment + ASV scans |
| 2 | 1M–6M | Annual SAQ + ASV scans (some require QSA) |
| 3 | 20k–1M e-commerce | Annual SAQ + ASV scans |
| 4 | < 20k | Annual SAQ + ASV scans |

### 1.3 SalisAuto's Level

SalisAuto is a Level 4 service provider — total card transactions across all tenants are aggregated and reported by Stripe/PayPal, not by SalisAuto. SalisAuto's own attestation is via SAQ A annually.

---

## 2. SalisAuto's Card-Data Strategy

### 2.1 The Strategy in One Sentence

> "SalisAuto never sees a card number — Stripe and PayPal own the entire card-data lifecycle and return only opaque tokens to SalisAuto."

### 2.2 Why This Matters

Every byte of card data on SalisAuto infrastructure would expand the PCI scope from SAQ A to SAQ A-EP or SAQ D, multiplying audit cost (5–10×), engineering burden, and breach risk. The tokenisation-first architecture is a board-level commitment.

### 2.3 The Implementation

- **Stripe Elements** — iframe-based card input embedded into SalisAuto's payment page. The iframe is hosted on `js.stripe.com`; the card number never enters SalisAuto's DOM. SalisAuto receives a `PaymentMethod` token.
- **PayPal Smart Buttons** — redirect to PayPal; SalisAuto receives a transaction ID and status. No card data.
- **Stripe Webhooks** — payment status updates received over webhook with signature verification.
- **Stored tokens** — only Stripe `customer.id` and `paymentMethod.id` are stored. These are opaque references, not card data.

### 2.4 What's Banned in Code

The following are explicitly forbidden in SalisAuto code:

- Card-number form fields hosted by SalisAuto.
- Card numbers passing through SalisAuto's API endpoints.
- Card numbers in logs.
- Card numbers in database.
- Card numbers in email.

CI checks scan for patterns matching card numbers (Luhn-validated). Any match fails the build.

---

## 3. SAQ Selection — A vs A-EP vs D-Merchant

### 3.1 SAQ Types

| SAQ | Used by | SalisAuto fit |
|-----|---------|---------------|
| SAQ A | E-commerce, all card-data functions outsourced to PCI DSS validated TPP | YES (target) |
| SAQ A-EP | E-commerce, partially outsourced but website affects card-data security | Conditional |
| SAQ B | Imprint or standalone dial-out terminals | No |
| SAQ B-IP | Standalone IP-connected POI | No |
| SAQ C | Payment app on internet-connected system | No |
| SAQ C-VT | Web-based virtual terminal | No |
| SAQ P2PE | Validated P2PE solution | No |
| SAQ D-Merchant | Any other scenario | If misconfigured |
| SAQ D-SP | Service providers | Possibly future |

### 3.2 SAQ A Eligibility (PCI DSS v4.0)

SalisAuto must verify each of these to remain SAQ A:

- Only accepts cards via e-commerce.
- All cardholder data functions outsourced to PCI DSS validated TPPs (Stripe, PayPal).
- No electronic storage, processing, or transmission of CHD on SalisAuto systems.
- No paper storage of CHD.
- TPPs handle 100% of payment page.

### 3.3 The SAQ A vs A-EP Boundary

The boundary is subtle. If SalisAuto's website **affects** the security of payment pages (e.g., serves the JavaScript that loads Stripe Elements, hosts the payment page that embeds the Stripe iframe), the v4.0 standard now leans toward SAQ A-EP unless certain mitigations are in place. SalisAuto applies all 7 SAQ-A controls plus the v4.0 specific page-integrity controls (sub-resource integrity, CSP).

### 3.4 SAQ Decision Tree

```
Q1: Does SalisAuto see any card number? -> If yes, SAQ D-Merchant.
Q2: Does SalisAuto host the payment page or serve scripts that load on it?
    -> If yes, evaluate SAQ A-EP requirements (page integrity).
       -> If SalisAuto applies CSP + SRI + script inventory -> SAQ A possible.
       -> Else -> SAQ A-EP.
Q3: All outsourced + page integrity controls? -> SAQ A.
```

SalisAuto answer: SAQ A with page-integrity controls in place.

---

## 4. Cardholder Data Flow Diagram

```
┌─────────────────┐     ┌───────────────────┐     ┌────────────────┐
│  End customer   │     │   SalisAuto web   │     │   Stripe       │
│  (browser)      │     │   (CSP+SRI)       │     │   (js.stripe)  │
└────────┬────────┘     └──────────┬────────┘     └──────┬─────────┘
         │                          │                     │
         │ 1. Load checkout page    │                     │
         │─────────────────────────>│                     │
         │                          │                     │
         │ 2. Page returned w/ CSP  │                     │
         │<─────────────────────────│                     │
         │                          │                     │
         │ 3. Stripe.js loads (SRI verified)              │
         │────────────────────────────────────────────────>│
         │                          │                     │
         │ 4. iframe injected; card entered DIRECTLY      │
         │     into Stripe iframe (NOT SalisAuto DOM)     │
         │                                                 │
         │ 5. Stripe.createPaymentMethod() → token         │
         │<───────────────────────────────────────────────│
         │                                                 │
         │ 6. Token POSTed to SalisAuto                    │
         │─────────────────────────>│                     │
         │                          │ 7. Confirm payment  │
         │                          │────────────────────>│
         │                          │                     │
         │                          │ 8. Payment succeeded│
         │                          │<────────────────────│
         │ 9. Receipt rendered      │                     │
         │<─────────────────────────│                     │
```

Annotations:

- No card number ever crosses the SalisAuto boundary.
- SalisAuto receives only the `PaymentMethod` token (`pm_...`).
- All SalisAuto-served scripts on the checkout page have SRI hashes.
- CSP restricts scripts to allowed origins (`js.stripe.com`, `www.paypal.com`, self).

---

## 5. Scope Reduction via Tokenisation

### 5.1 Three-Layer Scope Reduction

1. **Network segmentation** — payment pages are a separate route family; CDN serves them with stricter cache policies.
2. **Code-level isolation** — payment-related code lives in `/server/payments/`, owned by a tagged team, with mandatory PR reviewers including CISO.
3. **Architecture isolation** — no card data crosses the boundary; tokens are the only artifacts.

### 5.2 Scope-Reduction Evidence

- Network topology diagram showing payment-page traffic flow.
- CSP header in production HTTP responses.
- SRI hashes on script tags.
- CI-side card-number detector logs (clean for last 12 months).
- Stripe/PayPal AOCs (proving TPP compliance).

### 5.3 The Quarterly "Scope Check"

Once per quarter, the compliance officer runs the scope check:

- Inventory all forms that collect any payment-related input. None should have a card-number field.
- Inventory all log destinations. None should contain card numbers (search regex).
- Inventory all database tables and S3 buckets. None should contain card numbers.
- Confirm Stripe and PayPal AOCs are current (collect renewed AOC PDFs).
- Verify CSP enforcement and SRI hashes still in place.

---

## 6. The 12 PCI Requirements — Mapping

### 6.1 Requirement Summary

| # | Requirement | Applies to SAQ A | SalisAuto control |
|---|-------------|------------------|---------------------|
| 1 | Install/maintain network security controls | Limited | AWS security groups |
| 2 | Apply secure configurations to all system components | Limited | CIS benchmarks, AWS Config |
| 3 | Protect stored account data | N/A (no storage) | Confirmed quarterly |
| 4 | Protect cardholder data with strong cryptography during transmission over open public networks | Yes | TLS 1.2+ everywhere |
| 5 | Protect all systems and networks from malicious software | Limited | CrowdStrike EDR |
| 6 | Develop and maintain secure systems and software | Yes (web-facing) | SAST, DAST, pentest |
| 7 | Restrict access to system components and cardholder data by business need to know | Yes | RBAC |
| 8 | Identify users and authenticate access to system components | Yes | 2FA, password policy |
| 9 | Restrict physical access to cardholder data | N/A | n/a |
| 10 | Log and monitor all access to system components and cardholder data | Limited | CloudWatch, GuardDuty |
| 11 | Test security of systems and networks regularly | Yes | ASV scans, pentest |
| 12 | Support InfoSec with organisational policies and programs | Yes | Policy framework |

### 6.2 Sample Control Narrative — Requirement 6 (Secure Software)

```
Requirement 6 — Secure software development
Control 6.2.1: Bespoke and custom software developed securely.
SalisAuto implementation:
  - Secure SDLC policy with InfoSec gates at design, code, deploy.
  - OWASP secure-coding training for all engineers annually.
  - SAST: GitHub Advanced Security on every PR, blocking on Critical/High.
  - SCA: Snyk on every PR; blocking on Critical CVEs.
  - DAST: OWASP ZAP nightly against staging.
  - Annual external pentest.
  - Code review mandatory; payment-touch code requires CISO reviewer.
Evidence:
  - SDLC policy doc, version 4.0
  - Sample PR logs (10) with SAST + review
  - Snyk scan history
  - Latest pentest report
```

### 6.3 Sample Control Narrative — Requirement 11 (Test Security)

```
Requirement 11 — Test security of systems and networks regularly
Control 11.3.2: External vulnerability scans performed quarterly by ASV.
SalisAuto implementation:
  - ASV (Trustwave) performs quarterly external scans on
    salisauto.com, checkout.salisauto.com.
  - Findings remediated within 30 days (Critical/High).
  - Passing ASV scan submitted with annual SAQ.
Evidence:
  - 4 most recent ASV scan reports (2026-Q1, 2025-Q4, Q3, Q2)
  - Remediation log
  - Re-scan reports confirming closure
```

---

## 7. ASV Quarterly Scan Evidence

### 7.1 ASV Selection

PCI DSS requires use of an ASV (Approved Scanning Vendor) listed on PCI SSC website. SalisAuto's ASV is **Trustwave**.

### 7.2 Scan Cadence

Quarterly, plus on significant network changes. SalisAuto schedules: Mar, Jun, Sep, Dec.

### 7.3 Scope of Scans

External IPs on the payment-page-serving infrastructure:

- `salisauto.com` (CloudFront edge).
- `checkout.salisauto.com`.
- API endpoints `api.salisauto.com` paths under `/api/payments/*`.

### 7.4 What a Pass Looks Like

ASV scan is "passing" if no vulnerabilities at CVSS ≥ 4.0 (PCI severity Medium-High-Critical) are reported, except for those that have been remediated or for which a compensating control has been accepted by the ASV.

### 7.5 Findings Workflow

1. Scan completes; report received via ASV portal.
2. Triage within 5 working days.
3. Remediate Critical/High within 30 days; Medium within 60.
4. Request re-scan; confirm closure.
5. Submit passing report.

---

## 8. Segmentation Testing

### 8.1 Why Segmentation Testing

If SalisAuto claims segmentation to reduce scope, PCI v4.0 requires testing of that segmentation at least annually (and on significant changes). For SAQ A, segmentation is mostly trivial (no CDE), but tested anyway to demonstrate diligence.

### 8.2 Test Method

- Penetration tester attempts to reach payment-page infrastructure from non-segmented network.
- Tester attempts to inject scripts into payment page from outside CSP allowlist.
- Tester attempts to extract cardholder data from logs, databases, S3.

### 8.3 Test Report

Annual pentest report includes segmentation section with: test method, attempts, results, conclusions.

---

## 9. The AoC (Attestation of Compliance)

### 9.1 Document Structure

The PCI SAQ A document is ~30 pages with:

- Part 1 — Merchant and QSA information.
- Part 2 — Executive summary.
- Part 3 — PCI DSS validation (each requirement Yes/No/N/A with notes).
- Part 4 — Action plan (for any No answers).

### 9.2 SalisAuto SAQ A Submission Workflow

1. Compliance officer pulls evidence from repository.
2. Complete SAQ A questionnaire (~25 questions for SAQ A).
3. Run quarterly ASV scans (4 reports needed).
4. CFO signs Part 3 Attestation.
5. Submit to acquiring bank's portal.
6. Retain submission and evidence 3 years.

### 9.3 Annual Sign-Off

Calendar lock: September each year, target submission by September 30.

---

## 10. PCI DSS v4.0 Changes

### 10.1 Key v4.0 Changes Affecting SalisAuto

PCI DSS v4.0 (effective March 2024; v3.2.1 retired March 2024; future-dated requirements effective March 2025) introduces:

- **Customised approach** — entities can implement different controls than the prescribed ones, as long as outcomes met. SalisAuto stays with defined approach.
- **Targeted risk analyses (TRA)** — for certain requirements where frequency is "periodically", TRA defines and justifies frequency.
- **Multi-factor authentication for all access into the CDE** — applies even where SAQ A boundary, MFA for admin to payment-page infrastructure.
- **Strong cryptography updates** — TLS 1.2+ required.
- **Page integrity for e-commerce skimming protection** — new in v4.0; SAQ A entities must verify integrity of scripts loaded by payment page (CSP, SRI).
- **Authentication updates** — passwords ≥ 12 chars (was 7); password change frequency tied to risk analysis.

### 10.2 Future-Dated Requirements (Effective March 2025)

- Anti-phishing controls.
- Browser-side script management (CSP/SRI mandatory for SAQ A).
- Disk-level encryption for non-removable media (n/a for SalisAuto since no CHD stored).

SalisAuto met all v4.0 future-dated requirements early (by Q1 2025).

---

## 11. Common Findings & Remediation

| # | Finding | Remediation |
|---|---------|------------|
| F1 | CSP missing on payment page | Add CSP header with Stripe + PayPal allowlist |
| F2 | SRI hash missing on stripe.js | Add `integrity` attribute |
| F3 | ASV scan finding open >30 days | Patch SLA escalation, recurring report |
| F4 | TLS 1.0/1.1 still enabled | Disable in load balancer |
| F5 | Weak cipher suites | Restrict to AEAD ciphers |
| F6 | Logs retain card-pattern strings | CI regex; redact at source |
| F7 | Admin to payment infra without MFA | Enforce MFA via IAM |
| F8 | Password policy < 12 chars | Update IdP policy |

---

## 12. Use Cases

### 12.1 Annual SAQ A Submission

September. Compliance officer pulls evidence, completes SAQ A, runs final ASV scan, CFO signs, submits.

### 12.2 New Engineer Tries to Build a Card-Form

A new engineer drafts a feature that includes a card-number input. The PR-time scanner blocks. CISO discusses with engineer; uses Stripe Elements instead.

### 12.3 Acquirer Asks for Most Recent SAQ

The acquiring bank requests the most recent SAQ A. Compliance officer pulls from repository, sends under NDA.

### 12.4 Failed ASV Scan

A scan finds a Medium CVE in a JS library. Compliance officer triages, dev updates library, request re-scan, closure within 30 days.

### 12.5 v5.0 Released (Future)

PCI SSC releases v5.0. Compliance officer schedules transition project, gap-assesses, plans implementation within 12 months.

---

## 13. Related Topics

- Theme 11 overview.
- Theme 01: Saudi regulatory (ZATCA invoices include payment info).
- `_TOPIC_FULL/12_security_and_hardening.md`.
- `_TOPIC_FULL/10_integrations.md` (Stripe, PayPal).

## 14. Sources

- PCI DSS v4.0 (PCI SSC, March 2022).
- PCI DSS SAQ A v4.0.
- PCI DSS Quick Reference Guide v4.0.
- Stripe PCI DSS attestation.
- PayPal PCI DSS attestation.
- `_TOPIC_FULL/12_security_and_hardening.md`.

## 15. Audiences

- Compliance officer.
- CFO (signer).
- CTO.
- Acquiring bank.
- Card brands.
