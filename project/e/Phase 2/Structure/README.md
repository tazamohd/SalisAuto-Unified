# Phase 2 / Structure — Index

This folder defines how the SALIS AUTO knowledge base is organised: the category tree readers browse, the article types that live in it, and the metadata every article must carry so that search, filtering, role-based access, and bilingual pairing work. Readers: information architects, writers, the support lead, and whoever configures the publishing platform in Phase 3.

| File | What it covers |
|---|---|
| `01_kb_information_architecture.md` | Design principles, the eight top-level categories, hierarchy depth rules, article types (Diátaxis), mapping from `DOCWRITR` manual chapters and the 18 navigation groups, URL and slug rules |
| `02_metadata_and_tagging_scheme.md` | Front matter fields, the five mandatory tag namespaces and their controlled vocabularies, optional namespaces, validation rules, and worked examples |

## Decisions recorded here

- Shallow tree (maximum three levels) plus a flat tag layer.
- Stable node IDs (`kb.area.subarea.topic`) decoupled from titles.
- Articles attach only to leaf topics.
- Bilingual pairs share an ID and carry `title_en` and `title_ar`.

See also: `../Templates/` (what an article looks like), `../../Phase 3/Permissions/` (visibility per role), `../../Phase 4/Best Practices/02_search_and_findability.md` (how the structure is kept searchable).
