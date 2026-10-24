# SalisAuto Geopolitical Scenarios — Sanctions, Regulation, Cross-Border Data

## Executive Summary

SalisAuto operates in a region where the geopolitical surface — interstate tensions in the Gulf, US/EU/UN sanctions regimes that touch suppliers and payment rails, sudden regulatory reform from CITC, NDMO, SAMA, and ZATCA, and cross-border data-residency restrictions affecting AWS Bahrain ingress/egress — is materially more active than in many SaaS jurisdictions. This document is the CISO/General Counsel-grade playbook for geopolitical disruption scenarios that can affect platform availability, customer-data isolation, supplier transactions, or staff/contractor operations. It defines the geopolitical risk register, the regulatory shock runbook (GP-001), the sanctions-impact runbook (GP-002), the cross-border data restriction runbook (GP-003), and the customer-data-isolation playbook used to demonstrate cross-tenant separation under regulator demand. It aligns to ISO 22301:2019 §8.2 (BIA), §8.4 (procedures), ISO 27001:2022 A.5.30 (ICT readiness), and Saudi PDPL Article 29 (international transfer). It is reviewed semi-annually with the board.

## Table of Contents

1. Geopolitical Risk Surface and Posture
2. Regulatory Shock Scenarios (GP-001)
3. Sanctions Impact Scenarios (GP-002)
4. Cross-Border Data Restriction Scenarios (GP-003)
5. Customer-Data Isolation Playbook
6. Legal Hold, Regulatory Inquiry, and Lawful Access
7. Staff and Contractor Implications
8. Governance, Exercising, and Disclosure
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Geopolitical Risk Surface and Posture

### 1.1 The four named risk families

| Family | Examples | Typical timeline | Primary impact |
|--------|----------|------------------|----------------|
| Regional tensions | Gulf maritime, airspace closures, sudden border closures | Hours-to-days | Supply chain, staff travel, sentiment |
| Sanctions | US OFAC, EU CFSP, UN, secondary sanctions | Days-to-weeks; sudden lists | Suppliers, payment rails, customers, OEM |
| Regulatory shift | PDPL revision, CITC cyber rules, NDMO classifications, ZATCA changes | Weeks-to-months consultation; sometimes faster | Platform features, compliance posture |
| Cross-border data | Data localisation tightening, transfer mechanism changes | Months consultation; multi-month implementation | Architecture, customer contracts |

### 1.2 SalisAuto's stated posture

The board has adopted a posture document (revised annually) with the following pillars:

1. **Compliance-first** — SalisAuto operates within the laws of every jurisdiction where it has customers, staff, or data. When regimes conflict, the Saudi regime governs.
2. **No commercial sanctions exposure** — SalisAuto does not knowingly transact with sanctioned parties; the screening regime (§3.2) is treated as a board-level control.
3. **Transparent customer comms** — when geopolitical disruption affects customer service, customers are told what is happening and what SalisAuto is doing.
4. **Data localisation by default** — KSA customer data is stored in AWS me-south-1; eu-central-1 is the standby with explicit board-approved exceptions for DR.
5. **Staff safety priority** — geopolitical scenarios that pose staff risk are handled by HR-led protocols, with operational continuity as a secondary objective.

### 1.3 The risk register cadence

The CISO and GC jointly own a geopolitical risk register reviewed monthly during the operational risk meeting and quarterly at the board. New entries are triggered by:

- Public regulatory announcements
- Sanctions list updates (screened daily)
- Material press/intelligence reporting
- Vendor-side notifications

---

## 2. Regulatory Shock Scenarios (GP-001)

### 2.1 What "regulatory shock" means here

A regulatory shock is an unexpected, materially compliance-affecting regulatory action with a short implementation window. Examples:

- A PDPL amendment requiring new data subject rights workflows within 30 days
- A CITC cybersecurity directive tightening incident notification windows
- A ZATCA technical specification change for e-invoicing
- A NDMO classification update changing data-handling requirements for certain categories
- A SAMA circular affecting payment data handling for automotive-finance integrated workflows

### 2.2 Detection

| Signal | Source |
|--------|--------|
| Official regulator publication | Direct subscription |
| Industry association alert (e.g. SAMI, SCSI) | Subscription |
| External counsel monitoring | Monthly + ad-hoc |
| Customer inbound query cluster | Support / CS |
| Public-sphere reporting | News monitoring |

### 2.3 Decision tree

```
New regulatory action observed?
   Material to SalisAuto?
      NO  -> Log; no action
      YES -> Confirm scope via external counsel
              Implementation deadline?
                 > 6 months  -> Quarterly project
                 1-6 months  -> Cross-functional task force
                 < 1 month   -> GP-001 incident; CISO + GC lead
```

### 2.4 GP-001 runbook actions

```bash
# 1. Open a regulatory-shock incident in the GRC system
salisauto-cli grc incident open --type regulatory --reg "$REG_BODY" \
  --reference "$REG_REF" --deadline "$DEADLINE" \
  --lead "$CISO_OR_GC"

# 2. Build the impact assessment matrix (auto-stub)
salisauto-cli grc impact-stub --incident-id "$INC_ID" \
  --domains "data,access,billing,architecture,contracts,staff"

# 3. Pause new contractual commitments inconsistent with new regime
salisauto-cli legal contract-gate set --pattern "new-regime-mismatch" \
  --action "require-gc-review"

# 4. Brief the board chair within 48h
salisauto-cli comms brief --audience "board-chair" \
  --template "regulatory-shock" --incident-id "$INC_ID"
```

### 2.5 The five-day playbook

| Day | Actions |
|-----|---------|
| D+0 | Incident declared; CISO + GC + external counsel convened; initial impact view |
| D+1 | Cross-functional task force standing meeting; eng/product/CS impact assessed |
| D+2 | Customer-facing impact assessment; comms plan drafted |
| D+3 | Board chair brief; implementation plan v1 |
| D+5 | Implementation plan board-approved; engineering sprint kicked off; customer comms sent |

### 2.6 RTO and RPO

For regulatory shock, "RTO" is reframed as "time to compliance":

- For shocks with < 30 day deadline: 80% compliance at deadline; 100% within 30 days post-deadline with regulator-noted compliance gap
- For shocks with 1-6 month deadlines: 100% compliance at deadline
- For shocks with > 6 month deadlines: 100% compliance ≥ 30 days before deadline

### 2.7 ASCII flow

```
Regulator publishes -> CISO + GC review -> Material? -> YES -> GP-001
                                              NO -> log only
                                                      |
                                                      v
                                         5-day playbook executed
                                                      |
                                                      v
                                          Implementation sprint
                                                      |
                                                      v
                                              Customer comms
                                                      |
                                                      v
                                            Compliance evidence
                                                      |
                                                      v
                                                Board sign-off
```

---

## 3. Sanctions Impact Scenarios (GP-002)

### 3.1 The screening regime

SalisAuto runs continuous sanctions screening against three primary lists (OFAC SDN, EU CFSP consolidated, UN Security Council consolidated) and four secondary lists (UK OFSI, French AGEFI, Swiss SECO, and Saudi-specific lists where published). Screening covers:

- Suppliers (registration time + daily delta scan)
- Buyers/customers (registration time + monthly delta scan)
- Beneficial-owner screening for legal-entity counterparties (annual + on material change)
- Payment counterparties (every transaction)
- Staff and contractors (engagement time + annual)

The screening platform (third-party SaaS) is integrated via API; matches trigger workflow into the GRC system.

### 3.2 When a match occurs

Match handling follows a four-stage workflow:

1. **Auto-match triage** — exact matches escalate; fuzzy matches are reviewed manually by the compliance analyst within 4 business hours
2. **Confirmation** — confirm or dismiss; confirmed matches trigger immediate transactional gate
3. **GC review** — legal assessment of implications; if necessary, external sanctions counsel consulted
4. **Action** — transactional gating, contract pause/termination, regulator notification (if required by jurisdiction), customer comms

### 3.3 The GP-002 runbook

```bash
# 1. Confirmed match: immediately gate counterparty
salisauto-cli compliance counterparty gate --id "$CP_ID" \
  --reason "confirmed-sanctions-match" --list "$LIST" \
  --reference "$LIST_REF"

# 2. Suspend pending transactions
salisauto-cli compliance transactions suspend --counterparty "$CP_ID" \
  --notify-finance

# 3. Notify GC and CFO
salisauto-cli comms page --audience "gc,cfo" \
  --template "sanctions-match-confirmed" --counterparty "$CP_ID"

# 4. Inventory ongoing commitments
salisauto-cli compliance ongoing --counterparty "$CP_ID" \
  --output "/tmp/ongoing-$INC_ID.csv"

# 5. Inform marketplace ops if supplier; CS if customer
```

### 3.4 Sanctions and the parts marketplace

Some scenarios require special handling because they are common in the automotive context:

- A supplier becomes sanctioned mid-relationship: gate immediately; honour shipments-in-flight only if permitted by general licence; otherwise hold; refund buyers via marketplace E&O if required
- A buyer becomes sanctioned: gate; refund pending orders; close account; consider regulator notification
- An OEM's parent group becomes affected: granular analysis required; OEM regional rep notified; potential supplier rotation

### 3.5 Secondary sanctions exposure

A nuanced area: secondary sanctions (e.g. US sanctions targeting non-US persons transacting with certain Iranian or Russian counterparties) can affect SalisAuto's USD payment rails, AWS service eligibility, or banking relationships even where no Saudi law violation occurs. The GP-002 runbook treats secondary sanctions as a category requiring GC sign-off before any transaction with potential exposure.

### 3.6 RTO and RPO

| Dimension | Target |
|-----------|--------|
| Auto-match to triage | 4 business hours |
| Confirmed match to gate | 1 business hour |
| GC review of confirmed match | 1 business day |
| Customer/supplier notification | 5 business days |
| Regulator notification (if required) | per regime |

---

## 4. Cross-Border Data Restriction Scenarios (GP-003)

### 4.1 Why this matters here

KSA's PDPL Article 29 limits international transfer of personal data. SalisAuto's eu-central-1 standby region is treated under a "DR-only" transfer mechanism approved by the NDMO. Tightening of localisation requirements — or sudden NDMO clarification narrowing acceptable mechanisms — could affect the entire DR architecture.

Beyond PDPL, regional geopolitical events have in the past produced ad-hoc cross-border restrictions (e.g. temporary internet routing changes during disputes). SalisAuto's BCP cannot assume current cross-border architecture is permanent.

### 4.2 GP-003 detection

| Signal | Source |
|--------|--------|
| PDPL/NDMO clarification or amendment | Direct subscription |
| AWS regional service change | AWS announcements |
| Cross-region transit latency spike | Datadog inter-region monitor |
| Vendor-side notification of routing change | Vendor alerts |
| Public-sphere reporting on data sovereignty actions | News monitoring |

### 4.3 Decision tree

```
Cross-border restriction event?
  Regulatory change with deadline:
     GP-001 + GP-003 combined; CISO + GC + CTO joint lead
  Network-layer routing event (temporary):
     Activate inter-region resilience review;
     Possibly invoke RB-001 within-region failover
  Permanent architecture-impacting change:
     Board-level architecture review;
     Multi-quarter remediation programme
```

### 4.4 Runbook actions

```bash
# 1. Inter-region transit health check
aws --profile salisauto-prod-ic ec2 describe-vpc-peering-connections \
  --filters "Name=accepter-vpc-info.region,Values=eu-central-1"

# 2. If transit degraded: verify standby health from within region
aws --profile salisauto-prod-ic --region eu-central-1 ecs list-services \
  --cluster salisauto-prod

# 3. Pause non-essential cross-region data flows (analytics export, ML training)
salisauto-cli pipelines pause --crosses-border --reason "GP-003 $INC_ID"

# 4. Evidence collection for regulatory review
salisauto-cli grc evidence collect --topic "data-flows" \
  --output "/tmp/data-flows-$INC_ID.zip"
```

### 4.5 The data-localisation evidence pack

GP-003 frequently produces regulator inquiry. SalisAuto maintains a regularly-updated evidence pack covering:

- Inventory of personal data categories
- Map of where each category is stored (region, service)
- Cross-border transfer mechanisms invoked for each category
- DR-only transfer rationale and NDMO acknowledgement
- Encryption-in-transit and at-rest controls
- Data subject rights workflow evidence

The pack is held in a controlled location, refreshed quarterly, and ready to provide on regulator request within 48 hours.

---

## 5. Customer-Data Isolation Playbook

### 5.1 Why isolation is a continuity concern

Geopolitical events can produce situations where a regulator requests that one tenant's data be isolated, frozen, exported, or deleted — without affecting other tenants. The technical ability to perform that operation cleanly is both a regulatory readiness control and a continuity control (the alternative — bringing the whole platform down to satisfy a per-tenant order — is unacceptable).

### 5.2 The isolation model

SalisAuto's multi-tenant architecture uses tenant-scoped row-level security in Neon Postgres, tenant-scoped S3 prefixes, and tenant-scoped KMS keys for envelope encryption of sensitive columns. The isolation playbook depends on these primitives being correctly maintained, which is continuously verified by automated tests.

### 5.3 Isolation operations supported

| Operation | Description | Authorising role |
|-----------|-------------|------------------|
| Freeze | Tenant write-disabled; reads continue | CISO or GC |
| Quarantine | Tenant read+write disabled; data preserved | CISO + GC |
| Export | Full tenant data exported in regulator-specified format | CISO + GC + CEO |
| Delete | Full tenant data deleted (PDPL Right to Erasure or similar) | CISO + GC + CEO; per data subject scope |
| Isolate to standby | Tenant moved to dedicated infrastructure footprint | CTO + CISO; for high-sensitivity contractual requirements |

### 5.4 The freeze runbook

```bash
# 1. Disable writes for the tenant
psql $DATABASE_URL -c "UPDATE tenants SET write_disabled_at = NOW(),
  write_disabled_reason = '$REASON', write_disabled_authorising = '$AUTH'
  WHERE id = '$TENANT_ID';"

# 2. Invalidate tenant API tokens
psql $DATABASE_URL -c "UPDATE api_keys SET frozen_at = NOW()
  WHERE tenant_id = '$TENANT_ID';"

# 3. Mark tenant sessions for revocation
salisauto-cli sessions revoke --tenant-id "$TENANT_ID" --reason "freeze"

# 4. Audit log entry
salisauto-cli audit log --type freeze --tenant-id "$TENANT_ID" \
  --authoriser "$AUTH" --justification "$JUSTIFICATION_FILE"
```

### 5.5 The export runbook

```bash
# 1. Verify authorisation chain
salisauto-cli authz verify --action tenant-export --tenant-id "$TENANT_ID"

# 2. Run the export pipeline
salisauto-cli tenant export --tenant-id "$TENANT_ID" \
  --format "$FORMAT" --output "s3://salisauto-exports/$TENANT_ID/$INC_ID/"

# 3. Verify export integrity
salisauto-cli tenant export verify --tenant-id "$TENANT_ID" \
  --export-path "s3://salisauto-exports/$TENANT_ID/$INC_ID/"

# 4. Deliver under chain-of-custody
# - Encrypted to regulator-supplied public key
# - SHA-256 manifest signed by SalisAuto signing key
# - Delivered via regulator-specified channel
```

### 5.6 Drill cadence

Isolation operations are drilled quarterly against a synthetic test tenant. The drill produces a timing report (which step took how long), a control evidence pack, and a remediation log. Drills must satisfy a 4-hour total RTO for freeze, 24-hour for export of a typical tenant, 4-hour for delete of a typical data subject scope.

---

## 6. Legal Hold, Regulatory Inquiry, and Lawful Access

### 6.1 Legal hold

When the GC receives a litigation-hold or regulator preservation order, the legal-hold runbook is activated. It is a SalisAuto-internal procedure (not externally regulated) but it interacts with continuity because mass deletion of data covered by a hold is a worst-case event.

The runbook places identified data categories under preservation: backups extended, retention policies overridden, deletion blocked at the application layer. Notion captures the hold scope, the issuing authority, and the release conditions.

### 6.2 Regulator inquiry

Regulator inquiry (NDMO, CITC, SAMA, ZATCA) handling:

1. Inquiry received by GC; logged in GRC system
2. Scope assessed; legal hold considered
3. Response team convened (GC + CISO + relevant function lead)
4. Evidence collected per evidence pack standards
5. Response drafted, reviewed by external counsel if necessary
6. Response delivered with chain-of-custody documentation
7. Inquiry closed; lessons captured

### 6.3 Lawful access requests

Law-enforcement requests for customer data are handled per the Saudi legal framework. SalisAuto's principles:

- All lawful requests are GC-reviewed before disclosure
- Customer is notified of disclosure where legally permitted
- Minimum-necessary disclosure
- Chain-of-custody preserved
- Annual transparency report (sanitised) published

---

## 7. Staff and Contractor Implications

### 7.1 Travel and presence risk

Regional tensions can affect staff travel and presence:

- Field engineers travelling for customer site visits
- Executive travel for board, customer, or investor meetings
- Manila offshore team accessibility during regional events
- Cross-border contractor engagements

The HR-led travel-risk protocol (in HR systems) integrates with the geopolitical runbooks: when a GP scenario is declared with travel implications, the HR team produces a staff impact assessment within 4 hours.

### 7.2 Sanctions and staff

A staff member or contractor newly appearing on a sanctions list (rare but not zero) is handled by HR + GC under a confidential procedure. The default is immediate suspension pending investigation. False matches occur (common-name issues); the procedure is designed to be fair.

### 7.3 Visa and immigration

Sudden visa-policy shifts can affect Manila offshore staff or expatriate hires. The HR team monitors policy shifts; the BCP includes a fallback plan to relocate critical Manila workstreams to KSA-based staff or to alternate offshore locations within 30 days.

---

## 8. Governance, Exercising, and Disclosure

### 8.1 Governance

The CISO and GC jointly own the geopolitical programme. The board's risk committee reviews quarterly. The CEO is the escalation point for cross-functional sign-off on material actions (e.g. tenant export to a foreign regulator, supplier termination due to sanctions).

### 8.2 Exercise cadence

| Exercise | Cadence | Lead |
|----------|---------|------|
| Regulatory shock tabletop | Annual | GC |
| Sanctions match tabletop | Annual | CISO + GC |
| Cross-border data restriction tabletop | Biennial | CISO + CTO |
| Customer-data isolation drill | Quarterly | CISO |
| Legal hold drill | Annual | GC |

### 8.3 Disclosure

Geopolitical events that materially affect platform availability or customer experience are disclosed:

- Customer-affecting events: status page + customer email within 24h
- Investor-affecting events: per investor agreement disclosure terms
- Board: immediate for material events; standing report quarterly for non-material

### 8.4 Insurance

The CISO and CFO maintain coverage including political risk endorsements on the cyber and E&O policies. Coverage is reviewed annually; the 2026 review concluded that explicit political-risk cover for the SaaS layer is uneconomic but that the existing endorsements adequately address sanctions-error and regulatory-fine scenarios with material aggregate limits.

---

## 9. Use Cases

**Use case 1 — PDPL amendment with 60-day implementation window.** NDMO publishes amendment requiring new consent UX and shortened DSR turnaround; GP-001 triggered; cross-functional task force convened; engineering sprint of 6 weeks delivers updated consent flows and DSR pipeline; customer comms at D+5 explaining changes; board signs off compliance evidence at D+50; on-time compliance confirmed.

**Use case 2 — Supplier beneficial owner appears on OFAC SDN list.** Daily delta scan flags match Friday 09:14; analyst confirms within 2h; GC and CFO notified; counterparty gated within 1h of confirmation; 7 in-flight transactions suspended; legal review of general-licence applicability completes Monday; affected buyers notified Tuesday; alternative supplier ramped; net GMV impact: SAR 340,000; insurance not required.

**Use case 3 — NDMO clarification narrowing acceptable DR transfer mechanisms.** GP-001 + GP-003 jointly declared; CTO + CISO + GC review architecture impact; finding: existing DR-only mechanism still acceptable with documentation enhancement; implementation: 3-week documentation sprint; NDMO acknowledged; board update; cost: low; lesson captured.

---

## 10. Related Topics

- `00_theme_overview.md`
- `01_business_continuity_plan.md`
- `02_disaster_recovery_runbooks.md` — RB-001 regional failover interacts with cross-border scenarios
- `02_supply_chain_disruption.md` — sanctions intersect with supplier disruption
- `_ORGANIZED/security_compliance/pdpl_compliance.md`
- `_ORGANIZED/security_compliance/sanctions_screening.md`
- `_TOPIC_FULL/12_security_and_hardening.md`

## 11. Sources

- ISO 22301:2019 §§8.2, 8.3, 8.4
- ISO/IEC 27001:2022 A.5.30
- Saudi PDPL — Personal Data Protection Law and implementing regulations
- NDMO data classification and transfer guidance
- CITC cybersecurity directives
- SAMA circulars (relevant to automotive finance integration)
- OFAC, EU CFSP, UN sanctions list documentation
- Internal: SalisAuto Geopolitical Risk Register (board-pack)
- Internal: SalisAuto Sanctions Screening Procedure

## 12. Audiences

- **CEO** — final authoriser for material customer-data actions
- **GC** — programme co-owner; sanctions and regulatory lead
- **CISO** — programme co-owner; data and security lead
- **CTO** — cross-border architecture owner
- **CFO** — insurance, payment-rail, and disclosure intersection
- **Board risk committee** — quarterly review
- **External counsel** — sanctions and regulatory specialist support
- **Compliance analysts** — daily sanctions screening operators
- **Customer GC contacts** — enterprise customers' legal teams; sanitised playbook available
