/** Which columns are sealed, in one place (OC-02).
 *
 *  Every encrypted column in the schema is named here, and the backfill, the
 *  rotation script, the read paths, the write paths and the "no plaintext left
 *  at rest" test all read this list rather than each carrying their own copy.
 *  A column added here and nowhere else is still rotated and still checked;
 *  the only thing a new entry needs beside this list is the seal/open call at
 *  its own read and write site, which the at-rest test will fail loudly about
 *  if it is forgotten.
 *
 *  ## What is on the list, and what is deliberately not
 *
 *  The brief for this work named "national ID, iqama and IBAN, on customers,
 *  employees, drivers and suppliers". What the schema actually holds, as of
 *  `drizzle/0102`, is narrower, and the difference matters enough to write
 *  down:
 *
 *  - `customers`, `employees` and `suppliers` carried **no** national
 *    identifier and **no** bank details as of `drizzle/0102` — there was
 *    nothing on them to encrypt. That changed for `employees` with
 *    `drizzle/0174_employee_ksa_fields.sql` (audit H7): `national_id` and `iban` now exist and are
 *    sealed, listed below. `customers` and `suppliers` are still bare.
 *  - There is **no IBAN column anywhere in the schema**.
 *    `bank_statements.bank_account` is the nearest thing and is *not* one: it
 *    holds a human label for which account a statement came from (the seed's
 *    value is `'SNB Current 1000'`), it is written by no route, and the
 *    reconciliation screen groups by it. Encrypting a label would break that
 *    grouping and protect nothing. If a statement importer ever lands real
 *    IBANs there, adding the column to this list plus a seal/open pair at that
 *    importer is the whole change — see `docs/gov-access/field-encryption.md`.
 *  - `drivers.licence_number` **is** on the list even though a driving licence
 *    number is not literally a national ID, because in Saudi Arabia it is
 *    normally the same digits as the holder's national ID or iqama. Sealing
 *    `iqama_number` while the same number sat in plaintext in the column next
 *    to it would have been protection on paper only.
 */
import { getTableName } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { randomBytes } from 'node:crypto'
import { createFieldCrypto, FieldCryptoNotConfigured, parseKeyring, type FieldCrypto } from './field-crypto'
import { env } from '../env'

export interface SealedField {
  /** The SQL table name, as `getTableName` reports it. */
  table: string
  /** The SQL column name — what the backfill and rotation scripts address. */
  column: string
  /** The Drizzle property name — what application code addresses. */
  property: string
  /** The column whose keyed hash makes this one searchable by whole value.
   *  Absent when nothing looks the column up. */
  blindIndexColumn?: string
  /** Matching Drizzle property for `blindIndexColumn`. */
  blindIndexProperty?: string
}

/** The sealed columns. Order is the order the scripts process them in, which
 *  only affects their progress output. */
export const SEALED_FIELDS: readonly SealedField[] = [
  /* The residence permit number. Nothing looks a driver up by it — the roster
   * is searched by name, licence, vehicle and plate — so it carries no blind
   * index, and adding one would be a keyed hash of a national identifier
   * stored for no reader. */
  {
    table: 'drivers',
    column: 'iqama_number',
    property: 'iqamaNumber',
  },
  /* The driving licence number: searched, and unique per tenant. Both of those
   * are what the blind index is for — `drizzle/0103` moves the uniqueness onto
   * it, because randomised ciphertext cannot carry a UNIQUE constraint (the
   * same number sealed twice is two different strings, so the constraint would
   * silently stop constraining). */
  {
    table: 'drivers',
    column: 'licence_number',
    property: 'licenceNumber',
    blindIndexColumn: 'licence_number_bidx',
    blindIndexProperty: 'licenceNumberBidx',
  },
  /* The number printed on a document the workshop holds. For
   * `document_type = 'iqama'` this *is* an iqama number and for
   * `'driving_licence'` a licence number, so it is the same data as the two
   * above arriving through a different door. Sealed for every document type
   * rather than only the two personal ones: a column that is sometimes
   * ciphertext and sometimes not needs every reader to know which, and an
   * insurance policy number is not worth that. */
  {
    table: 'vehicle_driver_documents',
    column: 'reference_number',
    property: 'referenceNumber',
  },
  /* KSA HR master data (`drizzle/0174_employee_ksa_fields.sql`, audit H7): the employee's national ID
   * or iqama number, and the WPS salary IBAN. Both are identifiers their
   * holder cannot rotate — exactly the class the two driver columns are sealed
   * for. No blind index on either: the staff directory searches number, name
   * and title, so a keyed hash would be stored for no reader. Sealed in
   * `writers.ts` (`employees.toColumns`), opened in `registry.ts`'s presenter;
   * the IBAN is additionally nulled on the wire by the `Bank account details`
   * field rule (`REDACTIONS`). */
  {
    table: 'employees',
    column: 'national_id',
    property: 'nationalId',
  },
  {
    table: 'employees',
    column: 'iban',
    property: 'iban',
  },
]

/** The additional authenticated data a value is bound to. `table.column`, so
 *  a ciphertext cannot be moved between columns — see `field-crypto.ts`. */
export function contextOf(field: Pick<SealedField, 'table' | 'column'>): string {
  return `${field.table}.${field.column}`
}

/** Shorthand for the call sites, which know the table and column but have no
 *  reason to hold a `SealedField`. */
export function context(table: string, column: string): string {
  return `${table}.${column}`
}

export function sealedFieldsOf(table: string): readonly SealedField[] {
  return SEALED_FIELDS.filter((field) => field.table === table)
}

/** The sealed field behind a Drizzle table/property pair, or undefined when
 *  that column is not encrypted. Lets the generic query layer ask "is this
 *  search column sealed?" without hard-coding table names. */
export function sealedFieldFor(table: PgTable, property: string): SealedField | undefined {
  const name = getTableName(table)
  return SEALED_FIELDS.find((field) => field.table === name && field.property === property)
}

let cached: FieldCrypto | null = null

/** The process's field crypto, built once from the environment.
 *
 *  Mirrors `env()`: resolved lazily so that importing a module does not
 *  require the keys to be present, and cached so that HKDF runs once rather
 *  than per row.
 *
 *  ## The development fallback
 *
 *  With no `FIELD_ENCRYPTION_KEYS`, outside production, this mints a random
 *  key for the lifetime of the process. That is not a convenience shortcut —
 *  it is the only option that is neither a committed key nor a plaintext
 *  write:
 *
 *  - A default literal in this repository would be a key everyone has, which
 *    is no key at all, and it would be the key most deployments shipped with.
 *  - Falling through to writing plaintext would make the unconfigured case the
 *    insecure one, which is exactly backwards.
 *  - Refusing to boot would make every one of the server suites, and a
 *    first-time `npm run dev`, require a key ceremony before anything ran.
 *
 *  The cost is that sealed columns do not survive a restart: the next process
 *  has a different key, so `open` throws `FieldCryptoKeyMissing`-style tag
 *  failures on rows the previous one wrote. For a test run that is invisible —
 *  the suites reset the schema — and for a developer it is one warning away
 *  from being obvious. Production never reaches this branch: `loadEnv`
 *  refuses to start without real keys. */
export function fieldCrypto(): FieldCrypto {
  if (cached) return cached
  const config = env()
  if (!config.FIELD_ENCRYPTION_KEYS.trim()) {
    /* `loadEnv` has already refused this case in production, so reaching here
     * means development or test. Asserted rather than assumed: this is the one
     * branch where getting the environment wrong would be silent. */
    if (config.NODE_ENV === 'production') throw new FieldCryptoNotConfigured()
    const ephemeral = randomBytes(32)
    process.emitWarning(
      'FIELD_ENCRYPTION_KEYS is not set; sealing identifier columns under a random key that ' +
        'lasts only as long as this process. Rows written now cannot be read after a restart. ' +
        'Set FIELD_ENCRYPTION_KEYS=1:<32 bytes base64> to keep them.',
      'FieldCryptoEphemeralKey',
    )
    cached = createFieldCrypto({ keys: new Map([[1, ephemeral]]), primary: 1 })
    return cached
  }
  cached = createFieldCrypto(
    parseKeyring(config.FIELD_ENCRYPTION_KEYS, String(config.FIELD_ENCRYPTION_KEY_VERSION)),
  )
  return cached
}

/** Test and script helper — drops the cached instance so a suite can run
 *  against a different keyring in the same process. Rotation is tested by
 *  doing exactly that. */
export function resetFieldCrypto(): void {
  cached = null
}

/** Seals a value that may be absent. Writers hand through `null` for "not
 *  recorded" and must not turn it into a sealed empty string, which would read
 *  back as a recorded blank. */
export function sealOrNull(value: string | null | undefined, ctx: string): string | null {
  if (value == null || value === '') return null
  return fieldCrypto().seal(value, ctx)
}

/** Opens a value read from a sealed column.
 *
 *  **Tolerates plaintext**, which is what makes the migration deployable: for
 *  the window between `drizzle/0103` widening the column and
 *  `encrypt-backfill` finishing, a row may hold either, and a screen that
 *  threw on the old rows would be an outage. `isSealed` is an exact prefix
 *  test on a marker no licence number or iqama number can begin with, so the
 *  branch cannot be taken by accident.
 *
 *  Once the backfill has run, `scripts/encrypt-backfill.ts --verify` proves
 *  the plaintext branch is dead; the at-rest test asserts the same thing. */
export function openStored(value: string | null | undefined, ctx: string): string | null {
  if (value == null || value === '') return null
  const crypto = fieldCrypto()
  if (!crypto.isSealed(value)) return value
  try {
    return crypto.open(value, ctx)
  } catch (cause) {
    /* Deliberately still a throw, not a placeholder: a value that will not
     * open is either a key problem or a tampered row, and a screen quietly
     * showing "—" for either is how a key problem survives to the next backup
     * cycle. What is added is a message somebody can act on — Node's own is
     * "Unsupported state or unable to authenticate data", which names neither
     * the column nor the likely cause. The value is never included. */
    throw new Error(
      `Could not decrypt ${ctx}. Either FIELD_ENCRYPTION_KEYS is missing the version this row ` +
        'was written under, or it holds different key material than the row was written with ' +
        '(a restore from another environment), or the row was altered. ' +
        'Outside production, a server restart without FIELD_ENCRYPTION_KEYS set is the usual ' +
        'cause: the previous process sealed these rows under a key that existed only in memory.',
      { cause },
    )
  }
}

/** The blind index for a value, or null when there is nothing to index. */
export function blindIndexOrNull(value: string | null | undefined, ctx: string): string | null {
  if (value == null || value === '') return null
  return fieldCrypto().blindIndex(value, ctx)
}
