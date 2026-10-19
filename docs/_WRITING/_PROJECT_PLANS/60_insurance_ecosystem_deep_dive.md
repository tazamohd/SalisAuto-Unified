# 60 — Insurance Ecosystem Deep Dive

## 1. Purpose

The insurance market is a substantial part of garage revenue in KSA — claims-driven repairs, panel-garage arrangements, direct-billing. This plan defines our distinct value proposition into and across that ecosystem.

## 2. Saudi insurance landscape (orientation)

- Saudi auto insurance market sized in single-digit SAR billions in gross written premium
- Many panel-garage arrangements between insurers and approved repairers
- Comprehensive vs third-party-only coverage
- Tameeni and similar aggregators drive distribution
- Major insurers: Tawuniya, Bupa Arabia (not auto), Walaa, Salama, AIG-aligned, others
- Regulator: Insurance Authority

## 3. SLIS-GMS positioning

- Not an insurance provider; a workflow connector between insurers and their panel garages
- Help garages serve insurance-claim repairs faster and more cleanly
- Help insurers reduce friction and standardize evidence
- Help end customers track their claim repair

## 4. Workflow connections

### 4.1 Claim intake at the garage
- Capture insurance reference at vehicle check-in
- Identify panel arrangement
- Pre-populate insurer-required photo and dossier fields

### 4.2 Estimate to insurer
- Structured estimate per insurer template
- Photo evidence attached
- Direct-billing flag toggled if applicable

### 4.3 Approval workflow
- Insurer adjuster reviews via portal or API
- Approval / counter / decline
- Garage proceeds or revises

### 4.4 Repair completion
- Final photos
- Invoice generated
- Direct-billing settlement OR customer billed + reimbursement path

### 4.5 Settlement and reconciliation
- Payments matched to claims
- Outstanding receivables visible
- Disputes flagged

## 5. Integration strategy

### Phase 1 (Y2)
- Build standardized insurer-claim object model
- Manual upload portal for adjusters (no API yet)
- Photo and document handling
- 1 insurer pilot

### Phase 2 (Y2 H2)
- API integration with 1-2 priority insurers
- Direct-billing workflow live
- Claim status sync

### Phase 3 (Y3)
- 3-5 insurers integrated
- Customer-facing claim status in customer portal
- Analytics for insurer panel managers

## 6. Standardization opportunities

- Claim dossier format
- Photo metadata (angle, mileage, plate)
- Estimate line-item taxonomy
- Approval status taxonomy
- Settlement reconciliation rules

## 7. Pricing and economics

- Module add-on for Pro+ tiers
- Possible insurer-side fees for portal access
- Possible commission / rebate from insurer for SLIS-GMS-routed volume
- Faster settlements reduce DSO for garages — a sales lever

## 8. Partner strategy

- Cultivate insurance partner managers
- Position as enabler, not threat
- Avoid arrangements that prefer one insurer over others to our customers
- Co-marketing where mutually beneficial

## 9. Public-customer-facing value

- "Track your claim repair" in customer portal
- Transparency reduces customer-insurer-garage friction
- Trust and retention upside

## 10. Compliance

- PDPL on personal data
- Insurance Authority regulations
- Sectoral data-sharing agreements where applicable
- Customer consent for any insurer data shared via our system

## 11. Risks

- Insurer integration commercial complexity
- Insurer API instability
- Customer perceptions of data sharing
- Insurer concentration risk (we don't want to depend on one)
- Regulator changes to claim processes

## 12. Tameeni and aggregators

- Aggregators are distribution layers, not workflow systems
- We can interoperate where useful
- Avoid duplicating their role

## 13. Saudi-specific considerations

- Cash-claim culture exists alongside direct-billing
- Photo evidence is highly valued
- Mobile-first claim experience expected
- Local language and register matter to adjusters

## 14. Customer education

- Owner-facing guide: "Working with insurance claims in SLIS-GMS"
- Service-advisor playbook
- Customer-facing claim status explainer

## 15. KPIs

| KPI | Target |
|---|---|
| Insurer integrations live | 3 by EOY3 |
| Insurance-claim job cards processed | >= 25,000 by EOY3 |
| Median time to insurer approval | < 24 h |
| Median time to settlement | < 30 days |
| Claim dispute rate | < 5% |
| Customer NPS lift on claim flow | >= +10 pts |
| Insurer NPS (partner survey) | > 4 / 5 |
