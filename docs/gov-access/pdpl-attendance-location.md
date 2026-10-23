# PDPL and the attendance punch (CC-05)

Open questions for a human. Nothing here has been confirmed with SDAIA or with
counsel, and no code in SALIS AUTO calls a government endpoint for any of it.

## Why this file exists

CC-05 (W5a + W5b + T23) records, at the moment a technician clocks in or out:

- one coordinate fix with its accuracy, when the garage has switched the
  location check on (`time_clock_entries.lat_micro`, `lng_micro`,
  `accuracy_m`, and the `clock_out_*` twins);
- whether the technician's own device verified them biometrically, as a boolean
  plus the WebAuthn credential id (`biometric_verified`,
  `biometric_credential_id`) — never a fingerprint, a face template or any
  other biometric value.

Both are personal data about an identified employee under the Saudi Personal
Data Protection Law. A location is arguably sensitive, and the biometric
*check* sits next to a category the PDPL treats as sensitive even though we
never hold the biometric itself. That makes the lawful basis, the retention
period and the notice wording questions for a human, not for an agent.

## What the code does today, exactly

This is the factual boundary, so that whoever answers the questions below is
answering about the real system.

| Claim | Where it is enforced |
|---|---|
| A coordinate is read only at a punch, never continuously | `app/src/lib/punchAttendance.ts` calls `getCurrentPosition` once per punch with `maximumAge: 0`; there is no `watchPosition` anywhere in `app/`. |
| Coordinates live only on punch rows | `server/drizzle/0093_attendance_location_biometric.sql` adds them to `time_clock_entries` only; no tracking table exists. |
| No biometric data is stored | `server/src/auth/webauthn.ts` `verifyPunch` returns `{ verified: true, credentialId }` and nothing else; the verification happens inside the device's authenticator. |
| The credential id is never shown back to a screen | `packages/contract/src/entities/time-clock.ts` `timeClockEntryRow` omits it deliberately. |
| Both checks are off unless a garage turns them on | `branches.require_location` / `require_biometric` default `false` (migration 0093). |
| The notice is shown before any fix is read | `PdplNotice` in `app/src/screens/portals/technician/time-clock-parts.tsx` renders above the punch buttons; the garage supplies `branches.pdpl_notice_ar` / `pdpl_notice_en`, and a built-in bilingual fallback states the two limits above when it has not. |
| An outside-the-fence punch is never silently dropped or silently accepted | The route refuses it until the technician gives a reason, then records it `pending` for a supervisor (`server/src/routes/time-clock.ts`). |

## Open questions

1. **Lawful basis.** Is workshop attendance monitoring by geofence a legitimate
   interest of the employer under the PDPL and its implementing regulations, or
   does it need the employee's explicit consent? If consent, it cannot be a
   condition of employment, which would mean a technician who declines must
   still be able to punch — today a garage that switches the check on refuses a
   punch without a fix. Resolving this may require a "supervisor records the
   punch" path, which does not exist yet.
2. **Is the biometric *verdict* sensitive data?** We store only `true` plus a
   credential id. Counsel should confirm whether that is outside the sensitive
   biometric category (our reading) or inside it, which would change the notice
   and the retention rule.
3. **Retention.** How long may a punch keep its coordinate? The punch row
   itself is a payroll record with its own retention need, but the coordinate
   arguably has a shorter life than the hours worked. If so, we need a job that
   nulls `lat_micro` / `lng_micro` / `accuracy_m` after N days while leaving
   the `location_status` verdict and the shift intact. That job is **not
   built**.
4. **Notice wording.** Is a per-garage free-text notice sufficient, or must the
   controller publish a single standard text? The built-in fallback is ours and
   has not been reviewed by counsel.
5. **Data subject rights.** A technician's access or erasure request now
   returns coordinates. Confirm this is in scope of OC-03's data-subject flow
   and that erasing a punch's coordinate does not break the payroll record.
6. **Cross-border.** Where coordinates are processed and stored, if any
   deployment is outside the Kingdom. This is a hosting question, not a code
   question, but it belongs on the same answer sheet.
7. **Registration.** Whether this processing changes anything SDAIA requires the
   controller to register or to record in a processing inventory.

## What is deliberately not built

- No supervisor-records-the-punch path (see question 1).
- No coordinate retention job (see question 3).
- No automated DPIA. A geofence over employees is the kind of processing that
  usually needs one; that is a human deliverable.

None of the above calls an authority, so there is no port and no adapter under
`server/src/gov/` for this work, and `gov_integrations` is not involved. The
register row is **G-07**.
