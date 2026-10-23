# Secrets Rotation Automation at SalisAuto — AWS Secrets Manager, Lambda, and the Hands-Off Practice

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, security engineers, SRE, developers consuming rotated secrets
**Status:** Production reference
**Related canonical topic:** `theme_03/02_secrets_management.md`, `_TOPIC_FULL/security_baseline.md`

---

## Executive Summary

Secrets management — the disciplined handling of credentials, tokens, certificates, and keys — is a foundational security concern (covered in file 02 of this theme). Rotation — the periodic replacement of those secrets so that a compromised credential has a bounded blast window — is the next-level discipline that most organisations talk about and few actually do. SalisAuto's secrets-rotation practice uses AWS Secrets Manager with Lambda-based rotation functions to make rotation an automated, scheduled, and hands-off operation rather than a heroic quarterly event. This document specifies the rotation architecture: the secret categories and their rotation policies, the Lambda-rotation pattern, the application integration that consumes rotated secrets without restart, the observability and alerting on rotation health, and the failure-mode handling that prevents rotation failures from causing application failures.

---

## Table of Contents

1. Why Rotation, and Why Automation
2. Secret Categories and Rotation Policies
3. The AWS Secrets Manager Architecture
4. Lambda Rotation Function Patterns
5. Application Integration — Consuming Rotated Secrets
6. Observability and Alerting
7. Failure Modes and Recovery
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why Rotation, and Why Automation

### 1.1 The Compromise Window

Every long-lived secret is a potential breach vector. A credential exposed in a compromised laptop, a stolen developer notebook, an accidentally-committed Git history, or a misconfigured log retention is reachable for as long as the credential remains valid. Rotation bounds the window. A weekly-rotated credential exposed at the start of the week is invalidated by Sunday's rotation; the attacker's exploitation window is a week, not the credential's lifetime.

### 1.2 The Compliance Driver

Several compliance frameworks SalisAuto operates under explicitly mandate secrets rotation: NCA Essential Cybersecurity Controls, SAMA Cybersecurity Framework, ISO 27001 Annex A, PCI-DSS for payment-card-environment secrets. Compliance evidence is the rotation log — when each secret was rotated, by what process, with what verification. Automation produces that evidence as a natural by-product.

### 1.3 The Manual-Rotation Failure Mode

Manual rotation fails predictably. The team intends quarterly rotation; the calendar reminder lapses; the rotation is delayed until an audit; the rotation is executed under audit pressure with insufficient testing; the rotation breaks a downstream consumer; the next rotation is delayed for fear of repetition. Within 18 months the team is back to long-lived secrets. The manual-rotation failure mode is so consistent that the SalisAuto position is: if it's not automated, it's not rotated.

### 1.4 The Automation Posture

Automation makes rotation an invisible operational event. The secret rotates on schedule; downstream consumers fetch the new value; the old value is invalidated; the rotation event is logged. Engineering team members are not paged unless rotation fails. The infrastructure does the work.

## 2. Secret Categories and Rotation Policies

### 2.1 Database Credentials

Database credentials — PostgreSQL, Redis, the application's per-microservice DB users — are rotated weekly. The rotation produces a new password, propagates it to the application's secret reference, and invalidates the old password after a defined grace period (typically 24 hours to allow long-running connections to drain).

### 2.2 External API Tokens

Tokens for third-party APIs — ZATCA API integration, Twilio for SMS, AWS SES, partner APIs — are rotated on a per-provider cadence (typically 30-90 days depending on the provider's support for rotation). Some providers don't support graceful rotation; for those, the rotation includes a brief in-flight authentication consideration handled by the application's retry logic.

### 2.3 OAuth Client Secrets

OAuth client secrets for the partner-facing OAuth issuer, the customer-facing OAuth issuer, and internal service-to-service OAuth are rotated quarterly with the partner-coordinated communication that's required for partner-facing clients.

### 2.4 Encryption Keys

Encryption keys for at-rest encryption are rotated annually with the prior key remaining available for decryption of older data. The rotation does not require re-encryption of existing data; new data is encrypted with the new key.

### 2.5 TLS Certificates

TLS certificates have a separate lifecycle (covered in file 24 of this theme). The certificate-lifecycle automation interacts with the secrets-rotation framework but is documented separately.

### 2.6 The Policy Table

| Secret Category | Rotation Cadence | Grace Period | Rotation Owner |
|---|---|---|---|
| Application-to-DB credentials | Weekly | 24 hours | Platform |
| Application-to-Redis credentials | Weekly | 24 hours | Platform |
| External API tokens (rotatable) | 30-90 days | 1 hour | Service team |
| External API tokens (non-rotatable) | Per-provider | n/a | Service team |
| OAuth client secrets | Quarterly | 7 days (partner-coord) | Identity team |
| Encryption keys (KEK) | Annual | Permanent (old kept) | Security |
| Encryption keys (DEK) | Per-data-record | n/a | Application |
| TLS certificates | Per-cert cadence | Per ACM | Platform |
| Secrets in vault as bearer | Quarterly | 24 hours | Service team |

## 3. The AWS Secrets Manager Architecture

### 3.1 The Secret-Per-Concept Model

Each rotatable secret is a Secrets Manager secret with a unique ARN and metadata. The secret has a current version and a pending version during rotation; multiple older versions can be retained per configuration. The version model is the rotation safety net.

### 3.2 The Rotation Configuration

Each secret has a rotation configuration specifying the rotation Lambda ARN, the rotation schedule, and the rotation parameters (e.g., the database connection details for a DB-credential rotation). The configuration is applied through infrastructure-as-code; ad-hoc rotation enablement is forbidden.

### 3.3 The KMS Integration

Secrets are encrypted at rest with KMS keys. Each secret references a KMS key (typically the per-environment customer-managed key); the KMS key access controls who can decrypt the secret. The KMS-Secrets-Manager interaction is the foundational access control.

### 3.4 The IAM Access Model

Application access to secrets is controlled by IAM: each application's task role (for ECS) or instance role (for EC2) or service-account role (for EKS) is granted GetSecretValue on the specific secrets it needs. Cross-environment access is forbidden; the role-policy granularity is the access-control point.

```
+--------------------------------------------------------------+
|              Secrets Rotation Lifecycle                      |
+--------------------------------------------------------------+
|                                                              |
|  Scheduled rotation trigger                                  |
|         |                                                    |
|         v                                                    |
|  Secrets Manager invokes Lambda                              |
|         |                                                    |
|         v                                                    |
|  CREATE: Lambda creates the new secret value                 |
|         |                                                    |
|         v                                                    |
|  SET: Lambda applies the new value to the resource           |
|       (e.g., DB ALTER USER WITH PASSWORD ...)                |
|         |                                                    |
|         v                                                    |
|  TEST: Lambda validates the new value works                  |
|         |                                                    |
|         v                                                    |
|  FINISH: Secrets Manager promotes new -> current,            |
|          old version is retained per policy                  |
|         |                                                    |
|         v                                                    |
|  Application's cache miss -> fetches new value               |
|  Application's existing connections continue                 |
|  Grace period elapses -> old credentials disabled            |
|                                                              |
+--------------------------------------------------------------+
```

## 4. Lambda Rotation Function Patterns

### 4.1 The Four-Step Pattern

The AWS-canonical rotation pattern has four steps: CreateSecret (generate the new value), SetSecret (apply the new value to the target), TestSecret (verify the new value works), FinishSecret (promote the new version to current). Each rotation Lambda implements the four steps with the resource-specific logic.

### 4.2 The PostgreSQL Rotation Lambda

The PostgreSQL rotation Lambda creates a new strong password, applies it via ALTER USER on the database, tests it by connecting and running a benign query, and finishes by promoting the new version. The connection-test uses the new credential against the same database to validate end-to-end.

### 4.3 The Generic API Token Rotation

For APIs that support programmatic token rotation, the Lambda creates a new token via the provider's API, applies it (typically by storing it as the new secret value — the application picks it up on cache miss), tests it by making a benign API call, and finishes. For APIs without programmatic rotation, the Lambda surfaces an alert and requires a human-driven rotation cycle.

### 4.4 The Lambda Operations

The rotation Lambdas are themselves operated artifacts: they are versioned and deployed through the platform's IaC, they have CloudWatch metrics, they have error alerting. Lambda code follows the team's general Lambda-development conventions — clear logging, retries on transient failures, error-context preservation, idempotency.

## 5. Application Integration — Consuming Rotated Secrets

### 5.1 The Caching Trade-off

Applications cache secrets to avoid the API-call overhead on every request. The cache must be invalidated when rotation occurs. The SalisAuto practice uses a time-bounded cache with periodic refresh (typical TTL 5 minutes) — short enough that rotation propagates quickly, long enough that the API-call cost is manageable.

### 5.2 The Connection-Pool Handling

Database connection pools hold open connections authenticated with the old credential. Post-rotation, new connections use the new credential; existing connections continue with the old (still valid during grace period). The connection pool naturally drains as connections age out or are explicitly cycled.

### 5.3 The Retry-on-Authentication-Failure Pattern

In the rare event that a credential is invalidated before the cache refreshes, the application's retry logic catches the authentication failure, invalidates the cache, refetches the secret, and retries the operation. The retry ensures correctness without requiring strict cache-rotation coordination.

### 5.4 The Restart-Avoidance Imperative

The discipline is rotation without restart. Applications that require restart on rotation are heavyweight to operate (the rotation cascades through deployment workflows). The SalisAuto pattern adopts the cache-with-refresh approach to eliminate the restart dependency.

## 6. Observability and Alerting

### 6.1 The Rotation Success Signal

Every successful rotation publishes the event to CloudWatch with the secret ARN, the rotation timestamp, the Lambda duration, and the validation result. The success-event stream is the basis for the compliance reporting.

### 6.2 The Rotation Failure Alert

Rotation failures alert the secrets-on-call rotation. The alert payload includes the secret ARN, the failure stage (CREATE/SET/TEST/FINISH), the Lambda error context, and the runbook link. The on-call practice triages failures within the SLO window.

### 6.3 The Grace-Period Monitoring

The grace period (during which old credentials remain valid) is monitored — the residual connection count using old credentials, the time-since-rotation. Anomalous patterns (a residual connection count not draining as expected) surface investigation.

### 6.4 The Compliance Reporting

The compliance reporting workflow assembles, per period, the rotation log: per secret, the rotation timestamps, the success-failure status, the rotation Lambda version, and the audit-evidence reference. The report is the input to the quarterly compliance review.

## 7. Failure Modes and Recovery

### 7.1 The Resource Rejecting Rotation

The most common failure: the resource (database, API, OAuth server) rejects the rotation. PostgreSQL ALTER USER fails due to a connection limit; an API rejects the new token due to a provider issue; an OAuth server rejects the rotation due to a policy mismatch. The Lambda fails at SET; the rotation is rolled back; the alert fires; the operator investigates.

### 7.2 The Validation Failure

The Lambda's TEST step fails to validate the new value. The rotation Lambda abandons the rotation; the old value remains current; the alert fires. The validation failure usually points to a misconfiguration in the rotation Lambda itself.

### 7.3 The Application Cache Sync Lag

A spike in application errors immediately post-rotation usually indicates cache-sync lag. The pattern is short-lived (a minute or two) and self-resolves; the on-call's job is to confirm the resolution.

### 7.4 The Manual-Override Workflow

In extreme circumstances (a rotation cannot complete and a manual fix is needed), the secret can be set manually via the Secrets Manager console with strict audit logging. The manual-override is an exception process with documented justification.

## 8. Use Cases

**Use Case 1 — Weekly PostgreSQL Credential Rotation at Scale.** The platform team manages weekly rotation across 47 PostgreSQL credentials supporting 23 microservices in production. The rotations are scheduled Sunday 03:00 UTC (low-activity window). The Sunday rotation completes in 12 minutes on average; one failure per quarter typically points to a temporary database-side connection limit reached during the SET step (resolved by the rotation Lambda's retry on a 5-minute back-off). The annual audit notes the rotation discipline as a strength; the per-secret rotation evidence is produced in under 4 hours per quarter.

**Use Case 2 — ZATCA API Token Rotation with Provider Coordination.** ZATCA's API token rotation requires the SalisAuto-side rotation to coordinate with the ZATCA platform's identity issuance. The rotation Lambda calls ZATCA's token-issuance API, validates the new token's effective scope, applies it to the Secrets Manager secret, and validates by issuing a benign API call. The 90-day rotation cadence has run for 18 months with one failure that required a ZATCA-side coordination call; the integration's audit posture is materially stronger than the prior manual approach.

**Use Case 3 — Encryption Key Annual Rotation.** The encryption-key rotation (the data-encryption key wrapped by the customer-managed KMS key) runs annually. The rotation generates a new DEK, re-wraps it under the current KEK, deploys the new wrapped DEK to the application's secret reference, and retains the prior DEK for decryption of older data. The application's encryption library handles the DEK selection by version. The rotation completes in under 2 hours of operator-attended automation time including the validation cycle; the audit's encryption-key-management section finds no deficiencies.

## 9. Related Topics

- `theme_03/02_secrets_management.md` — Foundational secrets discipline
- `theme_03/24_certificate_lifecycle_management.md` — TLS certificate automation
- `theme_03/11_sbom_supply_chain_security.md` — Supply chain security context
- AWS Secrets Manager rotation Lambda patterns
- Compliance framework requirements (NCA, SAMA, ISO 27001)
- IAM access model for secret consumers

## 10. Sources

- AWS Secrets Manager documentation
- AWS rotation Lambda templates
- NCA Essential Cybersecurity Controls (ECC-1)
- SAMA Cybersecurity Framework
- ISO 27001 Annex A controls
- SalisAuto internal ADRs on secrets management

## 11. Audiences

- Platform engineering team operating Secrets Manager
- Security engineering team owning the rotation policy
- SRE on-call covering rotation events
- Service team engineers consuming rotated secrets
- Compliance team producing rotation evidence
- Audit-team contacts reviewing rotation discipline
