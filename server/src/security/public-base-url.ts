/** The deployment's own public URLs, checked before a link is built from one.
 *
 *  A password-reset or invite link carries a single-use token in its query
 *  string. The token is a credential: whoever opens the link can set the
 *  password. Two things follow, and neither is caught anywhere else:
 *
 *   - the base must be an absolute URL on a host a customer can reach. An
 *     origin without a scheme becomes a relative link (`app.salisauto.app/
 *     reset-password?…`), which a mail client renders as a dead path — and a
 *     loopback origin in production mails every customer a link to their own
 *     machine;
 *   - it must not carry a query string or a fragment, because both the reset
 *     route and the approval route append `?token=…` to it. A base with its
 *     own query silently produces `…?next=1/reset-password?token=…`, and the
 *     token ends up in a parameter that was never meant to hold it.
 *
 *  `requireHttps` is the production rule: a link travelling over plain http
 *  hands the token to anyone on the path, so an `http:` origin is refused
 *  there and tolerated on a development machine (`http://localhost:5173`).
 *
 *  This is deliberately **not** `assertPublicUrl` from `./outbound-url.ts`:
 *  that one guards URLs a tenant names, resolves DNS and refuses private
 *  ranges. This one runs at boot, must not depend on a resolver (an offline
 *  deploy is not an unsafe deploy), and asks a different question — is this
 *  *our* public address. `isPrivateAddress` is shared, so the address rules
 *  cannot disagree.
 *
 *  Used by `env.ts` for `APPROVAL_LINK_URL_BASE` and by
 *  `integrations/config.ts` for `APP_PUBLIC_URL`. `tools/email/
 *  sending-domain-check.mjs` is the operator's copy of the same rule, and its
 *  test reads this file to keep the two in step.
 */
import { isIP } from 'node:net'
import { isPrivateAddress } from './outbound-url'

/** Names that resolve to nothing public, whatever DNS says. */
const RESERVED_SUFFIXES = ['test', 'example', 'invalid', 'localhost', 'local']

/** Why `raw` cannot be a public base URL, or null when it can. The message is
 *  a predicate complement: the caller prefixes the variable name, so a boot
 *  error reads `APP_PUBLIC_URL must use https …`. */
export function publicBaseUrlProblem(raw: string, options: { requireHttps?: boolean } = {}): string | null {
  if (raw.trim().length === 0) return 'is empty'
  if (raw !== raw.trim()) return 'starts or ends with whitespace'
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return 'is not an absolute URL — include the scheme, e.g. https://app.example.sa'
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'must use http or https'
  if (options.requireHttps && url.protocol !== 'https:') {
    return 'must use https — a link carrying a token must not travel in clear'
  }
  if (url.username || url.password) return 'must not carry credentials'
  if (url.search || url.hash) return 'must not carry a query string or fragment'
  if (!url.hostname) return 'has no host'
  /* Loopback and single-label hosts are *not* refused here: development runs on
   * `http://localhost:5173` and that is correct. Whether the host is public is
   * `publicHostProblem`'s question, asked only in production. */
  return null
}

/** The production half: a host a customer's phone can reach. Loopback and
 *  private literals, and the reserved documentation/test suffixes, are refused
 *  even when the scheme is https. */
export function publicHostProblem(raw: string): string | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return 'is not an absolute URL'
  }
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost')) return 'points at localhost'
  if (!host.includes('.')) return 'names a single-label host, which no public DNS resolves'
  if (isIP(host)) {
    return isPrivateAddress(host) ? 'points at a private or reserved address' : null
  }
  const tld = host.split('.').pop() ?? ''
  if (RESERVED_SUFFIXES.includes(tld)) {
    return `points at a reserved .${tld} name, which no customer can reach`
  }
  if (host.endsWith('.internal') || host.endsWith('.lan')) {
    return 'points at an internal name, which no customer can reach'
  }
  return null
}
