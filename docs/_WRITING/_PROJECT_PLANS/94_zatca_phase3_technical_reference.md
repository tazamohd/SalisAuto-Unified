# 94 — ZATCA Phase-3 Technical Reference

## 1. Purpose

A living technical specification for SalisAuto's Phase-3 readiness — what we anticipate, what we are pre-building, and what triggers the engineering surge. Companion to plan 13 (Security & Compliance) and plan 03 (Architecture).

## 2. What Phase-3 likely brings (anticipatory)

Based on regulator signals, peer markets, and the Phase-1 → Phase-2 trajectory, we are designing for:

- **Sector-specific schemas.** Specialized invoice formats for healthcare, hospitality, fuel retail, and possibly automotive aftermarket.
- **Cross-border reporting.** GCC-wide harmonization possibly emerging from current ZATCA / UAE-FTA / Bahrain-NBR conversations.
- **Tighter clearance SLAs.** Real-time clearance for B2C, not just B2B.
- **Enhanced QR payload.** Additional fields in TLV.
- **Stricter cert lifecycles.** Shorter validity, more frequent rotation.
- **Audit-trail depth.** Customer-side audit-log conformance.
- **Stamping for credit / debit notes.** Same rigour as primary invoices.
- **Buyer-side validation.** B2B buyer may reject invoices that don't validate against schema.

These are anticipations only — we adapt as the published spec lands.

## 3. Architecture readiness

### 3.1 Modular signer (plan 03 §6)
- Signer service is a dedicated microservice
- Adapter pattern: a `ZATCAPhase2Adapter` is the current implementation
- A `ZATCAPhase3Adapter` slot is scaffolded; not yet implemented
- The dispatch layer routes invoices through the active adapter per tenant config

### 3.2 Configurable schema
- UBL XML generation parametrized
- Field-by-field schema rules in declarative config
- New required fields ship as config + adapter update, not core refactor

### 3.3 Tenant-side migration
- Per-tenant feature flag for Phase-3 mode
- Pilot tenants can opt in before mandatory cutover
- Reporting clearly distinguishes Phase-2 vs Phase-3 invoices

### 3.4 Backwards compatibility
- Phase-2 invoice retention preserved (10-year archive)
- Phase-3 alongside Phase-2 during cutover
- No data loss in either direction

## 4. Test infrastructure

### 4.1 Conformance suite
- Schema validation against published XSDs
- QR-TLV validation
- Signature verification
- Clearance-mock for offline testing
- Golden-file regression set

### 4.2 Sandbox parity
- ZATCA sandbox usage automated nightly
- Errors triaged within 24 h
- Sandbox + production environment flag at tenant level

### 4.3 Customer dry-run mode
- Tenants can submit-but-not-issue Phase-3 invoices for review
- Internal validation runs the full conformance suite
- Owner / accountant reviews before live cutover

## 5. Operational readiness

### 5.1 Cert lifecycle
- Renewal alerts at T-30 / T-7 / T-1
- Auto-rotation candidate for Phase-3 (if regulator allows)
- KMS-backed storage with quarterly cert rotation rehearsals

### 5.2 Failure handling
- Queue + retry with exponential backoff
- Customer-facing transparency on queued vs cleared
- Daily reconciliation report
- Manual override workflow with mandatory justification + audit log

### 5.3 Monitoring
- Phase-3 clearance success-rate dashboard
- Sub-200 ms p95 sign+QR target
- Sev-1 alarm at < 99% for > 15 minutes

## 6. Compliance evidence

- Signed XML retained 10 years
- Audit log of every clearance attempt (immutable, hash-chained)
- Annual compliance attestation by external advisor
- Customer-side audit log retained per tenant configuration

## 7. Customer communication

### 7.1 Pre-announcement (regulator publishes Phase-3 spec)
- Internal Slack post within 4 h
- Customer email + webinar within 14 days
- Educational Arabic content published
- Sales / CS enablement updated

### 7.2 Pre-cutover (T-60 to T-cutover)
- Customer email weekly
- Tenant-by-tenant migration scheduling
- Pilot program for 25 design-partner-style tenants
- Founder webinar (Arabic) twice per month

### 7.3 Cutover day
- Phase-3 mode enabled per tenant cohort
- Dry-run hours offered
- On-call surge for 72 h

### 7.4 Post-cutover
- 30 / 60 / 90-day reviews
- Lessons documented
- Public Arabic case studies (consenting customers)

## 8. Commercial positioning

- Phase-3 readiness is a competitive moat (plan 70)
- "Phase-3 ready" badge on tenant dashboard
- Marketing campaign: "Phase-3 ready before mandatory" (plan 06)
- Price-tier opportunity: dedicated SLA tier for Phase-3 customers

## 9. Risk register additions (plan 11)

- Phase-3 schema late or ambiguous → engineering surge
- Sub-sector spec different from anticipated → adapter rework
- Cert lifecycle change too aggressive → ops impact
- Customer-side validation rejects valid invoices → debugging surge

## 10. Engineering checklist (per release)

- [ ] Schema validation against latest published XSD
- [ ] QR-TLV decoded and re-encoded round-trip
- [ ] Signature verifies independently
- [ ] Cert chain validates
- [ ] Performance regression < 10% on p95 sign+QR latency
- [ ] Conformance suite green
- [ ] Documentation updated
- [ ] Customer-facing release note (Arabic + English)

## 11. Cross-border consideration

If Phase-3 ushers in GCC harmonization:
- UAE FTA adapter (plan 41) reuses the same modular framework
- Bahrain NBR adapter (plan 42) follows
- Single signer with country-config dispatch

## 12. Regulator engagement (plan 28)

- ZATCA developer-program contact maintained
- Sandbox feedback submitted formally
- Public consultation responses authored
- Coalition (plan 79) joint positions

## 13. KPIs

| KPI | Target |
|---|---|
| Phase-3 spec → readiness signal | < 7 days |
| Phase-3 spec → engineering plan | < 14 days |
| Phase-3 conformance test green | within 30 days of spec |
| Customer pre-cutover education delivered | 100% of tenants |
| Sev-1 incidents tied to Phase-3 cutover | 0 |
| Phase-3 clearance success rate | >= 99.5% from first day |
| Phase-2 → Phase-3 migration time per tenant | < 14 days |
