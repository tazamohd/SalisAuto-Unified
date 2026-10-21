# Field-level encryption — open questions (OC-02)

What was built, what it deliberately does not do, and the questions a human has
to answer before the next task touches this. Nothing here is a TODO in code:
these are decisions that need somebody with authority over the product or the
contract with an authority, not work waiting to be typed.

Built by OC-02, 2026-10-19. Code: `server/src/security/field-crypto.ts`,
`server/src/security/encrypted-fields.ts`, `server/drizzle/0103_field_encryption.sql`,
`server/scripts/encrypt-backfill.ts`, `server/scripts/reencrypt-fields.ts`.
Register rows touched: G-01, G-03 (`docs/gov-access/REGISTER.md`).

## What is sealed

| Column | Why | Searchable |
|---|---|---|
| `drivers.iqama_number` | residence permit number | no — nothing looks a driver up by it |
| `drivers.licence_number` | in Saudi Arabia, normally the holder's national ID or iqama number | yes, by **whole value**, through `licence_number_bidx` |
| `vehicle_driver_documents.reference_number` | for `document_type` `iqama` / `driving_licence` this *is* a national identifier | no |

AES-256-GCM, one master key per version from `FIELD_ENCRYPTION_KEYS`, HKDF-split
into an encryption subkey and a blind-index subkey. Stored as
`fc.<version>.<iv>.<tag>.<ciphertext>`, bound by GCM's additional authenticated
data to `table.column` so a ciphertext cannot be moved between columns.

## What is deliberately not sealed

- **`bank_statements.bank_account`.** The nearest thing to an IBAN in the
  schema, and not one: it holds a human label for which account a statement
  came from (`'SNB Current 1000'` in the seed), it is written by no route, and
  the reconciliation screen groups by it. Sealing a label would break that
  grouping and protect nothing.
- **A national identifier on `customers`, `employees` or `suppliers`.** There
  is none. `customers` is name/phone/email, `employees` is a
  number/name/title/salary, `suppliers` is a code, a name and a contact.
- **`drivers.name`, `drivers.phone`, customer contact details.** Personal data,
  but changeable and already governed by PDPL erasure (G-07) and by the AI
  minimisation list in `server/src/ai/minimise.ts`. The case for *encrypting*
  rests on permanence: a leaked phone number is an annoyance, a leaked iqama
  number follows someone for as long as they live in the country.

## Open questions

### 1. For whoever writes the first real `DocumentVerifier` adapter (G-03)

`server/src/routes/document-verification.ts` **opens the sealed reference
number before handing it to the port**, because the port exists to ask an
authority whether that number is genuine and a ciphertext cannot be checked
against a register. So plaintext reaches the adapter.

- **Must the number be kept after the check, to evidence that the check
  happened?** Today `verification_note` holds the reason and
  `approval_evidence` holds the act; neither holds the number. If an auditor
  needs to see *which* number was checked, that is a new sealed column, not a
  note — and the note is rendered to screens.
- **May the number appear in a request we retry?** If an adapter queues a
  failed submission, the queue row holds plaintext. Either the queue stores a
  sealed payload or it stores the document id and re-reads at send time; the
  second is cheaper and is the recommendation, but it depends on whether the
  authority's API is idempotent.
- **What does the authority want on the wire?** Unknown, and not guessed. No
  endpoint, field name or signing scheme has been invented anywhere in this
  work.

### 2. For whoever builds `IdentityVerifier` (G-01, N54)

`drivers.iqama_number` and `drivers.licence_number` are the numbers such a
check consumes. A raw `select` now yields an `fc.…` envelope, so the task must
read them through `openStored`. The question for a human: **does an identity
check's result get stored against the driver**, and if so is the stored result
("verified on this date against this number") itself sensitive enough to seal?
A yes/no is not sensitive; the number it was checked against is.

### 3. Dropping the plaintext-tolerant read path

`openStored` returns a non-`fc.` value unchanged, which is what makes
`drizzle/0103` deployable without an outage: between the migration and the
backfill a column may hold either form. Once **every** environment has run
`npm run db:encrypt-backfill -- --verify` and seen zero rows, that branch is
dead code and should become a throw, so that a plaintext value appearing later
is an error rather than a silent pass-through.

This is deliberately not done yet: doing it now would mean the migration and
the behaviour change ship together, and a deployment that ran one without the
other would break. **Decision needed:** who confirms the verify has been run in
production, and in which release the tolerance is removed.

### 4. Search on `licence_number` is now exact, not partial

It was `ilike '%term%'`; it is now equality through a keyed hash. Approved as a
product decision when this work was scoped — a blind index answers equality
only, and a scheme that answered "contains" over a government identifier would
leak most of its structure. Spacing, case, dots, hyphens and slashes are
normalised, so the same card is found however it is typed.

**Watch for:** staff who were used to typing the last four digits. If that turns
out to be the common workflow, the options are a separate deliberately-weak
"last four" column (a documented, bounded leak) or going back to plaintext for
this column; both are product decisions, not engineering ones. Searching by
name, vehicle label and plate is unchanged.

### 5. Key custody

`FIELD_ENCRYPTION_KEYS` is read from the environment and is deliberately
separate from `AUTH_ENCRYPTION_KEY` (different blast radius, different rotation
schedule) and from the ZATCA keys in `server/src/zatca/keys.ts`. Open:

- **Where do the keys live in production?** Nothing in this repository answers
  that. There is no KMS integration — a key is a 32-byte value in the
  environment. If the deployment uses a secret manager, the rotation procedure
  in `scripts/reencrypt-fields.ts` still applies unchanged; if it should use
  envelope encryption with a KMS-held root key, that is a further task and the
  version-prefixed format was chosen so it can be added without rewriting
  stored values.
- **Who may hold them?** An operator with the key and a database dump has every
  sealed identifier. That is the threat model this work addresses (dump without
  key) and the one it does not (insider with both).
- **Loss is unrecoverable.** There is no escrow and no recovery path. A lost key
  version means the rows written under it are gone. `reencrypt-fields` refuses
  to bless dropping a key until every row has moved off it, but it cannot stop
  somebody editing the variable by hand.

## Operating procedure

```
# first deployment of 0103, per environment
npm run db:migrate
npm run db:encrypt-backfill -- --dry-run     # counts, writes nothing
npm run db:encrypt-backfill                  # seals in place
npm run db:encrypt-backfill -- --verify      # must report 0 rows; exits 1 otherwise

# rotation
#  1. openssl rand -base64 32
#  2. FIELD_ENCRYPTION_KEYS=1:<old>,2:<new>  FIELD_ENCRYPTION_KEY_VERSION=2 ; deploy
#  3. npm run db:reencrypt                   # must end "safe to drop the older key(s)"
#  4. FIELD_ENCRYPTION_KEYS=2:<new>          ; deploy
```

Both scripts require `DATABASE_ADMIN_URL`: RLS is FORCE-d, so through the
application role they would reach no rows and report success having done
nothing. Both refuse to run with no keys configured, rather than sealing
everything under the ephemeral development key and losing it on exit.
