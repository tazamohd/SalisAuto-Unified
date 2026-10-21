# OC-06 — administrator IP allowlist: open questions

Nothing in this feature calls a government or regulated authority. It is listed
here because it stores and logs IP addresses, which the PDPL treats as personal
data, and because the register (`REGISTER.md`, the OC-06 note) points at this
file for the questions a human has to settle. No row in the register's table
was added; G-07 is engaged and unchanged.

## What is stored, and where it already was

| What | Where | New in OC-06? |
|---|---|---|
| The networks an organization typed in | `admin_ip_allowlist.cidr` (migration 0103) | Yes — but these are the tenant's own networks, not a person's address |
| The address a refused administrator sign-in came from | `audit_log.ip`, on a row with `entity = 'admin_ip_allowlist'`, `action = 'command'` | No — `audit_log.ip` has carried the client address since migration 0001 |
| The address a successful sign-in came from | `user_sessions.ip` | No — unchanged by this work |

The refusal row is written through the existing `writeAudit`, so it inherits
that table's retention, its append-only guarantee (migrations 0001 and 0011)
and its `audit:vx` read grant. No new category of personal data is collected
and nothing leaves the tenant.

## Open questions for a human

1. **Retention of a refused-sign-in row.** The row exists so an organization
   can investigate a lock-out or an intrusion attempt months later, which is an
   argument for keeping it as long as the rest of the audit log. PDPL
   minimisation is an argument for keeping it shorter than a business record.
   The audit log has one retention policy today and this row sits inside it; a
   decision to shorten it would need a per-entity rule the table does not have.
   **Not decided. Nothing was built either way.**
2. **Whether the privacy policy needs a clause.** The policy already discloses
   request logging, and this adds no new recipient or purpose beyond it — the
   address is used to decide one sign-in and to record that decision. Counsel
   should confirm that the existing clause covers an address used as an access
   control rather than only as a log line.
3. **Whether an organization may see the refused address of a named person.**
   It can today: the row carries `actor_id` and `ip`, and `audit:vx` holders
   read it. That is the same disclosure every other audit row makes about every
   other act, and it is what makes a lock-out diagnosable. Flagged rather than
   changed.

## Deliberately not built

- **Geo-IP or WHOIS enrichment.** Showing "this refusal came from Riyadh" or
  naming the operator would mean an outside provider, a credential, and a host
  that `server/src/security/outbound-url.ts` would have to admit. Not built,
  and it would be a new register row if it ever is.
- **Any national registry of permitted networks.** No authority publishes one,
  and nothing here consults anything. The list is whatever the tenant typed.
