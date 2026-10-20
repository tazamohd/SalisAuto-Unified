# 90 — Customer Onboarding Playbook by Persona

## 1. Purpose

Plan 14 §5 set the universal onboarding playbook. This plan adds persona-specific paths so a 3-bay independent and a 12-branch chain don't get the same script.

## 2. Five persona-onboarding paths

| Path | Persona | Timeline | Cadence |
|---|---|---|---|
| **A — Single-Bay Independent** | Abu Khalid (small owner) | 7 days | High-touch WhatsApp |
| **B — Multi-Bay Independent** | Abu Khalid (10-bay) | 14 days | Onboarding call + weekly |
| **C — Multi-Branch Chain** | Mohammed (chain owner) | 90 days | Plan 35 (steering committee) |
| **D — Fleet / Corporate** | Khaled (fleet manager) | 60 days | Enterprise SE-supported |
| **E — Insurance Partner-Linked** | Nora (adjuster) | 30 days | Plan 60 workflow |

## 3. Path A — Single-Bay Independent (Starter tier)

### 3.1 Day 0
- Welcome email + WhatsApp template (emails/customer_welcome.md)
- Self-serve setup wizard
- Optional 20-min onboarding call

### 3.2 Day 1–3
- Daily WhatsApp check-in
- Tenant: branding + first customers + first vehicles
- First job card walkthrough

### 3.3 Day 4–7
- First ZATCA invoice issued
- Customer-portal QR poster generated + printed
- Activation criteria met

### 3.4 Day 8–30
- Weekly WhatsApp pulse
- Day 30 review (15 min) — health, NPS pulse

**Owner of path:** Shared CSM pool (1:200 ratio).

---

## 4. Path B — Multi-Bay Independent (Growth / Pro tier)

### 4.1 Day 0
- Welcome email + WhatsApp + onboarding call scheduled

### 4.2 Day 1
- 60-min onboarding call
- Tenant fully configured
- Users invited (manager, accountant, technicians)
- First job card created with the team
- First customer + vehicle imported

### 4.3 Day 2–7
- Daily WhatsApp pulse
- First technician PWA installations
- First parts inventory setup
- First ZATCA invoice + customer portal flow

### 4.4 Week 2
- 30-min check-in
- Multi-role permissions tightened
- Reporting walkthrough

### 4.5 Day 30
- 60-min review meeting
- Activation review
- Renewal-likelihood scoring
- Expansion conversation (if appropriate)

### 4.6 Day 60 + 90
- Monthly check-in
- First QBR setup at Day 90

**Owner of path:** Named CSM (1:100 ratio).

---

## 5. Path C — Multi-Branch Chain (Chain tier)

### 5.1 Per plan 35 — Multi-Branch / Enterprise Onboarding

5-phase 90-day rollout:

- **Phase 0 (Week 0)** — Discovery & contracting, steering committee chartered
- **Phase 1 (Weeks 1–3)** — Pilot branch
- **Phase 2 (Weeks 4–10)** — Wave rollout
- **Phase 3 (Weeks 11–13)** — Stabilization
- **Phase 4 (Months 4–6)** — Optimization & QBR
- **Phase 5 (Month 7+)** — Steady state

### 5.2 Stakeholders
- Executive sponsor (COO / CFO)
- Project owner (Ops Manager)
- Branch managers
- Head-office accountant
- IT (if internal)

### 5.3 Special tasks
- HQ → branch hierarchy setup
- SSO integration (Pro/Chain)
- Accounting export to head-office system
- Multi-branch reporting customization
- Brand standards across branches

**Owner of path:** Named CSM + Customer Success Lead.

---

## 6. Path D — Fleet / Corporate

### 6.1 Day 0–30
- Procurement / contract finalisation (per plan 36)
- Security questionnaire response
- DPA + MSA + SLA signed
- Implementation kickoff

### 6.2 Day 31–45
- Tenant + integrations configured
- Vehicle master imported from fleet system
- Driver / vehicle assignments mapped
- Fleet-specific reporting customized
- Test invoicing

### 6.3 Day 46–60
- Soft go-live
- Daily exec sponsor check-in
- Issue burn-down
- Steady-state targets agreed

**Owner of path:** Solutions engineer + named CSM.

---

## 7. Path E — Insurance Partner-Linked

### 7.1 Day 0
- Customer comes via insurer panel arrangement
- Identifier captured in our tenant
- Insurance integration kickstarted (plan 60)

### 7.2 Day 1–14
- Standard Growth/Pro onboarding
- Insurance-claim workflow training
- Photo / dossier standards trained
- First insurance-claim invoice end-to-end

### 7.3 Day 15–30
- Direct-billing setup with insurer
- Adjuster portal access configured
- First settlement test
- QBR cadence agreed

**Owner of path:** CSM + Insurance ecosystem lead.

---

## 8. Activation criteria per path

| Path | Activation criteria |
|---|---|
| A | 5 job cards, 1 invoice, 1 customer portal view |
| B | 10 job cards, 5 invoices, 2 users, 1 customer portal view |
| C | All branches with >= 5 job cards, multi-branch consolidation viewed once, 1 chain-wide invoice |
| D | Vehicle master imported, 10 fleet invoices issued, exec sponsor reviewed reporting |
| E | First insurance-claim invoice approved + settled |

## 9. Path branching at intake

- Inbound sign-up → categorize by ICP fit
- Demo discovery → confirm path
- Pilot signup → reconfirm path
- Day-0 welcome routes by path

## 10. Tooling

- CRM custom field: onboarding_path
- CSM dashboard filtered by path
- Path-specific email/WhatsApp templates
- Activation tracking per path

## 11. Anti-patterns

- Treating a chain as a single tenant onboarding
- Treating a single-bay as enterprise (over-burdening with calls)
- Skipping the activation criteria check
- Not assigning a named CSM on Growth/Pro

## 12. KPIs

| KPI | Target |
|---|---|
| Time-to-activation (Path A) | < 7 days |
| Time-to-activation (Path B) | < 14 days |
| Time-to-activation (Path C, all branches) | < 90 days |
| Time-to-activation (Path D) | < 60 days |
| Time-to-activation (Path E) | < 30 days |
| Activation rate by day-30 (each path) | > 80% |
| Onboarding NPS | > 4.5/5 |
| Sales-CS handoff completeness | >= 95% |
| CSM workload balance | within +/- 15% across paths |
