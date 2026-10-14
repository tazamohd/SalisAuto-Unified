/** Server-side request forgery guard for URLs a tenant can name.
 *
 *  Some outbound calls go to an address an organization configured — today,
 *  its own OIDC issuer (`auth/sso.ts`), whose discovery document then names
 *  the token and JWKS endpoints the server calls next. Left unchecked, an org
 *  owner could point either at `http://169.254.169.254/` (cloud metadata),
 *  `localhost`, or anything on the private network the API can reach, and use
 *  the server as a proxy into it.
 *
 *  The rule, applied to the URL *and* to every address its host resolves to:
 *
 *  - `https:` only (no `http:`, no other scheme, no credentials in the URL);
 *  - no loopback, RFC 1918 private, link-local (incl. the metadata address),
 *    CGNAT, unique-local or link-local IPv6, unspecified, multicast,
 *    documentation/benchmark or reserved ranges, and none of the IPv6 forms
 *    that embed an IPv4 address (mapped, NAT64, 6to4, Teredo);
 *  - a host that does not resolve is refused, not waved through.
 *
 *  `assertPublicUrl` checks before a request. Because DNS can change between
 *  that check and the connection (rebinding), `publicOnlyLookup` is also
 *  offered as a `lookup` for a Node `http(s).Agent`, so a connection made
 *  through it re-checks the address it actually dials.
 *
 *  `allowPrivate` exists for development and the test suite's local mocks
 *  (`SSO_ALLOW_PRIVATE_ISSUERS`, refused in production by `auth/index.ts`). */
import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { BlockList, isIP, type LookupFunction } from 'node:net'

export class UnsafeOutboundUrl extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnsafeOutboundUrl'
  }
}

const blocked = new BlockList()
for (const [network, prefix] of [
  ['0.0.0.0', 8], // "this network", incl. the unspecified address
  ['10.0.0.0', 8], // RFC 1918
  ['100.64.0.0', 10], // CGNAT (RFC 6598)
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, incl. 169.254.169.254 metadata
  ['172.16.0.0', 12], // RFC 1918
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.0.2.0', 24], // TEST-NET-1
  ['192.88.99.0', 24], // 6to4 relay anycast
  ['192.168.0.0', 16], // RFC 1918
  ['198.18.0.0', 15], // benchmarking
  ['198.51.100.0', 24], // TEST-NET-2
  ['203.0.113.0', 24], // TEST-NET-3
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved, incl. 255.255.255.255
] as const) {
  blocked.addSubnet(network, prefix, 'ipv4')
}
for (const [network, prefix] of [
  ['::', 128], // unspecified
  ['::1', 128], // loopback
  /* No `::ffff:0:0/96` rule: Node's BlockList would then match *every* IPv4
   * address. IPv4-mapped IPv6 is already checked against the IPv4 rules above
   * (`::ffff:127.0.0.1` matches `127.0.0.0/8`). */
  ['64:ff9b::', 96], // NAT64 — embeds an IPv4 address
  ['64:ff9b:1::', 48], // local-use NAT64
  ['100::', 64], // discard-only
  ['2001::', 32], // Teredo — embeds an IPv4 address
  ['2001:db8::', 32], // documentation
  ['2002::', 16], // 6to4 — embeds an IPv4 address
  ['fc00::', 7], // unique-local
  ['fe80::', 10], // link-local
  ['fec0::', 10], // deprecated site-local
  ['ff00::', 8], // multicast
] as const) {
  blocked.addSubnet(network, prefix, 'ipv6')
}

/** True for any address the server must not be steered to. Anything that is
 *  not a valid IP is treated as unsafe. */
export function isPrivateAddress(address: string): boolean {
  const bare = address.replace(/^\[|\]$/g, '').replace(/%.*$/, '')
  const family = isIP(bare)
  if (family === 0) return true
  return blocked.check(bare, family === 4 ? 'ipv4' : 'ipv6')
}

export type HostResolver = (hostname: string) => Promise<string[]>

const systemResolver: HostResolver = (hostname) =>
  new Promise((resolve, reject) => {
    dnsLookup(hostname, { all: true, verbatim: true }, (error, addresses: LookupAddress[]) => {
      if (error) reject(error)
      else resolve(addresses.map((entry) => entry.address))
    })
  })

export interface OutboundUrlOptions {
  /** Development/test only: skip the scheme and address checks. */
  allowPrivate?: boolean
  /** Injected in tests; defaults to the system resolver (`dns.lookup`). */
  resolve?: HostResolver
}

/** Parses `raw` and refuses it unless it is an https URL whose host — and
 *  every address that host resolves to — is public. Returns the parsed URL. */
export async function assertPublicUrl(raw: string, options: OutboundUrlOptions = {}): Promise<URL> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new UnsafeOutboundUrl('is not a valid URL')
  }
  if (options.allowPrivate) {
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new UnsafeOutboundUrl('must use https')
    return url
  }
  if (url.protocol !== 'https:') throw new UnsafeOutboundUrl('must use https')
  if (url.username || url.password) throw new UnsafeOutboundUrl('must not carry credentials')
  /* WHATWG parsing has already normalised `0x7f.1`, `2130706433` and the like
   * to dotted IPv4, and wrapped IPv6 in brackets. */
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new UnsafeOutboundUrl('points at a private or reserved network address')
    return url
  }
  let addresses: string[]
  try {
    addresses = await (options.resolve ?? systemResolver)(host)
  } catch {
    throw new UnsafeOutboundUrl('has a host name that does not resolve')
  }
  if (addresses.length === 0) throw new UnsafeOutboundUrl('has a host name that does not resolve')
  if (addresses.some(isPrivateAddress)) {
    throw new UnsafeOutboundUrl('resolves to a private or reserved network address')
  }
  return url
}

/** A `lookup` for `http(s).Agent` that refuses to hand back a private address,
 *  closing the rebinding window between `assertPublicUrl` and the connect.
 *  (Node skips `lookup` for an IP-literal host, which `assertPublicUrl` has
 *  already checked.) */
export const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses: LookupAddress[]) => {
    if (error) return callback(error, '', 0)
    const unsafe = addresses.find((entry) => isPrivateAddress(entry.address))
    if (unsafe || addresses.length === 0) {
      const refusal = Object.assign(new Error(`${hostname} resolves to a private or reserved network address`), {
        code: 'EADDRNOTAVAIL',
      })
      return callback(refusal, '', 0)
    }
    if (options.all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, addresses)
    const first = addresses[0] as LookupAddress
    return callback(null, first.address, first.family)
  })
}
