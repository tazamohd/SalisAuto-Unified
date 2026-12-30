---
name: salis-verify
description: >
  Prove a SALIS AUTO change is sound BEFORE finishing it, so it clears review and CI
  the first time instead of bouncing back as changes_requested. Activate near the end
  of any coding task that touched app/ or server/ — before emitting a done result,
  committing, or opening a PR. This is the self-check loop that mirrors the repo's CI.
---

# SALIS AUTO verify-before-done skill

Work bounces back from review when it's declared done without running the repo's own
checks. Run them yourself first, read the output, and fix before you finish.

## Run exactly what CI runs

**Frontend / anything under `app/`** — from `app/`:
```
npm run gates        # twelve static gates in one && chain (stops at first failure)
npm run lint:css     # logical CSS — a separate CI step, not part of `gates`
npm run lint:a11y    # translated aria-labels — also separate
npm run typecheck
npm test
```
The chain's membership lives in `app/package.json`; read it there rather than
trusting a count written down anywhere, including here.
`gates` is a `&&` chain, so a later gate never runs until the earlier one is green —
fix the first failure and re-run the whole chain, don't assume the rest are clean.

**Server / anything under `server/` or `packages/contract`** — from that package:
```
npm run typecheck
npm test
```
If the suite needs a database and none is reachable, say so explicitly in your result
rather than claiming it passed.

**Documentation — after any change to code, migrations, the contract or tests** — from the repo root:
```
node tools/docs/generate.mjs   # rebuild docs/ and project-control/*_REGISTRY.json from the code
node tools/docs/check.mjs      # must end in PASSED
```
No install needed (Node standard library only). Leave the regenerated files in the
working tree with your change: a PR that changes the schema, a route, a rule or a spec
without them fails the `docs` CI job, and while CI is down nothing else catches it.
If your change alters a status or decision that an authored document states in prose
(the executive summary, master or security architecture, an ADR), update that document
too and set its `**Last reviewed:**` date. See
`docs/00_DOCUMENT_CONTROL/DOCUMENTATION_MAINTENANCE.md`.

## Rules
- **Report real output.** Never claim a gate or test passed without having run it.
- **Reproduce before you fix.** For a reported failure, see it fail first, then show it pass.
- **Smallest change that satisfies the gate.** Don't refactor unrelated code or raise a
  ratchet in `project-control/BASELINE.json` to admit a regression — fix the cause.
- **Re-read your own diff adversarially**: what would make CI reject this? Fix it now.

## Finish
Only emit `outcome: done` once the relevant checks above are green. If something is red
and genuinely out of scope, emit `blocked`/`needs_human` with the exact failing command
and output — don't ship red and don't hide it.
