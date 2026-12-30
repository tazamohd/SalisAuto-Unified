# Maps, geocoding and routing — two separate dependencies

Register rows: **MVP-X7** (map tiles, OpenStreetMap — in use) and **G-31** (a maps /
geocoding / routing provider — not built; left out of the MVP by the owner, 2026-12-22).
Written by the external-dependency audit, 2026-11-18.

**These are two different dependencies and must not be conflated.** One is a rendering
dependency with a licence policy and no key. The other is a metered, key-bearing,
data-processing API that would move KSA customer addresses to a foreign processor.
Nothing in this repository distinguishes them today, and one document that merged them
would let a decision about tiles look like a decision about geocoding.

## 1. MVP-X7 — map tiles: OpenStreetMap, in use today

### Where our code stops

`app/src/components/ui/GarageMap.tsx`. The tile URL is
`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` (`GarageMap.tsx:48`), loaded by
Leaflet (`GarageMap.tsx:2`) **in the visitor's browser**. The one caller is
`app/src/screens/public/FindGarage.tsx:179`.

Facts about this dependency, all verified in the tree:

- **No account, no key, no credential, no server call.** There is no `OSM_*` variable
  in `server/.env.example` and no tile code in `server/src/`. The browser fetches the
  tile. The server never sees it and never proxies it.
- **No geocoding and no routing.** The map draws markers from our own garage rows.
  The only geofence in the product is `branches.geofence_lat_micro` /
  `lng_micro` / `radius_m` — a centre and a radius a manager types in by hand
  (register row at the G-07 narrative, "the geofence itself"). Nothing resolves it
  against a mapping or addressing authority and no reverse-geocoding call exists.
- **The routing optimizer is local arithmetic, not a maps service.**
  `packages/contract/src/entities/routing.ts` computes a stop ordering from
  integer micro-degree coordinates with a haversine distance; its own header says
  "No maps service, no network, no randomness", and distances are **straight-line,
  not road distance**. It must never be described as a route.
- **One CSP exception.** `app/security-headers.mjs:144`:
  `img-src 'self' data: https://*.tile.openstreetmap.org`. Images only — no script and
  no `connect-src` opening.
- **Degradation is handled.** Leaflet's `tileerror` raises a translated notice over the
  map; pins and selection keep working because they are our own data
  (`GarageMap.tsx:17-23`).

### A verified policy finding — the current configuration does not meet the tile policy

The OpenStreetMap Foundation's **Tile Usage Policy**
(`https://operations.osmfoundation.org/policies/tiles/`, read 2026-11-18) states under
"You must": *"From web pages, ensure a valid HTTP Referer header is sent."* And under
"You must not": *"Set a restrictive Referrer-Policy that prevents the HTTP Referer header
being sent."*

This application sets that exact header, in all three deployment targets:

| File | Line | Value |
|---|---|---|
| `app/security-headers.mjs` | 168 | `'Referrer-Policy': 'no-referrer'` |
| `app/vercel.json` | 75 | `"value": "no-referrer"` |
| `app/public/.htaccess` | 23 | `Header always set Referrer-Policy "no-referrer"` |

So a tile request made from the web build sends **no `Referer`**, which is the case the
policy names as prohibited. This is a configuration finding, not a crash: the tiles still
render. It is also not ours to resolve unilaterally, because `no-referrer` is a privacy
choice and the fix (for example `strict-origin-when-cross-origin`, which the file's own
comment at `security-headers.mjs:167` already considers) trades visitor privacy for
policy compliance. **The owner and counsel decide which wins.**

Three further points from the same policy, for the same decision:

- The policy's "Correct URL" section names exactly
  `https://tile.openstreetmap.org/{z}/{x}/{y}.png` and warns that "other subdomains or
  hostnames may be slower or withdrawn without notice". The code rotates the `{s}`
  subdomain. That is a deviation from the named form.
- "Availability is **best-effort**: there is **no SLA or guarantee**", and under
  "Changes and enforcement": *"Commercial services, or those that seek donations, should
  be especially aware that access may be withdrawn at any point: you may no longer be able
  to serve your paying customers if access is withdrawn."* A paying product on these
  tiles is exposed.
- "Send a valid HTTP User-Agent that clearly identifies your application (or a platform
  `X-Requested-With` app ID where set automatically)". A browser page cannot set a
  User-Agent, and must not masquerade as another app's. The `X-Requested-With` route
  applies to the Capacitor WebView, not to the web build. This is a further point the
  owner needs to settle before launch.
- The attribution requirement **is** met: `GarageMap.tsx:55-56` shows a visible
  "© OpenStreetMap contributors" credit linking to the licence page, translated for the
  Arabic page.

### Open questions — MVP-X7

1. **Commercial tile provider or self-hosted tiles before launch?** The public tiles
   are donation-funded and explicitly not covered for a paying commercial service. The
   catalogue names Mapbox and HERE as alternatives (`docs/17_API_INTEGRATION/SALIS_EXTERNAL_API_CATALOGUE.md` §19).
   Which one, on what terms, at what quota and cost?
2. **The Referrer-Policy conflict.** Keep `no-referrer` (privacy-first, policy
   non-compliant) or relax it (policy-compliant, leaks the app origin to the tile
   host)? Counsel plus the owner.
3. **Does the privacy policy name the tile host?** Each tile request sends the
   visitor's IP address and the area viewed to a third party. `docs/22_PORTALS_CHANNELS/MOBILE_RELEASE.md:261`
   already records this. `D-PrivacyPolicy` should either name the host or the tiles
   should move to a provider with a signed data-processing agreement.
4. **Subdomain rotation or the exact URL?** If the tiles stay, align the URL with the
   policy's named form.
5. **Is a "Report a map issue" link required?** The policy lists it as recommended.

## 2. G-31 — a maps / geocoding / routing provider: out of the MVP, not built

### Where our code stops

**Nowhere.** There is no port, no adapter, no credential and no route. Concretely:

- No `GOOGLE_MAPS_API_KEY` (or any maps key) exists in `server/.env.example`. The key
  shown as `GOOGLE_MAPS_API_KEY=AIza...` in `docs/_WRITING/02_full_topics/10_integrations.md:761`
  is in an **unbuilt writing document**, not in code, and must not be promoted into
  `.env.example` until an adapter exists. A plausible-looking key in the environment
  file would be read by the next agent as a fact.
- The Integration Center catalog has the entry `maps_geocoding` — "Maps and geocoding"
  — with `hasAdapter: false` and `scope: 'tenant'`
  (`packages/contract/src/entities/integration-center.ts:540`). It is listed and not
  connected, which is the honest state.
- The MVP execution plan records maps/location as out of the MVP
  (`project-control/mvp/COMPLETE_EXECUTION_PLAN_2026-10-06.md:358`) and still lists
  "Maps/geocoding" among the external dependencies (`:560`), for after the MVP.
- The catalogue proposes it as Tier D #19: "Google Maps Platform — geocoding, distance
  matrix, routing", for pickup-and-delivery routing, mobile-service-van dispatch and
  branch selection by proximity, and pairs it with Saudi national-address data.

### Why this is a different decision from MVP-X7

| | MVP-X7 (tiles) | G-31 (geocoding/routing) |
|---|---|---|
| What leaves the product | an image request | a customer address, a plate, a van position |
| Credential | none | a metered, billing-enabled API key |
| Cost model | free/donation-funded | per request, with quotas |
| Regulation | OSMF tile usage policy | data-processing terms, PDPL transfer basis |
| Data residency | the tile host sees the visitor's IP | the provider receives KSA location data |
| Reversibility | a URL constant | an adapter, a contract, and a PDPL record |

### Open questions — G-31

1. **Is a geocoding provider needed for the MVP at all?** Today the only map is the
   public garage directory. Branch proximity, dispatch ETA and delivery routing are
   *nice to have*, and the local haversine optimizer already orders stops without a
   network. **No MVP flow requires a maps provider.**
   **Decided 2026-12-22: the owner leaves Google Maps, and any geocoding or routing
   provider, out of the MVP.** The garage map stays on OpenStreetMap (MVP-X7) and stop
   ordering stays straight-line. No port, key or adapter is built. The questions below
   apply only if the provider is taken up after the MVP.
2. **Which provider, and does it operate in the KSA?** Google Maps Platform, Mapbox,
   HERE and local providers (SPL national address data, a local geospatial provider)
   differ in KSA coverage, in residency, and in whether the provider is a sub-processor
   under PDPL. If Saudi national addresses are used, the catalogue's own note applies:
   national addresses are not intuitively mappable, so a SPL + geocoder pairing is what
   makes a driver find the customer.
3. **What is the PDPL transfer basis?** A driver's live position and a customer's
   home address sent to a foreign processor is a cross-border transfer. It must be
   recorded under G-07 and the public privacy policy before a single call is made.
   `AI_SUB_PROCESSOR` / `AI_SUB_PROCESSOR_REGION` (see MVP-X4) is the pattern the
   repository already uses for a sub-processor declaration; the maps provider would need
   the same treatment.
4. **Server-side or browser-side?** A browser-side key is publishable and would be
   scraped; a server-side key must not leak into the client bundle. This decides
   whether a server port is needed at all.
5. **What happens when the provider is down or over quota?** The product must have a
   defined degraded mode, the way the tiles already do (translated notice, pins keep
   working).
6. **Cost model and quota.** Who pays, per tenant or per deployment, and what is the
   spending cap? A metered key without a cap is an unbounded liability.
7. **Road distance or straight line?** If a provider is added, the existing UI copy
   that says "straight-line / not road distance" must be revisited — but not before.

### What must not happen

- No maps key in `.env.example` until an adapter exists.
- No guessed endpoint, path, field name or quota. The Maps Platform APIs have several
  distinct products (Geocoding, Routes, Distance Matrix, Places, Tile) and they are
  billed separately; guessing which one is meant is how a bill arrives for the wrong
  one.
- No claim that the haversine optimizer produces a road route.
- No "verified" claim about a geocoded address. A geocoder resolves a string to a
  point; it does not confirm that the point is the customer's address.
