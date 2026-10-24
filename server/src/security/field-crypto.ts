/** Field-level encryption for the identifiers a person cannot change (OC-02).
 *
 *  A national ID, an iqama number and an IBAN are not secrets in the way a
 *  password is — the holder hands them to a garage, a bank and a government
 *  office in the course of a normal week. What makes them worth encrypting is
 *  that they are *permanent*: a leaked phone number is an annoyance, a leaked
 *  iqama number follows someone for as long as they live in the country, and
 *  cannot be rotated the way a password can. So a database dump must not be a
 *  list of them.
 *
 *  This is deliberately a *second* box next to `security/secretbox.ts`, not a
 *  reuse of it. That one seals auth material — a TOTP secret, an OIDC client
 *  secret — under `AUTH_ENCRYPTION_KEY`, and the two have different blast
 *  radii and different rotation schedules: rotating the auth key should not
 *  require rewriting every driver row, and an operator who must hand the auth
 *  key to an SSO debugging session should not thereby hand over every
 *  identifier in the tenant. Separate keys, separate modules, separate
 *  ciphertext prefixes so a value from one can never be opened by the other.
 *
 *  ## What is stored
 *
 *  `fc.<version>.<iv>.<tag>.<ciphertext>`, the last three base64url.
 *
 *  The **version comes first and in clear** because that is what makes
 *  rotation possible without a guess: a row written under key 2 says so, so
 *  `open` picks key 2 rather than trying every key it has and treating the
 *  one that does not throw as the answer. Trial decryption would work — GCM
 *  authenticates, so a wrong key fails rather than returning plausible
 *  rubbish — but it makes a key-management bug look like a data bug, and it
 *  turns every read during a rotation into N decryptions.
 *
 *  The version is an integer, not a key fingerprint: a fingerprint in the
 *  clear lets anyone holding a dump group rows by key and tell when the key
 *  changed, which is information about our key management that the ciphertext
 *  does not owe them.
 *
 *  ## Why the context is authenticated
 *
 *  Every call names a `context` — `"drivers.iqama_number"` — which is passed
 *  to GCM as additional authenticated data. It is not encrypted (it is not
 *  secret; it is the column name) but it *is* authenticated, so a ciphertext
 *  cannot be lifted out of one column and dropped into another. Without it, a
 *  writer with UPDATE on one table could copy a sealed iqama number into a
 *  column the screens render to a wider role, and the value would decrypt
 *  perfectly. With it, that read fails the tag.
 *
 *  ## Keys
 *
 *  One master key per version, from `FIELD_ENCRYPTION_KEYS`; never a literal
 *  in this repository, and `env.ts` refuses to boot on a malformed one. Each
 *  master key is stretched by HKDF-SHA256 into two independent subkeys —
 *  one for AES-GCM, one for the blind index — so the two uses can never
 *  interact: an attacker who somehow recovers a blind-index key learns
 *  nothing about the key that decrypts the column it indexes.
 */
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'
import { parseKey } from './secretbox'

/** Marks a value this module produced. Distinct from `secretbox`'s `v1.` so
 *  that a value from one box handed to the other is a format error rather than
 *  a confusing authentication failure. */
const PREFIX = 'fc'
/** Marks a blind index. Stored in its own column, but prefixed anyway so a
 *  value found in a dump is self-describing. */
const INDEX_PREFIX = 'bi'

/** HKDF salt. Fixed and public: HKDF needs a salt to be a PRF over the input
 *  key material, not a secret, and a fixed one keeps derivation reproducible
 *  across processes without storing anything. */
const HKDF_SALT = Buffer.from('salis-field-crypto')

/** How much of the HMAC the blind index keeps. 128 bits is far past collision
 *  concerns for the number of identifiers one tenant holds, and keeping it
 *  short keeps the unique index it backs narrow. */
const INDEX_BYTES = 16

export class FieldCryptoNotConfigured extends Error {
  constructor() {
    super(
      'Field encryption is not configured: set FIELD_ENCRYPTION_KEYS (e.g. "1:<32 bytes base64>") ' +
        'and FIELD_ENCRYPTION_KEY_VERSION.',
    )
    this.name = 'FieldCryptoNotConfigured'
  }
}

export class FieldCryptoKeyMissing extends Error {
  constructor(version: number) {
    /* Names the version, never the key or the value. An operator needs to know
     * *which* key to restore; printing anything else would put plaintext or
     * key material into a log, which is the thing this module exists to
     * prevent. */
    super(`No field-encryption key configured for version ${version}; the value cannot be decrypted.`)
    this.name = 'FieldCryptoKeyMissing'
  }
}

export class FieldCryptoMalformed extends Error {
  constructor() {
    super('Not a sealed field value.')
    this.name = 'FieldCryptoMalformed'
  }
}

/** The parsed `FIELD_ENCRYPTION_KEYS` / `FIELD_ENCRYPTION_KEY_VERSION` pair. */
export interface FieldKeyring {
  /** Master key per version. Every version that may still appear in a stored
   *  value has to be here, or reads of those rows fail loudly. */
  keys: ReadonlyMap<number, Buffer>
  /** The version `seal` writes. Older versions stay readable. */
  primary: number
}

/** `1:<key>,2:<key>` → a keyring. Accepts the same key encodings as
 *  `secretbox.parseKey` (64 hex, or base64/base64url of 32 bytes), so an
 *  operator generating keys with `openssl rand -base64 32` does not have to
 *  remember which of our two boxes wants which encoding.
 *
 *  Throws rather than returning a partial keyring: a typo that silently
 *  dropped a version would read as "no key for version 1" at the moment
 *  someone opens an old row, which is a worse place to find out. */
export function parseKeyring(rawKeys: string, rawPrimary: string): FieldKeyring {
  const keys = new Map<number, Buffer>()
  for (const entry of rawKeys.split(',').map((part) => part.trim()).filter(Boolean)) {
    const split = entry.indexOf(':')
    if (split <= 0) {
      throw new Error(`FIELD_ENCRYPTION_KEYS entry "${redactEntry(entry)}" must be "<version>:<key>".`)
    }
    const version = Number(entry.slice(0, split))
    if (!Number.isInteger(version) || version < 1) {
      throw new Error('FIELD_ENCRYPTION_KEYS versions must be integers of 1 or more.')
    }
    if (keys.has(version)) {
      throw new Error(`FIELD_ENCRYPTION_KEYS names version ${version} twice.`)
    }
    /* `parseKey` throws `SecretBoxKeyInvalid`, whose message names the length
     * rule but the wrong variable. Restate it against this variable so the
     * operator is sent to the right line of their configuration. */
    try {
      keys.set(version, parseKey(entry.slice(split + 1)))
    } catch {
      throw new Error(
        `FIELD_ENCRYPTION_KEYS version ${version} must be 32 bytes, ` +
          'given as 64 hex characters or 43/44 base64 characters.',
      )
    }
  }
  if (keys.size === 0) throw new Error('FIELD_ENCRYPTION_KEYS is empty.')

  const primary = Number(rawPrimary)
  if (!Number.isInteger(primary) || primary < 1) {
    throw new Error('FIELD_ENCRYPTION_KEY_VERSION must be an integer of 1 or more.')
  }
  if (!keys.has(primary)) {
    throw new Error(
      `FIELD_ENCRYPTION_KEY_VERSION is ${primary}, which FIELD_ENCRYPTION_KEYS does not contain.`,
    )
  }
  return { keys, primary }
}

/** Keeps a malformed entry out of the error message while still letting the
 *  operator find it: the version is useful, whatever follows the colon may be
 *  most of a key. */
function redactEntry(entry: string): string {
  const split = entry.indexOf(':')
  return split <= 0 ? '(no version)' : `${entry.slice(0, split)}:…`
}

/** Two independent subkeys per master key, cached so a per-row read does not
 *  re-run HKDF. Keyed by version; the keyring is immutable for a process. */
interface Subkeys {
  enc: Buffer
  index: Buffer
}

function subkeysOf(master: Buffer, cache: Map<number, Subkeys>, version: number): Subkeys {
  const hit = cache.get(version)
  if (hit) return hit
  const derived: Subkeys = {
    enc: Buffer.from(hkdfSync('sha256', master, HKDF_SALT, 'aes-256-gcm', 32)),
    index: Buffer.from(hkdfSync('sha256', master, HKDF_SALT, 'blind-index', 32)),
  }
  cache.set(version, derived)
  return derived
}

export interface FieldCrypto {
  /** Encrypts under the primary key, bound to `context`. */
  seal(plaintext: string, context: string): string
  /** Decrypts, choosing the key by the version in the value. Throws if the
   *  value was sealed for a different `context`, was tampered with, or names a
   *  version this process has no key for. */
  open(sealed: string, context: string): string
  /** A deterministic, keyed hash for exact-match lookup of a sealed column.
   *
   *  Equality only — a blind index cannot answer "contains". That is the
   *  trade: `drivers.licence_number` was searched with `ilike` and is now
   *  searched by whole value, because a scheme that preserved substring search
   *  would have to leak substring structure, which for a government
   *  identifier is most of the value. */
  blindIndex(plaintext: string, context: string): string
  /** Every version's blind index for `plaintext`, newest first.
   *
   *  A lookup matches on any of them so that a rotation of the index key does
   *  not black out search between the moment the key is added and the moment
   *  `reencrypt-fields` finishes rewriting the column. */
  blindIndexCandidates(plaintext: string, context: string): string[]
  /** True when `value` is one of ours — used by the backfill and by read paths
   *  that must tolerate a column mid-migration. */
  isSealed(value: string): boolean
  /** The version `seal` is currently writing, for the rotation script's
   *  "already current" check. */
  primaryVersion(): number
  /** The version a stored value was sealed under. */
  versionOf(sealed: string): number
}

export function createFieldCrypto(keyring: FieldKeyring): FieldCrypto {
  const cache = new Map<number, Subkeys>()

  function keyFor(version: number): Subkeys {
    const master = keyring.keys.get(version)
    if (!master) throw new FieldCryptoKeyMissing(version)
    return subkeysOf(master, cache, version)
  }

  /** The blind index is over a *normalised* value, because the same licence
   *  number arrives as `"1234-5678"` one day and `"1234 5678"` the next, and a
   *  lookup that missed on spacing would read to staff as "the driver is not in
   *  the system". Case and separators carry no meaning in these identifiers.
   *  Note this normalisation applies to the index only — `seal` keeps the value
   *  exactly as it was entered, so the screen shows what is on the card. */
  function normalise(plaintext: string): string {
    return plaintext.replace(/[\s .\-/]/g, '').toUpperCase()
  }

  function indexUnder(version: number, plaintext: string, context: string): string {
    const digest = createHmac('sha256', keyFor(version).index)
      .update(context, 'utf8')
      .update('\0')
      .update(normalise(plaintext), 'utf8')
      .digest()
      .subarray(0, INDEX_BYTES)
    return `${INDEX_PREFIX}.${version}.${digest.toString('base64url')}`
  }

  function parse(sealed: string): { version: number; iv: Buffer; tag: Buffer; body: Buffer } {
    const parts = sealed.split('.')
    if (parts.length !== 5 || parts[0] !== PREFIX) throw new FieldCryptoMalformed()
    const [, rawVersion, iv, tag, body] = parts
    const version = Number(rawVersion)
    if (!Number.isInteger(version) || version < 1) throw new FieldCryptoMalformed()
    if (!iv || !tag || body === undefined) throw new FieldCryptoMalformed()
    return {
      version,
      iv: Buffer.from(iv, 'base64url'),
      tag: Buffer.from(tag, 'base64url'),
      body: Buffer.from(body, 'base64url'),
    }
  }

  return {
    seal(plaintext, context) {
      /* A fresh 96-bit IV per value, which is what GCM requires: reusing one
       * across two values under the same key loses confidentiality for both
       * and leaks the authentication key. Random rather than a counter because
       * there is no single writer to hold a counter. */
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', keyFor(keyring.primary).enc, iv)
      cipher.setAAD(Buffer.from(context, 'utf8'))
      const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
      return [
        PREFIX,
        String(keyring.primary),
        iv.toString('base64url'),
        cipher.getAuthTag().toString('base64url'),
        body.toString('base64url'),
      ].join('.')
    },

    open(sealed, context) {
      const { version, iv, tag, body } = parse(sealed)
      const decipher = createDecipheriv('aes-256-gcm', keyFor(version).enc, iv)
      decipher.setAAD(Buffer.from(context, 'utf8'))
      decipher.setAuthTag(tag)
      /* `final()` throws when the tag does not verify — wrong key, wrong
       * context, or a tampered value. The throw is the point: there is no
       * mode here that returns unauthenticated plaintext. */
      return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8')
    },

    blindIndex(plaintext, context) {
      return indexUnder(keyring.primary, plaintext, context)
    },

    blindIndexCandidates(plaintext, context) {
      return [...keyring.keys.keys()]
        .sort((a, b) => b - a)
        .map((version) => indexUnder(version, plaintext, context))
    },

    isSealed(value) {
      return value.startsWith(`${PREFIX}.`)
    },

    primaryVersion() {
      return keyring.primary
    },

    versionOf(sealed) {
      return parse(sealed).version
    },
  }
}

/** Constant-time comparison of two blind indexes.
 *
 *  Equality on a keyed hash is not a secret-dependent branch in the way a MAC
 *  check is — both sides are derived from values the caller supplied — but
 *  comparing them in constant time costs nothing and keeps the habit, so that
 *  a later use of this helper on a value that *is* a secret is not a new bug.
 *  Used by the tests and by any caller comparing in application code; the
 *  database comparisons go through an equality predicate in SQL. */
export function blindIndexEquals(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8')
  const right = Buffer.from(b, 'utf8')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}
