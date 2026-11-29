# CLAUDE.md — SALIS AUTO design handoff

You are implementing three SALIS AUTO modules (Fleet, Insurance, Spare Parts) from approved designs.

- Read `HANDOFF.md` fully before coding. It is the source of truth for behaviour and business rules.
- `design-system/tokens.json` is the source of truth for colour, type, spacing and radius. Use `tokens.css` variables; never hard-code hex values.
- Open `index.html` to view every screen. Files in `screens/` and `flows/` are static references — rebuild them with the project's own components; don't copy their inline styles.
- Everything is RTL-first and bilingual (Arabic primary, English secondary). IDs and money are LTR, JetBrains Mono, two decimals.
- Never edit a ZATCA-cleared invoice; corrections are credit notes only.
- Resolve the items in HANDOFF.md §9 (inconsistencies) with the product owner, or flag them in your PR; don't silently pick.
- Mockup data is demo data. Don't seed production with it.
- Build in the order in HANDOFF.md §10. Shared job-card, QC, release and invoicing logic is built once and reused by all three modules.
