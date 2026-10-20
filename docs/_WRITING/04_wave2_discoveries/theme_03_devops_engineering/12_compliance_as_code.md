# Compliance as Code — OPA, Conftest, and Policy-as-Code in the SalisAuto Pipeline

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, SRE, security engineers, compliance officers, release engineers, engineering managers, audit
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/19_security_posture.md`, `_TOPIC_FULL/22_release_engineering.md`

---

## Executive Summary

Compliance written in documents is compliance the system does not enforce. The gap between a policy ("all S3 buckets must have encryption-at-rest enabled") and the running cloud account is a manual review, a spreadsheet, and a quarterly audit cycle that is always behind the infrastructure's actual state. Compliance-as-code closes the gap by expressing policy in a machine-evaluable language, embedding the evaluator in CI/CD and at runtime, and refusing changes that violate policy at the moment they are proposed. SalisAuto's compliance-as-code stack is Open Policy Agent (OPA) for runtime evaluation, Conftest for CI evaluation, Rego as the policy language, Kyverno for Kubernetes admission, and a policy registry that tracks every rule's owner, justification, and exception. This document specifies the architecture, the policy taxonomy, the development workflow for new policies, and the operational discipline that prevents policy-as-code from becoming an undebuggable black box.

---

## Table of Contents

1. Why Compliance-as-Code Is the Only Scalable Compliance
2. The Open Policy Agent and the Rego Language
3. Pipeline Evaluation with Conftest
4. Runtime Evaluation with OPA and Kyverno
5. The Policy Taxonomy and the Policy Registry
6. The Policy Development Workflow
7. Exceptions, Waivers, and the Audit Trail
8. Anti-Patterns and Operational Discipline
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Compliance-as-Code Is the Only Scalable Compliance

Manual compliance does not scale with infrastructure velocity. Consider the simple SOC 2 requirement: "encryption at rest for all customer data stores." In a small system with three databases, the auditor checks each one annually. In SalisAuto's current footprint — dozens of managed databases, hundreds of S3 buckets, multiple Redis caches, several Elasticsearch clusters, all created and destroyed on a Terraform cycle — the manual check is impossible to keep current.

The four failure modes of manual compliance:

- **Latency.** The compliance state of the system today is unknown; the team knows the state as of the last audit, weeks or months ago.
- **Sample bias.** Auditors check a sample. The unchecked majority's compliance is asserted, not verified.
- **Drift.** Even a system that was compliant at deployment can drift — a manual console change, a third-party tool's reconfiguration, an inherited resource from a merger.
- **Reactive cycle.** Findings produce remediation work after the fact, often weeks or months after the violation occurred. The blast radius is whatever happened between the violation and the audit.

Compliance-as-code closes each gap:

- **Latency disappears.** Every change is evaluated at the moment it is proposed (in CI) and at the moment it is applied (at admission). The compliance state is current to the last commit.
- **Sample bias disappears.** Every resource is evaluated, not a sample.
- **Drift is caught.** The runtime evaluator continuously evaluates the live state and surfaces violations.
- **Cycle is preventive.** Violations are refused, not remediated.

The trade-off: writing policy as code is harder than writing policy as a paragraph. The team accepts the trade-off because the alternative (manual review at production velocity) is impossible.

## 2. The Open Policy Agent and the Rego Language

### 2.1 What OPA Is

Open Policy Agent (OPA) is a general-purpose policy engine. It takes:

- **A policy** written in Rego, OPA's declarative policy language.
- **An input** (any JSON document — a Kubernetes resource, a Terraform plan, an HTTP request, a Kafka message).
- **A query** (the boolean or value the policy evaluates).

OPA returns the query's result. The engine is agnostic about the input's shape — the same engine that evaluates a Kubernetes Pod's `securityContext` can evaluate a Terraform plan's `aws_s3_bucket` block.

OPA's design choices:

- **Decision is separate from enforcement.** OPA makes decisions; something else acts on them. This separation makes OPA composable with any system that can call its API.
- **The policy is data.** Policies are bundled, signed, versioned, and distributed like any other artifact. The team's policy bundle has a Git history, a release pipeline, and a deployment.
- **Decisions are explainable.** OPA can produce a trace of which rules contributed to a decision. This is essential when a developer asks "why did my change fail?"

### 2.2 The Rego Language

Rego is a declarative language with a syntax that takes adjustment. A simple policy — "no S3 buckets without encryption":

```rego
package salisauto.s3

deny[msg] {
    input.resource_type == "aws_s3_bucket"
    not input.values.server_side_encryption_configuration
    msg := sprintf("S3 bucket %s missing encryption configuration", [input.address])
}
```

The `deny` rule produces a violation message when the conditions match. Conventionally, policy bundles define `deny[msg]` (a set of violation messages) and the pipeline gate fails the build if the set is non-empty.

Rego's features the team relies on:

- **Set comprehensions** — collect all matching items into a set.
- **Aggregation** — count, sum, group by.
- **External data** — load reference data (the approved package list, the allowed-region list) and reference it from policies.
- **Functions** — package helper logic for reuse.

The team's Rego style guide is documented in the policy repository; it emphasises clarity over cleverness. Rego rewards explicit, verbose policies over elegant one-liners.

### 2.3 Why Rego, Not a General-Purpose Language

Teams sometimes argue for writing policies in Python or TypeScript — languages everyone knows. The team's position:

- **Rego is auditable.** A Python policy can do anything, including make HTTP calls and read environment variables. A Rego policy is a pure function of its input and the loaded data. Auditing a Rego policy means reading the policy; auditing a Python policy means reasoning about the universe of side effects.
- **Rego is evaluable in many places.** The same Rego runs in CI (via Conftest), in Kubernetes admission (via Gatekeeper), in API gateways (via Envoy + OPA), and in custom services (via the OPA library). A Python policy would have to be re-implemented in each context.
- **Rego is deterministic.** Same input, same data, same policy → same result, every time. This is a property the team values for audit and for debugging.

The Rego learning curve is real and is the main argument against. The team's counter: policy is a high-leverage artifact written once and read many times. The investment in fluency is recovered in the first few policies.

## 3. Pipeline Evaluation with Conftest

### 3.1 The Pipeline Gates

Conftest is a CLI wrapper that runs Rego policies against structured input files (YAML, JSON, HCL, Dockerfile, etc.). The team's CI pipeline runs Conftest at several stages:

- **On Terraform plans** — refuse infrastructure changes that violate cloud policy.
- **On Kubernetes manifests** — refuse application deployments that violate runtime policy.
- **On Dockerfiles** — refuse images that violate the base-image policy.
- **On policy itself** — refuse policy changes that violate the meta-policy (every policy must have an owner, a rationale, a test).

A simplified Terraform gate:

```
terraform plan -out=tfplan
terraform show -json tfplan > plan.json
conftest test plan.json --policy ./policy/terraform/
```

The conftest run produces violation messages; the CI job fails if any are produced. The developer sees the failure inline, alongside the messages, and can iterate locally before pushing again.

### 3.2 The Local Iteration Loop

A common policy failure mode: the developer sees a failure in CI, edits, pushes, waits for CI, sees a different failure, edits, pushes, waits. The loop is slow and frustrating; engineers come to see the policy gate as friction rather than as help.

The team's countermeasure: every policy is runnable locally. A developer makes a Terraform change, runs:

```
make policy-check
```

— and gets the same evaluation that CI will produce, in seconds. The CI run is a confirmation, not a discovery. The local check is part of the engineer's pre-commit habit.

### 3.3 The Test Discipline

Every policy ships with tests. A test specifies an input and the expected decision:

```rego
package salisauto.s3.test

test_unencrypted_bucket_denied {
    deny[_] with input as {
        "resource_type": "aws_s3_bucket",
        "address": "aws_s3_bucket.test",
        "values": {}
    }
}

test_encrypted_bucket_allowed {
    count(deny) == 0 with input as {
        "resource_type": "aws_s3_bucket",
        "address": "aws_s3_bucket.test",
        "values": {
            "server_side_encryption_configuration": [{"rule": [{"apply_server_side_encryption_by_default": [{"sse_algorithm": "AES256"}]}]}]
        }
    }
}
```

Policies without tests are refused. The team's experience: an untested policy will eventually fire on a case the author did not anticipate; the tests pin down the policy's intent.

## 4. Runtime Evaluation with OPA and Kyverno

### 4.1 Why Runtime Evaluation Is Necessary

Pipeline evaluation catches everything the team applies through the pipeline. It does not catch:

- Changes made out-of-band (a manual `kubectl edit`, a console action in the cloud provider).
- Drift introduced by a controller (an autoscaler, a third-party operator).
- State the pipeline did not see (resources created before the policy existed; resources created by another team).

Runtime evaluation closes these gaps. The runtime evaluator:

- Inspects the live state of the cluster or the cloud account.
- Evaluates policy against every resource.
- Surfaces violations.
- Optionally refuses changes (when integrated as an admission webhook).

### 4.2 Kyverno for Kubernetes Admission

For Kubernetes, the team uses Kyverno. Kyverno is admission-controller-native, expresses policy in YAML (easier than Rego for Kubernetes-specific cases), and integrates with the cluster's RBAC.

A simple Kyverno policy — "all production Pods must have resource limits":

```yaml
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: require-resource-limits
spec:
  validationFailureAction: Enforce
  rules:
  - name: check-limits
    match:
      any:
      - resources:
          kinds: [Pod]
          namespaces: [prod-*]
    validate:
      message: "Production Pods require CPU and memory limits"
      pattern:
        spec:
          containers:
          - resources:
              limits:
                memory: "?*"
                cpu: "?*"
```

A Pod creation without limits is refused at admission; the namespace's deploying user sees the rejection immediately.

### 4.3 OPA for Non-Kubernetes Cases

For non-Kubernetes runtime evaluation (Kafka topic creation, internal API gateway requests, custom services that need policy evaluation), the team runs OPA as a sidecar or as an embedded library. The OPA bundle is the same as the Conftest bundle — one source of policy truth, multiple evaluation points.

### 4.4 The Continuous Scan

In addition to admission, the team runs a continuous scan that evaluates policy against the live cluster state every 15 minutes. Violations are surfaced as metrics (`policy_violations_total`) and as Linear tickets (when the violation persists past a grace period).

The continuous scan is the safety net. Admission catches new changes; the scan catches drift, exception expiries, and policies introduced after the violating resource was created.

## 5. The Policy Taxonomy and the Policy Registry

### 5.1 The Taxonomy

Not all policies are equal. The team classifies policies into a small set of categories:

| Category | Description | Default action |
|----------|-------------|----------------|
| Mandatory | Required for compliance (SOC 2, ZATCA, PDPL). | Deny on violation, no exception without compliance review. |
| Security | Reduce attack surface. | Deny on violation, exception requires security review. |
| Operational | Reliability and operability. | Warn in CI; deny in production. |
| Cost | Resource and cost controls. | Warn in CI; manager approval to override. |
| Best practice | Style and convention. | Warn only; never deny. |

A policy's category determines its severity, its enforcement mode, and the process for exceptions. The category is encoded in the policy's metadata, not in the policy name; the registry tracks the mapping.

### 5.2 The Policy Registry

Every policy is registered in a Git-controlled YAML file:

```yaml
- id: SAL-S3-001
  name: s3_bucket_encryption_required
  category: mandatory
  description: All S3 buckets must have SSE configured.
  rationale: SOC 2 CC6.1 — encryption at rest for customer data.
  owner: security-team
  created: 2024-09-12
  rego_path: policy/terraform/s3_encryption.rego
  test_path: policy/terraform/s3_encryption_test.rego
  exceptions:
  - id: EX-2025-014
    bucket: logs-temp-archive
    rationale: Archival bucket, no customer data; encryption added in Q2 2026.
    approved_by: ciso
    expires: 2026-06-30
```

The registry serves three purposes: it is the audit artifact (an auditor can read the registry and see every policy, its rationale, and its exceptions); it is the deployment manifest (the CI build of the policy bundle consumes the registry); and it is the developer's discovery surface (a developer can search the registry to understand why a policy exists).

### 5.3 The Mapping to Standards

Each policy is mapped to one or more compliance standards (SOC 2 control IDs, ZATCA requirements, ISO 27001 controls). The mapping is in the registry. The audit team's quarterly compliance report is generated from the registry: for each control, list the policies that enforce it, the resources they apply to, and any active exceptions.

The generated report replaces what was previously a quarter-long manual evidence-collection exercise.

## 6. The Policy Development Workflow

### 6.1 Proposing a New Policy

A new policy starts as a Git PR to the policy repository. The PR includes:

- The Rego (or Kyverno YAML).
- The tests.
- The registry entry (with rationale, owner, mapping).
- A "dry-run analysis" — the policy's evaluation against the current state, listing how many resources would violate it.

The dry-run analysis is critical. Many proposed policies, when first evaluated, would fire against hundreds of existing resources. The PR author must either propose a remediation plan, file exceptions for the existing resources, or scope the policy to apply only to new resources.

### 6.2 The Review

Policy PRs are reviewed by:

- The owning team (security, platform, finance, etc.).
- A platform engineer (for policy-engine sanity — is the Rego correct? does it cover edge cases?).
- For mandatory category policies, a compliance representative.

The review is technical and substantive — it is not a rubber stamp. The team's experience: policies that pass without scrutiny become noise; policies that are debated produce clearer rules.

### 6.3 The Rollout

A new policy ships in stages:

- **Stage 1 (dry-run):** the policy is loaded with `warn` action. CI and the continuous scanner produce violation reports; no changes are refused.
- **Stage 2 (sample enforce):** the policy applies in `deny` mode to a sample (one namespace, one account).
- **Stage 3 (full enforce):** the policy applies in `deny` mode everywhere.

The stages are gated by the registry's `enforcement_stage` field. Each stage lasts long enough to surface unanticipated issues; mandatory policies move through stages faster than best-practice policies.

### 6.4 The Decommissioning

Policies that no longer make sense are decommissioned, not silently ignored. The decommissioning PR:

- Removes the policy.
- Records the decommissioning in the registry's history.
- Documents the rationale (the standard was superseded; the control is now implemented elsewhere; the policy was wrong).

Decommissioned policies are part of the audit trail. A future auditor asking "why did policy SAL-S3-001 disappear?" reads the history and gets the answer.

## 7. Exceptions, Waivers, and the Audit Trail

### 7.1 The Need for Exceptions

A blanket policy with no exception mechanism is unworkable. Real systems have edge cases — a legacy resource that cannot be modified before a migration, a partner integration with non-standard requirements, a research environment with different needs. The policy framework must accommodate exceptions without becoming an exception-driven free-for-all.

### 7.2 The Exception Mechanism

An exception is a registry entry that grants a specific scope (a resource, a namespace, a project) an exemption from a specific policy. The entry includes:

- The granted scope.
- The justification.
- The approver (who has authority to grant the exception).
- The expiry date (no exception is open-ended).
- The remediation plan (what will eliminate the need for the exception).

The exception is consumed by the policy engine — the policy's evaluation checks for an active, non-expired exception before producing a violation.

### 7.3 The Expiry Discipline

Every exception has an expiry, default 90 days. At T-7 days from expiry, the owning team is notified. At T-0, the exception falls off; the policy re-applies; violations begin to appear. The team must either renew the exception (with re-justification) or remediate.

The discipline prevents the exception graveyard — the file of "temporary" exemptions that accumulate for years.

### 7.4 The Audit Surface

The exception registry is the most-inspected artifact in any compliance audit. A clean registry — small number of exceptions, all current, all with documented remediation — tells the auditor that the team's compliance posture is genuine. A cluttered registry — hundreds of exceptions, many expired-and-renewed-without-remediation — tells the auditor that the policy framework is theatre.

The team's quarterly review includes an exception cleanup: an explicit pass to close, renew, or escalate every exception over 90 days old.

## 8. Anti-Patterns and Operational Discipline

### 8.1 The Anti-Patterns

- **The policy-as-suggestion.** A policy in warn-only mode that never moves to enforce. The signal is noise; engineers learn to ignore it. The team's rule: every policy has a date by which it will move to enforce, or be retired.
- **The undebuggable Rego.** A policy that fires "Pod denied" without a useful message. The developer cannot diagnose. The team's rule: every deny message names the resource, the rule, and the remediation.
- **The grandfather-exception explosion.** Hundreds of exceptions for "existing resources, will fix later." The intent is reasonable; the execution becomes permanent. The team's countermeasure: grandfather exceptions are time-bound and roll up into a single tracked initiative (e.g. "Q2 2026: remediate the 47 legacy S3 buckets without encryption").
- **The policy that no one owns.** Policy in the bundle without an owner in the registry. When it fires unexpectedly, no one is accountable for triage. The team's rule: orphan policies are removed.
- **The shadow policy.** A policy enforced manually in code review but not codified. Engineers feel an arbitrary rule; the rule is invisible to new joiners. The team's rule: if it's a rule, it's in the registry.

### 8.2 The Operational Discipline

- **Weekly policy review.** Platform team reviews the policy violation metrics and the exception expiry queue weekly.
- **Quarterly policy audit.** Security and compliance jointly audit the registry, exception status, and policy-to-control mapping quarterly.
- **Annual policy retrospective.** A full review of the policy framework's effectiveness — which policies fired most, which produced the most exceptions, which prevented incidents (and how does the team know?).

### 8.3 The Observability

```
                +------------------+
                | Conftest (CI)    +----+
                +------------------+    |
                                        |
                +------------------+    |    +----------------+
                | Kyverno (admit)  +-------->+ OPA decision   |
                +------------------+    |    | log (OTLP)     |
                                        |    +-------+--------+
                +------------------+    |            |
                | OPA scan (cron)  +----+            v
                +------------------+         +----------------+
                                             | Datadog        |
                +------------------+         | policy_decisions|
                | Registry (Git)   |         +----------------+
                +------------------+
```

Every policy decision (allow, deny, with rule, with input metadata) is logged to a central decision sink. The team's dashboards show:

- Decisions per policy per day.
- Top-firing deny rules.
- Top-violating teams or namespaces.
- Decision latency (OPA must be fast enough not to slow the pipeline).

The decision log is also an audit asset: every compliance question — "show me every change refused by SAL-S3-001 in Q3 2025" — has a queryable answer.

## 9. Use Cases

### Use Case 1 — The Public-Bucket Refusal

A Q3 2025 PR proposed an S3 bucket with `acl = "public-read"` to host static marketing assets. The Conftest gate fired SAL-S3-002 (no public buckets without explicit waiver) and the build failed. The PR author opened a conversation with security; the decision was to use the CDN's signed-URL flow instead. The policy steered the architecture choice; no public bucket reached production.

### Use Case 2 — The Drift Detection

In Q4 2025, the continuous scan surfaced a Redis cluster in the staging account whose at-rest encryption had been disabled. The change had been made via the AWS console by a contractor during a debugging session and was not in Terraform. The team's response: re-enable encryption, reset the contractor's access policy, and add a policy to refuse Terraform plans that include manual-state-drift markers. The drift was caught and fixed within 18 hours of the change; without the continuous scan, it could have persisted indefinitely.

### Use Case 3 — The Audit Time Savings

The Q4 2025 SOC 2 audit asked for evidence of encryption-at-rest enforcement. In prior years, the team produced a sample of resources and screenshots showing the encryption configuration. In 2025, the team produced the policy registry entry (SAL-S3-001), the policy decision log for the audit period (every refusal and every allow), and the exception registry (one active exception, with a clear remediation plan). The auditor's request was satisfied in 30 minutes; the equivalent evidence collection in 2024 had taken 12 person-days.

## 10. Related Topics

- `11_sbom_supply_chain_security.md` (this theme) — Attestations consumed by OPA policies.
- `08_database_migration_safety.md` (this theme) — Migration policies enforced by Conftest.
- `02_secrets_management.md` (this theme) — Policies preventing secret-in-config violations.
- `_TOPIC_FULL/19_security_posture.md` — Compliance frameworks the policies enforce.
- `_TOPIC_FULL/22_release_engineering.md` — Release pipeline that hosts the gates.

## 11. Sources

- Tim Hinrichs and Torin Sandall. *Open Policy Agent: Policy-as-Code for Cloud Native Environments.* CNCF, 2021.
- CNCF. *Open Policy Agent documentation.* https://www.openpolicyagent.org
- Instrumenta. *Conftest documentation.* https://www.conftest.dev
- Kyverno project. *Kyverno documentation.* https://kyverno.io
- AICPA. *Trust Services Criteria (SOC 2).* 2017 (revised 2022).
- ZATCA. *E-invoicing implementation regulations.* 2021-2023 phases.
- Saudi Data and AI Authority. *Personal Data Protection Law (PDPL).* 2023.
- CIS. *Benchmarks for Kubernetes, AWS, and Docker.* Various.
- Internal: SalisAuto policy registry and quarterly compliance reports.

## 12. Audiences

- **Platform engineers** — author and operate the policy framework.
- **SRE** — operate OPA, Kyverno, and the continuous scanner.
- **Security engineers** — own the security and mandatory policy categories.
- **Compliance officers** — own the registry's standards mapping and the audit interface.
- **Release engineers** — operate the CI gates that enforce policy.
- **Engineering managers** — defend the policy investment and own exception expiries.
- **Audit** — consume the registry, the decision log, and the exception history as evidence.
- **New-hire engineers** — learn the local policy check and the exception workflow during onboarding.
