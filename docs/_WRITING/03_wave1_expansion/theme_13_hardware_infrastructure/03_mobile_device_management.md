# Theme 13.3 — Mobile Device Management

## Executive Summary

SalisAuto deployments depend on managed mobile devices: technician tablets that must launch the right PWA on power-on, manager iPads that must auto-install a defined app pack, kiosks that must lock to a single URL, and BYOD smartphones that must be allowed without exposing the customer's data. This document specifies the Mobile Device Management (MDM) architecture for SalisAuto customers: the platform options (Microsoft Intune, Jamf Pro, Omnissa Workspace ONE, Samsung Knox Manage), the enrolment workflow, the BYOD policy template, the app-distribution model, the conditional-access integration with the SalisAuto identity layer, the compliance-enforcement policies and the remote-wipe escalation path. The document is designed for the customer's IT lead who is selecting and operating an MDM, but it also serves the SalisAuto implementation engineer who must configure the platform to play nicely within an existing MDM tenancy. MDM is not optional for any customer above 5 mobile devices — the operational cost of un-managed device fleets exceeds the licence cost of MDM within 6 months.

## Table of Contents

1. Why MDM Matters for SalisAuto
2. Platform Selection — Intune vs Jamf vs Workspace ONE vs Knox
3. The Enrolment Workflow
4. App Distribution
5. BYOD Policy
6. Conditional Access & Identity Integration
7. Compliance Enforcement
8. Remote Wipe & Lost-Device Protocols
9. Kiosk Mode & Single-App Lockdown
10. Telemetry & Reporting
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why MDM Matters for SalisAuto

### 1.1 The risk surface

A SalisAuto technician tablet in 2026 holds:
- The customer's vehicle records (PII)
- Inspection photos (potential PII if license plates visible)
- Parts-pricing data (commercial sensitive)
- Service-history data (commercial sensitive)
- Active session tokens for the SalisAuto platform

A lost or stolen tablet without MDM is a data-breach event. The same tablet with MDM is a productivity loss — the device is remotely wiped, the user is reassigned a replacement and the incident is closed within an hour.

### 1.2 The productivity case

Beyond security, MDM enables:
- **Zero-touch enrolment**: a new tablet is shipped to the customer, the user signs in once, all apps and policies install automatically — no IT intervention
- **Consistent configuration**: every technician tablet has the same wallpaper, the same SalisAuto launcher, the same WiFi profile
- **Self-healing**: a tablet that drifts off-spec is auto-remediated (e.g., if a user disables WiFi, MDM re-enables it)
- **Rapid policy changes**: the customer can roll out a security policy update to 200 tablets in minutes

### 1.3 The compliance case

SAMA, ZATCA, the KSA Personal Data Protection Law (PDPL) and most OEM dealer agreements require demonstrable controls on devices handling customer or commercial data. MDM produces auditable evidence of those controls — encryption enforced, screen-lock enforced, OS version up-to-date, jailbreak detection active, data-loss prevention policies applied.

---

## 2. Platform Selection — Intune vs Jamf vs Workspace ONE vs Knox

### 2.1 The platform matrix

| Platform | Best for | Strengths | Weaknesses | Pricing model | KSA presence |
|----------|---------|-----------|------------|---------------|---------------|
| Microsoft Intune | Windows + mixed fleets | Native M365 integration, Conditional Access, low marginal cost if M365 already deployed | macOS/iOS feature gap vs Jamf; weaker for Android-rugged | Included in M365 E3/E5/Business Premium; standalone SAR 30-45/device/month | Strong; M365 dominant in KSA enterprise |
| Jamf Pro | macOS + iOS only | Best-in-class Apple management, Apple Business Manager integration | Apple-only (no Android, no Windows) | SAR 15-25/device/month | Strong via Apple resellers (Almutlaq, iSeller) |
| Omnissa Workspace ONE | Mixed fleets, complex compliance | Cross-platform parity, strong UEM features, advanced conditional access | Cost; complexity; the post-Broadcom transition has unsettled some customers | SAR 25-40/device/month | Moderate; via VMware partners |
| Samsung Knox Manage | Samsung Android only | Cheapest for Samsung-only fleets, Knox hardware-backed encryption | Samsung-only; weaker iOS/Windows | SAR 8-15/device/month | Strong via Samsung Saudi |
| Google Endpoint Management | Google Workspace shops | Bundled with Google Workspace; Chrome OS management | Weak iOS/Android-non-Pixel coverage | Bundled with Workspace Business+ | Moderate |
| Cisco Meraki Systems Manager | Meraki shops | Bundled with Meraki network licences; same dashboard | Weaker advanced features | Bundled with Meraki Enterprise licence | Via Cisco partners |

### 2.2 The SalisAuto recommendation matrix

| Customer profile | Recommended MDM |
|------------------|-----------------|
| Microsoft 365 already deployed, mixed PC + Android + iOS fleet | **Microsoft Intune** |
| Apple-only fleet (manager iPads, AR overlay iPads, MacBooks) | **Jamf Pro** for Apple + Intune for PCs |
| Samsung-only rugged tablet fleet, no other mobile devices | **Samsung Knox Manage** |
| Multi-vendor mixed fleet, no existing M365 | **Omnissa Workspace ONE** |
| Already deployed Cisco Meraki for networking | **Meraki Systems Manager** for parity |
| Google Workspace customer with ChromeOS kiosks | **Google Endpoint Management** |

### 2.3 The multi-platform reality

Most customers above 50 devices end up with two MDMs — Intune for Windows + Android, Jamf Pro for iOS + macOS. This is operationally fine: Intune and Jamf both integrate with Azure AD for conditional access, both feed SIEMs the same way, and the device-specific UX is much better than a single mediocre cross-platform tool. SalisAuto's documentation accommodates this dual-MDM reality.

---

## 3. The Enrolment Workflow

### 3.1 Zero-touch enrolment (the target state)

The customer's IT team registers the tablet's hardware identifier (Apple ABM, Samsung Knox Mobile Enrolment KME, or Android Zero-Touch) with the MDM platform **before** the device is shipped. On first power-on, the device contacts the manufacturer's enrolment service, is told "you belong to customer X", phones home to the MDM, and applies the customer-specific policy bundle — wallpaper, WiFi profiles, app bundles, security policies. No IT touch, no user touch beyond signing in.

```
Vendor ships device  →  Device powers on  →  Apple ABM / Knox KME / Google ZT
                                                       ↓
                                              MDM enrolment URL
                                                       ↓
                                            MDM applies policy bundle
                                                       ↓
                                       User signs in (Azure AD / Apple ID)
                                                       ↓
                                              Conditional Access check
                                                       ↓
                                           SalisAuto PWA installed
                                                       ↓
                                              Device productive
```

### 3.2 The vendor-side prerequisite

Zero-touch enrolment requires that the device be purchased through a channel that supports vendor-side registration:
- **Apple**: via Apple Business Manager (ABM). The vendor must be an Apple authorised reseller; the customer's DUNS number must be registered in ABM. In KSA, iSeller and Almutlaq are common ABM-capable resellers.
- **Samsung**: via Knox Mobile Enrolment (KME). The vendor must be a Knox Authorised Reseller; the customer's Samsung Knox account links them. Samsung Saudi directly supports KME.
- **Android (Google)**: via Zero-Touch portal. Supported by most major Android OEMs (Honor, Xiaomi, OnePlus, Google Pixel). In KSA, less consistently supported than ABM and KME; the customer should confirm before ordering.
- **Windows**: via Windows Autopilot. Supported by Dell, HP, Lenovo (all KSA channel-supported).

Devices purchased through retail (Jarir, Extra) generally do **not** support zero-touch enrolment and require manual enrolment. The implementation partner's BOM should clarify which channel to use.

### 3.3 Manual enrolment (the fallback)

For devices not eligible for zero-touch:
- IT staff or the implementation partner enrols each device individually via the MDM enrolment URL or QR code
- The device is provisioned in the IT staging area before being deployed to the user
- A "Device Provisioning Checklist" is signed off per device (logged in the asset register)

This is acceptable for small fleets (< 20 devices) or one-off replacements; impractical at scale.

### 3.4 The enrolment QA gate

Before a device leaves the staging area to a user:
- Policy applied check — verified via the MDM dashboard
- App installation check — required apps present, non-required apps absent
- Encryption verified
- Screen-lock enforced
- Network profiles installed (corporate WiFi)
- SalisAuto PWA pinned to home screen
- Test sign-in to SalisAuto verified

Sign-off lives in the asset register alongside the device serial.

---

## 4. App Distribution

### 4.1 What gets distributed

The SalisAuto app pack for a technician tablet:
- SalisAuto Technician PWA (the primary app, pinned to home screen)
- Microsoft Authenticator (or Google Authenticator) for MFA
- Microsoft Outlook (if the customer is Microsoft 365)
- Samsung Knox Manage agent (Knox enrolment)
- Cisco Webex (if used for tablet-to-advisor video)
- Salim AI assistant (the embedded AI agent, sideloaded by SalisAuto)
- Zebra DataWedge (for paired Bluetooth scanners; configures HID input)

The SalisAuto Service Advisor PC app pack:
- Microsoft Edge (Chromium) with SalisAuto kiosk profile
- Microsoft Teams (or whatever the customer uses)
- SalisAuto SignaturePad bridge (the localhost service)
- Epson Advanced Printer Driver
- Honeywell scanner driver suite (optional — Voyager 1450g is HID, no driver required)
- Ingenico SDK bridge (for PIN-pad)

### 4.2 The store model

- **iOS / iPadOS** — apps are distributed via Apple Business Manager Volume Purchase Programme (VPP). Apps are pushed silently to the device's library. SalisAuto's PWA is *installed* on the home screen via an MDM-pushed Web Clip (a configuration profile that adds the PWA as an icon).
- **Android (Samsung Knox)** — apps are pushed via Knox Manage or via Managed Google Play. The PWA is installed via Chrome's "Add to Home Screen" feature, then pinned via Knox.
- **Windows 11** — apps are pushed via Intune Win32 app deployment or the Microsoft Store for Business. Edge is configured via Group Policy or Intune configuration profile to launch in kiosk-mode pointing at the SalisAuto URL.

### 4.3 The PWA approach

SalisAuto is delivered primarily as Progressive Web Apps (PWAs), not native apps. Benefits:
- Single codebase across platforms
- No app-store-review delays for updates
- Updates propagate in seconds (next page load picks up the new code)
- Offline-capable via Service Worker (the manager dashboard, technician portal and inspection app all support offline mode)

The PWA installs as a home-screen icon via MDM-pushed Web Clip (iOS) or Managed Google Play "Web App" entry (Android) or Intune Microsoft Store deployment (Windows).

### 4.4 Version management

The PWA is server-versioned. The MDM doesn't push PWA updates — the platform does, via Service Worker update cycles. This means:
- Customers always run the latest version (within a 24-hour rollout window)
- Roll-back is at the platform level (SalisAuto reverts the deployment if needed)
- Customer IT doesn't need to manage versions

Native apps (SignaturePad bridge, Salim AI assistant) ARE version-managed by MDM with controlled rollout — typically 10% canary, 25% wave 1, 65% wave 2 over 3 days.

---

## 5. BYOD Policy

### 5.1 The BYOD scope at SalisAuto

SalisAuto customers have varying BYOD postures:
- **No BYOD** — all SalisAuto access from customer-owned, MDM-enrolled devices only. Strictest, recommended for OEM dealerships handling warranty data.
- **Mobile BYOD** — personal phones can be used for selected SalisAuto access (manager dashboard, notifications) with MAM (Mobile Application Management) but no MDM. Common in independent garages.
- **Full BYOD** — personal phones, tablets and laptops can be used with appropriate enrolment. Common in small businesses.

### 5.2 The MAM-without-MDM pattern

For personal phones used for selected SalisAuto access:
- The phone is NOT enrolled in MDM (the customer doesn't get to wipe the personal device)
- The SalisAuto PWA is wrapped in a Mobile Application Management (MAM) container (Intune App Protection Policy or Workspace ONE Mobile Application Management)
- The MAM policy enforces:
  - Encryption of SalisAuto data at rest
  - PIN required before SalisAuto launches
  - Copy/paste from SalisAuto disabled
  - Screenshot of SalisAuto blocked
  - Cached data wiped on sign-out or after 14 days of inactivity
  - If the user removes the policy, SalisAuto cache is wiped automatically
- The personal data on the phone is untouched

This is the right model for managers who want SalisAuto on their personal phone without surrendering control of the device.

### 5.3 The BYOD policy template

Every SalisAuto customer deploying BYOD signs a BYOD policy that includes:

```
1. The user agrees their personal device may have a SalisAuto app
   protection policy applied.
2. The customer (employer) does not have access to the user's
   personal data, photos, contacts or apps.
3. The customer may, at termination or device loss, remove the
   SalisAuto cache and access — but cannot wipe the personal data.
4. The user must keep the device's OS up-to-date (within 60 days
   of release).
5. The user must use a device PIN, biometric or pattern lock.
6. The user must not jailbreak or root the device.
7. The user must report a lost device to IT within 24 hours.
8. The customer reimburses [SAR X/month] toward the user's mobile
   data plan if SalisAuto use exceeds [Y MB/month].
```

The reimbursement is the customer's commercial choice; the rest is non-negotiable for any BYOD scenario.

---

## 6. Conditional Access & Identity Integration

### 6.1 The identity layer

SalisAuto's primary identity integration is with Azure Active Directory (Azure AD / Entra ID), Google Workspace, or Okta. The MDM's conditional-access rules are the gate that lets a user reach SalisAuto:

```
User signs in to SalisAuto (PWA on tablet)
       ↓
SalisAuto redirects to Azure AD for authentication
       ↓
Azure AD checks: is this user known + is MFA satisfied?
       ↓
Azure AD checks Conditional Access policy: is this device compliant?
       ↓
Intune reports: yes, device is compliant (encrypted, locked,
patched, not jailbroken, on the SalisAuto app pack)
       ↓
Azure AD issues token  →  SalisAuto grants access
```

### 6.2 The compliance policy

A device is "compliant" if all of the following are true:
- Disk encryption enabled (BitLocker, FileVault, native Android encryption)
- Screen-lock enabled (PIN, biometric, pattern)
- OS version within supported window (Windows 11 23H2+; Android 13+; iOS 17+)
- No jailbreak / root detected
- MDM agent installed and reporting (last check-in within 7 days)
- Critical security updates applied within 60 days of release
- (Optional) Real-time threat detection (Defender for Endpoint, Lookout, Sophos Intercept X) green

A non-compliant device is blocked from signing in to SalisAuto. The user sees a guided remediation page ("your OS is out of date; please update before continuing").

### 6.3 Per-portal conditional access

Different SalisAuto portals can have different compliance thresholds:
- **Customer Portal** — no conditional access (any device, any browser)
- **Service Advisor Portal** — compliant device required, MFA required
- **Manager Dashboard** — compliant device required, MFA required, location KSA only
- **ZATCA Admin** — compliant device required, MFA required, location KSA only, named users only
- **Finance** — compliant device required, MFA required, location KSA only, named users only, named IP range only

The Customer IT lead configures these tiers in the MDM and Identity Provider; SalisAuto's identity integration honours them.

### 6.4 Just-in-Time access elevation

For privileged operations (financial export, GDPR data subject access response, user role changes), SalisAuto integrates with Azure AD Privileged Identity Management (PIM) so the action requires a just-in-time elevation that the requesting user must justify and a second admin must approve. Detailed in the security section.

---

## 7. Compliance Enforcement

### 7.1 The hierarchy of remediation

When a device drifts out of compliance:
1. **Warn** — the MDM displays a notification on the device (orange banner: "your OS is out of date")
2. **Restrict** — after 7 days non-compliance, the device cannot install new apps or change settings
3. **Block** — after 14 days non-compliance, the device cannot access SalisAuto (conditional access denies)
4. **Quarantine** — after 30 days non-compliance, the device is auto-retired in the MDM; the user must re-enrol

This is a balance between user-experience and risk: aggressive timelines for high-risk policies (jailbreak detection), gentle for low-risk (out-of-date OS).

### 7.2 Out-of-the-box policies

The SalisAuto-recommended baseline policies (importable into Intune, Jamf, Workspace ONE):

```
Device security:
- Disk encryption ENFORCED
- Screen-lock ENFORCED (PIN min 6, or biometric)
- Screen-lock auto after 5 min idle
- Jailbreak/root: BLOCK access
- USB/SD-card data exfiltration: BLOCKED
- Camera: ALLOWED (required for inspection)
- Microphone: ALLOWED (required for Salim AI)

OS hygiene:
- OS version: supported only (Win 11, iOS 17+, Android 13+)
- Critical updates: enforced within 30 days
- App auto-update: enabled

App compliance:
- Allow-list: SalisAuto + Authenticator + corporate productivity
- Deny-list: known data-exfiltration risks (Telegram, certain
  file-share apps depending on customer policy)

Network:
- WiFi-corporate auto-connect
- VPN: enforced when on guest WiFi
- Public WiFi auto-block (no Starbucks WiFi for managed tablets)

Backup:
- iCloud backup: BLOCKED for corporate iPads
- Google backup: BLOCKED for corporate Android (data only in SalisAuto)
```

### 7.3 Quarterly compliance reporting

The MDM produces a quarterly report consumed by the CISO and the SalisAuto customer-success engineer:
- Compliance % by device type
- Top non-compliance reasons
- Devices with > 7 days non-compliance
- Devices > 30 days no check-in (potentially lost)
- OS version distribution
- App version distribution

The customer-success engineer uses this to drive remediation; the CISO uses it for audit evidence.

---

## 8. Remote Wipe & Lost-Device Protocols

### 8.1 The wipe categories

Three categories of wipe:
- **Selective wipe** — removes only the SalisAuto data (PWA cache, configuration profiles, app pack, certificates). Personal data on the device is untouched. The default for BYOD devices and the first response for any lost corporate device.
- **Corporate wipe** — removes all data and resets the device to factory state. The device remains enrolled and can be redeployed. Used for end-of-life or role-change scenarios.
- **Full wipe** — factory reset, deregister from MDM, deregister from Apple/Samsung/Google. Used for asset disposal or definite loss.

### 8.2 The lost-device protocol

```
User reports loss to IT (within 24h per policy)
        ↓
IT marks device "lost" in MDM
        ↓
MDM triggers: location lookup, lost-mode (iOS/iPadOS), audible alarm
        ↓
IT decides: recoverable? wait 24h.  Not recoverable? selective wipe NOW.
        ↓
If wipe issued: confirmation logged in incident ticket
        ↓
After 7 days: full wipe issued (device may have been recovered offline)
        ↓
Asset register marked "lost"
        ↓
Replacement issued via zero-touch enrolment
        ↓
Incident closed; if data on device included PII, PDPL notification considered
```

### 8.3 The PDPL notification calculus

KSA's PDPL (effective 2023) requires notification to the Saudi Data and Artificial Intelligence Authority (SDAIA) within 72 hours of becoming aware of a personal-data breach that may risk affected individuals. A lost device is a *potential* breach. The DPO assesses:
- Was the device encrypted? (if yes, the risk is low because data is inaccessible)
- Was the device wiped before threat? (if yes, low)
- What data classes were on the device? (vehicle plate alone is low; phone + address is higher)
- Has the device been recovered? (if no, the breach assumption stands)

The lost-device protocol provides the DPO with the artifacts needed for the PDPL assessment.

---

## 9. Kiosk Mode & Single-App Lockdown

### 9.1 The kiosk-mode pattern

SalisAuto kiosks (lobby self check-in, queue display, signage) must boot directly into the SalisAuto PWA and accept no other interaction. The MDM enforces this:

**Android (Samsung Knox Manage / Intune for Android Enterprise)**:
- "Dedicated device" enrolment (replaces the standard launcher)
- Knox Configure or Intune kiosk profile pinned to Chrome with the SalisAuto URL
- All other apps hidden; settings inaccessible without admin PIN
- Auto-reboot at 04:00 daily to clear browser state
- Watchdog: if the PWA crashes, the launcher relaunches it after 5 seconds

**iOS (Apple Configurator / Jamf Pro)**:
- "Supervised mode" enrolment via Apple Business Manager
- Single App Mode (`SingleAppMode` configuration profile)
- The single app is Safari pointed at the SalisAuto Kiosk PWA
- Guided Access for unsupervised kiosks
- Home button disabled, Control Center disabled

**Windows IoT (Intune)**:
- "Kiosk" assigned-access mode
- Edge in kiosk-mode launching the SalisAuto URL
- Hardware shortcuts blocked (Win+R, Ctrl+Alt+Del restricted)
- Auto-restart nightly

### 9.2 Maintenance access

Kiosks need occasional human maintenance (cleaning, paper-roll change, restart). The MDM allows an admin to:
- Push a temporary admin shell (5-minute window) by approving a request
- Remote-restart the device
- Push a different URL temporarily (e.g., a maintenance "out of service" page during cleaning)

The admin actions are logged for audit.

### 9.3 Connectivity loss

If the kiosk loses connectivity:
- Cached PWA loads from Service Worker
- Offline messages stored locally
- On reconnect, queued actions sync up
- After 30 minutes offline, a "Reconnecting…" overlay appears

The Service Worker caching is documented in the platform's PWA architecture (`_TOPIC_FULL/06_architecture.md`).

---

## 10. Telemetry & Reporting

### 10.1 The telemetry stack

The MDM is the canonical source of device telemetry:
- Asset inventory (model, serial, OS, last-check-in)
- Compliance state
- App inventory
- Network and storage health
- Battery health (for mobile devices — predictive replacement)
- Security events (jailbreak detection, malware scanner findings)

This telemetry feeds:
- The customer's CMDB (ITSM tool — ServiceNow, Jira Service Management, Zendesk)
- The customer's SIEM (Splunk, Sentinel, Sumo Logic)
- SalisAuto's customer-success dashboard (via approved customer-data sharing)
- The compliance archive

### 10.2 The reporting cadence

| Report | Cadence | Audience |
|--------|---------|---------|
| Real-time compliance | Continuous | CISO dashboard |
| Daily incident summary | Daily 08:00 | IT lead |
| Weekly fleet health | Monday 09:00 | IT lead + CSM |
| Monthly executive summary | First Monday | CFO + CISO + COO |
| Quarterly compliance attestation | Quarter-end | CISO + Audit |
| Annual ISO 27001 evidence pack | December | Audit |

### 10.3 The SalisAuto Customer Success view

With customer consent, SalisAuto's Customer Success Manager (CSM) sees a subset of the MDM telemetry:
- Number of devices enrolled vs licensed
- App version compliance (which devices are running the latest PWA build)
- Adoption metrics (active users per device, sessions per day)
- Hardware refresh runway (devices > 3 years old)

This drives proactive support: the CSM notices that a customer's fleet is running an old PWA build and proactively investigates (often a Service Worker update issue).

---

## 11. Use Cases

### 11.1 Use Case — Zero-touch deployment of 25 tablets

A new Toyota service centre in Riyadh orders 25 Samsung Galaxy Tab Active5 tablets via Samsung Saudi. The customer's IT team has pre-configured Samsung Knox Mobile Enrolment (KME) with the customer's Intune tenancy. The tablets ship from Samsung Saudi's warehouse, arrive at the dealership, and the dealership manager hands each tablet to a technician. The technician powers on, signs in with their Azure AD credentials, and within 3 minutes the tablet has the SalisAuto PWA, the WiFi profile, the screen-lock policy and the inspection-specific kiosk profile applied. No IT-team touch required.

### 11.2 Use Case — Lost iPad recovered after wipe

A manager's iPad is stolen from his car at a coffee shop on a Friday night. He reports it Saturday morning. IT confirms the device was encrypted and selective-wipe was issued within 15 minutes of the report. On Monday, police recover the iPad from a thief — the device is in lost-mode, the SalisAuto data is wiped. The DPO concludes no PDPL notification is required (encrypted + wiped). The manager is issued a replacement iPad enrolled the same morning.

### 11.3 Use Case — BYOD for manager smartphones

An OEM dealership rolls out the manager dashboard PWA to managers' personal smartphones. The customer's policy is MAM-without-MDM: the SalisAuto PWA on the phone is wrapped in an Intune App Protection Policy. Managers cannot copy SalisAuto data, screenshot SalisAuto screens, or backup the SalisAuto cache to iCloud. The managers' personal photos, contacts and apps are untouched. Six months later, a manager leaves the company — IT triggers a selective wipe and the SalisAuto data is removed from his personal phone without affecting his personal data.

### 11.4 Use Case — Compliance enforcement blocks an outdated tablet

A technician's tablet has not been updated in 6 months (the tablet sat in a drawer while the technician was on extended leave). On his return, the technician tries to sign in to SalisAuto — Conditional Access blocks him. He sees a guided page directing him to plug the tablet into power and accept the queued updates. After 20 minutes the OS and apps update; the device returns to compliance; he signs in successfully. No IT intervention required.

### 11.5 Use Case — Kiosk locked into the SalisAuto check-in PWA

A flagship dealership deploys 4 Elo I-Series 22" kiosks in the lobby. Each kiosk is enrolled in Intune as a Windows IoT kiosk device with assigned-access mode launching Edge into the SalisAuto Kiosk PWA. The kiosks reboot nightly at 04:00. A customer's child manages to find the Windows hotkey to launch Task Manager — but Intune has blocked the Ctrl+Alt+Del shortcut and the kiosk remains locked. The kiosk operates uninterrupted for 60 days; the only IT touch is the weekly paper-roll change.

---

## 12. Related Topics

- `00_theme_overview.md` — hardware playbook framing
- `01_workstation_specifications.md` — devices managed by MDM
- `02_network_connectivity.md` — network MDM uses for enrolment
- `04_ksa_hardware_vendor_recommendations.md` — KSA-channel enrolment readiness
- `_TOPIC_FULL/22_emerging_technologies.md` — kiosk and signage hardware management
- `_TOPIC_FULL/11_security_and_compliance.md` — PCI, PDPL, SAMA, ISO 27001
- `_ORGANIZED/security_compliance/` — security baseline
- Theme 11 — Audit & Compliance — MDM evidence
- Theme 12 — DR/BCP — lost-device recovery

---

## 13. Sources

- Microsoft Intune product documentation (Microsoft, 2025)
- Jamf Pro Administrator Guide (Jamf, 2025)
- Omnissa Workspace ONE UEM admin guide (Omnissa, 2025)
- Samsung Knox Manage product brief (Samsung Electronics, 2025)
- Google Endpoint Management documentation (Google, 2025)
- Cisco Meraki Systems Manager documentation (Cisco, 2025)
- Apple Business Manager user guide (Apple Inc., 2025)
- Samsung Knox Mobile Enrolment (KME) documentation (Samsung, 2025)
- Android Zero-Touch Enrolment guide (Google, 2024)
- Microsoft Autopilot deployment guide (Microsoft, 2024)
- KSA Personal Data Protection Law (PDPL), Royal Decree M/19 (2021, effective 2023)
- NIST SP 800-124 Rev 2 — Guidelines for Managing the Security of Mobile Devices (NIST, 2023)
- PCI DSS v4.0 mobile device controls (PCI SSC, 2022)
- CSA Cloud Controls Matrix v4 — mobile (CSA, 2023)

---

## 14. Audiences

- **Customer CISO** — primary owner of MDM strategy
- **Customer IT Lead** — operational management
- **Customer DPO** — PDPL compliance via MDM
- **SalisAuto Implementation Engineer** — coordinates platform-specific config
- **Customer Procurement** — purchase via zero-touch-eligible channel
- **End Users (Technicians, Advisors, Managers)** — sign BYOD policy, comply with controls
- **Auditor** — quarterly compliance attestation evidence
- **CSM (SalisAuto)** — proactive support via shared telemetry
