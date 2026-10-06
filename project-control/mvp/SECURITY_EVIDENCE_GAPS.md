# Security evidence gaps

Date: 2026-10-06

## Passed or present

- `RB-01`: PASS, no open P0 defect.
- `RB-10`: PASS, secret prefix scan found 0 findings in working tree.
- RLS and FORCE RLS coverage are represented in migrations and registry evidence.
- Audit-log immutability migration exists.
- RBAC parity/security tests exist.
- `DEF-001` and rotation log evidence have been recorded in project-control/security docs.

## Open security blockers

- `RB-09`: FAIL due to critical npm audit advisories.
- `RB-11`: FAIL due to `ON DELETE cascade` in push notification tables.
- Server-suite-backed gates remain UNCHECKABLE in release evidence.

## Additional security findings

- `server/d.key` exists as an untracked 0-byte key-shaped file. It may be harmless, but it must be explicitly deleted, ignored, or explained before any release commit.
- OTP reset token hash and hardening details were identified by prior research as needing review.
- WAF/rate-limit deployment posture is not certified from repository evidence.
- Sentry/security telemetry absent or unverified.
- Security test suite reportedly has skipped cases; skipped security tests need explicit disposition.

## Acceptance for security sprint

- `RB-09` PASS.
- `RB-10` remains PASS.
- `RB-11` PASS.
- Server suite completes under non-superuser app role.
- Security skips dispositioned as either false positive, post-MVP, or fixed.
- `server/d.key` disposed before commit.
