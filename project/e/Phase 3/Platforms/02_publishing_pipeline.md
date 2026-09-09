# Publishing Pipeline

| | |
|---|---|
| **Audience** | Engineering lead, platform configurator, documentation lead, release manager |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_platform_options_and_selection.md`, `../Permissions/02_confidentiality_classes.md`, `../../Phase 2/Structure/02_metadata_and_tagging_scheme.md`, `../../Phase 4/Export/01_export_formats_and_procedure.md` |

## Summary

The pipeline takes Markdown from the documentation repository, validates it, builds one artefact per confidentiality tier, and deploys each artefact to its surface: public static site, partner site, in-app tenant content package, and internal site. Every change is a pull request; every pull request runs the same checks; deployment is atomic and versioned so that a bad release can be rolled back in minutes. The design follows the theme 15 docs-as-code pipeline (Markdownlint, Vale, link checking, build verification, atomic deploys) and adds the confidentiality and front-matter checks that Phases 2 and 3 require.

## Repository layout

```
salisauto-docs/                      [to confirm] name
├── content/
│   ├── en/                          English articles by category
│   │   ├── start/
│   │   ├── ops/
│   │   ├── parts/
│   │   ├── finance/
│   │   ├── people/
│   │   ├── growth/
│   │   ├── platform/
│   │   └── admin/
│   └── ar/                          Arabic pairs, same paths and IDs
├── internal/                        internal-class content (runbooks, macros)
├── partner/                         partner-class content
├── static/img/<category>/           images (mirrors content path)
├── registry/
│   ├── nodes.md                     node registry (ID, titles, definition, owner, state)
│   └── vocab/*.yaml                 controlled vocabularies for tag namespaces
├── templates/                       the Phase 2 templates
├── .vale/ and .vale.ini             prose rules
├── .markdownlint.json
├── docusaurus.config.js             or mkdocs.yml
└── .github/workflows/docs.yml       CI
```

`restricted` content is not in this repository at all; it lives in an access-controlled store.

## Branch and review rules

| Rule | Detail |
|---|---|
| Every change is a pull request | No direct pushes to `main` |
| Reviewers | One writer reviewer for any change; one engineering reviewer when the article describes product behaviour or API; the compliance officer when `reg:` is not `none` |
| Pull request template | What changed; article type; audience; related ticket; reviewer checklist (Vale passes, Markdownlint passes, links pass, front matter valid, Arabic pair status) |
| CODEOWNERS | Category owners from the information architecture own their directories; `internal/` owned by engineering; `partner/` by partnerships |
| Merge | Squash; commit message names the node ID |

## CI checks (run on every pull request)

| Step | Tool | Fails when |
|---|---|---|
| 1. Front-matter validation | Script against `registry/vocab` | Mandatory field missing; tag outside vocabulary; `state:published` without `title_ar` or with `last_reviewed` older than 180 days; class and `roles:` inconsistent |
| 2. Confidentiality placement | Script | A file's `confidentiality` does not match its directory tier; any `restricted` value anywhere |
| 3. Secrets scan | Pattern scan | Credential-like strings, connection strings, seeded passwords |
| 4. Markdownlint | `markdownlint` | Structural problems: heading levels, list formatting, line length limits |
| 5. Prose lint | Vale with the SALIS AUTO style | Banned terms, passive voice over threshold, acronyms without expansion, product name inconsistency (SALIS AUTO, SalisAuto, SLIS-GMS used correctly) |
| 6. Link check | Lychee or equivalent | Broken internal links, broken anchors, dead external links |
| 7. Node registry check | Script | Article `id` not in `registry/nodes.md`, or attached to a non-leaf node |
| 8. Bilingual pairing | Script | `lang:bilingual-paired` without the sibling file |
| 9. Image check | Script | Referenced image missing; PNG over 300 KB; missing alt text |
| 10. Build | Site generator build for each tier | Build error |
| 11. Preview | Deploy preview of the public build | Reviewer cannot open it |

Checks 1 to 3 are blocking on every tier; 5 is warning-only for the first quarter, then blocking.

## Builds per tier

| Build | Input | Output | Deploy target |
|---|---|---|---|
| Public | `content/` with `confidentiality: public` | Static site (en, ar) | Public host behind the existing Caddy reverse proxy or a static host `[to confirm]` |
| Partner | `content/` public plus `partner/` | Static site behind partner authentication | Partner host |
| Tenant | `content/` public plus tenant | Content package (JSON index plus rendered HTML or Markdown) versioned by semver | Object store the product's help-centre route reads at runtime `[to confirm]` |
| Internal | Everything except restricted | Static site behind SSO | Internal host |

The public build is verified to contain zero tenant or internal files by a manifest diff before deploy.

## Deployment

1. Merge to `main` triggers the four builds.
2. Each build produces an immutable artefact tagged with the commit and a docs version (`docs-2026.09.05-1`).
3. Deploy is atomic: the new artefact is published in full, then traffic switches; no partial states.
4. The tenant package version is recorded so the product can report which docs version it serves.
5. Release notes for the docs themselves are generated from merged pull-request titles.

## Rollback

| Situation | Action |
|---|---|
| Broken page or wrong class discovered after deploy | Re-deploy the previous artefact (same command, previous tag); under five minutes |
| Leaked internal content on the public site | Roll back, purge CDN cache, request search-engine removal, record an incident, run the sanitisation review |
| Bad tenant package | Point the product at the previous package version; no product release needed |

## Observability

| Signal | Source | Used for |
|---|---|---|
| Page views and time on page | Site analytics (self-hosted preferred `[to confirm]`) | Findability and coverage |
| Search queries and zero-result queries | Search index logs | Backlog (Phase 4) |
| Helpful votes and comments | Feedback widget (Phase 4) | Article quality |
| Broken-link alerts | Scheduled link check | Maintenance |
| Build and deploy status | CI | Reliability |
| Uptime of docs hosts | Uptime Kuma in the production stack | SLA |

## Local authoring loop

```bash
# validate one article before opening a pull request
npm run docs:lint        # markdownlint + vale
npm run docs:frontmatter # vocab and class checks
npm run docs:links
npm run docs:build       # all tiers, local preview
```

Script names are proposals `[to confirm]`; they must exist in the repository's `package.json` before CI references them. The `DOCWRITR` deployment notes record a similar mismatch on the product side (`db:migrate` referenced but only `db:push` defined), which is the kind of gap to avoid.

## Roles

| Role | Responsibility |
|---|---|
| Writer | Authors; runs the local loop; opens pull requests |
| Category owner | Reviews and approves within their directory |
| Engineering reviewer | Verifies product behaviour and API statements |
| Compliance officer | Approves `reg:`-tagged content and any class widening |
| Release manager | Owns deploy, rollback, and version tags |

## Open items

- `[to confirm]` Repository name and hosting (GitHub or other).
- `[to confirm]` Hosting for the public site and the tenant content package.
- `[to confirm]` Analytics tool choice with in-Kingdom hosting preferences in mind.
- `[to confirm]` Script names and CI provider.
