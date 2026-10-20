# Secrets Management — Rotation, Storage, Injection, and Local-Dev Workflow

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, SRE, security engineers, application developers, compliance officers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/16_security_architecture.md`, `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

A secret is any string that, if compromised, lets an attacker do something they should not — a database password, an API key for Stripe, a JWT signing key, a TLS private key, a webhook signing secret. Secret management is therefore the load-bearing edge between the codebase and a breach. SalisAuto's approach uses AWS Secrets Manager as the canonical store for production secrets, Doppler as the developer-experience layer that fronts it for local development, and HashiCorp Vault held in reserve as a candidate for a future on-premises or sovereign-cloud deployment. This document specifies the threat model and lifecycle that secrets must satisfy, the platform decisions and their trade-offs, the rotation cadence per secret class, the CI/CD injection path that gets secrets to runtime without ever touching the repository, and the local-dev workflow that gives engineers what they need without compromising the production posture. It is written for a platform engineer who will own the secret pipeline end-to-end.

---

## Table of Contents

1. The Threat Model — Why Secrets Are Different
2. Secret Classification and Lifecycle
3. Platform Decision — AWS Secrets Manager, Doppler, Vault
4. Rotation Policy Per Secret Class
5. CI/CD Secret Injection
6. Runtime Secret Loading
7. Local-Development Workflow
8. Detection, Auditing, and Incident Response
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. The Threat Model — Why Secrets Are Different

A regular configuration value (the API base URL, the maximum upload size, the feature-flag default) is sensitive only to availability. Get it wrong and the application breaks; get it stolen and the attacker learns nothing useful. A secret is sensitive to confidentiality first: if it is stolen, the attacker can act as us against our integrations, our data store, or our users.

The threat model the team protects against:

- **Repository compromise.** An attacker gains read access to the GitHub organisation. Every secret committed to the repository — even in deleted commits, even in private repositories — is assumed leaked.
- **CI runner compromise.** A pull request from a malicious actor runs CI on a runner that has secrets in its environment. Without careful scoping, the actor can exfiltrate those secrets.
- **Developer laptop compromise.** A developer's laptop is stolen, lost, or compromised by malware. Any secret cached locally is now in the attacker's hands.
- **Insider threat.** A departing engineer retains a copy of secrets they had legitimate access to.
- **Log leakage.** A secret accidentally appears in an application log, a Sentry breadcrumb, or a Datadog trace.
- **Memory dump.** A heap dump captured during debugging contains secret values.

The mitigations the team builds — repository scanning, scoped CI access, short-TTL credentials, regular rotation, structured-logger redaction, the principle of least privilege — all derive from this threat model.

### 1.1 The "Secret Sprawl" Problem

A secret in one place is manageable. A secret in fifteen places is not. Sprawl is the natural state of secrets — they propagate to CI configs, to environment files, to local machines, to provisioning scripts, to backup snapshots, to chat messages — and every copy is a leak vector.

The team's posture: there is one canonical location for every secret, and every other use is a reference to that location, not a copy.

## 2. Secret Classification and Lifecycle

### 2.1 Secret Classes

Not all secrets are equal. The team classifies them by sensitivity and rotation requirement:

| Class | Examples | Rotation cadence | Blast radius |
|---|---|---|---|
| Tier 1 — Crown jewel | DB master password, JWT signing key, ZATCA submission cert | 90 days (manual) | Catastrophic |
| Tier 2 — Provider keys | Stripe live key, Twilio token, OpenAI API key | 90 days | High |
| Tier 3 — Service-to-service | Internal service tokens, queue auth | 30 days (automated) | Medium |
| Tier 4 — Per-tenant | Per-tenant webhook secrets, per-tenant SSO certs | On request, on incident | Tenant-scoped |
| Tier 5 — Per-user | JWT access tokens, refresh tokens | Token expiry (15 min / 30 days) | User-scoped |

### 2.2 Lifecycle States

Every secret moves through a defined lifecycle:

```
   Pending → Active → Rotating → Retired → Destroyed
              │          │
              │          └── (old version still accepted during grace)
              │
              └── (current version used by all callers)
```

- **Pending.** The secret is generated but not yet in use. Used during planned rotation.
- **Active.** The current version. All callers use this.
- **Rotating.** Two versions coexist; callers may use either. This window is bounded.
- **Retired.** The old version is no longer accepted; the new version is the only active one.
- **Destroyed.** The old version is deleted from the secret store after the retention period.

The grace window for "Rotating" is the maximum time a long-running connection or cached token could outlive the rotation. For database credentials, 1 hour (long-running query timeout). For JWT signing keys, the maximum JWT TTL (15 minutes for access, 30 days for refresh). For ZATCA certificates, longer because of the regulatory rebinding cost.

## 3. Platform Decision — AWS Secrets Manager, Doppler, Vault

### 3.1 The Three Options Evaluated

The team evaluated three secret platforms during the 2024 architecture review:

| Dimension | AWS Secrets Manager | HashiCorp Vault | Doppler |
|---|---|---|---|
| Hosting | AWS-managed | Self-hosted (or HCP cloud) | SaaS |
| Cost (SalisAuto scale) | $200/month | $0 license + ops or $1k/month HCP | $300/month |
| Rotation | Native for RDS/Redshift; Lambda-based for custom | Native; rich engine selection | UI-driven; limited automation |
| Dynamic secrets | No | Yes (DB credentials per-request) | No |
| Multi-region | Replication built-in | Self-managed | SaaS — single region |
| Developer experience | CLI / SDK — middling | CLI / SDK — engineer-heavy | Best-in-class |
| Audit | CloudTrail | Built-in | Built-in |
| Sovereign-cloud potential | AWS-bound | Vendor-portable | Vendor-locked |
| KSA data-residency | `me-south-1` available | Self-controlled | US/EU only |
| IAM integration | Native to the rest of AWS | OIDC, role-based | Limited |

### 3.2 The Decision — AWS Secrets Manager + Doppler

The team's production architecture uses AWS Secrets Manager as the canonical secret store, with Doppler providing the developer-experience layer for local development and Doppler's GitHub Actions integration handling CI secret injection.

The reasoning:

- **AWS Secrets Manager for production runtime.** The application runs in AWS (`me-south-1` and `eu-west-1`). The IAM integration is native — the application's task role grants access to its secrets; no separate auth path is needed. The cost is moderate. The KSA-residency posture is straightforward.
- **Doppler for developer experience and CI.** Doppler's strength is developer ergonomics — a Mac engineer types `doppler run -- pnpm dev` and the application starts with the right secrets loaded into environment variables. The Doppler CLI handles environment switching, role-based access, and short-TTL credential issuance. Its GitHub Actions integration injects secrets at workflow-run time without storing them in GitHub.
- **Vault held in reserve.** A future requirement — sovereign-cloud deployment for a Saudi Arabian government tender, on-premises deployment for a defence customer, or sensitive workloads requiring dynamic-secret database access — would re-open the platform choice. Vault is the obvious candidate; the team has documented the migration path but not invested in it pre-need.

### 3.3 The Doppler-to-AWS Sync

Doppler is the source of truth for non-production environments (dev, staging). AWS Secrets Manager is the source of truth for production. A nightly job audits that production secrets are not also present in Doppler (no leakage) and that staging Doppler matches the documented schema (no drift).

```
       ┌───────────────┐
       │   Engineers   │ doppler run -- pnpm dev
       └───────┬───────┘
               │
       ┌───────▼───────┐         ┌──────────────────┐
       │    Doppler    │◄────────│  GitHub Actions  │
       │   (dev/stg)   │         │  (CI workflows)  │
       └───────────────┘         └────────┬─────────┘
                                          │
                                          │ (deploy job assumes IAM role)
                                          │
                                ┌─────────▼─────────┐
                                │  AWS Secrets Mgr  │
                                │     (prod)        │
                                └─────────┬─────────┘
                                          │
                                ┌─────────▼─────────┐
                                │  ECS / Lambda     │
                                │  task role reads  │
                                └───────────────────┘
```

### 3.4 What the Architecture Does Not Do

- It does not use Kubernetes Secrets (the cluster does run, but secrets are mounted from Secrets Manager via the AWS Secrets Store CSI driver).
- It does not use `.env` files committed to the repo (forbidden by the pre-commit hook).
- It does not use GitHub Secrets for runtime secrets (only for the bootstrap credentials that Doppler/Secrets-Manager use to authenticate).
- It does not store secrets in the database (with the exception of per-tenant encrypted webhook signing secrets, which are encrypted at rest with a KMS key whose use is logged).

## 4. Rotation Policy Per Secret Class

### 4.1 The 90/30/Token Cadence

The default rotation cadence:

- **Tier 1 (crown jewel):** 90 days. Manual. PR-driven. Documented in a rotation runbook.
- **Tier 2 (provider keys):** 90 days. Semi-automated. The new key is issued at the provider, written to Secrets Manager as `pending`, swapped to `active` after smoke tests, the old key retired after 24 hours.
- **Tier 3 (service-to-service):** 30 days. Fully automated via Secrets Manager rotation Lambda.
- **Tier 4 (per-tenant):** On request or on incident. No scheduled rotation.
- **Tier 5 (per-user):** Token expiry — access tokens 15 minutes, refresh tokens 30 days, refresh tokens are revocable.

### 4.2 The Database Master Credential Rotation

PostgreSQL credentials are rotated via Secrets Manager's built-in RDS rotation. The Lambda function:

1. Generates a new password.
2. Calls `ALTER USER` on the database with the new password.
3. Stores the new password in Secrets Manager as the new `AWSCURRENT` version.
4. Marks the old version as `AWSPREVIOUS`.
5. After a configurable wait (1 hour for SalisAuto, to outlive long queries), the old version is destroyed.

The application reads the credential from Secrets Manager on connection-pool creation. The Aurora-compatible connection driver supports refreshing the credential on connection-pool refresh (every 5 minutes), so within at most 5 minutes, the application is using the new credential without a deploy.

### 4.3 The JWT Signing Key Rotation

JWT signing keys are tier 1 — a leaked signing key allows an attacker to mint valid tokens for any user. The rotation runbook:

1. Generate a new signing key (Ed25519, generated in AWS KMS).
2. Add the new key to the JWKS (JSON Web Key Set) the application serves at `/.well-known/jwks.json`. The application now signs new tokens with the new key but verifies tokens against either key.
3. Wait 30 days (the maximum refresh-token TTL).
4. Remove the old key from the JWKS. Any token signed with the old key now fails verification.

This rotation cadence — 90 days with 30-day overlap — bounds the blast radius of a leaked signing key to at most 90 days of token-minting capability before the key naturally rotates out.

### 4.4 The Stripe/Provider Key Rotation

Stripe (and similar providers) supports key rotation through their dashboard. The runbook:

1. Generate a new key in the Stripe dashboard.
2. Write the new key to Secrets Manager as the `AWSCURRENT` version (the old key becomes `AWSPREVIOUS`).
3. Restart the API tasks (rolling restart, 5 minutes) so they pick up the new key.
4. Smoke-test: confirm payment processing works.
5. Disable the old key in the Stripe dashboard.

The old key remains in Secrets Manager's `AWSPREVIOUS` slot for 7 days as an audit reference, then is destroyed.

### 4.5 The Out-of-Band Rotation — Compromise Response

If a secret is suspected leaked (a CI log accidentally printed it, a contractor's laptop was lost, a security researcher reported it), the rotation is performed out-of-band, immediately, regardless of schedule. The runbook is identical to the scheduled rotation but with the grace window compressed to zero — the old credential is destroyed immediately, the new one takes over, and any caller that fails verification triggers an investigation.

The team has rehearsed this twice in production drills (no real compromise to date) and once after a Sentry breadcrumb was found to contain a Stripe test-mode key (low blast radius but exercised the process).

## 5. CI/CD Secret Injection

### 5.1 The "No Secrets in GitHub" Posture

GitHub Secrets is not the canonical secret store. The team uses GitHub Secrets only for one purpose: storing the OIDC trust-relationship configuration that allows GitHub Actions to assume an AWS IAM role. From that role, the workflow accesses Secrets Manager (or Doppler) directly.

This design has two virtues:

- **Short-TTL credentials.** The IAM role's temporary credentials live for 60 minutes. A leaked GitHub Actions log shows a token that is already expired.
- **Scoped to the workflow.** The IAM role's trust policy restricts which workflows can assume it — branch, environment, repository all constrain access. A pull request from a fork cannot assume the production deploy role.

### 5.2 The OIDC Trust Relationship

```yaml
# .github/workflows/deploy.yml
permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789:role/github-actions-deploy-prod
          aws-region: me-south-1
      - run: ./scripts/deploy.sh
```

The IAM role's trust policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::123456789:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:salisauto/api:environment:production"
      }
    }
  }]
}
```

The condition restricts the role to workflows targeting the `production` environment in the `salisauto/api` repository. A workflow in a different repository, or in a non-production environment, cannot assume the role.

### 5.3 The Deploy Job's Secret Access

The deploy job retrieves secrets from Secrets Manager at deploy time and writes them into the ECS task definition. The application sees them as environment variables at runtime.

A critical pattern: secret values do not flow through GitHub Actions output variables. They are read from Secrets Manager and passed directly to the ECS API. A workflow that printed a secret value to the log would be a leak — the team's CI lint enforces that no `echo "$VAR"` for any variable named `*SECRET*` or `*KEY*` is permitted.

### 5.4 GitHub Actions Hardening

Additional CI hardening:

- **No `pull_request` triggers run secret-aware jobs.** A pull request from a fork runs only the lint, type-check, and test jobs. The deploy job runs only on `push` to `main` and `release/*`.
- **Allowed actions list.** GitHub Actions are restricted to a curated allowed-list (the organisation's verified third-party actions plus first-party `aws-actions/*` and `actions/*`).
- **Self-hosted runner avoidance.** The team uses GitHub-hosted runners exclusively. Self-hosted runners create a persistent infrastructure surface; the team prefers the ephemeral guarantee.

## 6. Runtime Secret Loading

### 6.1 The Boot-Time Load

The Node.js application loads secrets at process boot, via a startup module:

```typescript
// src/config/secrets.ts
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

const client = new SecretsManagerClient({ region: process.env.AWS_REGION });

interface Secrets {
  DATABASE_URL: string;
  JWT_SIGNING_KEY: string;
  STRIPE_SECRET_KEY: string;
  TWILIO_AUTH_TOKEN: string;
  OPENAI_API_KEY: string;
  ZATCA_SUBMISSION_CERT: string;
}

export async function loadSecrets(): Promise<Secrets> {
  const arn = process.env.SECRETS_ARN;
  const response = await client.send(new GetSecretValueCommand({ SecretId: arn }));
  return JSON.parse(response.SecretString!) as Secrets;
}
```

The `SECRETS_ARN` environment variable is injected by ECS task definition; the IAM task role grants `secretsmanager:GetSecretValue` for that ARN only.

### 6.2 The In-Memory Cache

Secrets are held in memory; they are not written to disk and they are not logged. The `pino` redaction config (see observability architecture document) blanks out the keys that match secret-naming patterns.

### 6.3 The Refresh Loop

A background timer refreshes the secret cache every 5 minutes. When the database master credential rotates, the application picks up the new credential at the next connection-pool refresh without a deploy. The pattern:

```typescript
let secrets: Secrets | null = null;

async function refreshSecrets() {
  try {
    secrets = await loadSecrets();
    log.info({ event: 'secrets_refreshed' });
  } catch (err) {
    log.error({ event: 'secrets_refresh_failed', err });
    // Do not throw — the cached version remains valid.
  }
}

setInterval(refreshSecrets, 5 * 60 * 1000);
```

The refresh failure is logged but does not crash — the cached secrets remain valid. A separate alert fires if refreshes have failed for more than 30 minutes.

### 6.4 The Memory-Dump Discipline

If the application crashes and dumps core, the secrets are in the dump. The team's posture:

- Core dumps are disabled in production (`ulimit -c 0`).
- Heap dumps are taken only on-demand during debugging, stored encrypted, and destroyed within 7 days.
- The `/proc/<pid>/environ` file is not readable by other processes (the container runs the app as a non-root user; ECS task roles do not grant access).

## 7. Local-Development Workflow

### 7.1 The Goal

A new engineer onboarding should clone the repository, run `doppler run -- pnpm dev`, and have a working local stack within 30 minutes. They should never need to copy a secret value by hand. They should never accidentally commit a secret. They should have access only to development secrets, never production.

### 7.2 The Doppler Setup

The engineer installs the Doppler CLI, runs `doppler login` (which opens a browser and authenticates via Google SSO), and selects the `salisauto-api / dev` project/environment. The Doppler CLI now has a short-TTL credential (8 hours) to read the dev secrets.

The application's `package.json`:

```json
{
  "scripts": {
    "dev": "vite",
    "dev:server": "tsx watch src/server.ts",
    "dev:full": "doppler run -- concurrently 'pnpm dev' 'pnpm dev:server'"
  }
}
```

The engineer types `pnpm dev:full`. Doppler fetches the dev secrets, injects them as environment variables, and the application starts.

### 7.3 The Permission Model

Engineers have read access to `dev` and `staging` Doppler environments. They have no access to `production` Doppler (because there is no `production` Doppler — production secrets live in AWS Secrets Manager). Only the deploy pipeline can read production secrets, via the OIDC-assumed IAM role.

The implication: an engineer cannot debug a production incident by "just reading the prod secret to reproduce." The path is deploy code with logging to staging, escalate to SRE if reproduction in production is required, never copy production secrets to a laptop.

### 7.4 The Pre-Commit Hook

The repository has a `husky` pre-commit hook that runs `gitleaks` (an open-source secret scanner) against staged changes. Any commit that contains a string matching the secret patterns (AWS access keys, Stripe keys, JWT-like strings, high-entropy hex blobs, `BEGIN PRIVATE KEY` blocks) is rejected with an error message and a link to the secret-handling guide.

`gitleaks` runs again in CI on every PR. If a secret somehow slipped through the local hook, CI catches it.

### 7.5 The "What If I Need a Real Secret Locally" Question

Sometimes an engineer needs to debug against a real provider — a real Stripe webhook, a real Twilio SMS, a real OpenAI completion. The path:

- The dev Doppler environment contains *test-mode* provider keys (Stripe test mode, Twilio sandbox, OpenAI sandbox). These are the engineer's default.
- For testing against live provider sandboxes, the engineer requests temporary access (via Slack `/secrets-request`) and a 4-hour scoped credential is issued.
- Live production keys are never issued to engineer laptops, ever, for any reason. Debugging a production-only issue happens via deploy with feature flag and observability.

## 8. Detection, Auditing, and Incident Response

### 8.1 Secret-in-Repository Detection

`gitleaks` runs in CI on every PR. The team also runs an organisation-wide GitHub secret scanning subscription that scans every commit (including private commits) for known secret patterns. Both surfaces converge on the same goal: a secret committed to a repository is detected within seconds, before it merges to `main`.

### 8.2 Secret-in-Log Detection

The log pipeline runs a streaming detection job that scans for secret patterns in `pino` output. If a high-entropy string matching the secret heuristics appears, the log line is quarantined, the alert fires to `#oncall-security`, and the rotation runbook for the matched secret tier is triggered.

### 8.3 The Secrets Manager Audit Trail

CloudTrail logs every Secrets Manager API call: who accessed which secret, when, from what IP. The audit log is exported to the centralised log aggregator. The team reviews:

- Unexpected access patterns (a CI workflow accessing a secret outside its normal pattern).
- After-hours access (a developer-role IAM principal accessing a production secret at 03:00).
- Cross-region access (a `me-south-1` workload accessing an `eu-west-1` secret).

Anomalies open an investigation ticket.

### 8.4 The Compromise-Response Runbook

A secret is suspected compromised — what now? The runbook:

1. **Acknowledge the report.** The reporter (whether automated alert, Sentry breadcrumb, or human report) opens an incident ticket.
2. **Identify the secret.** Which secret? Which tier? What is its blast radius?
3. **Rotate.** Following the appropriate rotation runbook, immediately.
4. **Revoke.** Disable the old credential at the source (revoke the Stripe key in the Stripe dashboard; drop the PostgreSQL role; rotate the JWT signing key out of the JWKS).
5. **Investigate.** What was the leak path? Was the secret used during the leak window? CloudTrail analysis (for AWS-issued secrets), provider audit-log review (for Stripe etc.), database audit-log review (for DB credentials).
6. **Notify.** If the secret's compromise has tenant or user impact, the breach-notification process triggers (PDPL 72-hour notification, GDPR 72-hour notification, customer contractual notification windows).
7. **Post-mortem.** What was the path of leakage? What process improvement closes that path?

### 8.5 Drills

The team runs quarterly compromise-response drills. A randomly selected secret is "compromised" (rotated out-of-band per the runbook). The on-call exercises the runbook end-to-end. Bug fixes — runbook clarifications, broken rotation Lambdas, missing alerting — are filed against the drill's after-action review.

## 9. Use Cases

### Use Case 1 — Routine 90-Day Stripe Key Rotation

It is the first Monday of February. The Stripe production key is 87 days old. The rotation runbook fires automatically as a Linear ticket assigned to the on-call SRE. The SRE generates a new key in the Stripe dashboard, writes it to Secrets Manager via the rotation Lambda, restarts the API tasks (rolling restart in 4 minutes), smoke-tests a payment, and disables the old key in the Stripe dashboard. The CloudTrail audit log records the rotation. Total elapsed time: 22 minutes. Zero user-visible impact.

### Use Case 2 — A Developer Almost Commits a Secret

A new engineer is debugging the OpenAI integration and pastes their personal OpenAI key into a test file for a quick experiment. They forget to remove it before committing. The `gitleaks` pre-commit hook catches the high-entropy string matching the OpenAI key pattern. The commit is rejected with an error message pointing to the secrets guide. The engineer removes the literal and uses `process.env.OPENAI_API_KEY` instead. The commit succeeds. No secret reached the repository.

### Use Case 3 — Sentry Breadcrumb Leaks a Test Key

A monthly audit of Sentry breadcrumbs surfaces a Stripe test-mode key value embedded in an error report. Investigation: the error report contained the raw request body, which included a header that should have been redacted. The team's response:

- The test key is rotated (low priority — test mode, no production blast radius).
- The Sentry `beforeSend` hook is updated to redact the `stripe-signature` header explicitly.
- The redaction list is reviewed and expanded.
- A test is added that fails if the new pattern is not redacted.

### Use Case 4 — Engineer Departure

A backend engineer resigns. Their two-week notice begins. On their last day, the offboarding runbook executes:

- Their Doppler access (dev and staging) is revoked.
- Their GitHub access is removed.
- Their AWS IAM user is deactivated.
- Their SSO account is suspended.
- A 7-day "watch" is set on the secrets they had access to — anomalous use of those secrets pages.

They had no production secret access; rotation is not required. If they had been on a production-on-call rotation, the production database master credential and the JWT signing keys would be rotated as a precaution.

### Use Case 5 — Database Credential Auto-Rotation

The Lambda function rotates the PostgreSQL master credential at 02:00 KSA. The new password is written to Secrets Manager, the database `ALTER USER` succeeds, the new credential becomes `AWSCURRENT`. At the next connection-pool refresh (within 5 minutes), the API tasks pick up the new credential. The old credential is destroyed after 1 hour. The CloudWatch metric tracks the rotation success. No on-call action is required; the rotation is invisible to users.

## 10. Related Topics

- `01_cicd_pipeline.md` (theme 03) — How CI workflows access secrets.
- `02_observability_architecture.md` (theme 03) — Log redaction patterns.
- `_TOPIC_FULL/16_security_architecture.md` — Security architecture parent.
- `_TOPIC_FULL/17_compliance_pdpl_gdpr.md` — Breach notification timelines.
- `_TOPIC_FULL/22_release_engineering.md` — Deploy-time secret injection.

## 11. Sources

- OWASP. *Secrets Management Cheat Sheet.* OWASP Foundation, 2024 edition.
- AWS. *AWS Secrets Manager User Guide.* Vendor documentation, 2025.
- HashiCorp. *Vault Documentation.* Open-source documentation, 2025.
- Doppler. *Doppler Documentation.* Vendor documentation, 2025.
- NIST SP 800-57. *Recommendation for Key Management.* National Institute of Standards and Technology, 2020.
- GitHub. *Security Hardening for GitHub Actions.* GitHub documentation, 2025.
- Zach Wasserman. *Secret rotation: the boring detail that prevents breaches.* InfoQ, 2023.
- Internal: SalisAuto secret-rotation runbook and offboarding checklist.

## 12. Audiences

- **Platform engineers** — primary owners of the secret-management infrastructure.
- **SRE** — owners of rotation, incident response, and compromise drills.
- **Security engineers** — auditors and policy-setters.
- **Application developers** — consumers of secrets in local dev and runtime code.
- **Compliance officers** — auditors for SOC 2 CC6.1, PDPL Article 19, GDPR Article 32.
- **Enterprise prospects** — technical-trust evidence (we protect their integrations).
- **Acquirer due-diligence** — security-maturity evidence.
