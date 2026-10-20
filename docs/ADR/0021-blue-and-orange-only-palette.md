# ADR-0021: The palette permits blue and orange, and a hue-band check enforces it

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 04 UI Foundation
- **Source:** `app/scripts/check-tokens.mjs`

## Context

Colour in this product carries meaning rather than decoration. Blue is
success, active and in-progress; orange is warning and the critical call to
action. That assignment is unusual — most systems make green "good" and red
"bad" — and it only works if the conventional signal colours are absent. A
single green success toast trains the user that green means success, and every
blue success state afterwards reads as ambiguous.

An enforcement problem follows. Colour arrives by copy-paste: a hex from a
design tool, a snippet from documentation, a component library default. A
review catches the obvious ones and misses `#16A34A` in a chart config.

## Decision

The brand permits **blue and orange**. Red, yellow, green, teal, purple and
pink must not appear.

`check-tokens` enforces this by **hue band** rather than by an allowlist of
hex values, because an allowlist only catches colours someone thought to ban:

| Band | Hue range | Verdict |
|------|-----------|---------|
| red | < 15 or ≥ 345 | forbidden |
| orange | 15–45 | **allowed** — warnings, critical CTAs |
| yellow | 45–70 | forbidden |
| green | 70–160 | forbidden |
| teal | 160–190 | forbidden |
| blue | 190–260 | **allowed** — the brand hue |
| purple | 260–300 | forbidden |
| pink | 300–345 | forbidden |

Greys and near-blacks are exempt: a desaturated colour has no hue to speak of,
and every neutral would otherwise be flagged. The exemption is saturation
below 0.18, or lightness below 0.08 or above 0.94.

Three findings, in descending severity:

| Finding | Meaning |
|---------|---------|
| `forbidden` | A colour in a banned hue band — a brand violation |
| `drift` | A hex literal not in the token set at all |
| `inline` | A hex literal that *is* a token value, hardcoded instead of referenced |

`inline` is harmless today, and it is exactly how a theme change starts missing
places later.

## Alternatives considered

- **An allowlist of approved hex values.** Catches only what was anticipated;
  a near-miss shade passes.
- **Review discipline.** Colour arrives by copy-paste faster than review
  catches it.
- **Lint the CSS only.** Colours appear in TSX, in chart configs and in inline
  styles as well as in stylesheets. The check scans `.ts`, `.tsx` and `.css`.

## Consequences

- A forbidden colour fails a gate rather than reaching a reviewer.
- Data visualisation is constrained to two hue families plus neutrals. Charts
  needing many series must distinguish them by lightness, texture or
  labelling — a real design constraint, accepted deliberately.
- Generated data and the token definitions themselves are excluded from the
  scan; the token files are where colour is *supposed* to live.
- Like the other gates this ratchets rather than demanding zero
  ([ADR-0015](0015-ratcheting-static-gates.md)), so it was useful from the day
  it was written.
- The semantic assignment — *why* blue is success — is enforced here but
  argued nowhere. That rationale belongs in the design system documentation.

## Related

[ADR-0015](0015-ratcheting-static-gates.md) · [Design system](../DESIGN_SYSTEM.md) · [Component reference](../components.md)
