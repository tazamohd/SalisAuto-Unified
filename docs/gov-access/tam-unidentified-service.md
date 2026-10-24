# "TAM" — named in the V5-22 brief, not identifiable from this repository

Opened by V5-22, 2026-10-19. This file exists to record a gap honestly rather
than to describe an integration.

## The finding

The V5-22 brief names five services: Najm, Taqdeer, Moroor, **TAM** and Mojaz.
The brief's own instruction was that the names come from audits and should be
confirmed by grep. Four of the five confirm. **TAM does not.**

Searched on 2026-10-19 across the whole working tree (excluding
`node_modules` and `.git`), case-sensitively and as a whole word, in `.ts`,
`.tsx`, `.sql`, `.json` and `.md`: **zero occurrences** of `TAM`, `Tam` or
`tam` as a standalone token. There is no provider category, no report source,
no seed row, no screen label and no audit entry for it.

The nearest unexplained neighbour is `elm_ertah` / "Elm Ertah"
(`packages/contract/src/entities/insurance.ts:112`,
`server/src/db/schema.ts:5565`, `server/scripts/seed.ts:1047`), which *is* in
the provider register and in this project's own readiness audit
(`project-control/mvp/INTEGRATION_READINESS.json`) alongside the other four,
and which has no gov-access row of its own. It is the fifth name in the audit
where the brief has "TAM".

## What was deliberately not done

No port, type, table row, doc or register row was written *for* TAM. Guessing
which authority a three-letter name refers to, and then writing a port and an
open-questions document around that guess, is exactly what the government-access
rules in `AGENTS.md` forbid — and a wrong guess here would be copied forward by
every later task that read the register.

## Open question for a human — one question, and it blocks this row

Which service does "TAM" mean in the V5-22 brief? The two readings that fit the
evidence are:

1. **It is `elm_ertah` under another name**, in which case this file should be
   replaced by `docs/gov-access/elm-ertah.md` and a register row for it.
2. **It is a sixth service the repository has never mentioned**, in which case
   it needs its own row, and the audit that produced the brief is the place to
   look for what it is.

Until that is answered, there is no fifth row to write.
