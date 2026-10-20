# 29 — Business Continuity & Disaster Recovery Plan

## 1. Purpose

Keep SLIS-GMS available for customers and the company functional for staff under any reasonably foreseeable disruption — outage, ransomware, payment-rail failure, office incident, regulator action, key-person loss.

## 2. Definitions

- **RPO (Recovery Point Objective).** How much data we can afford to lose, in time. Target: 5 minutes (database WAL streaming).
- **RTO (Recovery Time Objective).** How quickly we must be back up. Target: 4 hours for the core service.
- **MTPD (Maximum Tolerable Period of Disruption).** Outer limit before existential damage. Target: 24 hours for the core service.

## 3. Scope

Covers:
- Production application availability
- Data integrity (customer data, ZATCA archive, financial)
- Critical operations (CS, support, finance close)
- Key personnel availability
- Office and facilities
- Vendor / supplier failure
- Communications during disruption

## 4. Critical service inventory

| Service | RPO | RTO | MTPD | Owner |
|---|---|---|---|---|
| Application (web + API) | 5 min | 4 h | 24 h | Tech Lead |
| Database (Postgres) | 5 min | 2 h | 12 h | Tech Lead |
| Object storage (PDFs, photos) | 1 h | 4 h | 24 h | Tech Lead |
| ZATCA signer | 0 | 1 h | 8 h | Tech Lead |
| Payment integration | n/a | 2 h | 12 h | Tech Lead |
| Customer portal | 5 min | 4 h | 24 h | Tech Lead |
| Email / SMS / WhatsApp | n/a | 2 h | 12 h | Tech Lead |
| Internal SSO | n/a | 4 h | 24 h | DevOps |
| CRM | n/a | 8 h | 48 h | Ops |
| Billing | n/a | 8 h | 48 h | Ops + Finance |

## 5. Backup strategy

- Database: WAL streaming to in-region replica + nightly base backup + monthly cold archive
- Object storage: cross-zone replication; lifecycle to cold storage after 90 days
- ZATCA signed XML: cold archive, 10-year retention, separate KMS key
- Configuration / IaC: git-versioned + S3 mirror
- Secrets: Vault with sealed-key recovery procedure
- Endpoint data: not authoritative; users restore from cloud SaaS

## 6. Recovery procedures (high-level)

- **DB primary failure.** Promote replica; failover DNS; verify; postmortem.
- **Region outage.** Activate cold standby in alternate AZ / region; restore from backup; switch DNS; communicate.
- **Ransomware on infra.** Isolate; restore from immutable backups; rebuild from IaC; rotate all secrets.
- **ZATCA signer compromise.** Revoke certs; rotate keys; queue invoices; communicate.
- **Payment partner outage.** Switch to secondary partner; reconcile; communicate.
- **Office incident.** Activate remote-work default; comms tree; insurance contact.

Each procedure has a detailed runbook in `_TOOLS/runbooks/` referenced from this plan.

## 7. Communication during disruption

### 7.1 Internal
- War-room channel auto-created on declared incident
- Incident commander appointed (default: Tech Lead, escalate to Founder)
- 30-minute internal updates during active disruption
- All-hands message at start, every 4 hours during, and at resolution

### 7.2 External
- Status page updated within 15 min of detected Sev-1
- Customer email + WhatsApp template — Arabic + English
- Regulator notification per PDPL / sectoral rules
- Press response prepared but only released if scope warrants (plan 30)

## 8. Key-person continuity

- Document delegation: each lead has a documented deputy
- Critical-access redundancy: at least 2 people hold critical credentials (Vault-protected)
- Founder continuity: legal directive identifying decision authority for 30-day Founder absence
- Recruiter pipeline maintained for all lead roles even when filled

## 9. Vendor failure plans

- Two payment providers contracted; routing switchable
- Two messaging providers contracted; switchable
- Two cloud-region options identified; staging readiness only until tested switch
- Email relay: standard + Saudi-relay fallback
- Critical SaaS (CRM, billing): export procedures documented; alternative SaaS evaluated

## 10. Office / facilities continuity

- Default work mode: hybrid; full remote tested
- Equipment: laptops MDM-managed; spare pool maintained at 10% of headcount
- Local incident: insurance + alternate working space available (co-working contract Y1+)

## 11. Drills

- **Quarterly.** One runbook executed end-to-end.
- **Annual.** Region-failover tabletop with leads.
- **Annual.** Backup-restore drill: full database restore to staging with timing.
- **Annual.** Ransomware tabletop.
- Each drill produces a debrief + improvements queue.

## 12. Insurance

- Property & business interruption
- Cyber-liability with extortion + regulator-penalty coverage where insurable
- Errors & omissions / professional indemnity
- D&O
- Travel and basic medical (where employer mandates)

Renewed annually; coverage tracked against headcount and revenue.

## 13. Compliance crossovers

- PDPL breach notification: 72 hours
- ZATCA invoice retention: 10 years
- Audit trail: immutable, hash-chained
- NCA ECC alignment

## 14. Continuity for partner-impacted customers

- Customer-side runbooks (for Sev-1) include guidance the customer can take
- "Plan B" workarounds for the most common partial-outage scenarios
- Customer-facing status page in Arabic + English

## 15. KPIs

| KPI | Target |
|---|---|
| Sev-1 incidents per year | 0 ideal; 2 tolerable |
| Sev-1 RTO hit rate | 100% |
| Backup restore drill success rate | 4/4 quarterly |
| Tabletop completion | >= 1 / quarter |
| Postmortem actions completed within SLA | 100% |
| Insurance coverage gaps surfaced annually | 0 |
| Status page uptime | 100% |
