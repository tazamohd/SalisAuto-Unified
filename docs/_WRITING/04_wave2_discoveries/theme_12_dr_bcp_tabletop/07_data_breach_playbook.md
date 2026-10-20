# SalisAuto Data Breach Playbook — PDPL 72-Hour Response

## Executive Summary

A data breach event at SalisAuto (SLIS-GMS) carries both Saudi Personal Data Protection Law (PDPL) regulatory exposure and the harder commercial risk of breaking the trust that dealerships and workshops have extended to a third-party SaaS holding their customer records, VINs, service histories, and increasingly their payment metadata. This playbook defines what counts as a breach, the 72-hour SDAIA notification mechanics, customer notification staging, the forensic engagement, the regulator-engagement posture, and the public-narrative discipline that protects both the brand and the data subjects. It complements the ransomware playbook (file 06) but is broader: a breach can happen without encryption — through a misconfigured S3 bucket, a vendor token leak, or an insider mistake — and the obligations apply equally. The document is written for the CISO, Head of Legal, and COO and is aligned to ISO 22301:2019, ISO/IEC 27035, and the PDPL implementing regulations published by SDAIA in 2023.

## Table of Contents

1. Defining a Breach for SalisAuto
2. The 72-Hour Notification Clock
3. Forensic Engagement and Scope Determination
4. SDAIA Regulator Engagement
5. Customer and Data-Subject Notification
6. Public Narrative and Media Discipline
7. Post-Breach Remediation and Audit
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Defining a Breach for SalisAuto

### 1.1 The PDPL definition we operate against

PDPL Article 1 defines a personal data breach as "an incident leading to unauthorised disclosure, destruction, alteration, access, or inability to access personal data." SalisAuto operationalises this with four trigger categories: confidentiality breach (data viewed or exfiltrated by someone unauthorised), integrity breach (data altered such that the record is wrong or unreliable), availability breach (data made inaccessible such that data subjects' rights are affected), and access-control breach (a token, key, or credential is exposed even if no proven access has yet occurred). The fourth is included because the regulator-friendly posture is to treat material credential exposure as a notifiable event rather than waiting for proven exploitation.

### 1.2 The data classes we hold

The breach response calibrates by what was affected. SalisAuto's data inventory, maintained by the Head of Legal and reviewed quarterly, categorises holdings into five classes. Class A is identity data on end-customers of dealerships (name, mobile, national ID where required for vehicle registration). Class B is vehicle and service data (VIN, registration plate, service history, parts replaced). Class C is dealership operational data (job sheets, technician notes, internal pricing). Class D is dealership commercial data (margins, supplier costs, P&L extracts). Class E is payment-related metadata (last-four card digits, payment token IDs, transaction references — full PAN is never stored). Breaches involving Class A or Class E trigger the highest tier of response; Class B and C trigger middle tier; Class D triggers contractual notification to the affected dealership but not necessarily regulator engagement.

### 1.3 The non-events that look like breaches

The playbook also names what is not a breach to prevent over-notification fatigue. A single end-customer mistakenly receiving another customer's SMS via a workshop's manual error is a customer-side incident, not a SalisAuto breach. A failed login attempt blocked by rate-limiting is not a breach. An accidentally public marketing report containing no PII is not a breach. The CISO retains the discretion to reclassify any near-miss as a notifiable event if uncertainty about scope warrants it.

---

## 2. The 72-Hour Notification Clock

### 2.1 When the clock starts

PDPL implementing regulations require notification "without undue delay and no later than 72 hours after awareness." SalisAuto's policy is unambiguous: awareness starts at the moment a member of the SalisAuto incident response team forms a reasonable suspicion of a breach. This is logged in the IR Notion page with a timestamped entry signed by the Incident Commander. The clock does not start when the breach occurred, when the attacker first dwelled, or when forensics finally confirmed scope — it starts when the first defender saw the first credible signal.

### 2.2 The clock visualised

```
T+00h  Awareness logged
       |
       |--- Forensics scoping (parallel)
       |--- Legal drafting SDAIA notice (parallel)
       |--- Communications drafting customer messaging (parallel)
       |
T+24h  Internal go/no-go on preliminary SDAIA notice
       |
T+48h  Customer cohort notification begins (if confirmed)
       |
T+72h  SDAIA notice filed (regardless of completeness)
       |
T+30d  Final incident report to SDAIA
```

### 2.3 The "we will know more later" principle

SDAIA accepts (and the PDPL regulations expressly permit) phased notification when scope cannot be fully determined within 72 hours. The first notice is partial; subsequent updates fill in scope and remediation. The legal posture is to file early with what is known rather than to delay filing until everything is known. The IR vault holds two templates: the partial-notice template and the full-notice template. Both are pre-reviewed by external counsel.

### 2.4 The Saturday/Sunday consideration

KSA weekends (Friday-Saturday) do not pause the clock. The on-call Legal Lead is responsible for working a weekend breach if it falls; external counsel on retainer is available 24/7 under contract. The IR playbook explicitly tests Saturday declaration in tabletop exercises.

---

## 3. Forensic Engagement and Scope Determination

### 3.1 The forensic engagement model

SalisAuto holds a 4-hour retainer with an external incident response firm (CrowdStrike Services as primary; Mandiant as alternate). The contract is signed by Legal and held by the CISO. Engagement on a suspected breach is automatic once the war room has been convened — the cost of a wasted retainer hour is trivial against the cost of a delayed forensic start. The retainer covers initial triage, deeper forensics, expert testimony if litigation arises, and assistance with regulator briefings.

### 3.2 Scope determination methodology

Scope determination answers three questions: what data was affected, how many data subjects were affected, and what was the maximum possible exposure window. The methodology uses CloudTrail and Postgres audit logs to reconstruct what queries were run by compromised identities, what S3 prefixes were enumerated or downloaded, and what API endpoints were called. The Forensics Lead documents each finding with the underlying log evidence; assertions without log support are flagged as "presumed" rather than "confirmed."

### 3.3 The over-counting bias

Forensic scope determination has a bias toward over-counting because under-counting carries regulatory and reputational risk. The CISO and Head of Legal review the scope before notification with a deliberate check: are we calling something a breach because we have evidence, or because we cannot prove it was not? Over-counting harms data subjects too (unnecessary alarm) and dilutes future credibility. The standard is "more likely than not affected" — not "cannot be ruled out."

### 3.4 The scope worksheet

| Data class | Affected records (confirmed) | Affected records (presumed) | Notification basis |
|------------|------------------------------|-----------------------------|--------------------|
| A — Identity | | | |
| B — Vehicle/Service | | | |
| C — Dealership operational | | | |
| D — Dealership commercial | | | |
| E — Payment metadata | | | |

This worksheet is the canonical artefact handed to the regulator and to affected customers.

---

## 4. SDAIA Regulator Engagement

### 4.1 The notification channels

SDAIA accepts breach notifications through the dedicated portal on its data protection website and via formal letter to the data protection authority. SalisAuto's policy is to use both: the portal for the timeliness requirement and the formal letter for evidentiary record. The Head of Legal owns the relationship and maintains direct contact with SDAIA's compliance team for non-urgent matters, which materially helps during an urgent matter.

### 4.2 Notification content

| Field | Source |
|-------|--------|
| Identity of controller | Pre-populated |
| Nature of breach | Forensics Lead |
| Categories and approximate number of data subjects | Scope worksheet |
| Categories and approximate number of records | Scope worksheet |
| Likely consequences | Legal + CISO joint assessment |
| Measures taken or proposed | CISO |
| Contact point for further information | Head of Legal |

### 4.3 Regulator posture

The posture toward SDAIA is "transparent, technical, and humble." The narrative is what happened, what we did about it, what we are still uncertain about, and what we will do to prevent recurrence. Legal posture is cooperative — the regulator is not the adversary in a breach event; the breach is. Defensive minimisation of scope, while legally tempting, is a long-term reputational liability with a regulator we will deal with for the lifetime of the company.

### 4.4 Cross-border considerations

If affected data subjects include nationals of jurisdictions with their own breach laws (UAE PDPL, EU GDPR for any EU residents whose data was processed), parallel notifications may be required. Legal maintains a country-jurisdiction matrix for this; in practice the population is dominated by Saudi residents but rare edge cases (expatriate dealership owners with EU residence) do arise.

---

## 5. Customer and Data-Subject Notification

### 5.1 The two-tier audience

SalisAuto's customers are dealerships and workshops (the contracting B2B parties). The data subjects are the end-customers of those dealerships (vehicle owners). The breach playbook recognises these as distinct audiences with distinct notifications. Dealerships receive direct contractual notification from SalisAuto. End-customers receive notification through the dealerships, using a SalisAuto-supplied template, because the contractual data-controller relationship is dealership-to-customer and the dealership owns the trust relationship.

### 5.2 Dealership notification

Direct notification is by named-account contact at the dealership (not a generic distribution list), via secure channel (PDF letter delivered through the in-product secure messaging system, with email backup). The notification includes the breach facts, what dealership data may be affected, what end-customer data may be affected, what the dealership should do (including a template for onward end-customer notification), and SalisAuto's commitment to remediation. The CS team follows up by phone within 24 hours of the written notification.

### 5.3 End-customer notification

The end-customer template, supplied to dealerships, is plain Arabic and English, explains what happened in non-technical terms, names the specific data fields affected, advises what the customer should do (typically: be alert to phishing referencing their vehicle, no immediate action required for VIN/service data), and provides a SalisAuto-staffed Arabic-speaking hotline for questions. The hotline is stood up within 24 hours of notification go-live; staffing is drawn from the Manila operations centre supplemented by Riyadh CS for native Arabic speakers.

### 5.4 The "right amount of detail" balance

End-customer notifications walk a line: too little detail and the data subject cannot make informed choices and the regulator will question the notice's adequacy; too much and the notice itself becomes a roadmap for follow-on social engineering. The Legal and CISO joint review approves the level of detail.

---

## 6. Public Narrative and Media Discipline

### 6.1 The communications principles

Three principles govern public communications. First, do not lead with reassurance — lead with facts; reassurance without facts is heard as dismissal. Second, name the data classes affected even if you cannot yet name the number — vagueness about what was affected is read as evasion. Third, name what was not affected — this matters as much as naming what was, because customers default to assuming the worst.

### 6.2 The single spokesperson rule

All external comment during the active phase is from one named spokesperson (the CEO or designee). Engineers, CS, and sales teams are briefed on what they can and cannot say to customers; the line is "I can confirm the public statement; for anything beyond that I will connect you with [spokesperson]." Social media silence (corporate accounts) is maintained except for status-page repostings until the public-narrative arc has stabilised.

### 6.3 The status page

status.salisauto.com is the canonical real-time source. It is hosted on a separate AWS account in eu-central-1 (Statuspage by Atlassian, with Atlassian Statuspage hosting) so that an event affecting me-south-1 does not also take down the status page. Updates are at least every 4 hours during an active breach response, more frequently if facts change.

---

## 7. Post-Breach Remediation and Audit

### 7.1 The 30-day post-incident report

Within 30 days of containment, the CISO produces a written post-incident report covering: root cause, timeline, scope confirmed and presumed, controls that worked, controls that did not, and a remediation plan with owners and dates. The report is shared with SDAIA, summarised for affected dealerships, and presented to the board.

### 7.2 The remediation backlog

Remediation actions enter a tracked backlog with monthly board review. Common categories include identity-plane hardening, logging coverage gaps, vendor access reduction, and data-minimisation projects. The backlog is not closed until each action is implemented, tested, and signed off by the CISO.

### 7.3 The external audit invitation

SalisAuto's post-breach posture invites an external third-party security audit within six months of any material breach. This both produces a credible external attestation for customers and reduces the risk that remediation is performed against an internal-only view of the problem. The audit results are summarised in customer-facing form and shared with the top-50 ARR customers.

---

## 8. Use Cases

**Use Case A — Misconfigured S3 bucket.** A developer enables a public-read ACL on a staging bucket for debugging. The bucket contains a sample of anonymised production data — except the anonymisation script had a bug and 4,300 real customer records were in the sample. A security researcher reports the exposure. SalisAuto declares within four hours, forensics confirms zero downloads other than the researcher's, SDAIA is notified within 24 hours, customers within 48. The remediation backlog gains an item: S3 Block Public Access at the account level, no exceptions.

**Use Case B — Vendor token exposure.** A marketing-automation vendor accidentally publishes a customer-list export to a public Google Drive. SalisAuto becomes aware through a customer's tip. Scope is small (marketing-segment metadata, no PII beyond business email and dealership name). SDAIA is filed as a partial notice; the vendor contract is amended to require vault-stored credentials and quarterly access review.

**Use Case C — Insider data take.** A departing engineer is identified by access-log review as having downloaded a customer list to a personal device in the days before resignation. Legal pursues civil recovery; the customer notification balances against the active investigation; SDAIA is notified with the active-investigation caveat; the engineer's access is rapidly revoked and post-employment monitoring is documented.

---

## 9. Related Topics

- 06_ransomware_specific_playbook.md — the cyber event that is also a breach
- 08_aws_region_outage_runbook.md — the availability breach scenario
- 10_vendor_critical_failure_playbook.md — vendor-driven breach scenarios
- theme_03_security_and_compliance — the PDPL control catalogue

## 10. Sources

- Saudi Personal Data Protection Law (Royal Decree M/19 of 2021, amended 2023) and SDAIA Implementing Regulations
- ISO 22301:2019 §8.4 — Business continuity procedures
- ISO/IEC 27035-2:2023 — Incident response planning guidance
- ENISA Personal Data Breach Notification Guidelines (referenced for methodology)
- IAPP PDPL practitioner notes (KSA chapter)

## 11. Audiences

CISO; Head of Legal; COO; CEO; Head of Customer Success; Board Audit & Risk Committee; SDAIA as notification recipient; external counsel and forensic retainers.
