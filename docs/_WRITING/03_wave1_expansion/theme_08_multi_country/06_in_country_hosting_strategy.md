# Theme 8.6 — In-Country Hosting Strategy

> **When data-residency forces local cloud regions, and the architecture that supports it.** This document covers the technical and commercial decision of when to host workloads in an in-country cloud region (AWS Bahrain me-south-1, GCP Saudi me-central2, Azure UAE North, and the newer AWS KSA me-central-1), what services are available where, how latency and cost compare across regions, and how to architect hybrid multi-region topologies that combine in-region primary with cross-region disaster-recovery, multi-region read replicas, and per-tenant region pinning where customer contracts demand it.

---

## Executive Summary

The MENA cloud-region landscape has expanded materially since 2019. AWS launched the Bahrain me-south-1 region in 2019 and the Saudi me-central-1 region in 2024; GCP launched the Dammam me-central2 region in 2024; Azure launched the UAE North region (Dubai) in 2019, the UAE Central region (Abu Dhabi) in 2019, and the Saudi region (Riyadh) in 2024; Oracle Cloud launched regions in Dubai, Jeddah, and Riyadh; Huawei Cloud, Alibaba Cloud, and IBM Cloud have varying presence. The cumulative effect is that SalisAuto can credibly host in-country in KSA, in the UAE, and in Bahrain — and can choose a cross-cloud strategy that places primary workloads in the KSA region and disaster-recovery workloads in the Bahrain region (or vice versa). This document specifies the decision framework: when in-country hosting is required (sectoral data-residency, customer-contract demand, latency-sensitive workloads), when it is preferred but optional, and when it is unnecessary; the per-region service-availability matrix that drives engineering feasibility; the per-region cost differential vs. lower-cost regions like ireland or virginia; the network-latency considerations; and three hybrid architectures (single-region, primary-plus-DR, multi-region active-active) that map to different customer-segment requirements. The recommended baseline is **AWS me-central-1 (KSA) primary with AWS me-south-1 (Bahrain) DR**, with **Azure KSA Central** and **GCP me-central2** evaluated case-by-case when a customer requires a specific cloud or specific feature.

---

## Table of Contents

1. The In-Country Hosting Decision Framework
2. Regional Cloud Landscape — Who Is Where
3. AWS — me-south-1 (Bahrain) and me-central-1 (KSA)
4. GCP — me-central2 (Dammam)
5. Azure — UAE North, UAE Central, KSA Central
6. Per-Region Service Availability Gaps
7. Cost Differentials by Region
8. Latency Considerations
9. Hybrid Architectures — Single, Primary+DR, Active-Active
10. Per-Tenant Region Pinning
11. Use Cases
12. Related Topics and Adjacent Documents
13. Sources
14. Audiences

---

## 1. The In-Country Hosting Decision Framework

In-country hosting decisions sort into four categories.

**Mandatory residency.** A regulatory rule explicitly requires that specific data categories (financial, government, healthcare, telecom, specific sensitive personal data) be stored in-country. KSA's SAMA and NCA frameworks impose this for SAMA-regulated financial institutions and NCA-classified critical infrastructure. UAE's TDRA imposes for telecom subscriber data. Kenya's DPA empowers the Commissioner to mandate for specific data categories. When mandatory residency applies, in-country hosting is a launch precondition for any in-scope customer.

**Customer-contract demand.** Even where regulation does not mandate residency, individual enterprise customers may demand it as a contract term — particularly large fleet operators, insurance groups, and government-affiliated entities. SalisAuto's contracting policy supports residency commitments for customers above a defined ACV threshold; below the threshold, the standard cross-border hosting model applies.

**Latency-sensitive workloads.** Hosting in the same region as users reduces network round-trip time materially. From a Saudi user, a request served by AWS me-central-1 (Riyadh) round-trips in 5–25 ms; the same request served by AWS eu-west-1 (Ireland) round-trips in 130–180 ms; us-east-1 (Virginia) round-trips in 220–280 ms. For request-response workloads where user experience is sensitive (real-time technician mobile app interactions, voice features, ML inference loops), in-region hosting is meaningful.

**Default cross-region.** For everything else — non-regulated workloads, customers without specific residency demands, latency-tolerant workloads — hosting can run in the lowest-cost region with adequate service availability. AWS eu-west-1 (Ireland), eu-central-1 (Frankfurt), and us-east-1 (Virginia) remain materially cheaper for compute and storage than the MENA regions.

The framework triggers the country-region matrix decision per workload: which workloads go where, with what redundancy.

## 2. Regional Cloud Landscape — Who Is Where

| Provider | KSA | UAE | Bahrain | Qatar | Other regional |
|---|---|---|---|---|---|
| AWS | me-central-1 (Riyadh, 2024) | none (planned) | me-south-1 (2019) | none | edge POPs |
| GCP | me-central2 (Dammam, 2024) | none | none | me-central1 (Doha, 2023) | none |
| Azure | KSA Central (Riyadh, 2024) | UAE North (Dubai), UAE Central (Abu Dhabi) | none | Qatar Central (Doha, 2022) | Israel Central |
| Oracle Cloud | Jeddah, Riyadh | Dubai, Abu Dhabi | none | none | Israel |
| Huawei Cloud | Riyadh | UAE | none | none | none |
| Alibaba Cloud | Riyadh (sovereign with STC) | Dubai (sovereign with G42) | none | none | none |
| IBM Cloud | KSA-aligned (sovereign with Sahara) | UAE-aligned | none | none | none |

The "sovereign cloud" pattern is increasingly important: AWS, Azure, Google, Oracle and Alibaba are each offering or planning sovereign-region partnerships in KSA and UAE where the data physically stays in-country and operational sovereignty is held by a local partner. SalisAuto's hosting strategy at present uses standard public-cloud regions and is positioned to evaluate sovereign-cloud transitions if specific customer demand emerges.

## 3. AWS — me-south-1 (Bahrain) and me-central-1 (KSA)

AWS Bahrain (me-south-1) has been the regional anchor since 2019. Three Availability Zones in Bahrain (mes1-az1, az2, az3). Service availability is broad: EC2, EBS, S3, RDS (Postgres, MySQL, Aurora), ElastiCache, MSK, Kinesis, Lambda, API Gateway, ECS, EKS, CloudFront edge POPs in Bahrain and Manama. AWS KMS, Secrets Manager, IAM, CloudWatch, CloudTrail. Some newer or specialised services arrive months or years after launch in primary regions — historically, services like AWS Bedrock, certain Sagemaker capabilities, and specific Database services have lagged in the Middle East regions.

AWS KSA (me-central-1) launched in August 2024 with three AZs in Saudi Arabia. The region was launched in response to KSA Vision 2030 cloud-localisation pressure and to address PDPL-aligned customer demand. Service coverage at launch was substantial but narrower than me-south-1; coverage continues to fill in through 2025–2026.

The recommended SalisAuto baseline is:

- **Primary region: AWS me-central-1 (KSA)** — co-located with the customer base and the regulatory anchor.
- **DR region: AWS me-south-1 (Bahrain)** — cross-border but in-region; established service maturity; latency to KSA is approximately 5–10 ms.
- **Backup region: AWS eu-west-1 (Ireland)** — for ultimate disaster recovery and for cost-optimised secondary workloads.

The Direct Connect setup between KSA and Bahrain is operational; cross-region replication for RDS Postgres, DynamoDB Global Tables, S3 cross-region replication are all supported.

## 4. GCP — me-central2 (Dammam)

GCP launched me-central2 in Dammam, KSA, in 2024. The region is operated as a partnership between Google Cloud and Aramco Digital. The region offers Compute Engine, Cloud Storage, BigQuery, Cloud SQL, GKE, and Vertex AI in defined service tiers. The KSA-specific positioning is strong, and customers who prefer GCP for analytics (BigQuery) or AI/ML (Vertex AI) workloads can have those workloads in-region.

GCP also operates me-central1 in Doha, Qatar, launched in 2023. Service availability is similar to me-central2.

SalisAuto's GCP usage is currently limited (BigQuery for selected analytics workloads, some Vertex AI experimentation), with the bulk of workloads on AWS. The GCP regional presence is a flag that becomes relevant if a customer or workload specifically requires GCP and in-region hosting.

## 5. Azure — UAE North, UAE Central, KSA Central

Azure UAE North (Dubai) and UAE Central (Abu Dhabi) launched in 2019. Service coverage is broad; Azure has been particularly strong in UAE government and enterprise segments. UAE Central is specifically positioned for UAE federal-government workloads with the G42 sovereign-cloud collaboration.

Azure KSA Central (Riyadh) launched in 2024, positioned similarly to AWS KSA. Service coverage at launch was broad and is expanding.

For SalisAuto, Azure is a complementary cloud — used in specific scenarios where a customer's IT environment is Microsoft-aligned (SharePoint, Dynamics, Azure AD-based identity), or where a specific Azure service (Azure OpenAI Service for selected LLM workloads, particularly the Arabic-tuned models) is preferred.

## 6. Per-Region Service Availability Gaps

A practical reality: each MENA cloud region has a narrower service catalogue than the providers' US-East and EU-West regions. The gaps that have most affected SalisAuto's architecture:

- **AWS Bedrock** — launched in MENA regions only in 2025; before that, LLM workloads ran via cross-region calls to us-east-1 or via Azure OpenAI in UAE North.
- **AWS Sagemaker** — full feature coverage trails the primary regions; specific instance types are not always available.
- **AWS WAF managed rules** — some rule packages took time to launch in MENA.
- **GCP Vertex AI Workbench** — partial availability in me-central2 at launch.
- **Azure OpenAI Service** — UAE North has Azure OpenAI; KSA Central rollout staggered.
- **CDN edge presence** — CloudFront, Akamai, Cloudflare have edge POPs in major MENA cities (Riyadh, Jeddah, Dubai, Abu Dhabi, Manama, Doha, Cairo). Less coverage in secondary cities.

The architecture pattern that addresses these gaps is **selective cross-region calls**: a primary workload in me-central-1 can call out to a specific service in us-east-1 (Bedrock, for example) for an operation that does not raise residency concerns (model inference where prompts and outputs are not classified as in-scope personal data, with contractual safeguards on the LLM vendor). Where cross-region calls would breach residency, the workload falls back to in-region alternatives (an in-region open-source LLM hosted on EC2, for example) at the cost of model-quality.

## 7. Cost Differentials by Region

The MENA cloud regions are materially more expensive than the lowest-cost regions. Indicative comparison (USD, on-demand, 2026 rates):

| Resource | us-east-1 | eu-west-1 | me-south-1 | me-central-1 |
|---|---|---|---|---|
| t3.medium / hour | $0.0416 | $0.0464 | $0.0512 | $0.0560 |
| m5.large / hour | $0.0960 | $0.1070 | $0.1180 | $0.1280 |
| RDS Postgres db.r5.large | $0.290 | $0.327 | $0.358 | $0.380 |
| S3 standard / GB-month | $0.023 | $0.025 | $0.026 | $0.027 |
| Data transfer out / GB | $0.090 | $0.090 | $0.111 | $0.114 |
| EBS gp3 / GB-month | $0.080 | $0.088 | $0.088 | $0.088 |

The KSA region runs approximately 20–35% higher than us-east-1 on compute; storage is closer (5–15% higher); data transfer is meaningfully higher.

The cost differential matters most for **bulk workloads** (analytics data warehouses, backup archives, batch processing) where the choice of region can move tens of thousands of USD annually. For **online workloads** sized by the customer base (the production app cluster), the absolute differential is smaller and the in-region benefit (latency, residency, customer perception) usually wins.

SalisAuto's policy: production workloads in me-central-1 by default; non-customer-data bulk workloads (anonymised analytics, model training data sets) can run in lower-cost regions; backup storage in cross-region (me-south-1 plus eu-west-1).

## 8. Latency Considerations

Network round-trip times from major MENA cities to MENA cloud regions (indicative, 95th percentile from local ISPs):

| From / To | me-central-1 KSA | me-south-1 Bahrain | UAE North | eu-west-1 IE | us-east-1 VA |
|---|---|---|---|---|---|
| Riyadh | 5–15 ms | 25–40 ms | 30–50 ms | 130–160 ms | 220–260 ms |
| Jeddah | 15–25 ms | 45–60 ms | 50–70 ms | 130–160 ms | 220–260 ms |
| Dammam | 5–10 ms | 10–20 ms | 25–40 ms | 130–160 ms | 220–260 ms |
| Dubai | 30–50 ms | 15–30 ms | 5–15 ms | 110–140 ms | 220–260 ms |
| Manama | 20–35 ms | 5–10 ms | 25–40 ms | 130–160 ms | 220–260 ms |
| Doha | 25–40 ms | 10–25 ms | 20–35 ms | 130–160 ms | 220–260 ms |
| Cairo | 50–80 ms | 60–90 ms | 60–90 ms | 80–120 ms | 200–240 ms |
| Amman | 50–80 ms | 60–90 ms | 60–90 ms | 100–140 ms | 220–260 ms |
| Casablanca | 100–140 ms | 110–150 ms | 110–150 ms | 50–80 ms | 130–170 ms |
| Nairobi | 90–130 ms | 80–120 ms | 80–120 ms | 150–190 ms | 220–260 ms |

The pattern: GCC users get sub-50ms latency from any MENA cloud region; MENA-outside-GCC users get 50–100ms; Africa users from Kenya see Bahrain at 80–120ms; Morocco is best served from Europe.

## 9. Hybrid Architectures — Single, Primary+DR, Active-Active

**Single-region** is the simplest pattern: all workloads in one region (me-central-1), backed up to S3 cross-region and EBS snapshots. RTO is hours; RPO is minutes. Suitable for early-stage country operations and for cost-constrained MVPs.

**Primary+DR** is the recommended baseline: production in me-central-1, DR in me-south-1. RDS multi-AZ within the primary region; RDS cross-region read replica in me-south-1. Application stack deployed in DR but scaled to zero or to a minimal warm state. Failover is automated with a runbook; RTO in 30–60 minutes; RPO under 5 minutes. Cost adds approximately 30–40% over single-region. Suitable for Year 2+ KSA operations.

**Active-active** runs production in both me-central-1 and me-south-1 simultaneously with traffic load-balanced (Route 53 latency-based routing). RTO near zero; RPO depends on cross-region replication lag. Cost approximately doubles vs single-region. Suitable for the highest-availability customer tiers (enterprise SLAs at 99.99%+).

```
PRIMARY + DR ARCHITECTURE
┌──────────────────────────────────────────────────────────────┐
│ Route 53 ──> ALB (me-central-1 KSA)                          │
│              │                                                │
│              ▼                                                │
│              ECS / EKS cluster (active)                       │
│              │                                                │
│              ▼                                                │
│              RDS Postgres (Multi-AZ)                          │
│              │ ──────cross-region read replica─────>          │
│              │                                  ▼             │
│              S3 ────cross-region replication──> S3 me-south-1 │
│                                                  │             │
│ DR site (me-south-1 Bahrain): warm standby ──────┘             │
│ Route 53 health check switches on KSA-region failure          │
└──────────────────────────────────────────────────────────────┘
```

## 10. Per-Tenant Region Pinning

A subset of enterprise customers will require that **their data specifically** be stored in a region they nominate (the KSA SAMA-regulated insurance group requires KSA hosting; a UAE customer may require UAE hosting; a future Kenya JV customer's drivers' personal data may require Kenya residency).

The architecture supports per-tenant region pinning through:

- **Tenant-region attribute** on the customer record, set at onboarding.
- **Region-aware data store**: each tenant's data is hosted in the database cluster of the tenant's nominated region; cross-tenant queries are restricted; reporting roll-ups aggregate metadata that does not include in-scope personal data.
- **Region-aware application routing**: the customer's portal traffic is routed to the application instance in the correct region.
- **Compliance reporting**: per-tenant residency audit reports show where each tenant's data resides.

The complexity is meaningful but bounded; SalisAuto's data architecture is designed to support up to four or five region pins (KSA, UAE, Bahrain, Kenya, with optional EU as a fallback).

## 11. Use Cases

**Use case 1 — A KSA SAMA-regulated insurance group becomes a customer.** Their contract requires KSA in-country hosting for all PII. The customer record is tagged with `region_pin=me-central-1`; their data lives in the KSA primary cluster; backups stay in me-south-1 (cross-border between KSA and Bahrain is permissible under the customer's contract). Compliance reporting confirms.

**Use case 2 — UAE customer in Dubai with latency complaint.** The customer reports app-latency over 150ms during peak times. Investigation: their traffic is routed to me-central-1 (KSA) over a public-internet path with congestion. The remediation: provision an Azure UAE North or AWS UAE region equivalent (when available) for UAE-pinned tenants, or a CDN-cached delivery layer that brings the experience closer to Dubai.

**Use case 3 — AWS me-central-1 region experiences a multi-AZ outage.** The runbook executes: Route 53 health check fails over to me-south-1; ECS DR cluster scales up; RDS cross-region replica promotes; customer traffic continues from Bahrain within the documented RTO. Post-incident analysis runs the full DR-tested-in-anger review.

**Use case 4 — A Kenya JV customer demands Kenya residency.** No AWS Kenya region exists. Alternatives evaluated: AWS Cape Town (af-south-1) for nearer-region hosting, a Kenya local cloud provider for true in-country, or contractual data-export approval from the Data Protection Commissioner. Decision documented per customer.

**Use case 5 — Bedrock-based AI feature is required in production.** Bedrock is now available in me-central-1; the workload runs in region. If a feature uses a model not in region, the architecture either uses an in-region alternative or escalates the cross-region routing decision to the legal team for residency analysis.

## 12. Related Topics and Adjacent Documents

- `00_theme_overview.md` — the parent expansion framework.
- `05_country_compliance_roadmap.md` — data-residency rules that drive hosting decisions.
- `04_multi_currency_architecture.md` — multi-region data architecture pairs.
- Theme 12 (DR & BCP) — DR runbooks and tabletop exercises.
- Theme 13 (Hardware Infrastructure) — broader infrastructure context.

## 13. Sources

- AWS regional service availability documentation (current as of 2026).
- GCP Dammam me-central2 service catalogue.
- Azure region maps and KSA Central service tier.
- AWS Architecture Center reference architectures for multi-region.
- SAMA Cyber Security Framework, NCA Essential Cybersecurity Controls.
- UAE Cybersecurity Council, TDRA telecom data-residency guidelines.
- Kenya DPA implementation guidance.

## 14. Audiences

- **CTO and engineering leads** — primary owners of the hosting strategy.
- **SRE / Platform engineering** — operational owners of region operations.
- **Security and Compliance** — residency and compliance validation.
- **General Counsel** — contract-level hosting commitments.
- **CFO** — region-cost implications.
- **Enterprise sales engineers** — explaining the hosting story to customers.
- **Country Managers** — customer-facing hosting commitments.

---

## Appendix A — Sovereign Cloud and Local-Operator Models

The "sovereign cloud" pattern is gaining structural importance across the region. In the sovereign-cloud model, a hyperscaler's regional infrastructure is operated by — or in partnership with — a local operator that holds the operational sovereignty; data physically remains in-country; the local operator can demonstrate to local regulators that foreign-government access (CLOUD Act, FISA) is mitigated by the operating-partner structure.

Live and announced examples relevant to SalisAuto's strategy:

- **Google Cloud — Aramco Digital** partnership for the Dammam me-central2 region in KSA, with sovereign-controls overlay available to qualifying customers.
- **Microsoft Azure — G42** partnership for UAE Central, marketed as a sovereign-cloud capability for UAE government and regulated enterprises.
- **Oracle Cloud — STC Cloud** in KSA, structured similarly.
- **AWS — STC** under development for sovereign-cloud overlay on me-central-1.
- **Huawei Cloud** with local-operator partners across the GCC.

The sovereign-cloud option is currently a Year-4 or later consideration for SalisAuto. The customer cohort that demands sovereign-cloud is narrow (specific government-affiliated, defence-adjacent, or highly-regulated-finance customers), and the cost premium is meaningful (typically 15–30% above the equivalent standard-region pricing for comparable workloads). The decision framework is: if a single customer's ACV exceeds the sovereign-cloud premium by a comfortable margin and the customer requires the capability contractually, SalisAuto evaluates the deployment; otherwise the standard-region capability suffices.

## Appendix B — Region-Operations Runbook Excerpts

Operating in multiple regions introduces runbook requirements that single-region SaaS does not face. The SRE runbook for SalisAuto's multi-region production environment includes the following entries that are explicitly multi-region.

**Failover runbook.** When the primary region (me-central-1) shows degraded health on health-check probes, the on-call SRE follows the documented failover sequence: (i) confirm the failure mode is region-wide and not a single-AZ issue; (ii) verify the DR region's warm-standby is healthy and current on replication; (iii) execute the DNS failover (Route 53 alias switch); (iv) promote the RDS cross-region read replica to primary; (v) scale up the ECS DR cluster from warm to full capacity; (vi) communicate status via the status page; (vii) post-incident, run the failback when primary recovers. The runbook is rehearsed quarterly via game days; the last successful tabletop is documented.

**Cross-region data-flow runbook.** When a feature requires data to flow between regions (e.g., a customer in UAE accesses a function whose model inference runs in me-central-1), the runbook specifies: the permitted cross-region paths; the encryption-in-transit requirements (TLS 1.3, certificate pinning where appropriate); the latency budget; the failure mode if the cross-region path is unavailable.

**Region-cost-management runbook.** Quarterly, the FinOps lead reviews each region's spend, identifies underutilised resources (idle EC2, oversized RDS, unattached EBS volumes), and executes a clean-up sweep. The clean-up targets approximately 5–10% cost reduction per quarter on average.

**Tenant-data-residency audit runbook.** Annually, each pinned tenant's data is audited: the residency-pinning attribute is verified; database storage location is verified; backup location is verified; any incidents where data crossed regions in error are surfaced and documented. The audit output is the artefact for customer compliance reviews.

## Appendix C — Cloud-Provider Negotiation and Enterprise Agreements

Multi-region usage triggers enterprise-agreement considerations with each cloud provider. As SalisAuto's AWS spend approaches $500K/year, an AWS Enterprise Discount Program (EDP) negotiation becomes available; typical discount of 10–25% on committed spend. Multi-region usage strengthens the negotiating position because the commit covers multiple regions and provides AWS visibility into longer-term growth.

The CFO and the CTO jointly own the cloud-provider negotiation strategy. Considerations include: the credit-term structure (annual prepay vs monthly); the commit-coverage (which services are included); the region-mix flexibility (can a UAE region commit be used for KSA, and vice versa); the price-protection on regional services; the support-tier (Enterprise Support has meaningful response-time advantages, particularly for the newer MENA regions where service incidents have historically taken longer to resolve).

A similar negotiation with Azure and GCP runs in parallel as those workloads scale. The multi-cloud posture is a strategic hedge against single-vendor dependence but does add operational overhead — SalisAuto's policy is to maintain meaningful workloads on at most two clouds at any one time, with a third evaluated only for specific service or region requirements.

## Appendix D — Disaster-Recovery Drill Calendar

The DR drill calendar runs quarterly with rotating scenarios:

- **Q1 — Single-AZ failure in primary region.** Simulates a partial outage in one AZ of me-central-1. Validates the application's AZ-redundancy. Expected outcome: zero customer-visible impact.
- **Q2 — RDS primary failure.** Simulates RDS primary instance failure in me-central-1. Validates Multi-AZ failover. Expected outcome: 30–60 seconds of write unavailability, then automatic recovery.
- **Q3 — Region-wide failure of me-central-1.** Simulates loss of all of me-central-1. Validates the cross-region failover to me-south-1. Expected outcome: 30–60 minute recovery; documented data loss within RPO.
- **Q4 — Combined-failure tabletop.** Tabletop exercise involving region failure plus a coincident security incident (e.g., the failure is masking an attack). Expected outcome: validated incident-response coordination; updated runbooks.

Each drill produces an after-action report; reports are reviewed by the CTO, the CISO, and the Audit Committee. Material gaps trigger engineering work tracked through the standard backlog.

## Appendix E — Service-Availability Tracking and Region-Roadmap Watch

A practical discipline that emerges from operating in non-primary cloud regions is the **service-availability tracking** sub-discipline: maintaining a current view of which AWS / Azure / GCP services are available in each MENA region SalisAuto uses, what their feature-completeness is relative to the same service in primary regions, and what is on the published roadmap.

The discipline is operated by the Platform Engineering lead as a quarterly review. The review consumes: each cloud provider's region-services dashboard; provider product announcements; private roadmap conversations with the cloud account team; community sources (AWS What's New feed, GCP Release Notes, Azure Updates). The output is a single-page service-region matrix that the engineering team can consult when designing a feature: "is Bedrock available in me-central-1?", "is Aurora Postgres I/O-Optimized available in me-south-1?", "is Azure OpenAI's GPT-4o variant available in KSA Central?". The matrix prevents the surprise where a feature is designed assuming a service exists in-region only to discover at integration time that the service is months away from regional rollout.

The discipline also surfaces **deprecation events**: a service version that is being retired in primary regions but where the regional variant has different timing; a region-specific service that is being merged or rationalised. Deprecation events are surfaced to the engineering backlog with sufficient lead time.

## Appendix F — Customer-Facing Hosting Communications

Customers — particularly enterprise customers — care about where their data lives, and SalisAuto's sales engineering and customer success teams need clear, consistent answers to hosting questions. The Trust Centre page on the marketing site presents the hosting summary: primary in AWS me-central-1 KSA; DR in AWS me-south-1 Bahrain; backups encrypted at rest with KMS-managed keys; cross-region transfer protected by TLS 1.3 and IPsec where appropriate; sovereign-cloud options available for qualifying customers on request.

A second-tier communication is the **architecture diagram pack** — a set of network and data-flow diagrams that customers can request under NDA for security reviews. The pack shows the regional architecture, the data-flow patterns, the encryption and key-management story, and the compliance posture per region. The pack is maintained by the Security team and updated quarterly. For very large enterprise customers, SalisAuto also offers a **dedicated architecture review session** where the CTO or a designated solution architect walks through the hosting architecture in detail and answers questions in real time. Such sessions typically lead to the customer's security team signing off the architecture for their procurement process.

The third-tier communication is **customer-specific contractual commitments**. Some customer contracts include specific clauses on data location, backup location, sub-processor lists (the third parties — AWS regions used as backups, CloudFront edge POPs, third-party SaaS sub-processors — that touch the customer's data), and notification timelines for any change. The legal team maintains a registry of these customer-specific commitments and ensures the engineering team's region decisions stay consistent with them. A customer-commitment-versus-region-roadmap conflict is escalated to the General Counsel for resolution.
