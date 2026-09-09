# Phase 3 — Access and platform — Index

Phase 3 decides who may see which knowledge base content and where the content is published. Permissions come first because the platform choice depends on them: a KB that must show different articles to 24 roles across tenant, internal, and public audiences cannot be a single flat site. The platform work then selects the publishing surface and defines the pipeline from Markdown to that surface. Readers: documentation lead, security and compliance officer, engineering lead, and whoever configures the platform.

| Folder | What it covers |
|---|---|
| `Permissions/` | Access model by role (24 roles, tenant versus internal versus public) and the confidentiality classes that govern every article |
| `Platforms/` | Platform options (Markdown in a repository, static site, in-app help centre, wiki), selection criteria and recommendation, and the publishing pipeline |

## Sequence

1. Permissions: agree the five confidentiality classes and the role visibility table.
2. Platforms: pick the surface set; build the pipeline with front-matter validation and access enforcement.

## Exit criterion

The pipeline publishes from Markdown to the chosen surfaces with lint, link, and confidentiality checks passing, and a tenant user cannot reach internal content by URL.

See also: `../Phase 2/Structure/02_metadata_and_tagging_scheme.md` (the `confidentiality` and `roles` fields enforced here), `../../2/MASTER_RBAC_MATRIX.md` (live role matrix), `/c/docs/_WRITING/03_wave1_expansion/theme_15_documentation_km/04_internal_wiki_vs_public_docs.md` and `01_documentation_as_code.md` (sources).
