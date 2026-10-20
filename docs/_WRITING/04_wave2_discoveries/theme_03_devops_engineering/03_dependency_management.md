# Dependency Management — Strategy, Upgrades, SBOM, and Supply-Chain Security

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, security engineers, application developers, compliance officers, SRE
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/16_security_architecture.md`, `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

A modern TypeScript application is a tree of perhaps 1,500 npm packages, of which the engineering team has written maybe 1%. The remaining 99% is the supply chain — code authored by strangers, fetched from a registry the team does not operate, executed inside the application's trust boundary. Dependency management is therefore not housekeeping; it is the practice that keeps the trust boundary defensible. SalisAuto's approach combines a pnpm-based package strategy with strict lockfiles, automated upgrade orchestration via Renovate, SBOM generation per build, vulnerability scanning that distinguishes "in the dependency graph" from "reachable in our code," license compliance that prevents inadvertent copyleft contamination, and an upgrade-discipline cadence that keeps the average dependency age under 12 months. This document specifies these practices in the depth a senior platform engineer needs to own them — and the depth an enterprise security reviewer needs to verify them.

---

## Table of Contents

1. The Dependency Threat Model
2. Package Manager Strategy — Why pnpm
3. Renovate — Automated Upgrade Orchestration
4. SBOM Generation and Distribution
5. Vulnerability Scanning and Triage
6. License Compliance
7. Upgrade Discipline and the "Stay Current" Cadence
8. Native and Build-Time Dependencies
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. The Dependency Threat Model

The threats the team protects against:

- **Known vulnerabilities.** A dependency has a published CVE; an attacker exploits the unpatched application.
- **Typosquatting.** An attacker publishes `expres` (one letter off `express`) hoping a developer mis-types and installs the malicious package.
- **Dependency confusion.** An attacker publishes a public package with the same name as a private internal package, hoping the build resolves to the public (malicious) copy.
- **Compromised maintainer.** A legitimate maintainer's account is hijacked; a malicious version of their package is published.
- **Compromised package.** A specific version of a package is malicious from the start (the `event-stream` incident, the `colors.js` sabotage, the `node-ipc` protestware).
- **Transitive surprises.** A direct dependency pulls in a transitive dependency that the team did not vet.
- **License contamination.** A copyleft-licensed dependency is pulled into a proprietary product, creating a license-compliance violation.
- **Bit-rot.** Dependencies are not upgraded; they fall years behind; the eventual upgrade is high-risk and high-effort.

Each of these failure modes maps to a control discussed below.

### 1.1 The "Reachability" Distinction

A common over-reaction: "we have a critical CVE in `lodash`, drop everything." A common under-reaction: "the CVE is in a deeply-buried transitive dependency, we'll get to it next quarter." Neither is right by default.

The team's distinguishing question is reachability: is the vulnerable code path actually called from our code? A CVE in a function we never invoke is a low-priority finding (clean it up on the next minor bump); a CVE in a function on the request hot path is a high-priority finding (patch within hours). Reachability analysis is the foundation of the triage that follows.

## 2. Package Manager Strategy — Why pnpm

### 2.1 The Three Options

The team evaluated npm, Yarn, and pnpm during the 2024 platform refresh.

| Dimension | npm (v9+) | Yarn 4 (Berry) | pnpm |
|---|---|---|---|
| Install speed (cold) | Slow | Moderate | Fast |
| Install speed (warm) | Moderate | Fast | Fastest |
| Disk usage | Worst | Moderate | Best (CAS) |
| Lockfile format | `package-lock.json` (JSON) | `yarn.lock` (custom) | `pnpm-lock.yaml` (YAML) |
| Workspace support | Yes | Yes | Yes |
| Strict hoisting (no ghost deps) | No | Optional | Yes by default |
| Plug'n'Play (PnP) support | No | Yes (default) | No |
| Tool ecosystem support | Best | Good | Improving |
| Auditing surface | npm audit | yarn npm audit | pnpm audit |

### 2.2 The Decision — pnpm

The team selected pnpm with strict hoisting and frozen lockfiles. The driving reasons:

- **The strict hoisting model prevents "ghost dependencies."** A package can only import dependencies it has declared in its own `package.json`. With npm or Yarn 4 default hoisting, a package can accidentally import a transitive dependency that it does not declare; the import "works" until the transitive dependency is removed from the resolution graph and the build breaks. pnpm catches this at install time.
- **The content-addressable store cuts disk usage by an order of magnitude.** pnpm stores each version of each package once on disk, in a global content-addressable store, and `node_modules` is a tree of symlinks into the store. For SalisAuto's monorepo with three workspaces sharing many deps, this is the difference between 4 GB of `node_modules` and 400 MB.
- **The lockfile format is human-readable and PR-reviewable.** YAML is more diff-friendly than the JSON `package-lock.json`.

### 2.3 What the Team Configures

The repository's `.npmrc` and `pnpm-workspace.yaml`:

```ini
# .npmrc
hoist=false
strict-peer-dependencies=true
auto-install-peers=false
shamefully-hoist=false
package-import-method=hardlink
prefer-offline=true
fund=false
audit=false
node-linker=isolated
public-hoist-pattern=[]
```

```yaml
# pnpm-workspace.yaml
packages:
  - 'apps/*'
  - 'packages/*'
catalog:
  react: 18.3.1
  typescript: 5.6.3
  vite: 5.4.10
  '@types/node': 22.9.0
```

The `catalog` feature (pnpm 9+) is critical for monorepo discipline: every workspace references `catalog:` for shared dependencies, and the catalog defines the single version used across the monorepo. A workspace that needs a different version must justify it in PR review.

### 2.4 Lockfile Discipline

The `pnpm-lock.yaml` is committed. CI runs `pnpm install --frozen-lockfile`; a missing or out-of-date lockfile fails the build. The lockfile is updated only by Renovate PRs (see next section) or by a deliberate engineer-driven upgrade — never by ambient changes.

A pre-commit hook reminds engineers that lockfile changes deserve review attention. PR reviewers are expected to examine the lockfile diff at least at the package-name and resolved-version level.

### 2.5 The Private Registry Position

SalisAuto does not run a private npm registry today. The team uses the public npmjs.com registry directly. The arguments for and against:

- **For a private registry (Verdaccio, JFrog, Azure Artifacts):** caching insulates the build from npmjs.com outages, mirroring reduces dependency-confusion risk, and supply-chain attacks can be quarantined before they reach builds.
- **Against:** added operational burden, additional auth surface, and the team has not experienced an npmjs.com outage that meaningfully impacted builds (the pnpm offline cache absorbs most disruptions).

The team's current posture is "no private registry, but the migration path to one is documented." If a future incident or enterprise procurement requirement triggers the need, the migration is a 2-week project, not a multi-quarter rebuild.

## 3. Renovate — Automated Upgrade Orchestration

### 3.1 Why Automated Upgrades

The alternative to automated upgrades is manual upgrades — engineers periodically running `pnpm update`, reviewing the resulting diff, and committing. In practice, manual upgrades happen rarely (because there is always more important work) and the dependency tree falls behind. Behind enough, and upgrades become risky, time-consuming, and avoided further.

Automated upgrades flip the cadence: every week (or every day, for security-critical packages), small PRs are opened with one or a few package bumps. CI runs against each PR. The team merges the green ones, investigates the red ones. The dependency tree stays current because staying current is the default behaviour, not an exceptional effort.

### 3.2 Renovate vs Dependabot

The team uses Renovate (rather than Dependabot, GitHub's built-in alternative).

| Dimension | Dependabot | Renovate |
|---|---|---|
| Configuration depth | Limited | Extensive |
| Grouping support | Basic | Rich (preset library + custom) |
| Schedule control | Limited | Cron-like |
| pnpm workspace support | Improving | Full |
| Lock-file maintenance | Yes | Yes |
| Custom managers | No | Yes |
| Auto-merge capability | Limited | Rich rules engine |

Renovate's `renovate.json` configuration:

```json
{
  "extends": [
    "config:recommended",
    ":semanticCommits",
    "schedule:weekly"
  ],
  "packageRules": [
    {
      "matchUpdateTypes": ["minor", "patch"],
      "matchPackagePatterns": ["^@types/", "^eslint", "^prettier"],
      "automerge": true,
      "automergeType": "branch"
    },
    {
      "matchUpdateTypes": ["patch"],
      "matchCurrentVersion": "!/^0/",
      "automerge": true
    },
    {
      "matchPackagePatterns": ["^@aws-sdk/"],
      "groupName": "aws-sdk monorepo",
      "schedule": "before 6am on monday"
    },
    {
      "matchPackagePatterns": ["socket.io"],
      "automerge": false,
      "reviewers": ["realtime-team"]
    },
    {
      "matchPackageNames": ["typescript"],
      "automerge": false,
      "reviewers": ["platform-team"]
    }
  ],
  "vulnerabilityAlerts": {
    "enabled": true,
    "labels": ["security"],
    "schedule": "at any time"
  },
  "lockFileMaintenance": {
    "enabled": true,
    "schedule": "before 6am on sunday"
  }
}
```

### 3.3 The Auto-Merge Rules

The team auto-merges only:

- Patch updates of non-pre-1.0 packages (the SemVer contract says these are safe).
- Type-definition updates (`@types/*`).
- Linter and formatter updates (`eslint`, `prettier`) — these have no runtime impact.
- Renovate's lock-file maintenance PRs (cleanup of stale resolutions).

All major versions, all minor versions of runtime dependencies, and all updates to flagged packages (TypeScript, Socket.IO, the database driver, anything in the security-sensitive list) require human review.

### 3.4 The Group Strategy

Renovate groups related packages so the review burden is one PR per family, not one PR per package:

- AWS SDK packages → "aws-sdk monorepo" group.
- Sentry packages → "sentry monorepo" group.
- React + React DOM + React Router → "react family" group.
- ESLint + plugins → "eslint family" group.

A team owns each group as an explicit reviewer assignment.

### 3.5 The "Just Reject" Path

Some packages should not be upgraded — a transitive dependency that we have explicitly pinned for compatibility, a package whose new major version we are deferring until the framework upgrade. These are marked in `renovate.json` with `enabled: false` for the package, plus a comment explaining why and when the block should be revisited. The block expires after a documented date; if it has not been revisited, Renovate re-opens the upgrade discussion.

## 4. SBOM Generation and Distribution

### 4.1 What an SBOM Is and Why

A Software Bill of Materials (SBOM) is the manifest of every package, version, and license in the built artefact. It is the inventory document for the supply chain.

SBOMs are increasingly mandatory: the US Executive Order 14028 requires SBOMs for federal procurement; the EU Cyber Resilience Act will require SBOMs for products marketed in the EU from 2027; enterprise customers (SalisAuto's target buyers) increasingly require SBOMs as part of vendor security reviews.

### 4.2 The Format Choice — CycloneDX

Two SBOM formats dominate: SPDX (Linux Foundation) and CycloneDX (OWASP). The team uses CycloneDX:

- More widely supported in tooling (Snyk, Trivy, Dependency-Track all consume CycloneDX natively).
- Better suited to runtime artefact descriptions (SPDX is stronger for source-code descriptions).
- JSON output integrates cleanly with the team's downstream tooling.

### 4.3 The Generation Step

CI generates an SBOM as part of the build job:

```yaml
- name: Generate SBOM
  run: |
    pnpm dlx @cyclonedx/cyclonedx-npm \
      --output-file sbom.cdx.json \
      --output-format JSON \
      --spec-version 1.5 \
      --package-lock-only

- name: Upload SBOM artifact
  uses: actions/upload-artifact@v4
  with:
    name: sbom-${{ github.sha }}
    path: sbom.cdx.json
```

The SBOM is uploaded as a build artefact, attached to the GitHub release, and published to the team's Dependency-Track instance for ongoing analysis.

### 4.4 Dependency-Track

Dependency-Track (an OWASP project) is the team's SBOM repository and continuous-analysis engine. It receives every SBOM from CI, correlates the package list against the NVD and GitHub Advisory Database, and surfaces vulnerabilities continuously — including vulnerabilities that are published *after* the build, against packages the build included.

The pattern is critical: a build that was clean at deploy time can become vulnerable a week later if a new CVE is published against a package in the SBOM. Dependency-Track catches this without re-running the build.

### 4.5 The Customer-Facing SBOM

SalisAuto's enterprise contracts include an SBOM disclosure clause: customers can request the SBOM for the version of the platform they consume. The SBOM is distributed via the customer portal, gated by the customer's signed NDA, and is updated within 5 business days of each production deploy.

The SBOM is provided in CycloneDX JSON. Customers using SPDX-based tooling can convert with `cyclonedx-cli convert`.

## 5. Vulnerability Scanning and Triage

### 5.1 The Scanning Stack

Three scanners run continuously, each with a different angle:

- **`pnpm audit`** — pnpm's built-in scanner. Fast, runs locally, uses the npm advisory database.
- **Snyk** — third-party SaaS scanner. Better remediation guidance, broader advisory coverage, integrates with the GitHub PR UI.
- **Trivy** — open-source scanner. Runs on container images at build time; finds OS-level CVEs in the base image as well as JavaScript dependencies.

Each scanner sees a slightly different vulnerability surface. The intersection is the high-confidence finding; the union is the candidate finding set for triage.

### 5.2 The Triage Pipeline

A new vulnerability is reported. The triage pipeline:

1. **Auto-classify by severity (CVSS) and reachability.** A scanner reports the CVSS score. A reachability analysis tool (Snyk Reachable Vulnerabilities, or Sonatype reachability) determines whether the vulnerable code path is reachable from the application's code.
2. **Map to the response SLA.**

| Severity | Reachable | Response SLA |
|---|---|---|
| Critical (CVSS ≥ 9.0) | Yes | Patch within 24 hours |
| Critical | No | Patch within 7 days |
| High (CVSS 7.0–8.9) | Yes | Patch within 7 days |
| High | No | Patch within 30 days |
| Medium (CVSS 4.0–6.9) | Yes | Patch within 30 days |
| Medium | No | Next monthly upgrade window |
| Low (CVSS < 4.0) | Either | Quarterly review |

3. **Open the PR.** Renovate opens an upgrade PR if a fixed version exists. If no fixed version is available, the team's options are documented patch (vendor-patched manually), workaround (configuration change that closes the attack path), or accept-and-track (if the risk is judged low and remediation is unavailable).
4. **Test the patch.** CI runs against the upgrade PR; the on-call validates behaviour.
5. **Deploy.** The patch ships on the normal CD path, escalated to hot-fix path for critical reachable vulnerabilities.

### 5.3 The "Acceptance" Path

Some vulnerabilities cannot be patched immediately — the fix is in a future major version that requires significant migration work, or the fix breaks an interface the team depends on. The team's acceptance path:

- A vulnerability-acceptance ticket is opened, documenting: the CVE, the reason for acceptance, the compensating control (if any), the expected remediation date.
- The acceptance is approved by an engineering manager.
- The acceptance has a hard expiry (typically 90 days). At expiry, the vulnerability is re-triaged.

Acceptances are tracked in a spreadsheet exposed to the security team and reviewed in monthly security syncs.

### 5.4 The "VEX" Approach

A Vulnerability Exploitability eXchange (VEX) document is a statement about a vulnerability's applicability to a specific product. SalisAuto generates VEX statements for vulnerabilities that show up in scanner results but are not exploitable in our deployment — for example, a CVE in a function we never call, or a CVE that requires a configuration we have explicitly disabled.

VEX statements ride alongside the SBOM in the customer-facing artefact. They prevent customers from triaging false positives, and they document the team's reasoning for security reviews.

## 6. License Compliance

### 6.1 The License Problem

Most open-source packages are MIT, BSD, Apache 2.0, or ISC — all permissive licenses compatible with SalisAuto's proprietary product. A small minority are copyleft (GPL, AGPL, LGPL) or "source-available" (BSL, SSPL, Elastic), and contamination of the application by these can create a license-compliance violation.

The risk is real: a transitive dependency under AGPL, pulled into the application, can require SalisAuto to release source code for any service that incorporates it. For a SaaS product, this is unacceptable.

### 6.2 The License-Scanning Step

CI runs a license scanner (`license-checker-rseidelsohn` or the `cyclonedx-license-tool`) as part of the build. The scanner reports every package's license. The configured allow-list:

```yaml
allowed_licenses:
  - MIT
  - BSD-2-Clause
  - BSD-3-Clause
  - Apache-2.0
  - ISC
  - CC0-1.0
  - Unlicense
  - 0BSD

review_required_licenses:
  - MPL-2.0           # weak copyleft, permissible with care
  - LGPL-3.0          # if linked dynamically only
  - CDDL-1.0
  - EPL-2.0

forbidden_licenses:
  - GPL-2.0
  - GPL-3.0
  - AGPL-3.0
  - SSPL-1.0
  - BSL-1.1
  - Commons-Clause
```

A build that pulls in a forbidden license fails. A build that pulls in a review-required license alerts but does not fail; an engineering manager reviews and approves before the build proceeds.

### 6.3 The Per-Tier Position

Some review-required licenses are acceptable at one tier and not at another:

- **MPL-2.0** is acceptable for client-side dependencies (the file-level copyleft is not triggered if we do not modify the MPL files).
- **LGPL-3.0** is acceptable for dynamically-linked dependencies (we use Node modules without modifying them).
- **EPL-2.0** is acceptable for testing-only dependencies (not shipped in production builds).

The configured review process surfaces these distinctions; the license-review meeting handles them case by case.

### 6.4 The Attribution Notice

The customer-facing application bundles a `THIRD_PARTY_NOTICES.txt` file generated by the license scanner. The file lists every open-source package, its version, its license, and the license text. This satisfies the attribution clauses of MIT, BSD, and Apache 2.0 licenses for the customer-facing distribution.

For the API (server-side), the attribution document is hosted at `/legal/third-party-notices` rather than shipped per request.

## 7. Upgrade Discipline and the "Stay Current" Cadence

### 7.1 The Cadence

The team's cadence:

- **Daily:** Renovate opens security PRs (for known vulnerabilities). The on-call engineer reviews and merges.
- **Weekly:** Renovate opens routine upgrade PRs. The on-call merges the green ones; investigates the red ones; defers the major versions to the monthly window.
- **Monthly:** "Dependency Day" — the team allocates a half-day to working through accumulated major-version upgrades.
- **Quarterly:** The framework upgrade window — Node.js, React, Vite, TypeScript, the major framework choices. Allocated as a 2-week project.

### 7.2 The Age Metric

The team tracks the median age of direct dependencies (calculated as: for each direct dep, time since the latest release, weighted by the difference between our pinned version and the latest). The target is under 12 months.

Why this metric:

- It captures both bit-rot (we are way behind) and over-pinning (we pinned to an old version and have not revisited).
- It is calculable from `pnpm outdated --json`.
- It is portable across teams, repositories, and quarters.

The metric is reported in the engineering quarterly review.

### 7.3 The Major-Version Migration Pattern

Major versions are not auto-merged. The migration pattern for each:

1. **Read the migration guide.** Every responsible package publishes one. Note breaking changes, deprecations, behavioural shifts.
2. **Spike the upgrade in a branch.** Update the dependency, run the type-checker, run the tests, observe the failures.
3. **Quantify the change.** Is this a 1-day migration (TypeScript reports 5 errors, all in one module)? A 1-week migration (a framework redesign touches many components)? A 1-month migration (the database driver requires a query-syntax rewrite)?
4. **Schedule.** A 1-day migration goes into the current sprint. A 1-week migration goes into the next sprint. A 1-month migration is a project with a sponsor and a plan.
5. **Execute behind a feature flag.** If the upgrade includes a behaviour change, the new behaviour ships dark first.

### 7.4 The "Stay Current" Reward

The team measures and reports "time-to-patch" for security vulnerabilities. The current median is under 36 hours for high-severity reachable vulnerabilities. The discipline pays off: the staff hours spent each week on routine upgrades are vastly less than the staff hours that would be spent on emergency patches for accumulated debt.

## 8. Native and Build-Time Dependencies

### 8.1 Native Modules

Some npm packages include native code (C/C++ compiled at install time): `node-gyp` build steps, `bcrypt`, `sharp`, `@grpc/grpc-js`. These are higher-risk for several reasons:

- They run during install (an `install` script with arbitrary code execution).
- They are platform-specific (a Mac build artefact does not run on Linux production).
- They can pull in system dependencies (a missing C library breaks the build).

The team's posture:

- Native modules are minimised. The team prefers pure-JS alternatives where they exist (`bcryptjs` over `bcrypt`).
- Where native modules are required (`sharp` for image processing), the build artefact is produced in a platform-pinned Docker layer, and the production runtime is the same platform (Linux x86_64).
- `install` scripts of new packages are reviewed.

### 8.2 The Lifecycle Script Audit

A package can run arbitrary code at install time via `preinstall`, `install`, `postinstall` scripts. This is a supply-chain attack surface — a compromised package can do anything during install, before any of its code is "used."

The team's mitigation:

- pnpm is configured with `ignore-scripts=false` (we do allow install scripts because some legitimate packages need them) but with an allow-list of packages whose install scripts are trusted.
- A new package's install script is reviewed before the package is added.
- `pnpm install` runs in a sandboxed CI environment without access to production credentials.

### 8.3 Container Base Images

The Node.js application runs in Docker containers based on a minimal base image. The team uses `node:22-alpine` for build stages and `gcr.io/distroless/nodejs22-debian12` for runtime. The distroless image has no shell, no package manager, no system tools — only the Node.js runtime and the application code. The attack surface is minimal.

The base image is pinned by digest, not by tag, to prevent silent drift:

```dockerfile
FROM node:22.11.0-alpine3.20@sha256:abc123... AS build
# ...
FROM gcr.io/distroless/nodejs22-debian12@sha256:def456... AS runtime
```

Renovate handles base-image updates with the same pattern as npm packages.

## 9. Use Cases

### Use Case 1 — A Critical CVE in `axios`

A high-severity CVE is published against `axios` (CVE-2024-XXXXX). The Snyk integration opens a PR within 4 hours with the upgrade. The reachability analysis flags the affected function as reachable. The on-call merges the PR after the test suite passes; the auto-deploy pipeline rolls the patch to production. Total elapsed time from CVE publication to production fix: 6 hours. The post-incident note: "the existing pipeline worked as designed."

### Use Case 2 — Enterprise SBOM Request

A new enterprise customer's procurement team requests the SBOM for the production build. The team pulls the latest CycloneDX SBOM from Dependency-Track, attaches the latest VEX document explaining the three known low-severity findings, and delivers via the customer portal. The customer's security review proceeds without delay.

### Use Case 3 — Forbidden License Sneaks In

A Renovate PR upgrades a transitive dependency; the upgrade pulls a new transitive that is GPL-3.0. The license-check job fails the build. Investigation: the new transitive is a build-time tool, not a runtime dependency, but the scanner does not distinguish. The team's options: (a) add the package to a "build-only" allow-list with documented reasoning, (b) find an alternative package, (c) pin the transitive to the previous (non-GPL) version. The team chooses (b) — an MIT-licensed alternative exists — and the PR is updated.

### Use Case 4 — Major TypeScript Upgrade

TypeScript 5.7 is released. The platform team spikes the upgrade — running the type-checker reveals 47 new errors, mostly in legacy code paths that exploited loose typing. The team scopes the migration as a 2-week project, assigns it to a senior engineer, and ships it behind a feature flag (the new compiler emits different output for some edge cases). The migration completes; the codebase is two patch revisions ahead of where it would have been on the old release cadence.

### Use Case 5 — Dependency-Confusion Drill

The security team runs a tabletop drill: "an attacker has published a public package with the same name as our internal `@salisauto/auth` package." The team walks through the pnpm resolver behaviour, confirms that the scoped package name plus the registry pinning protects against substitution, and validates the alert that would fire if an unexpected `@salisauto/*` package were resolved from a non-internal registry. The drill surfaces one missing alert; it is added.

## 10. Related Topics

- `01_cicd_pipeline.md` (theme 03) — How upgrade PRs flow through CI.
- `02_observability_architecture.md` (theme 03) — Tracking dependency-related errors.
- `02_secrets_management.md` (this folder) — Supply-chain for the secrets pipeline.
- `_TOPIC_FULL/16_security_architecture.md` — Security architecture parent.
- `_TOPIC_FULL/04_platform_architecture.md` — Platform architecture parent.

## 11. Sources

- OWASP. *Software Component Verification Standard.* OWASP Foundation, 2024.
- NIST SP 800-161. *Cybersecurity Supply Chain Risk Management Practices.* NIST, 2022.
- CycloneDX Working Group. *CycloneDX Specification 1.5.* OWASP, 2024.
- Dependency-Track Project Documentation, 2025.
- US Executive Order 14028. *Improving the Nation's Cybersecurity.* 2021.
- EU Regulation 2024/2847. *Cyber Resilience Act.* 2024.
- Snyk. *State of Open Source Security Report.* 2024.
- pnpm Documentation, version 9.x. 2025.
- Renovate Bot Documentation, 2025.
- Internal: SalisAuto `renovate.json`, `.npmrc`, and license allow-list.

## 12. Audiences

- **Platform engineers** — primary owners of pnpm config, Renovate, and the SBOM pipeline.
- **Security engineers** — vulnerability-scanning operators and triage policy owners.
- **Application developers** — consumers of the upgrade workflow and license rules.
- **Compliance officers** — owners of customer SBOM disclosure.
- **SRE** — on-call responders for high-severity dependency CVEs.
- **Enterprise prospects** — technical-trust evidence (we know what is in our supply chain).
- **Acquirer due-diligence** — engineering and security maturity evidence.
