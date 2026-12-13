# Blocked tasks

| ID | Blocked task | Blocker | Required action |
|---|---|---|---|
| SEC-001 | Rotate the credential exposed in the Dec-5 audit conversation | Only a human can act at the provider; agents must not invent confirmation | Owner rotates the password, revokes affected sessions, then records the confirmation in `project-control/SECRET_ROTATION_LOG.json` |
| EXT-SKILLS | Install `amElnagdy/delegate-skills` and `amElnagdy/review-skills` | Third-party code; the programme itself requires source review and pinned revisions before installation | Owner approves installation (or declines in favour of the repo's built-in agent lanes: mvp-*, salis-*) |
| PROVIDERS | Configure GLM / Kimi / MiniMax / Hermes / Codex delegation lanes | Depends on EXT-SKILLS and on provider accounts/limits this session cannot see | Owner confirms which providers are actually available and subscribed |
| NI-001…NI-005 | Production side-effect corrections (SMS, appointment, D-096, parts approval, EST-0004) | Production writes require explicit owner authorization | Owner dispositions each item; corrections run as audited, authorized changes only |
