# 13 — Security & Compliance Plan (ZATCA / VAT / PDPL)

## 1. Compliance scope

SLIS-GMS operates as a multi-tenant SaaS in the Kingdom of Saudi Arabia. The compliance perimeter covers:

- **ZATCA Phase-2** e-invoicing (Fatwarah / Fatoora)
- **VAT** and **Zakat** filings (own + customer-impacting)
- **PDPL** (Saudi Personal Data Protection Law)
- **Cybersecurity** controls aligned to **SAMA / NCA ECC** where applicable
- **PCI-DSS** scope (minimised via partner offload)
- **ISO 27001** as the Y2 target standard

## 2. ZATCA Phase-2 compliance

### 2.1 Scope
- B2B tax invoice issuance with clearance from Fatoora
- B2C simplified tax invoice with 24-h reporting
- Credit and debit notes
- QR code (TLV) on every printed and PDF invoice
- UBL 2.1 XML conformant to ZATCA spec
- Cryptographic stamp via tenant-specific certificate

### 2.2 Operational controls
- Tenant onboarding includes ZATCA CSR generation and certificate enrollment
- Certificate renewal flow with T-30, T-7, T-1 alerts
- Signer service runs in isolated infra; keys live in KMS-backed storage
- Daily reconciliation of cleared / reported invoices vs internal invoice ledger
- Manual override workflow with mandatory justification + audit log

### 2.3 Failure scenarios
- Fatoora portal outage -> queue + retry with exponential backoff; alert if backlog > 1 h
- Certificate revoked -> tenant flagged; cannot issue new invoices; alert to Tech Lead + Customer
- Schema rejection -> failure surfaces to tenant with explanation; engineering ticket auto-filed

### 2.4 Evidence we maintain
- Signed XML stored 10 years (KSA minimum)
- Audit log of every clearance attempt
- Annual compliance attestation by external advisor

## 3. VAT & Zakat

- VAT (15%) applied per Saudi rules; mixed-rate edge cases tested (zero-rated exports, exempt supplies)
- Monthly VAT returns prepared by external accountant; submitted by 25th of month
- Annual Zakat filing via external advisor
- Withholding tax processed on cross-border payments

## 4. PDPL (Personal Data Protection Law)

### 4.1 Data inventory
- Personal data we process: customer name, mobile, email, vehicle ID, payment-method tokens
- Personal data we do not process: passport, national ID (unless explicitly required and consented to)
- Sensitive data: none planned in Y1

### 4.2 Data subject rights
- Right to access — endpoint + self-serve in customer portal
- Right to rectification — endpoint + self-serve
- Right to erasure — automated with 30-day grace period (legal-hold exception)
- Right to portability — JSON export

### 4.3 Lawful bases
- Contract performance for service customers
- Legitimate interest for marketing of own product (with opt-out)
- Consent for marketing of partner products (opt-in)

### 4.4 Data residency
- All personal data stored in Kingdom-region infrastructure
- Vendors processing personal data must commit in writing to in-Kingdom processing or contractual safeguards

### 4.5 Breach notification
- Detection -> internal triage within 1 h
- Notification to KSA regulator within 72 h of confirmed breach
- Notification to affected data subjects per regulator guidance
- Postmortem within 5 business days

## 5. Cybersecurity baseline (aligned to NCA ECC)

### 5.1 Identity & access
- SSO + MFA mandatory for all employees
- Role-based access controls reviewed quarterly
- Service accounts have minimal privileges + rotated secrets
- Customer auth: passwordless OTP + WebAuthn for admin roles

### 5.2 Network & infra
- All ingress over TLS 1.2+; HSTS preload
- Internal services over mTLS where feasible
- WAF in front of public surfaces
- VPC with private subnets for data plane
- Bastion / SSH replaced by short-lived session manager

### 5.3 Data
- Encryption at rest (database, object storage, backups)
- Encryption in transit (TLS everywhere)
- Backups encrypted with separate KMS keys
- Sensitive fields (PII) column-level encrypted where it makes sense
- ZATCA private keys in HSM-equivalent storage

### 5.4 Logging & monitoring
- Centralized logs with 1-year retention
- Audit log of all admin actions (immutable, hash-chained)
- SIEM-light: alert on anomalies (failed logins, privilege escalations, large exports)
- Quarterly access review

### 5.5 Vulnerability management
- SCA on every PR (npm-audit, Trivy)
- DAST nightly (OWASP ZAP)
- Annual penetration test (Saudi-licensed firm)
- Patch SLA: critical < 7 days; high < 30 days; medium < 90 days

### 5.6 Endpoint security
- MDM-managed laptops (Intune)
- Disk encryption mandatory
- Anti-malware standard build
- No production DB credentials on developer workstations

## 6. PCI-DSS scope minimisation

- We never store PAN
- All card data captured by payment partner (Hyperpay / Moyasar) via tokenisation
- We hold tokens, never raw card numbers
- Quarterly ASV scan if/when scope grows

## 7. ISO 27001 (Y2 target)

- Y1: implement controls but not certify
- Y2 mid-year: pre-certification gap assessment
- Y2 year-end: stage 1 audit
- Y3 Q1: stage 2 audit and certification

## 8. Governance

- Tech Lead is the Information Security Officer until headcount supports a dedicated CISO
- Founder approves all material risk acceptances
- Quarterly compliance review reports out to leadership
- Annual external audit (financial) and security review (cyber)

## 9. Vendor risk

- Every vendor processing customer data goes through:
  - PDPL questionnaire
  - SOC 2 or equivalent attestation review
  - Contractual data-processing addendum
  - Data-flow diagram update
- Vendors are reviewed annually

## 10. Acceptable use, training, and culture

- Acceptable use policy signed at onboarding
- Annual security training mandatory for all staff
- Phishing simulation quarterly
- Clean-desk and clear-screen policies in the office

## 11. Compliance KPIs

| KPI | Target |
|---|---|
| ZATCA clearance success | >= 99.5% |
| Time to issue replacement invoice on rejection | < 1 h |
| PDPL subject-request response time | < 30 days (statutory) |
| Critical vuln remediation | < 7 days |
| MFA coverage of employees | 100% |
| Phishing simulation click rate | < 5% |
| Backup restore drill success | 4/4 quarterly drills |

## 12. Documentation set

- Information security policy
- Acceptable use policy
- Data classification and handling policy
- Access control policy
- Incident response runbook
- ZATCA operating procedure
- PDPL data-handling SOP
- Vendor risk management policy
- Business continuity / disaster recovery plan
