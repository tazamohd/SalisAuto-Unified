# ADR-0015: Static gates ratchet against a baseline instead of demanding zero

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 07 Test Infrastructure
- **Source:** `app/scripts/check-no-fake.mjs`, `app/scripts/check-tokens.mjs`, `project-control/BASELINE.json`

## Context

The codebase has real, known debt: at the time the no-placeholder gate was
written, 248 product routes rendered a placeholder screen, and hex colour
literals were scattered through components instead of referencing tokens.

A gate that demands zero fails on every run from the day it is introduced. A
gate that always fails is noise, and a noisy gate is switched off within a
day — which is how gates die. The debt then grows unobserved, which is the
outcome the gate existed to prevent.

## Decision

Gates **ratchet**. Counts are recorded in `project-control/BASELINE.json` and
**may fall, never rise**. The baseline is updated only when lowering a number,
and never to accommodate a regression.

Certification runs the same gates with `--strict`, where the only acceptable
number is zero.

This applies to `check-no-fake` (placeholder screens and fake completion
markers), `check-tokens` (brand palette violations, colour drift, inline
literals) and the golden-path runner.

`check-tokens` grades findings by severity — `forbidden` for a colour in a
banned hue band, `drift` for a hex literal outside the token set, `inline` for
a hardcoded token value. The last is harmless today, and is exactly how a
theme change starts missing places later.

## Alternatives considered

- **Hard zero from day one.** Fails immediately, gets disabled, debt grows
  unmeasured.
- **Warn only.** A warning nobody must act on is a warning nobody acts on.
- **Fix everything first, then gate.** Serialises a large cleanup ahead of all
  other work, and nothing prevents regression during the cleanup.
- **Per-file suppression comments.** Grows an inventory of exceptions that is
  harder to audit than a single number.

## Consequences

- The gate is useful **before** the codebase is clean, not only after — which
  is the entire point.
- Progress is a monotonically decreasing number, visible in one file, and
  reviewable in a diff.
- Lowering the baseline is the routine action; raising it must be refused in
  review. The file carries a note saying so.
- `--strict` gives release certification a hard zero without weakening the
  everyday gate.
- The baseline is a shared file and a serialisation point: two agents lowering
  different counts will conflict, which is intended.
- A gate not yet in `npm run gates` does not ratchet at all. `rbac-lab` is in
  that position.

## Related

[Deployment](../DEPLOYMENT.md) · [Test strategy](../MASTER_TEST_STRATEGY.md) · [ADR-0018](0018-generated-security-headers.md)
