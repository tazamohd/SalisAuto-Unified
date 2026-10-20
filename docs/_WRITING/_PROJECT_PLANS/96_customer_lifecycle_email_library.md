# 96 — Customer Lifecycle Email Library (Operational)

## 1. Purpose

A canonical operational library of every customer-lifecycle email + WhatsApp + SMS template, indexed by stage and trigger. The 5 templates in `templates/emails/` are starters; this plan documents the full library.

## 2. Principles

1. Arabic primary; English fallback.
2. Plain language, mid-formal register.
3. One clear action per message.
4. Personalization tokens validated for both scripts.
5. Subject lines tested for open rate; messaging refined.

## 3. Stage index

### 3.1 Pre-sales (handled by Marketing, not in this library)
- Sequence per plan 06; out-of-scope here.

### 3.2 Pilot stage

- **PILOT_001 — Pilot welcome** (within 1 h of pilot signup)
- **PILOT_002 — Onboarding call confirmation** (after scheduling)
- **PILOT_003 — Day-1 check-in** (24 h after kickoff)
- **PILOT_004 — Day-7 mid-pilot** (templates/emails/pilot_day14_checkin.md draft — Day 7 version)
- **PILOT_005 — Day-14 mid-pilot** (operational template)
- **PILOT_006 — Day-21 pre-decision** (set expectations on day 30)
- **PILOT_007 — Day-28 decision conversation** (book the call)
- **PILOT_008 — Day-30 decision follow-up** (if pilot succeeds)
- **PILOT_009 — Day-30 thank-you** (if pilot doesn't proceed)
- **PILOT_010 — Pilot extension offer** (rare; per plan 07 §7)

### 3.3 Paid-customer onboarding

- **ONBOARD_001 — Welcome paid customer** (templates/emails/customer_welcome.md — canonical)
- **ONBOARD_002 — Onboarding call confirmation**
- **ONBOARD_003 — Day-1 after kickoff** (recap + next steps)
- **ONBOARD_004 — Daily WhatsApp pulse Day 2–7**
- **ONBOARD_005 — Week-2 check-in**
- **ONBOARD_006 — Activation criteria reminder** (if not met by Day 14)
- **ONBOARD_007 — Day-30 review confirmation**
- **ONBOARD_008 — Day-30 review follow-up + thank-you**
- **ONBOARD_009 — Day-30 escalation** (if activation slipping)

### 3.4 Steady-state engagement

- **ENGAGE_001 — Monthly product update**
- **ENGAGE_002 — Quarterly newsletter**
- **ENGAGE_003 — Customer-Hero recognition**
- **ENGAGE_004 — Feature-spotlight (Arabic)**
- **ENGAGE_005 — Webinar invitation**
- **ENGAGE_006 — Educational ZATCA content**
- **ENGAGE_007 — Industry-event invite (Owner Roundtable)**
- **ENGAGE_008 — Customer-Academy course invitation**

### 3.5 Health interventions

- **HEALTH_001 — Yellow signal CSM outreach**
- **HEALTH_002 — Red signal Founder note**
- **HEALTH_003 — Sustained inactivity check-in**
- **HEALTH_004 — Sustained ticket-density apology + path forward**
- **HEALTH_005 — NPS detractor follow-up**
- **HEALTH_006 — NPS passive nudge**
- **HEALTH_007 — Champion-turnover discovery**

### 3.6 Renewal motion

- **RENEW_001 — T-90 with usage report** (templates/emails/renewal_t90.md — canonical)
- **RENEW_002 — T-60 contract proposal**
- **RENEW_003 — T-30 payment-method confirmation**
- **RENEW_004 — T-7 final confirmation**
- **RENEW_005 — Day-0 thank-you**
- **RENEW_006 — Renewal-quote escalation** (after silence)

### 3.7 Expansion motion

- **EXPAND_001 — Tier-upgrade signal**
- **EXPAND_002 — Multi-branch upgrade conversation**
- **EXPAND_003 — Module add-on offer**
- **EXPAND_004 — Annual-prepay conversion**
- **EXPAND_005 — Multi-year discount offer**

### 3.8 QBR cadence

- **QBR_001 — QBR invitation** (templates/emails/quarterly_business_review_invite.md — canonical)
- **QBR_002 — QBR agenda + materials**
- **QBR_003 — QBR follow-up summary**

### 3.9 Cancellation & win-back

- **CANCEL_001 — Cancellation acknowledgement**
- **CANCEL_002 — Cancellation call scheduled**
- **CANCEL_003 — Cancellation confirmation + data export**
- **CANCEL_004 — Last day**
- **WINBACK_001 — Day-30 post-cancellation** (templates/emails/winback_30day.md — canonical)
- **WINBACK_002 — Day-60 what's-new**
- **WINBACK_003 — Day-90 Founder note**
- **WINBACK_004 — Day-180 bigger update with offer**

### 3.10 Compliance & operational

- **COMPLY_001 — ZATCA cert renewal alert (T-30 / T-7 / T-1)**
- **COMPLY_002 — Failed-clearance batch summary**
- **COMPLY_003 — Phase-3 readiness notice**
- **COMPLY_004 — PDPL subject request acknowledged**
- **COMPLY_005 — VAT-period reminder**

### 3.11 Incident & outage

- **INCIDENT_001 — Sev-1 holding statement**
- **INCIDENT_002 — Sev-1 status update (every 30 min)**
- **INCIDENT_003 — Sev-1 resolution**
- **INCIDENT_004 — Sev-1 postmortem summary**
- **INCIDENT_005 — Sev-2 acknowledgement + ETA**

### 3.12 Payment & billing

- **BILL_001 — Card-expiry reminder**
- **BILL_002 — Failed-payment 1st attempt**
- **BILL_003 — Failed-payment 2nd attempt**
- **BILL_004 — Failed-payment 3rd attempt + tenant suspension warning**
- **BILL_005 — Tenant suspended**
- **BILL_006 — Tenant reinstated**

### 3.13 Account changes

- **ACCT_001 — User added**
- **ACCT_002 — User removed**
- **ACCT_003 — Role changed**
- **ACCT_004 — Branch added**
- **ACCT_005 — Tenant ownership transfer**

### 3.14 Marketing referrals & advocacy

- **REFER_001 — Referral program intro**
- **REFER_002 — Referral status update**
- **REFER_003 — Referral-credit confirmation**
- **ADVOCATE_001 — Case-study invitation**
- **ADVOCATE_002 — Video testimonial invitation**
- **ADVOCATE_003 — CAB membership invitation**

## 4. Format standards

Per template:
- Arabic version (primary)
- English version (fallback)
- WhatsApp variant (under 160 chars Arabic where possible)
- SMS variant (where applicable)
- Subject lines (Arabic + English)
- Personalization tokens documented
- Variable list (tenant name, CSM name, dates, amounts)
- Owner (CS / Marketing / Operations)
- Trigger condition (when sent)
- Channel (email / WhatsApp / SMS / in-app)
- Cadence (one-time / drip / on-trigger)

## 5. Maintenance

- Quarterly review of top-20 by volume
- A/B subject lines on top-5 by volume
- Localization sign-off per release (plan 56)
- Sunset templates with < 50 sends/quarter

## 6. Storage

- Templates managed in marketing-automation tool (per plan 64)
- Versioned with date stamps
- Approved-only library (no rogue templates)
- Source-of-truth replicated to source folder for offline reference

## 7. KPIs

| KPI | Target |
|---|---|
| Open rate (transactional) | > 60% |
| Open rate (engagement) | > 35% |
| Click-through (action-oriented) | > 12% |
| Localization-defect rate | < 3 / quarter |
| WhatsApp deliverability | > 98% |
| Personalization-token errors | 0 |
| Customer complaints about communication | < 5 / quarter |
| Library coverage (lifecycle stages with template) | 100% |
