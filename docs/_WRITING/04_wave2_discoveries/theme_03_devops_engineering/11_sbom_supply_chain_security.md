# SBOM and Supply Chain Security — Syft, CycloneDX, SLSA, and Sigstore at SalisAuto

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, SRE, security engineers, release engineers, compliance officers, engineering managers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/22_release_engineering.md`, `_TOPIC_FULL/19_security_posture.md`

---

## Executive Summary

A modern web application is mostly code the team did not write. The SLIS-GMS platform's container image contains hundreds of transitive dependencies, dozens of base-image system packages, several language runtimes, and a small number of binary artifacts pulled from the wider ecosystem. When an upstream is compromised — through a typosquat, a maintainer takeover, a build-system poisoning — every consumer downstream inherits the compromise. SalisAuto's supply chain security programme produces a Software Bill of Materials (SBOM) for every build, attests the build's provenance against the SLSA framework, signs every artifact with Sigstore's keyless flow, and verifies signatures at deploy time. This document specifies the toolchain (Syft, CycloneDX, SPDX, cosign, in-toto), the policies enforced at each pipeline stage, and the practices that prevent the SBOM from becoming a compliance checkbox detached from operational defence.

---

## Table of Contents

1. Why Supply Chain Security Is the Open Front
2. The SBOM — What It Is, What It Is Not
3. Generating SBOMs with Syft, CycloneDX, and SPDX
4. The SLSA Framework and SalisAuto's Target Level
5. Signing and Verification with Sigstore and cosign
6. Provenance, Attestations, and the in-toto Layout
7. Policy Enforcement in CI/CD and at Admission
8. Operational Practice — Vulnerability Response and Audit
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Supply Chain Security Is the Open Front

For most of the platform's history, "security" meant authentication, authorisation, input validation, and infrastructure hardening. The threat model assumed that the code the team shipped was code the team had written or vetted. That assumption has not held for several years.

The notable incidents:

- **SolarWinds (2020).** A build-system compromise inserted a backdoor into a signed software update consumed by tens of thousands of enterprises.
- **Codecov (2021).** A leaked credential allowed an attacker to modify a CI bash uploader; downstream CI pipelines exfiltrated secrets.
- **node-ipc (2022).** A maintainer pushed a malicious payload to a dependency with hundreds of millions of weekly downloads.
- **xz-utils (2024).** A multi-year social-engineering campaign nearly inserted a backdoor into one of the most widely deployed Linux compression libraries.

Each of these incidents arrived through the build or the dependency graph, not through the application's own attack surface. The supply chain is now the open front in production-software security, and the controls that worked against application-layer attacks — WAFs, input validation, RBAC — do not address it.

The SalisAuto threat model:

- The team ships SLIS-GMS as a container image. The image contains a base OS, a Node.js runtime, a Python runtime, hundreds of npm packages, dozens of Python packages, several Go binaries, and a small set of in-house compiled artifacts.
- Each of these components has a maintainer, a build process, and a distribution channel. Compromise of any one of them — without the team's knowledge — could place hostile code inside the production image.
- The team's controls must establish: what is in the image, where each piece came from, who built it, and that it has not been altered between build and deploy.

These four questions are the supply chain security agenda. The SBOM, provenance attestations, and signature verification are how the team answers them.

## 2. The SBOM — What It Is, What It Is Not

### 2.1 The Definition

A Software Bill of Materials (SBOM) is a machine-readable inventory of the components that make up a software artifact. For a container image, the SBOM lists every package — operating system packages (apt, apk), language packages (npm, pip, gem), binaries pulled from upstream releases, and (in good SBOMs) the files themselves with their hashes.

The minimum fields per component:

- Component name.
- Component version.
- Component supplier (the upstream organisation or maintainer).
- Component license.
- Component hash (preferably a SHA-256 of the artifact).
- Relationship to the parent artifact ("contained in").

A complete SBOM is recursive — a top-level container image's SBOM references the SBOMs of its base image, its language runtimes, and so on. In practice, SalisAuto generates a flat SBOM for the container image and a separate SBOM for the application source.

### 2.2 The Two Format Standards

Two SBOM formats dominate:

- **CycloneDX** — originated at OWASP, designed for application security and vulnerability tracking. Strong support for hash, license, and vulnerability fields. Widely supported by scanning tools.
- **SPDX** — originated at the Linux Foundation, designed for license compliance and software exchange. Strong support for licensing metadata; ISO standardised.

The two formats are largely interchangeable for inventory purposes. The team's choice: generate SBOMs in CycloneDX as the primary format, in SPDX as a secondary format for any artifact consumed by a partner who requires it. Storage cost is negligible; downstream consumer flexibility is high.

### 2.3 What the SBOM Is Not

The SBOM is an inventory, not a defence. It does not, by itself:

- Prevent vulnerable packages from being included.
- Detect malicious packages.
- Verify that the artifact was built from the source the SBOM names.
- Attest who built the artifact or under what conditions.

These properties require additional controls — vulnerability scanning, provenance attestation, signature verification. The SBOM enables them; it is not them. A team that generates an SBOM and stops there has built an asset register without a defence policy.

## 3. Generating SBOMs with Syft, CycloneDX, and SPDX

### 3.1 The Tool Choice — Syft

The team uses Anchore's Syft as the primary SBOM generator. The selection criteria:

- **Container-native.** Reads the layers of a container image and identifies packages across multiple ecosystem catalogers (apt, apk, npm, pip, gem, gomod, cargo).
- **Format-flexible.** Outputs CycloneDX JSON, SPDX JSON, and the Syft native format.
- **CI-friendly.** A single static binary that runs in any CI environment without runtime dependencies.
- **Active development.** Anchore maintains the project alongside Grype (the matching vulnerability scanner), so the SBOM-to-vuln workflow is coherent.

### 3.2 The Generation Step

The CI pipeline generates an SBOM at the end of every container build:

```
build_image() {
  docker buildx build -t slis-gms:${SHA} .
}

generate_sbom() {
  syft slis-gms:${SHA} \
    -o cyclonedx-json=sbom.cdx.json \
    -o spdx-json=sbom.spdx.json
}

attest_and_sign() {
  cosign attest --predicate sbom.cdx.json \
    --type cyclonedx \
    slis-gms:${SHA}
}
```

The SBOM is attached to the container image as an OCI artifact via cosign's attestation flow. This means the SBOM travels with the image — pulling the image from the registry also pulls the SBOM. There is no separate registry of SBOMs to maintain.

### 3.3 The Source SBOM

In addition to the container SBOM, the team generates an SBOM of the application source repository:

```
syft dir:. -o cyclonedx-json=source.sbom.cdx.json
```

The source SBOM is generated against the checked-out tree and captures the application's direct and transitive dependencies as declared in `package.json`, `package-lock.json`, `pyproject.toml`, `poetry.lock`, etc. The source SBOM is the input the team uses for the dependency-graph analysis covered in `03_dependency_management.md`; the container SBOM is the input for runtime vulnerability monitoring.

### 3.4 The SBOM Field Discipline

A common SBOM failure mode: the generator produces an SBOM where most fields are blank or "unknown." The team's discipline:

- **Suppliers are populated.** The CI pipeline post-processes the SBOM to fill `supplier` from a maintained mapping table where the auto-detection failed.
- **Licenses are populated.** Missing licenses are flagged in CI; the build does not fail, but the gap is recorded in the policy ledger.
- **Hashes are SHA-256.** Older Syft output used SHA-1 for some ecosystems; the team enforces the modern hash via Syft configuration.

The post-processing step is small but necessary — an SBOM with blank supplier fields is unusable for downstream license audit or vulnerability attribution.

## 4. The SLSA Framework and SalisAuto's Target Level

### 4.1 The Framework

SLSA (Supply-chain Levels for Software Artifacts) is a security framework from Google and the OpenSSF that defines a graduated set of controls a build process should meet. The framework has four levels:

| Level | Property | Practical meaning |
|-------|----------|-------------------|
| L1 | Provenance exists | The build produces a record of what it built and how. |
| L2 | Hosted build with provenance | Build runs on a managed CI service with tamper-resistant logs. |
| L3 | Hardened build | Build runs in an isolated, ephemeral environment; provenance is non-falsifiable. |
| L4 | Two-party review and hermetic builds | Source changes require two-party review; builds are hermetic and reproducible. |

### 4.2 SalisAuto's Target

SalisAuto's stated target is SLSA Level 3 for the SLIS-GMS production image. The justification:

- Level 1 is table stakes — the team has had build provenance since the first GitHub Actions pipeline.
- Level 2 is achieved by using GitHub Actions on a hosted runner with signed-in workflows.
- Level 3 requires hardened, isolated build environments with non-falsifiable provenance. The team uses GitHub's hosted runners with workload identity federation to Sigstore, satisfying the non-falsifiability requirement.
- Level 4 is aspirational. Hermetic builds (where every dependency is pinned by hash, no network access during the build) would require significant tooling investment. Two-party review for every source change exists for the main branch but is enforced more lightly on feature branches. The team's roadmap includes Level 4 readiness for late 2026.

### 4.3 The Provenance Document

SLSA's provenance is a signed statement of the form: "this artifact (with this hash) was built from this source (with this commit) by this builder (this CI workflow) at this time." The team uses the SLSA v1.0 provenance schema, generated by the `slsa-github-generator` action and signed by cosign with workflow identity.

A trimmed example:

```json
{
  "_type": "https://in-toto.io/Statement/v1",
  "subject": [{
    "name": "registry.salisauto.com/slis-gms",
    "digest": {"sha256": "ab12..."}
  }],
  "predicateType": "https://slsa.dev/provenance/v1",
  "predicate": {
    "buildDefinition": {
      "buildType": "https://github.com/slsa-framework/.../v1",
      "externalParameters": {
        "workflow": {
          "ref": "refs/heads/main",
          "repository": "https://github.com/salisauto/slis-gms",
          "path": ".github/workflows/release.yml"
        }
      }
    },
    "runDetails": {
      "builder": {"id": "https://github.com/actions/runner/github-hosted"},
      "metadata": {"invocationId": "...", "startedOn": "...", "finishedOn": "..."}
    }
  }
}
```

The provenance is the record an auditor inspects to answer: "where did this production image come from?" The answer is unambiguous, signed, and stored alongside the image.

## 5. Signing and Verification with Sigstore and cosign

### 5.1 Why Keyless Signing

Traditional artifact signing required the team to hold a long-lived signing key. The key had to be protected (in a hardware security module, ideally), rotated, and provisioned to every CI runner that signed artifacts. The operational cost was high; the key compromise was the single point of supply-chain failure.

Sigstore's keyless flow eliminates the long-lived key:

- The CI runner obtains a short-lived OIDC token from its workload identity provider (GitHub Actions, in SalisAuto's case).
- The runner presents the token to Sigstore's Fulcio CA, which issues a short-lived X.509 certificate bound to the workflow identity.
- The runner signs the artifact with the certificate's private key.
- The signature, certificate, and the Rekor transparency log entry are bound together.

The private key never persists — it is generated and discarded within the build job. The verifier's job is not to check a long-lived key but to verify that the artifact was signed by a certificate issued to a specific, trusted workflow identity, and that the Rekor log has the entry.

### 5.2 The Signing Step

In CI:

```
cosign sign --yes \
  registry.salisauto.com/slis-gms:${SHA}
```

The `--yes` flag accepts the keyless flow without prompting. The signature, certificate, and Rekor entry are pushed to the registry as OCI artifacts alongside the image.

### 5.3 The Verification Step

At deploy time (in the GitOps controller, kubectl admission, or the production cluster's policy controller):

```
cosign verify \
  --certificate-identity-regexp '^https://github.com/salisauto/slis-gms/' \
  --certificate-oidc-issuer 'https://token.actions.githubusercontent.com' \
  registry.salisauto.com/slis-gms:${SHA}
```

The verification asserts: this image was signed by a certificate whose identity is a GitHub Actions workflow in the `salisauto/slis-gms` repository, issued by GitHub's OIDC provider. Any image not matching that identity is refused.

### 5.4 The Rekor Transparency Log

Rekor is a public, append-only transparency log of signing events. Every cosign signature is recorded in Rekor. The team's verifier checks that the Rekor entry exists; this prevents a signing-without-logging attack (where an attacker who compromises the signing path tries to sign without leaving a trace).

The team also runs a daily reconciliation job: the production image inventory is compared against Rekor's record of SalisAuto signatures. Any image in production without a Rekor entry is investigated; any Rekor entry for an image the team did not deploy is a signal that signing credentials may be compromised.

## 6. Provenance, Attestations, and the in-toto Layout

### 6.1 Beyond Signatures — Attestations

A signature says "this is the artifact we shipped." An attestation says "and here is a verifiable statement about how it was built and what it contains." Cosign's `attest` subcommand attaches signed statements to an image. The statements can be:

- **SBOM attestations** — the CycloneDX SBOM, signed.
- **Provenance attestations** — the SLSA provenance, signed.
- **Vulnerability scan attestations** — the Grype scan report, signed.
- **Custom attestations** — arbitrary policy results, signed.

Each attestation is an in-toto Statement, signed by cosign, recorded in Rekor. The verifier can check not just that the image is signed but that the team has attested specific properties about it.

### 6.2 The Attestation Bundle

For each production release, the team produces and attaches:

- The CycloneDX SBOM.
- The SLSA provenance.
- The Grype vulnerability scan result.
- The team's policy evaluation (the OPA result; see `12_compliance_as_code.md`).
- The image-signing event itself.

The bundle is the "passport" of the image. An auditor inspecting a production image can retrieve all five attestations, verify each one's signature, and reconstruct the build's complete history.

### 6.3 The in-toto Layout

For more complex pipelines (where multiple build steps each produce a signed step record), in-toto layouts define the expected sequence and the verifier checks that every required step happened, in order, with the expected actor. SalisAuto's pipeline is straightforward enough that the layout is implicit, but the team's longer-term roadmap (multi-stage builds with separate test, scan, and sign actors) will introduce explicit in-toto layouts.

## 7. Policy Enforcement in CI/CD and at Admission

### 7.1 The Pipeline Gates

The SBOM and supply-chain controls produce signals; policy turns those signals into pass/fail gates. The team's pipeline gates:

```
Build:
  - Build image
  - Generate SBOM (Syft → CycloneDX)
  - Vulnerability scan (Grype against SBOM)
  - Gate: no critical CVEs unless waived
  - Gate: no banned packages (see policy ledger)
  - Generate SLSA provenance
  - Sign image (cosign keyless)
  - Attach SBOM and provenance as attestations
  - Push to registry

Deploy:
  - Pull image
  - Verify signature (cosign verify with identity match)
  - Verify provenance (signed SLSA statement present)
  - Verify SBOM attestation (CycloneDX present)
  - Policy evaluation (OPA against attestations)
  - Gate: all attestations present and valid
  - Apply manifests
```

A pipeline that produces a signed image without the attached SBOM and provenance attestations cannot deploy. The deploy gate enforces presence; the build gate enforces content.

### 7.2 The Admission Controller

The production Kubernetes cluster runs Sigstore's `policy-controller` as an admission webhook. Every Pod creation is intercepted; the controller fetches the image's signature and attestations, verifies them against the team's policy, and admits or rejects the Pod.

A simplified policy:

```yaml
apiVersion: policy.sigstore.dev/v1beta1
kind: ClusterImagePolicy
metadata:
  name: slis-gms-policy
spec:
  images:
  - glob: "registry.salisauto.com/slis-gms*"
  authorities:
  - keyless:
      identities:
      - issuer: https://token.actions.githubusercontent.com
        subjectRegExp: ^https://github.com/salisauto/slis-gms/
  policy:
    type: rego
    data: |
      package sigstore
      default allow = false
      allow {
        has_sbom_attestation
        has_provenance_attestation
        no_critical_vulnerabilities
      }
```

The policy refuses any image lacking the required attestations or carrying unwaived critical vulnerabilities. The refusal is logged to the cluster's audit log, surfaced to the deploying engineer, and a Linear ticket is filed automatically.

### 7.3 The Waiver Process

Some critical CVEs cannot be remediated immediately — the fix is not yet available upstream, the fix is in a major version with breaking changes, or the vulnerability does not apply to the team's usage. The waiver process:

- An engineer files a waiver request with the CVE, the affected package, the justification, and an expiry date (default 30 days).
- The security engineer reviews and approves or rejects.
- The waiver is recorded as a signed attestation on the image and entered in the policy ledger.
- The admission controller's policy honours active waivers; expired waivers fall back to the default reject.

Waivers are explicit, time-bound, and auditable. They are not a back door.

## 8. Operational Practice — Vulnerability Response and Audit

### 8.1 The Inventory Query

The team's most valuable use of SBOMs is the answer to a question that is often asked in the hours after a high-profile vulnerability disclosure: "are we affected?"

When a CVE drops against, say, `lodash@4.17.20`, the team queries the SBOM inventory:

```
sboms-query "lodash@<4.17.21"
```

The query returns every container image (across every environment, every cluster, every region) that contains the affected version. The team's response — patch, rebuild, redeploy — proceeds from a known scope rather than from a frantic grep through repositories.

The inventory query was the primary reason the team invested in centralised SBOM storage; vulnerability scanning is the consumer.

### 8.2 The Vulnerability Scan Cadence

- **At build:** every image is scanned against Grype's vulnerability database. The build fails on critical CVEs without waiver.
- **At daily refresh:** the production image inventory is re-scanned daily against the current vulnerability database. New CVEs against shipped images are surfaced as security tickets.
- **At incident:** when a high-profile disclosure happens, an out-of-band scan is triggered against the full inventory. The result is a service-by-service impact map.

### 8.3 The Audit Workflow

External auditors (SOC 2, ISO 27001) ask: "show me how you control your software supply chain." The team's response is a single command and three artifacts:

- The signing identity policy (Git-controlled).
- The build pipeline definition (Git-controlled).
- A sample image with its full attestation bundle (cosign-verifiable, on demand).

An auditor can verify the chain end-to-end without privileged access to the team's infrastructure. The supply-chain controls are auditor-friendly by construction.

```
                  +----------------+
                  | Source (Git)   |
                  +-------+--------+
                          |
                          v
                  +----------------+    Provenance
                  | Build (CI)     +-----------+
                  +-------+--------+           |
                          |                    v
                  Image + SBOM         +----------------+
                          |            | Rekor log      |
                          v            +----------------+
                  +----------------+           ^
                  | Registry       +-----------+
                  | (img + atts)   |   Signature
                  +-------+--------+
                          |
                          v
                  +----------------+
                  | Admission ctrl |
                  | (verify policy)|
                  +-------+--------+
                          |
                          v
                  +----------------+
                  | Production     |
                  +----------------+
```

## 9. Use Cases

### Use Case 1 — The Log4Shell Drill

A retrospective drill in early 2025: simulate the Log4Shell disclosure against the SLIS-GMS inventory. The team's SRE issued the query against the SBOM store at 10:00 KSA. By 10:04 the impact map was produced: three internal services included a vulnerable `log4j` version pulled in by a transitive dependency of an analytics agent. The patch was identified, the rebuilds were queued by 11:30, and the production fleet was clean by 14:00 the same day. The drill validated the inventory query path; the real Log4Shell response (in 2021, pre-SBOM at SalisAuto) had taken three days of manual investigation.

### Use Case 2 — The Typosquat Refusal

In Q3 2025, a developer accidentally added a typosquat package to a feature branch (`reqeusts` instead of `requests` in a Python service's requirements). The CI pipeline's SBOM generation surfaced the unknown package; the dependency policy gate flagged it as not present in the approved-package list; the build failed before the image was signed. The typosquat — which later turned out to contain a credential-harvesting payload — never reached a registry.

### Use Case 3 — The ZATCA Auditor's Question

A ZATCA audit in Q4 2025 asked the team to demonstrate the chain of custody for the production e-invoicing service's container image. The team produced the cosign verification output, the SLSA provenance, the SBOM, and the Rekor transparency log entry, all from a single command against the production image. The auditor's question on integrity was answered in 15 minutes; the same question, at a peer company without supply-chain attestations, took weeks of manual evidence collection.

## 10. Related Topics

- `03_dependency_management.md` (this theme) — Dependency policy that the SBOM operationalises.
- `12_compliance_as_code.md` (this theme) — OPA policy that consumes attestations.
- `02_secrets_management.md` (this theme) — Signing key material handled (or, in keyless flow, eliminated).
- `_TOPIC_FULL/22_release_engineering.md` — Release pipeline and signing.
- `_TOPIC_FULL/19_security_posture.md` — Overall security posture and supply chain's place.

## 11. Sources

- Anchore. *Syft documentation.* https://github.com/anchore/syft
- OWASP. *CycloneDX specification.* https://cyclonedx.org
- Linux Foundation. *SPDX specification.* https://spdx.dev
- OpenSSF and Google. *SLSA framework v1.0.* https://slsa.dev
- Sigstore project. *Cosign and Fulcio documentation.* https://docs.sigstore.dev
- in-toto. *Framework specification.* https://in-toto.io
- CISA. *Securing the Software Supply Chain: Recommended Practices for Developers.* 2022.
- US Executive Order 14028. *Improving the Nation's Cybersecurity.* 2021.
- NIST. *SP 800-218: Secure Software Development Framework.* 2022.
- Internal: SalisAuto build pipeline definitions and the supply chain policy ledger.

## 12. Audiences

- **Platform engineers** — own the build pipeline and the signing infrastructure.
- **SRE** — operate the registry, admission controllers, and Rekor reconciliation.
- **Security engineers** — own policy definition and waiver review.
- **Release engineers** — verify attestations are present before promoting builds.
- **Compliance officers** — present supply-chain evidence to auditors.
- **Engineering managers** — defend the investment in supply-chain controls.
- **New-hire engineers** — learn the pipeline gates and the waiver process during onboarding.
