/** Encryption at rest for the AI provider's API key (model settings).
 *
 *  The key is a credential for a third party, so it is never stored in plain
 *  text and never returned: `PUT /ai/model-settings` encrypts it here and
 *  every response reports only whether one is set. AES-256-GCM, a fresh
 *  12-byte IV per write, stored as `v1:<iv>:<tag>:<ciphertext>` (base64).
 *
 *  The encryption key comes from `AI_SECRETS_KEY`. With none configured there
 *  is nowhere safe to put an API key, so `sealSecret` refuses (the route turns
 *  that into a 503 naming the variable) rather than writing it in the clear.
 *  There is deliberately no fallback key literal.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

export class SecretStorageUnavailable extends Error {
  readonly requires = ['AI_SECRETS_KEY'] as const
  constructor() {
    super(
      'Secret storage is not configured: set AI_SECRETS_KEY (32 random bytes, base64) so an API key can be encrypted at rest. Nothing was stored.',
    )
    this.name = 'SecretStorageUnavailable'
  }
}

/** The 32-byte key, or null when none (or an invalid one) is configured. */
export function secretsKeyFrom(value: string | undefined): Buffer | null {
  if (!value) return null
  const key = Buffer.from(value, 'base64')
  return key.length === 32 ? key : null
}

export function sealSecret(key: Buffer | null, plaintext: string): string {
  if (!key) throw new SecretStorageUnavailable()
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return ['v1', iv.toString('base64'), tag.toString('base64'), body.toString('base64')].join(':')
}

/** For a future provider adapter — nothing in this repository calls a
 *  provider, so nothing decrypts today. Kept beside `sealSecret` so the format
 *  has one owner, and exercised by the test suite. */
export function openSecret(key: Buffer | null, sealed: string): string {
  if (!key) throw new SecretStorageUnavailable()
  const [version, iv, tag, body] = sealed.split(':')
  if (version !== 'v1' || !iv || !tag || !body) throw new Error('Unrecognised sealed secret format.')
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(body, 'base64')), decipher.final()]).toString('utf8')
}
