# Loaner Device Pool Management

## Executive Summary

A loaner pool — laptops, tablets, and phones available on short notice — is the difference between a one-day device hiccup and a one-week productivity outage. SalisAuto runs three categories of loaners: standard replacement loaners (broken/lost devices), event loaners (new joiners pre-permanent device, contractor visits, presenters), and emergency loaners (BCP activation, mass-issue events). This document covers pool sizing, intake/issuance, sanitization standards between users, tracking, security posture, and the operational rhythm that prevents the pool from rotting into a graveyard of half-functional gear.

## Table of Contents

1. Why a Formal Loaner Pool
2. Pool Sizing and Composition
3. Intake, Issuance, and Return Workflow
4. Sanitization Standards Between Users
5. Tracking, Tagging, and Audit
6. Security: Wipe, Encryption, MDM Posture
7. Operational Rhythm and KPIs
8. Use Cases, Sources, Audiences

## 1. Why a Formal Loaner Pool

The implicit-pool failure mode: each IT tech keeps "their" rescue laptop under the desk. Result: inconsistent state, no security baseline, no audit trail, and a discovery problem when the device is needed. A formal pool gives:

- Predictable availability tied to demand signals.
- Standard imaging, MDM enrollment, and lockdown.
- Auditable chain of custody (helpful for PDPL, NCA ECC, and insurance).
- Visibility into mean time to issue and pool utilization.
- Clean retirement / refresh decisions.

For SalisAuto and SLIS-GMS this matters most when (a) a workshop tech's tablet fails mid-shift, (b) the BCP "office unreachable" event hits and 30 staff suddenly need devices, (c) a customer demo needs special hardware, (d) a contractor arrives for a one-week engagement.

## 2. Pool Sizing and Composition

Sizing model (rule of thumb):

```
Pool size = (Active fleet x failure rate) + (BCP reserve) + (Event buffer)
         = (1,200 x 6%/year x 0.25 turn time)
           + (50 for BCP)
           + (15 for events)
         = ~18 + 50 + 15 = ~83 devices
```

Composition target (illustrative):

| Category | Count | Notes |
|---|---|---|
| Standard laptops (Win 11) | 35 | Dell Latitude or Lenovo ThinkPad |
| MacBooks | 8 | Design and exec roles |
| Rugged tablets | 12 | Toughbook + Samsung Active |
| Consumer tablets | 8 | iPad for sales demos |
| Phones | 15 | Mix of Samsung XCover + iPhones |
| Headsets / accessories | 25 | Pooled separately |
| Dongles, chargers, mice | 50 | Spares cabinet |
| **Total computing devices** | **78** | Plus accessories |

Plus a strategic BCP reserve of 50 laptops kept in clean state, off-network, refreshed quarterly.

```
+------- Pool Tiers -------+
|                          |
|  Tier A: Hot pool        |
|     - In daily rotation  |
|     - 24-hr issue SLA    |
|                          |
|  Tier B: Warm reserve    |
|     - Imaged, off-shelf  |
|     - 48-hr issue SLA    |
|                          |
|  Tier C: BCP cold reserve|
|     - Off-network, sealed|
|     - Released on declare|
|                          |
+--------------------------+
```

## 3. Intake, Issuance, and Return Workflow

```
+-------- Loaner Lifecycle --------+
|                                  |
|  Request -> Approval -> Prep     |
|     |                       |    |
|     v                       v    |
|  Issuance <-- Sign-out --   |    |
|     |                       |    |
|     v                       |    |
|  Use period                 |    |
|     |                       |    |
|     v                       |    |
|  Return -> Sanitize -> Test  -+  |
|                                  |
+----------------------------------+
```

Request via the IT portal (ServiceNow / Jira Service Management). Approval auto-granted for failed-device replacement; manager approval for net-new loan. Prep involves: image refresh, MDM enrollment, user-account provisioning, asset tag verification, accessory pack assembly.

At sign-out: user signs a digital loan agreement covering acceptable use, data ownership, return condition, and lost-device fee. Photo of device condition captured.

Loan duration default: 14 days; extendable in 14-day increments to a max of 90. Beyond 90 days the loan converts to a permanent issuance (and the device leaves the pool).

At return: same condition check, sanitization queue.

## 4. Sanitization Standards Between Users

This is the make-or-break of a healthy pool. Standard procedure between users:

```
1. Backup any user data (if requested at return)
2. Network disconnect; air-gapped sanitation bench
3. Forensic image (only if security event flagged)
4. Cryptographic erase (drive PSID revert or BitLocker)
5. OS reinstall from gold image (PXE or USB)
6. MDM re-enrollment
7. Functional test (battery, ports, screen, camera)
8. Cleaning: 70% isopropyl on surfaces, microfibre
9. Accessory check + repack
10. Re-shelf with status flagged "ready"
```

Cryptographic erase + OS reinstall meets NIST SP 800-88 "Purge" level for SSDs. For HDDs (rare in our fleet) we use multi-pass overwrite or physical destruction at end of life.

Hygiene: alcohol wipes for keyboards, screens, mice. Headphones replaced (not reused across users). USB cables visually inspected and replaced if frayed.

Time per sanitization: target 45-60 minutes for a laptop, 15-25 minutes for a tablet/phone.

## 5. Tracking, Tagging, and Audit

Every device gets:

- Physical asset tag (laser-etched or polyester label).
- RFID tag (Zebra RFD8500 readable) for fast inventory sweeps.
- Entry in CMDB (ServiceNow / Snipe-IT) with serial, MAC, location, status, last-user, sanitization timestamp.
- BitLocker recovery key escrowed in Azure AD.

Monthly inventory sweep with RFID reader: takes ~20 minutes for the full pool, reconciles with CMDB, generates exception list.

Audit trail: every state transition (issued, returned, sanitized, retired) logged with operator ID and timestamp.

```
+------ CMDB Record (sample) ------+
|                                  |
|  Asset Tag: SA-LAP-00472         |
|  Make/Model: Dell Latitude 7440  |
|  Serial: XXXXXXX                  |
|  Status: ISSUED                  |
|  Loaned to: tazamohd@salisauto.com|
|  Loan start: 2026-05-10          |
|  Due: 2026-05-24                 |
|  Last sanitized: 2026-05-05      |
|  MDM: Enrolled (Intune)          |
|  BitLocker: On, key escrowed     |
|                                  |
+----------------------------------+
```

## 6. Security: Wipe, Encryption, MDM Posture

Even loaner devices are part of the security perimeter. Baseline posture:

- **Encryption**: BitLocker (Win), FileVault (macOS), native (Android/iOS), keys escrowed.
- **MDM**: Intune-enrolled before issuance; conditional access enforces compliant state.
- **Local admin**: disabled by default; temp local admin granted by exception.
- **EDR**: SentinelOne / CrowdStrike agent installed and active.
- **Remote wipe**: tested quarterly on a pool device.
- **Lost device protocol**: report -> remote wipe -> block AAD account from device -> rotate any user secrets -> incident ticket.

Loaner-specific rules: no joining a personal Microsoft account; no persistent personal data (warn at sign-out; sanitize at return); user expected to use OneDrive / SharePoint for any persistent storage.

## 7. Operational Rhythm and KPIs

Daily:

- Triage requests, prepare devices, run sanitization queue.
- Review overdue loans; ping users.

Weekly:

- Pool status dashboard review.
- Failure pattern review (any model trending high in fault count?).

Monthly:

- RFID inventory sweep.
- Refurbishment batch (battery health, accessory checks).
- BCP cold reserve refresh check (do they boot, MDM check-in?).

Quarterly:

- Capacity model review (resize pool if trends shift).
- Vendor warranty claim batch.
- Pool audit by IT manager.

KPIs:

| KPI | Target |
|---|---|
| Mean time to issue (Tier A) | < 4 hours |
| Mean time to issue (Tier B) | < 24 hours |
| Pool utilization | 50-75% |
| Overdue loans | < 5% of issued |
| BCP cold reserve readiness | 100% in test |
| Sanitization compliance | 100% (audited) |
| Lost devices per year | < 1% of pool |

## Three Use Cases

**Use Case A: Field Tech Tablet Failure.** A Toughbook screen cracks mid-shift in Dammam. Tech logs ticket; IT dispatches a courier with a fresh tablet from the Dammam satellite pool (3 hot units kept on site). Replaced within 90 minutes; original sent for warranty repair.

**Use Case B: BCP Activation After Fire.** Office loss event (theme #12 file #13). 14 staff need replacement laptops. BCP cold reserve released; standard image already loaded; staff productive within Day 1.

**Use Case C: Auditor Visit.** External SOX auditor needs three locked-down laptops for their two-week engagement. Pool issues with a special "auditor profile" image (no SalisAuto admin tools, MDM-restricted) and revokes at end.

## Related Topics

- `theme_13_hardware_infrastructure/04_asset_tagging_lifecycle.md`
- `theme_13_hardware_infrastructure/11_wearables_for_technicians.md`
- `theme_12_dr_bcp_tabletop/13_full_office_loss_recovery.md`

## Sources

- NIST SP 800-88 Rev.1 Guidelines for Media Sanitization
- Microsoft Intune documentation
- Snipe-IT and ServiceNow asset management docs
- Internal IT operations metrics 2025
- BitLocker / FileVault administration guides

## Audiences

- IT operations and helpdesk (primary)
- CISO (security posture)
- BCM Manager (BCP reserve)
- Procurement and finance
- HR (new joiner workflows)
