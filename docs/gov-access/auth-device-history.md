# Sign-in device history — open questions

Added by OC-05 (T22), 2026-10-19. Nothing here has been confirmed with counsel
or with an authority. This file is the list of questions a human has to answer;
it is not a plan, and no code waits on it.

## What exists

`user_login_devices` (migration `drizzle/0103_auth_hardening.sql`) holds one row
per (user, device):

| Column | What it is |
|---|---|
| `fingerprint` | `sha256(device-cookie id + "\n" + user-agent family)`, hex. Neither input is stored. |
| `label` | The user-agent *family*, e.g. `Chrome on Android`. Not the agent string. |
| `last_ip` | The source address of the most recent sign-in from this device. |
| `first_seen_at` / `last_seen_at` / `login_count` | When the device was first and last used, and how often. |

A sign-in whose fingerprint is absent emails the account holder (through the
SMTP sender the deployment already uses for invites and receipts) and writes an
audit row. It never refuses a sign-in.

## What was already minimised, so a reviewer need not ask

- **The user-agent string is not stored.** Only the browser-and-platform family,
  so a version string cannot be used to re-identify one particular browser
  build. This is also why a Chrome auto-update does not read as a new device.
- **The device-correlator cookie id is not stored.** Only a digest of it. A read
  of the table therefore cannot be used to forge a familiar device.
- **A sign-in history is readable only by its own account.** The `r_user` policy
  in 0103 applies to every scope including `platform`, so an owner cannot read
  a colleague's device list; they read the audit log, which exists to be read by
  somebody else. `tests/auth-password-change-devices.test.ts` pins this.
- **The cookie is not a credential.** It authorizes nothing and proves nothing.
  Clearing it makes the next sign-in look new — an alert too many rather than
  one too few.

## Open questions for a human

1. **Retention.** Nothing prunes `user_login_devices`. `login_throttle`
   (migration 0033) prunes rows older than a day because it is a budget, not a
   record; this *is* a record, and how long a workshop may keep "which devices
   this employee signed in from" is a PDPL question (register row G-07), not an
   engineering one. A plausible answer is "delete a device not seen for N
   months", which is a one-statement job once N is known.
2. **Whether `last_ip` belongs in the row at all.** The audit row written beside
   it already records the IP of the sign-in that created the device, so the
   column is a convenience for a device list no screen has built yet. If
   counsel says an IP is more than the alert needs, dropping the column costs a
   migration and nothing else.
3. **Account deletion** is settled and needs no decision:
   `POST /auth/delete-account` deletes this account's `user_login_devices` rows
   alongside its push tokens and notification preferences, so an account whose
   name and email have just been overwritten leaves behind no list of the
   devices the person used. The row the workshop keeps is the audit entry, which
   is a record of an event and not a profile of a person.
4. **Whether an unrecognised device should ever do more than alert.** Today it
   only notifies, which is what OC-05 was asked for. A step-up — a one-time
   code, or a national-identity check — would be a different feature with a
   different failure mode (a person locked out of their own account on a new
   phone), and the identity half would sit on register row G-01
   (`IdentityVerifier`, still PLANNED), not here.
