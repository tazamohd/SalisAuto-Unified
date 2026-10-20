# TLS Certificate Lifecycle Management at SalisAuto — Let's Encrypt, ACM, and the End of Expiration Outages

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, SRE, security engineers, service team engineers operating TLS-terminated services
**Status:** Production reference
**Related canonical topic:** `theme_03/23_secrets_rotation_automation.md`, `_TOPIC_FULL/security_baseline.md`

---

## Executive Summary

The certificate-expiry outage is one of the most preventable production incidents in our industry. A certificate's expiration date is known years in advance; the renewal can be automated; the validation is straightforward. And yet certificate-expiry outages happen, repeatedly, in organisations from start-ups through hyperscalers. They happen because certificate management is treated as a calendar-reminded chore rather than as a managed infrastructure capability. The SalisAuto certificate-lifecycle practice treats certificates as automated infrastructure: every certificate is issued automatically, renewed automatically, deployed automatically, monitored automatically, and audited automatically. The team has not had a certificate-expiry incident since the practice was established. This document specifies the practice — the certificate categories and their lifecycles, the Let's Encrypt and AWS Certificate Manager (ACM) integration patterns, the deployment-and-renewal automation, the monitoring and alerting, and the recovery procedures.

---

## Table of Contents

1. Why Certificate-Expiry Outages Happen, and Why We Don't Have Them
2. Certificate Categories and Their Lifecycle Patterns
3. The Let's Encrypt Integration
4. The AWS Certificate Manager Integration
5. The Internal Certificate Authority for Private Certificates
6. Monitoring, Alerting, and Audit
7. Failure Modes and Recovery
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why Certificate-Expiry Outages Happen, and Why We Don't Have Them

### 1.1 The Calendar-Reminded Anti-Pattern

The classic anti-pattern: the team buys a 2-year certificate; sets a calendar reminder 30 days before expiry; the person who set the reminder leaves the company; the reminder fires to no one; the certificate expires; the production service goes down. Or: the reminder fires; the responsible person is on leave; the renewal slips into the expiry window; the renewal fails because of an unrelated infrastructure change; the production service goes down.

### 1.2 The Mismatch of Certificate Lifecycle and Human Memory

Certificates live months or years. Human memory of last-renewal context is days or weeks. The renewal that happens once a year is a fresh investigation every time — the operator forgets which IAM permissions were used, where the renewed certificate needs to go, how to validate it. Each renewal carries the full investigation overhead.

### 1.3 The Automation Imperative

The discipline is to automate the entire lifecycle: issuance, deployment, validation, monitoring, renewal, retirement. Once the lifecycle is automated, certificates become invisible infrastructure. The team's investment is in the automation; the certificate operations are invisible.

### 1.4 The Cultural Posture

The SalisAuto cultural posture: a certificate that is renewed manually is technical debt. The automated lifecycle is the default; any deviation requires explicit decision and ongoing operational ownership. The default is the cheap path.

## 2. Certificate Categories and Their Lifecycle Patterns

### 2.1 Public-Facing Web Certificates

Public-facing web certificates — for the customer-portal hostname, the partner-portal hostname, the marketing site — are issued through Let's Encrypt with the ACME-based automation. The certificate is issued 90 days at a time, renewed automatically 30 days before expiry, deployed automatically to the serving infrastructure.

### 2.2 AWS-Managed Certificates

Certificates used by AWS-managed services (Application Load Balancer, CloudFront, API Gateway) are managed by AWS Certificate Manager (ACM). ACM handles issuance and renewal; the certificate's hostname is the resource's DNS context.

### 2.3 Internal Service Certificates

Internal service-to-service mTLS uses certificates issued by an internal certificate authority. The internal CA issues short-lived (24-hour) certificates to each service via the service-mesh sidecars; the certificate renewal is continuous and invisible.

### 2.4 Special-Purpose Certificates

Special-purpose certificates — code-signing, software-signing, payment-card encryption — have specialised lifecycles outside the general framework. The lifecycle of each special-purpose certificate is documented separately with its operational owner.

### 2.5 The Category Table

| Certificate Category | Issuer | Lifetime | Renewal Trigger | Owner |
|---|---|---|---|---|
| Public-facing web | Let's Encrypt | 90 days | T-30 days | Platform |
| AWS-managed (ALB/CF/APIG) | ACM | 13 months | ACM auto | Platform |
| Internal service mTLS | Internal CA | 24 hours | Continuous | Service mesh |
| Code signing | External CA | 12 months | T-30 days | Release Eng |
| Payment integration | Provider CA | Per-provider | Per-provider | Payments team |
| Document signing | External CA | 12 months | T-30 days | Document team |
| OAuth signing key | Internal | 90 days | T-15 days | Identity team |
| Customer certificates | n/a | n/a | n/a | n/a |

## 3. The Let's Encrypt Integration

### 3.1 The ACME Protocol

Let's Encrypt issues certificates via the ACME protocol — Automatic Certificate Management Environment. The client requests a certificate, demonstrates control of the hostname (typically via a DNS-challenge or HTTP-challenge), and receives the certificate. The protocol is open and well-supported across tooling.

### 3.2 The DNS-Challenge Pattern

The SalisAuto practice uses the DNS-01 challenge: the ACME client publishes a TXT record proving DNS control; the validation succeeds; the certificate is issued. The DNS-01 pattern works for wildcard certificates and is independent of the serving infrastructure.

### 3.3 The cert-manager Implementation

Inside Kubernetes clusters, cert-manager is the ACME client implementation. cert-manager watches for Certificate resources, drives the issuance through the ACME endpoint, and stores the certificate as a Kubernetes Secret. The deployed services reference the secret as their TLS material.

### 3.4 The Renewal Cadence

cert-manager monitors certificates and renews when the remaining lifetime falls below a threshold (typically two-thirds of the certificate's life — for 90-day certificates, renewal at the 30-day-remaining mark). The renewal is the same workflow as issuance; the operational pattern is unchanged.

```
+--------------------------------------------------------------+
|              Let's Encrypt + cert-manager Flow               |
+--------------------------------------------------------------+
|                                                              |
|  Service deploys with Certificate resource                   |
|         |                                                    |
|         v                                                    |
|  cert-manager watches Certificate                            |
|         |                                                    |
|         v                                                    |
|  cert-manager initiates ACME order                           |
|         |                                                    |
|         v                                                    |
|  ACME server requests DNS-01 challenge                       |
|         |                                                    |
|         v                                                    |
|  cert-manager publishes TXT record via DNS provider          |
|         |                                                    |
|         v                                                    |
|  ACME server validates -> Certificate issued                 |
|         |                                                    |
|         v                                                    |
|  cert-manager stores certificate as K8s Secret               |
|         |                                                    |
|         v                                                    |
|  Service consumes secret (Ingress, mTLS, etc.)               |
|         |                                                    |
|         v                                                    |
|  cert-manager monitors expiry, triggers renewal              |
|                                                              |
+--------------------------------------------------------------+
```

## 4. The AWS Certificate Manager Integration

### 4.1 The ACM-Managed Certificate Model

ACM issues and manages certificates used by integrated AWS services. The certificate is requested through the ACM API; ACM performs domain validation (DNS or email); ACM issues and stores the certificate; ACM-integrated services reference the certificate by ARN.

### 4.2 The Automatic Renewal

ACM automatically renews ACM-managed certificates before expiry. The renewal is invisible to the consuming services — the certificate ARN is unchanged; ACM has rotated the underlying material. The consuming service continues to operate normally.

### 4.3 The Domain Validation

ACM validates domain ownership via DNS records (the recommended method). The SalisAuto practice configures the DNS validation records persistently so renewal is automatic; the records remain in place over multiple renewal cycles.

### 4.4 The CloudFront and ALB Integration

CloudFront distributions and Application Load Balancers reference ACM certificates by ARN. Configuration changes (adding hostnames to a distribution) are coordinated with the ACM certificate's SAN list. The infrastructure-as-code captures the certificate-to-resource binding.

## 5. The Internal Certificate Authority for Private Certificates

### 5.1 The Private CA Architecture

The internal CA is operated by the platform team using AWS Private CA (formerly ACM Private CA). The CA issues certificates for internal service identities (service-to-service mTLS) and for internal infrastructure (internal load balancers, internal API endpoints).

### 5.2 The Service-Mesh Integration

The internal CA integrates with the service mesh (Istio in the SalisAuto clusters) such that the mesh's sidecar identities are certificate-based. Each pod gets a per-pod certificate at start-up; renewals happen continuously with sub-hour cadence. The mTLS between pods is continuously authenticated.

### 5.3 The Operational Discipline

The internal CA's root and intermediate keys are HSM-protected. The CA's operations follow a documented change-management workflow with multi-party approval for material changes. The CA's audit log is the principal compliance evidence.

### 5.4 The Failure Mode and Recovery

Loss of the internal CA would cascade through the service mesh. The CA's high-availability and disaster-recovery posture is paramount — multi-AZ deployment, replicated state, documented restoration procedure. The disaster-recovery test is exercised semi-annually.

## 6. Monitoring, Alerting, and Audit

### 6.1 The Expiry-Time Monitoring

Every certificate in the inventory has an expiry-time check. The check runs hourly; the metric is the days-to-expiry per certificate. The dashboard surfaces certificates approaching expiry; the alert rule fires for certificates below a threshold without recent renewal evidence.

### 6.2 The Renewal-Success Monitoring

Every renewal emits a success event. The success-event stream feeds the renewal-history record. Absence of renewal events near the expected renewal time is itself an alert signal.

### 6.3 The Renewal-Failure Alert

Renewal failures alert the platform on-call. The alert payload includes the certificate identifier, the renewal failure context, the days-to-expiry, and the runbook link. The on-call practice is to resolve renewal failures within hours, not days.

### 6.4 The Audit Reporting

The audit-reporting workflow assembles the per-certificate lifecycle history: issuance date, renewal events, deployment events, the current expiry. The report is the input to the quarterly compliance review and to the annual audit's certificate-management section.

## 7. Failure Modes and Recovery

### 7.1 The ACME Endpoint Outage

Let's Encrypt outages are rare but possible. The cert-manager retry logic handles transient outages. Sustained outages would prevent renewal; the team's response is to escalate to the secondary ACME provider (a configured secondary issuer) and resume renewal through the secondary path. The fallback has been exercised in drills but not in actual outage.

### 7.2 The DNS-Validation Failure

DNS validation failures occur if the DNS provider is misconfigured or the TXT records are mis-published. The renewal alert fires; the platform on-call investigates; resolution typically involves a DNS-configuration fix and re-triggering the renewal.

### 7.3 The Deployment Failure

A successful issuance with a failed deployment (the certificate is not picked up by the serving infrastructure) is a particular failure mode. The deployment-success check validates that the serving endpoint presents the new certificate within an SLA; failure of the check is an alert signal.

### 7.4 The Manual-Override Procedure

A documented manual-override procedure supports issuance and deployment of certificates outside the automated workflow. The procedure is for exceptions only; every manual override is documented with justification.

## 8. Use Cases

**Use Case 1 — Customer Portal Wildcard Certificate Renewal.** The wildcard certificate for *.customer.salisauto.com is issued and renewed through cert-manager. The renewal cadence has run for 26 months with zero failures; the certificate is invisible to the customer-portal team. The annual audit's TLS section took 22 minutes to produce the evidence packet for the wildcard certificate's lifecycle history.

**Use Case 2 — ALB Certificate ARN Refresh via ACM.** A new ALB listener was added for a new partner-portal hostname. The ACM certificate was issued via the IaC workflow with the new hostname added to the SAN list; ACM validated the new hostname via the persistent DNS records; the ALB's listener was configured with the certificate ARN. The end-to-end deployment took 14 minutes including the validation cycle. The certificate's subsequent renewal will be automatic.

**Use Case 3 — Service Mesh mTLS Through Multi-AZ Disaster Drill.** The semi-annual disaster-recovery drill includes the internal CA's failure scenario. The drill simulates the primary CA region's failure; the secondary region's CA takes over; service-mesh certificate renewals continue uninterrupted. The drill completed within the SLO target with zero customer-impact events. The post-drill review notes the CA's high-availability posture as a strength and identifies two small improvements to the runbook (incorporated within 2 weeks).

## 9. Related Topics

- `theme_03/23_secrets_rotation_automation.md` — Secrets rotation framework
- `theme_03/02_secrets_management.md` — Foundational secrets discipline
- `theme_03/11_sbom_supply_chain_security.md` — Supply chain context
- ACME protocol specification
- cert-manager operational documentation
- AWS Private CA operational documentation

## 10. Sources

- ACME RFC 8555
- Let's Encrypt operational documentation
- AWS Certificate Manager documentation
- cert-manager project documentation
- SalisAuto internal ADRs on certificate management
- Industry case studies on certificate-expiry incidents (anti-patterns to avoid)

## 11. Audiences

- Platform engineering team operating cert-manager and ACM
- Security engineering team owning the certificate policy
- SRE on-call covering renewal events
- Service team engineers consuming certificate material
- Compliance team producing certificate-lifecycle evidence
- Audit-team contacts reviewing certificate management
