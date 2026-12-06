# Negative impact register — initial reported incidents
| ID | Historical incident | Status | Required disposition |
|---|---|---|---|
| NI-001 | Unintended SMS | Open / retest required | Review provider delivery and customer impact |
| NI-002 | Incorrect appointment completion | Open | Authorized audited correction |
| NI-003 | Modified D-096 settings | Owner decision | Approve or reverse through approved workflow |
| NI-004 | Parts request approved during testing | Open | Review and authorize proper reversal if needed |
| NI-005 | Stranded estimate EST-0004 | Open | Review retention/correction policy |

SEC-001 tracks credential rotation separately. Do not execute production corrections without authorization. New regressions must link introducing task, SHA, affected module, reproduction, severity, expected/actual behavior, fix, test and independent closure evidence. Reprocess after primary queue; interrupt immediately for release-blocking security or financial regression.
