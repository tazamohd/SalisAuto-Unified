/** The security headers the delivered application is served with.
 *
 *  Defined once, in a plain module, because the same set has to reach four
 *  places that cannot import from each other: `vite.config.ts` (so `npm run
 *  preview` — and therefore the E2E suite — runs under the real policy),
 *  `nginx.conf` for the container, and `vercel.json` for the
 *  hosted deploys. `npm run gen:headers` rewrites the three deploy files from
 *  this module, and `check-headers.mjs` fails the build when they drift.
 *
 *  The API sets its own, stricter set in `server/src/app.ts` — that process
 *  serves JSON and can deny every fetch directive outright. This file is about
 *  the thing a browser actually loads and executes, which is where an XSS would
 *  land, and which was until now served with no security headers at all.
 *
 *  ── Why this CSP is as tight as it is ────────────────────────────────────
 *
 *  The build makes it affordable, and each directive was checked against the
 *  built output rather than assumed:
 *
 *    script-src 'self'   Vite emits only external module scripts — `dist/`
 *                        contains zero inline <script> blocks — so no nonce and
 *                        no 'unsafe-inline' is needed. This is the directive
 *                        that actually stops an injected script, so it is the
 *                        one worth not weakening.
 *    style-src           'self' for elements, 'unsafe-inline' for attributes
 *                        only (DEF-011). React's `style={{…}}` (138 sites) and
 *                        the noscript fallback in index.html emit style
 *                        ATTRIBUTES, which cannot carry a nonce, so
 *                        style-src-attr keeps 'unsafe-inline'. Style ELEMENTS
 *                        come only from the build's CSS files, so
 *                        style-src-elem is 'self': an injected <style> block —
 *                        the CSS-exfiltration route — is refused. Drop the
 *                        attribute allowance once the inline props are gone.
 *    font-src 'self'     Inter and Poppins are self-hosted under /fonts. No
 *                        Google Fonts, no external host of any kind.
 *    img-src             'self' plus data: — no data: URI survives the build
 *                        today, but icon libraries emit them and a build that
 *                        starts to would otherwise fail silently in production.
 *    connect-src         'self' plus, when the app is configured to talk to
 *                        an API on another origin, that one origin. See
 *                        `connectSources` below — it is derived from
 *                        VITE_API_URL, the only variable the app itself
 *                        reads, so the policy can never name an origin the
 *                        app does not use.
 *                        Cross-origin API origins named in
 *                        `app/api-config.mjs` (`API_CSP_ORIGINS`) are added too;
 *                        the build refuses a build whose `VITE_API_URL` and that
 *                        list disagree (`scripts/check-api-config.mjs`).
 *    connect-src         'self', plus the cross-origin API origins
 *                        `app/api-config.mjs` names (`API_CSP_ORIGINS`).
 *                        Empty for every same-origin deployment, which is
 *                        the default and the recommendation. A cross-origin
 *                        API names its exact https origin in that list and
 *                        runs `npm run gen:headers`; the build refuses a
 *                        build whose `VITE_API_URL` and that list disagree,
 *                        so the policy and the bundle always name the same
 *                        API.
 *    frame-ancestors     'none' — nothing here is ever meant to be framed, and
 *                        this is the directive that enforces it. X-Frame-Options
 *                        is kept alongside for browsers that predate CSP3.
 *    object-src 'none'   No plugins. Removes a whole injection class for free.
 */

/**
 * The origins `connect-src` allows.
 *
 * `'self'` alone is correct **only** for a same-origin deployment — nginx
 * proxying `/api` to the API. The moment the API is served from another
 * origin, the browser blocks every request the app makes and the screen shows
 * a network error instead of data. This used to be a manual step: the header
 * carried a "THIS IS THE ONE TO EDIT" comment and an operator had to remember.
 * A comment is not a control.
 *
 * So the API origin is **derived** from `VITE_API_URL` — the same variable
 * `src/data/repository.ts` reads, and the only one it reads. The policy can
 * therefore never name an origin the app does not use, and it cannot be
 * widened by hand: an operator configures the API, the policy follows.
 *
 * With no `VITE_API_URL` the result is exactly what it always was — `'self'` —
 * so a fixture build and a same-origin deployment are unchanged, and the
 * committed deploy configs stay byte-identical.
 *
 * @param {string | undefined | null} apiUrl
 * @returns {string[]} the CSP source expressions for `connect-src`
 */
export function connectSources(apiUrl) {
  const sources = ["'self'"]
  const raw = (apiUrl ?? '').trim()
  if (!raw) return sources
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    // A malformed URL is left out rather than half-understood: an origin the
    // browser cannot parse is not an origin it will match.
    return sources
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return sources
  /* `origin` is scheme + host + port — the path the API is served under
   * (`/api/v1`) is not part of a CSP source expression. */
  const origin = parsed.origin
  if (!origin || origin === 'null') return sources
  if (sources.includes(origin)) return sources
  return [...sources, origin]
}

/**
 * The API origin the build was configured with. Read from the process
 * environment, which is where a deployment sets it — the same place the
 * browser bundle reads it from, so the two cannot disagree.
 */
const CONFIGURED_API_URL = process.env.VITE_API_URL ?? ''

import { API_CSP_ORIGINS } from './api-config.mjs'

/** `'self'`, the VITE_API_URL origin, and any API_CSP_ORIGINS — de-duplicated. */
const CONNECT_SRC = [...new Set([...connectSources(CONFIGURED_API_URL), ...API_CSP_ORIGINS])]

/** @type {Record<string, string>} */
export const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    // 'self' plus one CDN, and the exception is worth stating plainly.
    // `screens/public/landing/scenes.ts` loads three.js r128 from cdnjs at
    // runtime for the WebGL scenes behind the public landing. Nothing else
    // here reaches off-origin, and this is the directive that actually stops
    // an injected script, so it is the one to keep narrow.
    //
    // Taking it back to a bare 'self' means bundling three.js through npm
    // instead of fetching it — which would also remove a render-blocking
    // third-party request from the marketing page and the supply-chain trust
    // that comes with it. Until then this is pinned to one host, and the
    // pin in scenes.ts (r128) should carry an SRI hash.
    "script-src 'self' https://cdnjs.cloudflare.com",
    "style-src 'self'",
    "style-src-elem 'self'",
    "style-src-attr 'unsafe-inline'",
    // The garage directory (`screens/public/FindGarage.tsx`) draws its map
    // from OpenStreetMap's tile servers — images only, no script and no
    // connect, so this is the only directive the map needs. A production
    // deployment should point `GarageMap.tsx` at a tile provider with a
    // commercial SLA (OSM's own policy asks heavy users to) and swap the
    // host here in the same change.
    "img-src 'self' data: https://*.tile.openstreetmap.org",
    "font-src 'self'",
    // 'self', the origin derived from VITE_API_URL (`connectSources`), and the
    // cross-origin API origins `app/api-config.mjs` names (`API_CSP_ORIGINS`,
    // empty for every same-origin deployment). `npm run gen:headers`
    // propagates it to nginx.conf and vercel.json; the build gate
    // (`scripts/check-api-config.mjs`) refuses a build whose `VITE_API_URL` and
    // that list disagree.
    `connect-src ${CONNECT_SRC.join(' ')}`,
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; '),

  /** Belt and braces with frame-ancestors, for pre-CSP3 browsers. */
  'X-Frame-Options': 'DENY',

  /** Stops a browser second-guessing a declared Content-Type. */
  'X-Content-Type-Options': 'nosniff',

  /** Matches the API. Sending no Referer at all is strictly stronger than
   *  strict-origin-when-cross-origin and costs this application nothing. */
  'Referrer-Policy': 'no-referrer',

  /** Two years, subdomains included, preload-eligible. Only ever sent over
   *  HTTPS — a browser ignores it on http, so it is safe to set statically. */
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',

  /** Deny the hardware this application never asks for. A workshop system that
   *  suddenly wants a microphone is a compromised one.
   *
   *  ── camera and microphone, checked rather than assumed (audit N53) ──────
   *
   *  Both stay fully denied, and the screens that look like they need them do
   *  not. This header gates the media-capture APIs — `getUserMedia`,
   *  `getDisplayMedia`, `MediaRecorder`, `BarcodeDetector`. Nothing under
   *  `app/src` calls any of them. Every capture path in a browser is an
   *  `<input type="file">`, and the `capture="environment"` hint on it
   *  (`components/ui/CameraCapture.tsx`) opens the phone's own camera app
   *  through the file picker — a picker no Permissions-Policy governs. On a
   *  device the same screens go through `@capacitor/camera` and
   *  `@capacitor/barcode-scanner` inside the native WebView, which loads the
   *  bundle from the app package and never sees an HTTP response header at
   *  all.
   *
   *  So kiosk check-in, walkaround photos, inspection photo and video
   *  evidence, part barcodes and VIN labels all work under `camera=()`, and
   *  widening it would hand an injected script a camera in exchange for
   *  nothing. `microphone=()` has no caller on either half.
   *
   *  The one condition that changes this is gated rather than remembered:
   *  `scripts/check-permissions-policy.mjs` fails the build as soon as a
   *  media-capture call appears in `app/src` while the matching feature is
   *  denied, and names the token to add. The route list and the exact header
   *  are in `docs/19_SECURITY/PERMISSIONS_POLICY.md`. */
  'Permissions-Policy': [
    'accelerometer=()',
    'autoplay=()',
    'camera=()',
    'display-capture=()',
    // Own origin only: "garages near me" on the public directory asks for the
    // visitor's position, and the browser still prompts them. No third-party
    // frame can ask.
    'geolocation=(self)',
    'gyroscope=()',
    'magnetometer=()',
    'microphone=()',
    'payment=()',
    'usb=()',
  ].join(', '),

  /** Keeps this origin out of another document's browsing-context group. */
  'Cross-Origin-Opener-Policy': 'same-origin',

  /** Refuses cross-origin embedding of these assets. */
  'Cross-Origin-Resource-Policy': 'same-origin',
}

/** The header names, in the order they should be written to a config file. */
export const HEADER_NAMES = Object.keys(SECURITY_HEADERS)
