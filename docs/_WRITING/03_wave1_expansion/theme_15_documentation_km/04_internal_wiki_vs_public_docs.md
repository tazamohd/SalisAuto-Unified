# Internal Wiki vs Public Docs — Audience Boundaries and Governance

**Document type:** Governance / architecture reference
**Audience:** CTO, VP Engineering, Head of Security, technical writers, documentation governance owners, knowledge engineers, acquirer technical diligence reviewers
**Status:** Production reference
**Related:** `00_theme_overview.md`, `02_docs_style_guide.md`, `theme_11_audit_compliance_playbooks/`

---

## Executive Summary

Documentation at SalisAuto serves at least nine distinct audiences (workshop owners, technicians, fleet customers, BNPL partners, insurance partners, internal engineers, support agents, auditors, acquirers). Some content is appropriate for all of them. Most is not. The boundary between internal documentation and public-facing documentation is one of the highest-stakes design decisions in any documentation system — and one of the most frequently mishandled. When the boundary is wrong, sensitive information leaks (architecture details, customer names, security configurations); useful information is hidden (KB articles that should be public, partner-integration notes that would deflect support tickets); maintenance becomes impossible (the same content drifts between two places).

This document codifies the SalisAuto boundary. It establishes a three-tier model — **public**, **partner**, and **internal** — with explicit content classes per tier, a publication-review workflow, a security-review checklist, and a sanitisation protocol for documents that move between tiers. It addresses the special cases (architecture decision records, post-mortems, runbooks, customer case studies) and provides a governance model that prevents drift. The model is enforced by repository separation, CODEOWNERS, CI checks, and a periodic audit. The result is a documentation surface where every reader sees what they should see, and nothing else.

---

## Table of Contents

1. Why the Boundary Matters
2. The Three-Tier Audience Model
3. Content Classification — What Lives Where
4. Architecture Decision Records (ADRs)
5. Runbooks
6. Post-Mortems
7. Customer-Facing Documentation
8. Partner Documentation
9. Developer Documentation
10. The Publication Workflow
11. The Sanitisation Protocol
12. Governance and Periodic Audit
13. Common Failure Modes
14. Use Cases
15. Related Topics
16. Sources
17. Audiences

---

## 1. Why the Boundary Matters

A documentation surface is also an attack surface. Every page that is publicly readable is potentially read by competitors, by hostile actors performing reconnaissance, by journalists, by regulators, by employees of customers. Most of what we write is benign. Some of it is materially sensitive:

- **Architecture details** that would help an attacker map the system. Internal hostnames, queue names, service boundaries, version numbers, library choices, deployment topology.
- **Operational secrets** that would help an attacker move laterally. Runbook commands, dashboard URLs, alert thresholds, on-call rotation patterns.
- **Customer data.** Even in anonymised form, a public case study can reveal that "a large Saudi fleet customer" is using SalisAuto — information that may be confidential under the customer's contract.
- **Vendor relationships.** A public mention of "our SMS provider" combined with a known cost structure may reveal pricing that the vendor considers confidential.
- **Internal disputes.** A post-mortem's frank discussion of why a service failed may include attributions that are appropriate internally but not externally.
- **Roadmap.** Future features may be commercially sensitive (competitors), regulatorily sensitive (early discussions of unannounced compliance work), or contractually sensitive (commitments to specific customers).

The cost of getting the boundary wrong is high. The cost of being overly conservative is also high — internal-only documentation is harder to use, slower to update, often invisible to the people who need it. The goal is precision: publish what should be public, keep private what should be private, and have a clear, repeatable mechanism for deciding which is which.

## 2. The Three-Tier Audience Model

SalisAuto operates three documentation tiers.

```
+--------------------------------------------------------+
| PUBLIC                                                 |
| docs.salisauto.com                                     |
| Anyone with internet access                            |
| Indexed by search engines                              |
+--------------------------------------------------------+
| PARTNER                                                |
| partners.salisauto.com                                 |
| Authenticated with partner credentials                 |
| Not indexed by search engines                          |
+--------------------------------------------------------+
| INTERNAL                                               |
| wiki.salisauto.internal (Notion / GitBook / Confluence)|
| SSO required (Google Workspace, SCIM-provisioned)      |
| Network-restricted in some cases                       |
+--------------------------------------------------------+
```

**Public.** Anyone in the world can read. Content includes: marketing pages, product overview, tutorials, getting-started guides, public API reference, public webhooks reference, error code catalogue, status page, privacy policy, terms of service, public KB articles, blog posts, release notes (public-facing summaries).

**Partner.** Authenticated. Content includes: integration guides for specific partners (BNPL, insurance, fleet), partner-specific API endpoints, sandbox credentials and test data documentation, partner-onboarding checklists, partner-specific changelogs, partner SLA references.

**Internal.** SSO-authenticated SalisAuto employees and contractors only. Content includes: architecture decision records, runbooks, post-mortems, on-call rotations, incident histories, internal API endpoints, security playbooks, compliance evidence repositories, vendor contracts and configurations, internal financial models, board memos, roadmap planning documents, customer-specific notes, deal-specific configurations.

Some content has variants across tiers. A post-mortem may have a frank internal version and a sanitised public version (the "Status Page Postmortem" published after a major incident). A roadmap may have a detailed internal version and a high-level partner version. Each variant lives in its tier; the relationship is documented.

## 3. Content Classification — What Lives Where

The following table is the canonical classification. New content types are added to it via PR.

| Content Type | Tier | Rationale |
|--------------|------|-----------|
| Marketing pages | Public | Promotional |
| Product overview | Public | Promotional |
| Tutorials | Public | Acquisition |
| How-to guides (general) | Public | Self-serve support |
| API reference (public) | Public | Integration |
| Webhook reference | Public | Integration |
| Error code catalogue | Public | Integration |
| SDK documentation | Public | Integration |
| KB articles (resolved publicly) | Public | Deflection |
| Release notes (summary) | Public | Customer comms |
| Status page | Public | Trust |
| Privacy policy / ToS | Public | Legal |
| Public blog posts | Public | Brand |
| Partner integration guides | Partner | Partner-specific |
| Partner test credentials | Partner | Security |
| Partner sandbox documentation | Partner | Operational |
| Partner-specific endpoints | Partner | Limited audience |
| Partner SLA references | Partner | Contractual |
| Architecture decision records | Internal | Reveals design |
| Architecture overview | Internal (sanitised variant Public) | Reveals topology |
| Runbooks | Internal | Operational secrets |
| Post-mortems (full) | Internal | Includes attribution |
| Post-mortems (sanitised) | Public | Trust signal |
| On-call rotation and schedule | Internal | Operational |
| Incident histories | Internal | Sensitive |
| Internal API reference | Internal | Not for partners |
| Security playbooks | Internal | Defensive |
| Vendor contracts / configs | Internal | Confidential |
| Customer-specific notes | Internal | Contractual |
| Roadmap (detailed) | Internal | Strategic |
| Roadmap (high-level) | Public or Partner | Marketing |
| Board memos / financials | Internal | Confidential |
| HR / org documentation | Internal | Confidential |
| Internal training materials | Internal | Operational |
| Compliance evidence | Internal (auditor access via DataRoom) | Confidential |

When uncertainty exists, the default is internal. Moving a document from internal to public is reversible only with effort (it has been indexed by search engines, possibly archived by third parties); moving from public to internal is straightforward.

## 4. Architecture Decision Records (ADRs)

ADRs are a particularly clear case. An ADR captures *why* a decision was made — the context, the alternatives considered, the trade-offs accepted, the consequences. ADRs are inherently internal artefacts. Publishing them publicly would:

- Reveal architectural detail to competitors and attackers.
- Expose disagreements that were healthy internally but look like instability externally.
- Include vendor and library choices that may have commercial implications.

ADRs live in `slis-gms/docs/internal/adr/`. They follow the Michael Nygard template:

```markdown
# ADR-042: Use Drizzle ORM rather than Prisma for the v2 platform

## Status
Accepted (2024-08-15)

## Context
The v1 platform used Prisma. We encountered the following issues:
- (Specific issue 1)
- (Specific issue 2)

## Decision
We will use Drizzle ORM for v2.

## Consequences
- (Positive consequence 1)
- (Negative consequence 1)
- (Risk to monitor)

## Alternatives considered
- Prisma (rejected because...)
- Kysely (rejected because...)
- Raw SQL with Postgres.js (rejected because...)
```

ADRs are immutable once Accepted. Status can change to Superseded with a link to the new ADR. The ADR index is browseable internally and tells a coherent story of the architecture's evolution.

If a sanitised version of the architectural rationale is useful externally (for example, for a partner's diligence), a separate "Architecture Overview" document is produced for the relevant tier. The two documents are linked but separate.

## 5. Runbooks

Runbooks are internal. They contain:

- Specific dashboard URLs that are not public.
- Specific commands that, if misused, can damage production.
- Specific access patterns that reveal internal structure.
- Specific contact details for on-call engineers.

A runbook may have a customer-facing analogue — for example, a runbook for "ZATCA submission failure" has internal mitigation steps, but the company also publishes a status-page incident template that explains, in customer terms, what happened. The two are not the same document; the customer-facing variant is written separately and lives in the public tier.

Runbooks live in `slis-gms/docs/internal/runbooks/`. They are reviewed quarterly and re-drilled at least every ninety days.

## 6. Post-Mortems

Post-mortems are the most nuanced case. The full post-mortem — including timeline, root cause, contributing factors, attributions, action items — is internal. It uses names ("Engineer A was paged at 02:15"), it discusses internal processes, it identifies organisational weaknesses.

For incidents that materially affected customers, a sanitised public post-mortem is published. The sanitised version:

- Removes individual attribution. "An engineer" rather than "Engineer A".
- Removes internal tool names. "Our monitoring system" rather than "Grafana alert RBVN-INV-003".
- Removes specific architectural detail not already public. "A queue worker" rather than "the BullMQ outbound-zatca-v2 worker".
- Focuses on what the customer experienced, what we did about it, and what we are changing.
- Is approved by the head of security, the head of customer success, and the CTO before publication.

The sanitisation protocol (section 11) governs the workflow. The full post-mortem and the public post-mortem are linked from each other (the link from public to full is access-controlled).

## 7. Customer-Facing Documentation

Public documentation for customers includes the tutorial flow for first-time users, the how-to guides for common tasks, the KB articles for support deflection, the release notes summary, the status page.

The discipline is to write *for the customer*, not about the system. A workshop owner does not care that the system uses BullMQ; they care that the invoice will be sent within five seconds. A fleet manager does not care that the system runs on AWS Riyadh; they care that downtime is rare and recoveries are fast.

Customer-facing documentation is owned by Customer Success, reviewed by Marketing for brand consistency, and reviewed by Engineering for technical accuracy. Where technical detail is needed, the document links into the API reference rather than including the detail inline.

## 8. Partner Documentation

Partner documentation occupies a middle tier. Partners are not the general public — they have contracts, credentials, and obligations. But they are not internal either; they cannot see proprietary architecture, customer lists, or commercial terms with other partners.

The partner documentation portal (`partners.salisauto.com`) is authenticated. Authentication is by partner credential issued at onboarding. Content includes:

- Partner-specific integration guides (Tabby integration, Tamara integration, HyperPay integration each have their own guide).
- Sandbox documentation with test credentials.
- Partner-specific API endpoints not exposed in the public API.
- Partner-specific changelogs (when an API change affects only that partner's integration).
- SLA references and contractual reminders.

Partner documentation is updated when partner integrations are updated. Each partner integration has a documentation owner — typically the partnerships manager assigned to that partner.

## 9. Developer Documentation

Developer-facing documentation has its own further distinction: external developers (building integrations) versus internal developers (building the platform).

**External developers** consume the public API reference, the public SDK documentation, the public concept pages on idempotency, pagination, webhooks, errors. These are public-tier.

**Internal developers** consume the architecture documentation, the database schema documentation, the internal API reference (the endpoints not exposed publicly), the platform engineering handbook, the engineering onboarding documentation. These are internal-tier.

There is a third class: developers at SalisAuto's parent or sibling organisations (if any), or contractors with elevated access. They consume content that overlaps with internal but with specific access restrictions; these read from the internal tier with their access scoped via SSO group membership.

## 10. The Publication Workflow

Moving a document into the public tier follows a workflow. Mistakes here are costly, so the workflow is deliberate.

```
DRAFT (internal, marked DRAFT)
  -> Technical review (engineering, for accuracy)
  -> Editorial review (technical writer, for style and tone)
  -> Security review (if applicable, for sensitive content)
  -> Compliance review (if applicable, for regulated content)
  -> Final approval (documentation owner)
  -> PR to public docs repo
  -> CI checks pass
  -> Merge and deploy
```

Security review is triggered automatically by content keywords, file paths, or labels. A document mentioning specific architecture, security configurations, post-incident analysis, or customer-specific information cannot bypass security review.

Compliance review applies to content with regulatory implications — ZATCA configuration, SAMA Open Banking integration, PDPL-relevant data handling. These reviews ensure that public statements about compliance are accurate and defensible.

The PR template for public-doc changes includes:

```markdown
## Publication checklist

- [ ] Confirmed audience is public (not partner or internal)
- [ ] No customer names or identifiable details
- [ ] No internal hostnames, queue names, service names
- [ ] No specific vendor pricing
- [ ] No specific architecture details beyond public knowledge
- [ ] No information about unannounced features
- [ ] Reviewed against the classification table in 04_internal_wiki_vs_public_docs.md
```

## 11. The Sanitisation Protocol

When a document moves from internal to public — typically a post-mortem or a sanitised architecture overview — the sanitisation protocol governs the transformation.

**Step 1 — Decide whether to publish.** Not every incident merits a public post-mortem. The thresholds: customer-impacting downtime over fifteen minutes, data exposure of any kind, regulatory notification triggered, significant customer communication required.

**Step 2 — Draft the public version separately.** Do not modify the internal version. Open a new document in the public docs repo. Treat it as a fresh draft.

**Step 3 — Strip the following.**
- Individual names. Use roles or "an engineer".
- Internal system names. Use generic terms.
- Specific tool names that reveal vendor relationships not already public.
- Specific timeline details below the minute granularity unless they aid the customer narrative.
- Internal Slack channels, Linear ticket numbers, dashboard URLs.

**Step 4 — Keep the following.**
- The customer-experienced timeline.
- The customer-experienced impact.
- The root cause at an explanatory level.
- The remediation taken.
- The follow-up actions promised.

**Step 5 — Add the following.**
- An empathetic acknowledgement of customer impact.
- Reassurance about the controls being added.
- A contact for further questions.

**Step 6 — Multi-party review.** Security, Customer Success, Engineering, Legal each approve. Disagreements escalate to CTO.

**Step 7 — Publish, communicate, and link.** Publish to the public site. Email affected customers with a link. Post on the status page if relevant. Cross-link the public and internal versions in both directions.

## 12. Governance and Periodic Audit

Documentation tiers drift over time without governance. A document written as internal gets shared externally; a partner doc gets accidentally indexed; a sanitised post-mortem gets updated with internal detail in a hurry. The governance model:

**Quarterly audit.** A documentation governance committee (CTO + Head of Security + Head of Customer Success + lead technical writer) reviews:

- A sample of recently published public documents for compliance with the classification table.
- The list of changes to documents currently published.
- Any incident reports of documentation leakage.

**Automated checks.** CI runs nightly checks against public documents looking for sensitive markers — specific patterns ("AWS account ID", "STC Cloud account", "internal hostname like *.internal.salisauto.com"), customer-name patterns, vendor-specific pricing patterns. Matches generate alerts to the documentation governance committee.

**Access reviews.** Internal documentation access (Notion, GitBook, Confluence) is reviewed quarterly. Departing employees lose access immediately upon offboarding. Contractor access is time-bound and re-approved per engagement.

**Incident response.** If sensitive content is discovered in public documentation, the process is: take down within fifteen minutes, assess exposure (search engine cache, archive.org, third-party scrapers), notify affected parties if applicable, post-mortem the leak, update the classification or workflow that allowed it.

## 13. Common Failure Modes

**Symptom: A blog post mentions an unreleased feature.** Cause: marketing wrote ahead of product readiness. Fix: roadmap items below a maturity threshold cannot be referenced in public content; CI scans for roadmap-codename mentions.

**Symptom: A KB article references an internal tool.** Cause: support agent copy-pasted from an internal note. Fix: KB article publication workflow includes a sanitisation pass.

**Symptom: An architecture diagram in a marketing PDF reveals queue names.** Cause: the diagram was produced internally and reused externally. Fix: marketing-grade diagrams are produced separately, do not reuse internal diagrams.

**Symptom: A customer's name appears in a public case study without permission.** Cause: case study workflow did not include customer sign-off. Fix: case studies require written sign-off, captured in the publication workflow.

**Symptom: An ADR is accidentally moved to the public docs repo.** Cause: misunderstanding of the boundary. Fix: CI checks the public repo for ADR-format files and rejects.

**Symptom: A partner gains access to documentation intended for a different partner.** Cause: shared partner portal without per-partner segmentation. Fix: partner portal scopes content by partner ID; each partner sees only their own integration content.

## 14. Use Cases

**Use Case 1 — A major incident requires a public post-mortem.** The on-call engineer drafts an internal post-mortem within twenty-four hours. The CTO requests a public version. The sanitisation protocol runs. Within seven days, the public post-mortem is published, linked from the status page, and emailed to affected customers.

**Use Case 2 — A new partner is onboarded.** Partnerships creates a partner profile with credentials. The partner gets access to the partner portal, where their integration guide and sandbox credentials are visible. They cannot see other partners' content or any internal documentation.

**Use Case 3 — An acquirer requests technical due-diligence access.** Documentation governance grants time-bound access to a subset of internal documentation through a DataRoom. The acquirer sees architecture, ADRs (sanitised of vendor-specific commercial detail), runbooks, post-mortem index. Access expires automatically.

**Use Case 4 — A junior engineer asks why we chose Drizzle over Prisma.** They search the internal wiki, find ADR-042, read it, understand. No need to interrupt a senior engineer.

**Use Case 5 — A quarterly audit identifies that the public architecture overview is more detailed than necessary.** The committee approves a revision. The technical writer simplifies the public version, retaining the detailed internal version unchanged.

## 15. Related Topics

- `00_theme_overview.md` — overall documentation strategy
- `02_docs_style_guide.md` — voice tuned per audience
- `05_documentation_metrics.md` — metrics per tier
- `theme_11_audit_compliance_playbooks/` — auditor access models
- `theme_03_devops_engineering/` — runbooks and on-call documentation

## 16. Sources

- Google's SRE Book — postmortem culture.
- Etsy's "Blameless Postmortems" — Code as Craft blog.
- Stripe's public postmortems as exemplar.
- AWS public postmortems as exemplar.
- "Decisions Without Blockers" — Atlassian on ADRs.
- ISO/IEC 27001 — information classification controls.
- NIST SP 800-53 — access control families.

## 17. Audiences

- CTO, VP Engineering
- Head of Security
- Head of Customer Success
- Technical writers
- Documentation governance owners
- Knowledge engineers
- Acquirer technical diligence reviewers
- Partner-relationship managers
