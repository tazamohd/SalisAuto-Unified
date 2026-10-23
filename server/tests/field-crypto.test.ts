/** OC-02: the field-crypto primitive, on its own.
 *
 *  Keyrings are built explicitly here rather than read from the environment,
 *  so each test states the key situation it is about — one key, two keys, the
 *  wrong key, a key that is missing — instead of depending on how the process
 *  happened to be configured. The integration side (what is actually on disk
 *  after a write, and what the API gives back) is `field-encryption-at-rest`.
 *
 *  The three the brief asks for by name are "round-trips", "refuses the wrong
 *  key" and "survives a rotation". The rest are the ways this could be wrong
 *  while still passing those three: a value that decrypts under the wrong
 *  *column*, a tampered value that decrypts anyway, a blind index that leaks
 *  the plaintext or that misses on spacing.
 */
import { describe, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import {
  blindIndexEquals,
  createFieldCrypto,
  parseKeyring,
  type FieldKeyring,
} from '../src/security/field-crypto'

const IQAMA = '2401234567'
const CTX = 'drivers.iqama_number'
const OTHER_CTX = 'drivers.licence_number'

/** A keyring with the given versions, each under a fresh random key. */
function keyring(versions: number[], primary = versions[versions.length - 1]!): FieldKeyring {
  return {
    keys: new Map(versions.map((version) => [version, randomBytes(32)])),
    primary,
  }
}

describe('field crypto (OC-02)', () => {
  it('round-trips a value, and does not store it in the clear', () => {
    const crypto = createFieldCrypto(keyring([1]))
    const sealed = crypto.seal(IQAMA, CTX)

    expect(crypto.open(sealed, CTX)).toBe(IQAMA)
    /* The point of the exercise: the envelope must not contain the number, in
     * any encoding a `grep` over a dump would find. */
    expect(sealed).not.toContain(IQAMA)
    expect(Buffer.from(sealed, 'utf8').toString('base64')).not.toContain(
      Buffer.from(IQAMA, 'utf8').toString('base64'),
    )
    expect(crypto.isSealed(sealed)).toBe(true)
    expect(crypto.isSealed(IQAMA)).toBe(false)
  })

  it('names its key version in the clear, so a reader need not guess', () => {
    const crypto = createFieldCrypto(keyring([1, 2, 7], 7))
    expect(crypto.seal(IQAMA, CTX).startsWith('fc.7.')).toBe(true)
    expect(crypto.versionOf(crypto.seal(IQAMA, CTX))).toBe(7)
  })

  it('seals the same value to a different envelope each time', () => {
    const crypto = createFieldCrypto(keyring([1]))
    /* A fresh IV per value. Were this deterministic, equal ciphertexts would
     * tell anyone holding a dump which drivers share a number — and the blind
     * index, not the column, is where deliberate determinism lives. */
    expect(crypto.seal(IQAMA, CTX)).not.toBe(crypto.seal(IQAMA, CTX))
  })

  it('refuses the wrong key', () => {
    const sealed = createFieldCrypto(keyring([1])).seal(IQAMA, CTX)
    const stranger = createFieldCrypto(keyring([1]))

    /* Same version number, different key material — the case a restored-from-
     * the-wrong-backup environment is in. It must throw, not return rubbish. */
    expect(() => stranger.open(sealed, CTX)).toThrow()
  })

  it('refuses a version it has no key for, and says which', () => {
    const sealed = createFieldCrypto(keyring([2], 2)).seal(IQAMA, CTX)
    const onlyV1 = createFieldCrypto(keyring([1], 1))

    /* The message names the version because that is the one thing an operator
     * needs in order to fix it, and names nothing else because a log line is
     * the wrong place for the rest. */
    expect(() => onlyV1.open(sealed, CTX)).toThrow(/version 2/)
    expect(() => onlyV1.open(sealed, CTX)).not.toThrow(new RegExp(IQAMA))
  })

  it('refuses a value sealed for another column', () => {
    const crypto = createFieldCrypto(keyring([1]))
    const sealed = crypto.seal(IQAMA, CTX)

    /* The AAD binding. Without it, a writer who could move bytes from one
     * column to another could have them decrypt perfectly somewhere they are
     * shown to a wider audience. */
    expect(() => crypto.open(sealed, OTHER_CTX)).toThrow()
  })

  it('refuses a tampered value rather than decrypting it to something else', () => {
    const crypto = createFieldCrypto(keyring([1]))
    const parts = crypto.seal(IQAMA, CTX).split('.')
    const body = Buffer.from(parts[4]!, 'base64url')
    body[0] ^= 0x01
    parts[4] = body.toString('base64url')

    expect(() => crypto.open(parts.join('.'), CTX)).toThrow()
  })

  it('refuses a value that is not an envelope at all', () => {
    const crypto = createFieldCrypto(keyring([1]))
    for (const bad of [IQAMA, 'fc.1.only-three-parts', 'v1.a.b.c', 'fc.x.a.b.c', '']) {
      expect(() => crypto.open(bad, CTX)).toThrow()
    }
  })

  describe('rotation', () => {
    it('reads the old key while writing the new one', () => {
      const v1 = randomBytes(32)
      const v2 = randomBytes(32)
      const before = createFieldCrypto({ keys: new Map([[1, v1]]), primary: 1 })
      const sealedUnderV1 = before.seal(IQAMA, CTX)

      /* Step 2 of the documented procedure: both keys configured, primary
       * moved to the new one. This is the state a deployment is in for as long
       * as `reencrypt-fields` takes to run, and nothing may break in it. */
      const during = createFieldCrypto({
        keys: new Map([
          [1, v1],
          [2, v2],
        ]),
        primary: 2,
      })

      expect(during.open(sealedUnderV1, CTX)).toBe(IQAMA)
      const rewritten = during.seal(during.open(sealedUnderV1, CTX), CTX)
      expect(during.versionOf(rewritten)).toBe(2)

      /* Step 4: the old key is gone. The rewritten value still opens; the
       * original no longer does, which is exactly why step 3 must finish
       * before step 4 happens. */
      const after = createFieldCrypto({ keys: new Map([[2, v2]]), primary: 2 })
      expect(after.open(rewritten, CTX)).toBe(IQAMA)
      expect(() => after.open(sealedUnderV1, CTX)).toThrow(/version 1/)
    })

    it('keeps a value findable by blind index across the rotation window', () => {
      const v1 = randomBytes(32)
      const v2 = randomBytes(32)
      const before = createFieldCrypto({ keys: new Map([[1, v1]]), primary: 1 })
      const during = createFieldCrypto({
        keys: new Map([
          [1, v1],
          [2, v2],
        ]),
        primary: 2,
      })

      const storedIndex = before.blindIndex(IQAMA, CTX)
      /* The index key is derived from the master key, so it moves with it. A
       * lookup therefore offers every configured version, or search would go
       * dark between the deploy and the end of the rotation. */
      expect(during.blindIndex(IQAMA, CTX)).not.toBe(storedIndex)
      expect(during.blindIndexCandidates(IQAMA, CTX)).toContain(storedIndex)
      /* Newest first, so the common case is the first comparison. */
      expect(during.blindIndexCandidates(IQAMA, CTX)[0]).toBe(during.blindIndex(IQAMA, CTX))
    })
  })

  describe('blind index', () => {
    it('is deterministic, and does not reveal the value', () => {
      const crypto = createFieldCrypto(keyring([1]))
      const index = crypto.blindIndex(IQAMA, CTX)

      expect(crypto.blindIndex(IQAMA, CTX)).toBe(index)
      expect(index).not.toContain(IQAMA)
      expect(blindIndexEquals(index, crypto.blindIndex(IQAMA, CTX))).toBe(true)
    })

    it('separates columns and keys', () => {
      const crypto = createFieldCrypto(keyring([1]))
      /* Same number, different column: different index. Otherwise an index
       * built for a searchable column would confirm values in one that was
       * deliberately left unsearchable. */
      expect(crypto.blindIndex(IQAMA, CTX)).not.toBe(crypto.blindIndex(IQAMA, OTHER_CTX))
      expect(crypto.blindIndex(IQAMA, CTX)).not.toBe(
        createFieldCrypto(keyring([1])).blindIndex(IQAMA, CTX),
      )
    })

    it('ignores the spacing and case a human types', () => {
      const crypto = createFieldCrypto(keyring([1]))
      const canonical = crypto.blindIndex('SA4420 0000 01', OTHER_CTX)

      /* The same card, written the way three different people would write it.
       * A lookup that missed on a hyphen reads to staff as "this driver is not
       * in the system", which is the kind of wrong that gets worked around
       * rather than reported. */
      for (const variant of ['sa44200000 01', 'SA44-2000-0001', ' SA44 2000 0001 ']) {
        expect(crypto.blindIndex(variant, OTHER_CTX)).toBe(canonical)
      }
      /* Normalisation is not permission to collide: a different number is a
       * different index. */
      expect(crypto.blindIndex('SA4420000002', OTHER_CTX)).not.toBe(canonical)
    })

    it('does not let normalisation change what is stored', () => {
      const crypto = createFieldCrypto(keyring([1]))
      /* The screen shows what is on the card, spacing and all; only the index
       * is normalised. */
      expect(crypto.open(crypto.seal('  1234-5678 ', OTHER_CTX), OTHER_CTX)).toBe('  1234-5678 ')
    })
  })

  describe('keyring configuration', () => {
    const key = randomBytes(32).toString('base64')

    it('accepts versioned keys and the encodings an operator will produce', () => {
      const parsed = parseKeyring(`1:${key},2:${randomBytes(32).toString('hex')}`, '2')
      expect([...parsed.keys.keys()].sort()).toEqual([1, 2])
      expect(parsed.primary).toBe(2)
    })

    it('refuses a configuration that would fail later instead of now', () => {
      /* Each of these would otherwise surface as a decryption failure on some
       * row, long after the deploy that caused it. */
      expect(() => parseKeyring('', '1')).toThrow(/empty/i)
      expect(() => parseKeyring(`${key}`, '1')).toThrow(/<version>:<key>/)
      expect(() => parseKeyring(`1:${key}`, '2')).toThrow(/does not contain/)
      expect(() => parseKeyring(`1:${key},1:${key}`, '1')).toThrow(/twice/)
      expect(() => parseKeyring('1:too-short', '1')).toThrow(/32 bytes/)
      expect(() => parseKeyring(`0:${key}`, '0')).toThrow(/1 or more/)
    })

    it('does not echo key material when it refuses', () => {
      /* A boot-time error ends up in a log aggregator. */
      expect(() => parseKeyring(`${key}`, '1')).toThrow(
        expect.objectContaining({ message: expect.not.stringContaining(key) }),
      )
    })
  })
})
