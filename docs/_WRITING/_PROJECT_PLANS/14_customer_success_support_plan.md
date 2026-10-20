# 14 — Customer Success & Support Plan

## 1. Customer Success philosophy

Customer Success owns the moment of "we paid you, did it work?" Support owns "something is broken, fix it." They are different muscles with overlapping skin, and they share data but not metrics.

CS measures activation, retention, expansion. Support measures responsiveness, resolution, and quality.

## 2. Customer journey

```
Pilot signup
  -> Day 0:  welcome email + WhatsApp
  -> Day 1:  onboarding call (tenant created, branding, first job card)
  -> Day 2-7: daily WhatsApp pulse
  -> Week 2: first weekly check-in
  -> Day 30: activation review + month-1 NPS
  -> Day 60: usage review + expansion conversation if appropriate
  -> Day 90: quarterly business review (Pro tier and above)
  -> Renewal: T-90, T-60, T-30, T-7 alerts
```

## 3. Activation definition (repeat from plan 05)

Customer is activated only after all of:
- >= 5 job cards created
- >= 1 invoice issued through ZATCA
- >= 1 user other than owner active
- >= 1 customer portal view from an end customer

Anyone not activated by day 21 gets escalated to a CSM concierge intervention.

## 4. Tiered service model

| Tier | CSM access | Onboarding | Reviews |
|---|---|---|---|
| Starter | Shared CSM pool, email | Standard 30-min onboarding call | None |
| Growth | Shared CSM pool, WhatsApp | 60-min onboarding, week-1 check-in | Quarterly health check |
| Pro | Named CSM | Full onboarding plan, 30/60/90 reviews | Monthly check-in + QBR |
| Chain | Named CSM + manager | Multi-branch rollout playbook | Monthly check-in + QBR + on-site Y1 |
| Enterprise | Named CSM + dedicated SE | Bespoke onboarding | Monthly + QBR + executive sponsor |

## 5. Onboarding playbook

### 5.1 Pre-call (within 24 h of paid signup)
- Welcome email (Arabic primary)
- WhatsApp message from CSM
- Calendar link for 30/60 min onboarding call

### 5.2 Onboarding call
- Confirm primary use cases (3 questions)
- Walk through tenant setup: branding, users, roles
- Create first 3 customers and vehicles
- Create first job card end-to-end
- Issue first invoice (sandbox)
- Set first appointment
- Set communication channel for next 14 days

### 5.3 First 14 days
- Daily WhatsApp check-ins from CSM
- Push owner to invite at least 1 other user (manager / accountant)
- Push owner to issue a real invoice in week 2
- Capture friction events for product team

### 5.4 30-day review
- Activation review
- Renewal-likelihood scoring
- Expansion opportunity flagged if Growth+
- Open-text feedback captured

## 6. Support model

### 6.1 Channels
- In-app chat (primary)
- Email (secondary)
- WhatsApp Business (Saudi-prevalent)
- Phone fallback (Pro+ tier, scheduled)
- Public help center (self-serve)

### 6.2 SLA per tier

| Tier | First response | Resolution target |
|---|---|---|
| Starter | < 8 business hours | 5 business days |
| Growth | < 4 business hours | 3 business days |
| Pro | < 2 business hours | 1 business day |
| Chain | < 1 hour | within agreement |
| Enterprise | < 30 min for Sev-1 | within agreement |

### 6.3 Triage
- Tier-1: support agent — billing, basic config, how-to
- Tier-2: CSM — workflow questions, advanced config
- Tier-3: Engineering — bugs, data issues, infra
- Tier-4: Tech Lead — critical / Sev-1

### 6.4 Severity definitions
- **Sev-1.** Tenant can't operate, billing failing, ZATCA broken, data leak.
- **Sev-2.** Major workflow broken, workaround exists.
- **Sev-3.** Minor issue or feature ambiguity.
- **Sev-4.** Cosmetic / nice-to-have.

## 7. Self-serve content

- Arabic-first help center
- 30+ short tutorial videos (under 2 min each)
- 10+ written walkthroughs of the most common workflows
- Visual ZATCA setup guide
- Troubleshooting flowcharts
- Owner playbook PDF (downloadable)

## 8. Customer health

### 8.1 Health score (0-100)
- Activation status (0-30)
- Recent usage trend (0-25)
- Support ticket density / sentiment (0-20)
- NPS / qualitative pulse (0-15)
- Billing health (0-10)

### 8.2 Health bands
- Green (>= 70): expand
- Yellow (40-69): nurture
- Red (< 40): rescue / risk

### 8.3 Operating rhythm
- CSMs review their Yellow accounts weekly
- Red accounts get a rescue plan and a 14-day timeline
- Monthly portfolio review with Head of CS

## 9. Renewal motion

- T-90: outreach with usage report; lock in any expansion discussion
- T-60: proposed renewal contract; first negotiation if any
- T-30: confirm payment method; resolve open tickets
- T-7: confirm renewal; send invoice
- Day 0: renewal active; thank-you note

## 10. Expansion motion

Signals that surface expansion:
- Hitting tier limits (users, branches, invoices)
- Engaging new modules
- Multi-branch demand
- API usage

Expansion plays:
- Tier upgrade
- Add branches
- Add seats / roles
- Add modules (parts marketplace, insurance integration)

## 11. Voice of customer

- Every ticket gets a tag from the taxonomy
- Weekly summary to Product
- Monthly themes review with Founder
- Customer Advisory Board (CAB): 6 design partners + 4 power users; meets quarterly Y2+

## 12. Training programs

- "SLIS-GMS Owner Certification" — 90-min online program
- "SLIS-GMS Accountant Certification" — 2-hour deep dive on ZATCA + reconciliation
- "SLIS-GMS Service Advisor Certification" — 60-min role-specific
- Reissued on every major release

## 13. CS / Support KPIs

| KPI | Target |
|---|---|
| Time-to-activation | < 14 days |
| Activation rate by day 30 | > 80% |
| Logo retention | > 90% |
| Net revenue retention | > 100% Y2+ |
| CSAT (per ticket) | > 4.5 / 5 |
| NPS (quarterly) | > 40 by Y2 |
| First-contact resolution | > 60% |
| Tier-1 SLA hit rate | > 95% |
| Sev-1 acknowledgement | < 15 min |
| Knowledge-base self-serve deflection | > 30% by Y2 |

## 14. Escalation matrix

- Sev-1 -> CSM, Tech Lead, Founder notified within 15 min
- VIP customer (chain, enterprise) issue -> Head of CS + Founder notified
- Press / regulator / lawyer mention -> Founder + Legal notified immediately
- Tier-1 cannot resolve within SLA -> auto-escalate to tier-2
