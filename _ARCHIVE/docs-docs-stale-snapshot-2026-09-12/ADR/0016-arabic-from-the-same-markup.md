# ADR-0016: Arabic renders from the same markup, and the English literal is the key

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 19 Arabic & RTL
- **Source:** `app/scripts/check-i18n.mjs`, `app/scripts/check-logical-css.mjs`, `app/src/data/generated/ar.ts`

## Context

The product ships Arabic and English as equals. Two structural choices had to
be made: whether Arabic gets its own component tree, and what a translation is
keyed on.

Both defaults are bad. A mirrored component tree doubles every UI change and
guarantees the two trees diverge. A key namespace (`invoice.header.title`)
means every string in the source is an opaque identifier, so a developer cannot
read the UI in the code and an untranslated key renders as a visible
identifier.

## Decision

**One markup tree.** Arabic renders RTL from the same components as English.

**The English literal is the key.** `t` resolves
`rtl ? (LOOKUP[source] ?? source) : source`. There is no `en.json` — English is
the source text, readable in place.

`LOOKUP` is the union of a generated dictionary and a hand-maintained overrides
file; the override wins.

Both failure modes this creates are silent, so both get a static gate:

- A literal passed to `t(...)` with no Arabic entry renders as **English while
  the app is in Arabic**. `check-i18n` scans for literal call sites and fails
  on any not covered by the dictionaries.
- A physical-direction utility (`mr-2`, `rounded-tl`) **mirrors wrong instead
  of breaking loudly**. `check-logical-css` fails on any physical utility that
  has a logical equivalent.

## Alternatives considered

- **Separate Arabic components.** Double the work, guaranteed divergence.
- **Key namespaces.** Unreadable source; an untranslated key shows as an
  identifier rather than as usable English.
- **Runtime RTL detection with physical CSS.** Works until one component is
  missed, and the miss is invisible to an English-reading reviewer.
- **Review discipline instead of gates.** Both failure modes are silent in the
  reviewer's own language. Review cannot catch them reliably.

## Consequences

- A UI change is one change, and it is bilingual by construction.
- **Only one of the two gates actually gates.** `check-i18n` is in
  `npm run gates`; `check-logical-css` is not, so a physical-direction utility
  can reach main without failing CI. The decision assumes both are enforced —
  today only one is.
- Editing the generated dictionary loses the edit on regeneration; corrections
  belong in the overrides file.
- **Dynamic call sites cannot be checked statically.** `t(variable)`,
  `t(a ?? 'b')`, template literals and concatenations are skipped — and
  *counted*, so the unverifiable residue stays visible. That count has no
  ratchet, so it can grow without failing CI. A real gap.
- Physical utilities remain correct for things that genuinely do not mirror,
  and those need explicit justification at the call site.
- Static coverage is not correctness. Arabic completeness and RTL correctness
  remain separate runtime release gates — see
  [Mobile and responsive](../MOBILE_RESPONSIVE.md).

## Related

[I18N and RTL](../I18N_RTL.md) · [ADR-0015](0015-ratcheting-static-gates.md)
