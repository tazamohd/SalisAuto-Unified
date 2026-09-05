# Files and Storage

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-FIL-001 |
| Type | Normative |
| Owner | 05 Backend & Data (facts) / 24 Documentation (structure) |
| Source of truth | `server/src/` — absence verified by search |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Security](system/security/security-architecture.md) · [Data Model](DATA_MODEL.md) · [Deployment](DEPLOYMENT.md)

---

## 1. Current state, stated plainly

**There is no file upload or object storage capability in the API.**

Verified at the commit above: no multipart parser is registered, no object
storage client is present, no upload route exists, and no table stores a file
reference. Attachments, media galleries and document uploads appear in the UI
component inventory; none of them are backed by a server-side store.

This document exists so that a reader looking for the storage design finds the
truth rather than assuming it is documented elsewhere. Everything below §2 is a
specification of what is required, not a description of what runs.

---

## 2. Why this matters more than it looks

Several documented business flows imply stored files:

| Flow | Implied artifact |
|------|------------------|
| Vehicle check-in and inspection | Damage photographs |
| Diagnosis | Scan output, technician photographs |
| QC | Before/after evidence |
| Invoicing and ZATCA | Invoice PDF, QR payload |
| Procurement | Supplier invoice, delivery note |
| Insurance claims | Claim documentation, assessor report |
| HR | Contracts, identity documents |

Each of these is a customer-visible promise the system cannot currently keep,
and two of them — insurance documentation and HR identity documents — carry
personal data with regulatory weight.

---

## 3. Requirements for an implementation

Recorded so the work is specified rather than improvised.

### Tenancy

A stored object belongs to exactly one organization, and often to one branch.
Object keys must carry the tenant, and access must be checked against the same
principal and scope as the row that references it. A signed URL that outlives a
permission change is a cross-tenant read waiting to happen.

The rule that governs the database governs storage too: a request for another
tenant's object is a **404**, never a 403. See [Error Handling](ERROR_HANDLING.md).

### Metadata

An object needs a row: id (ULID), org, branch, owning entity, content type,
byte size, checksum, uploader, timestamps. Without a row, an object cannot be
listed, authorised, audited or garbage-collected.

### Validation at the boundary

- Allowlist content types; never trust a client-supplied `Content-Type`.
- Enforce a size ceiling before buffering.
- Re-encode or strip metadata from images — EXIF carries GPS.
- Never derive a filesystem path from a user-supplied filename.

### Retention and deletion

- Deleting the owning record must have a defined effect on the object.
- ZATCA invoice artifacts carry a seven-year retention obligation — see
  [Backup and Restore](BACKUP_RESTORE.md).
- Personal data has the opposite pressure: bounded retention.
- Deletion must be recorded in the audit log.

### Data residency

Saudi data-residency constraints in
[`system/business-continuity.md`](system/business-continuity.md) §5.1 apply to
stored objects as much as to database rows. A default-region bucket is a
compliance failure, not a configuration detail.

### Backup

Objects are a recovery tier that a database dump does not cover. A restore
drill that recovers rows referencing objects that no longer exist has not
recovered the business — see [Backup and Restore](BACKUP_RESTORE.md).

### Content Security Policy

The current CSP is `img-src 'self' data:` and `connect-src 'self'`. Serving
objects from a separate storage origin requires a deliberate change to the
header **generator** (`app/scripts/gen-headers.mjs`), reviewed for what else
that origin is then permitted to do. See [Deployment](DEPLOYMENT.md).

---

## 4. Interim position

Until the above exists, no surface should imply that a file has been stored.
The precedent is the OTP transport in [Notifications](NOTIFICATIONS.md): refuse
visibly rather than accept an upload that goes nowhere.
