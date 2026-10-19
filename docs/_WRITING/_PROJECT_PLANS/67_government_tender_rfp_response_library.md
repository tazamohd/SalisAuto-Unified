# 67 — Government Tender / RFP Response Library

## 1. Purpose

Win institutional and public-sector procurement in KSA (and later GCC) without making each response a heroic effort. Build a reusable library, sharpened with each cycle.

## 2. Principles

1. Pre-fill 70% of any RFP before reading it.
2. Bid only when the win-and-deliver math works.
3. Compliance-grade documentation; auditable trail.
4. Saudi-resident, Arabic-fluent lead on every public-sector bid.
5. Honest gaps disclosed; we don't promise what we cannot deliver.

## 3. Library structure

```
/rfp-library/
  /sections/
    company-overview/
      arabic.md
      english.md
    security-and-compliance/
    architecture-and-availability/
    pdpl-and-data-residency/
    zatca-compliance/
    customer-references/
    pricing-and-commercial/
    team-and-saudization/
    implementation-and-support/
    sla-and-credits/
  /diligence-pack/
    pen-test-summary.pdf
    iso-roadmap-statement.pdf
    pdpl-attestation.pdf
    org-chart.pdf
    insurance-coi.pdf
  /templates/
    rfp-response.docx
    cover-letter-arabic.docx
    cover-letter-english.docx
    qa-matrix.xlsx
```

## 4. Pre-filled sections

Each section under `/sections/` covers a common RFP question with current language. Updated quarterly.

### 4.1 Company overview
- Mission, vision, founders, funding stage, KSA presence, customer count
- Saudization stance, Vision 2030 alignment
- ICV (In-Country Value) score where relevant

### 4.2 Security and compliance
- Plan 13 summary
- NCA-aligned controls
- Pen-test cadence and results summary
- Compliance certifications status
- Incident response capability

### 4.3 Architecture and availability
- Plan 03 summary
- Multi-tenancy and isolation
- SLO targets
- DR/BCP summary (plan 29)
- Data residency

### 4.4 PDPL and data residency
- Plan 13 PDPL section
- Data flows mapped
- Subject-rights endpoints
- Breach-notification procedure

### 4.5 ZATCA compliance
- Plan 13 ZATCA section
- Phase-2 certification
- Reconciliation and reporting capabilities

### 4.6 Customer references
- Anonymized list with sectors and sizes
- Named references on request with NDA
- Case studies for the most relevant industries

### 4.7 Pricing and commercial
- Standard tiers
- Volume discounts
- Enterprise terms
- Implementation fees
- Annual / multi-year discounts

### 4.8 Team and Saudization
- Org chart
- Saudization tier
- Female participation
- Saudi-resident leadership

### 4.9 Implementation and support
- Plan 35 summary
- Timeline and milestones
- Training included
- SLA tiers and credits

### 4.10 SLA and service credits
- Availability and credit formula
- Response and resolution targets
- Reporting cadence

## 5. Diligence pack

PDFs maintained current:
- Pen-test executive summary
- ISO 27001 roadmap statement
- PDPL attestation
- Org chart
- Certificate of insurance
- Tax certificates (per request)
- Bank reference letter (per request)
- Code of conduct

## 6. Q&A matrix

A spreadsheet of common RFP questions with the canonical answer, last-reviewed date, and owning section. Auto-fill at the start of any response.

## 7. Bid-no-bid decision matrix

Score:
- Strategic fit (1-5)
- Win probability (1-5)
- Profitability (1-5)
- Risk (1-5)
- Capacity (1-5)

Bid if total >= 17 AND no veto criterion is triggered.

Veto criteria:
- Non-standard liability cap > 3x ACV
- Unlimited indemnification
- IP assignment to customer
- Penalty regime exceeding insurance coverage
- Saudization or ICV gap that can't be remedied in time

## 8. Response cadence

- T-21 to T-14: bid-no-bid decision + response captain assigned
- T-14 to T-7: section assembly from library + customization
- T-7 to T-3: internal review (Tech Lead, Legal, Founder)
- T-3 to T-1: final polish + pricing sign-off
- T-1: print / package / submit

## 9. Roles

- Response Captain: project-manages the response
- Contributors: per section
- Reviewer: Tech Lead + Legal + Founder
- Approver: Founder

## 10. Etimad-specific operations

- Account hygiene (plan 28)
- Capability statement current
- Submission templates
- Required attachments per tender type

## 11. Submission quality

- Page numbering and TOC
- Bilingual where required
- All required attachments
- Signature pages prepped
- Compliance with format and limits

## 12. Post-submission

- Confirmation log
- Q&A clarification window monitored
- Presentation prep if invited
- Outcome captured (won / lost / shortlisted)

## 13. Win / loss learning

- 100% review of public-sector bids
- Library updated with lessons
- Q&A matrix refreshed

## 14. Saudi-context specifics

- Local-content scoring (ICV) optimization
- Arabic-first response when required by tender
- Hijri / Gregorian date alignment in cover materials
- Saudi-licensed signatory authority preserved

## 15. KPIs

| KPI | Target |
|---|---|
| Library prefill rate of new RFPs | >= 70% |
| Response submission on time | 100% |
| Public-sector win rate | >= 20% Y2 |
| Avg response prep time | < 14 BD per RFP |
| Library refresh cadence | quarterly |
| Compliance defects in submitted bids | 0 |
| Public-sector ACV / standard ACV ratio | >= 2x |
| Saudization / ICV scoring impact (positive bid-impact) | tracked |
