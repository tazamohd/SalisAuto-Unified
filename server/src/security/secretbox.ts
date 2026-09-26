/** Authenticated encryption for secrets that must be *read back* — a TOTP
 *  shared secret, an organization's OIDC client secret, a PKCE verifier.
 *
 *  A password is hashed because it only ever has to be compared. These cannot
 *  be: the server has to compute a TOTP code from the secret, and has to send
 *  the client secret to the IdP. So they are sealed with AES-256-GCM under a
 *  key that lives only in the environment (`AUTH_ENCRYPTION_KEY`). A database
 *  dump without the key yields ciphertext; a tampered ciphertext fails the GCM
 *  tag rather than decrypting to something plausible.
 *
 *  Format: `v1.<iv>.<tag>.<ciphertext>`, each part base64url. The version
 *  prefix is there so a key rotation can introduce `v2` without guessing which
 *  rows were written under which key.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

export class SecretBoxKeyInvalid extends Error {
  constructor() {
    super('AUTH_ENCRYPTION_KEY must be 32 bytes, given as 64 hex characters or 43/44 base64 characters.')
    this.name = 'SecretBoxKeyInvalid'
  }
}

/** Parses the configured key. Hex first (64 chars), then base64/base64url. */
export function parseKey(raw: string): Buffer {
  const trimmed = raw.trim()
  const key = /^[0-9a-fA-F]{64}$/.test(trimmed) ? Buffer.from(trimmed, 'hex') : Buffer.from(trimmed, 'base64')
  if (key.length !== 32) throw new SecretBoxKeyInvalid()
  return key
}

export interface SecretBox {
  seal(plaintext: string): string
  open(sealed: string): string
}

export function createSecretBox(rawKey: string): SecretBox {
  const key = parseKey(rawKey)
  return {
    seal(plaintext) {
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, iv)
      const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
      const tag = cipher.getAuthTag()
      return ['v1', iv.toString('base64url'), tag.toString('base64url'), body.toString('base64url')].join('.')
    },
    open(sealed) {
      const [version, iv, tag, body] = sealed.split('.')
      if (version !== 'v1' || !iv || !tag || body === undefined) {
        throw new Error('Unrecognised sealed secret format.')
      }
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'))
      decipher.setAuthTag(Buffer.from(tag, 'base64url'))
      return Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8')
    },
  }
}
