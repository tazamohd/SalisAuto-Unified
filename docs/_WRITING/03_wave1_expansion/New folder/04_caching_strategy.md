# Caching Strategy — Redis, CDN, Application Caching

**Document type:** Engineering practice deep dive
**Audience:** Backend engineers, SRE / DevOps, platform architects, frontend performance engineers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

Caching is the single most leveraged tool SalisAuto has to keep the platform fast under growing load. Every request that the cache absorbs is a request the database does not see, a CPU cycle the API does not spend, and a millisecond the user does not wait. The caching strategy documented here covers three layers that work together: the Redis tier (split into three logical roles — data cache, session cache, queue backing store), the CDN tier for static assets and edge-cached API responses, and the application-level tier (in-process memoization, HTTP response cache, page-level fragment cache for portal screens). Each layer has its own invalidation discipline; the failure mode of incorrect cache invalidation is "user sees stale data," which in an automotive ERP can mean a customer sees a wrong invoice total or a technician sees a wrong job status — neither acceptable. This document specifies the topology, the patterns, the invalidation strategies, the warming procedures, and the operational playbook for each layer. It is written for a backend engineer who needs to make a caching decision today.

---

## Table of Contents

1. The Caching Goal and the Cost of Getting It Wrong
2. The Three-Layer Cache Architecture
3. Redis Topology — Data, Session, Queue
4. Cache Invalidation Patterns
5. CDN Strategy — CloudFront for Static and API
6. Application-Level Caching — In-Process and HTTP
7. Page-Level Caching for Portal Screens
8. Cache Warming Strategy
9. Cache Observability and Tuning
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. The Caching Goal and the Cost of Getting It Wrong

The first principle: caches are an optimisation, not a source of truth. Every cache entry has a corresponding canonical source. The cache is allowed to be empty, slow, or wrong-and-corrected; the canonical source must always be correct.

The second principle: cache invalidation is one of the two hard problems in computer science. SalisAuto has, over time, encountered all three flavours of cache bug:

- **Stale data shown to the user.** The customer's invoice page showed yesterday's total because the cache was not invalidated on a partial payment.
- **Wrong tenant's data shown.** A cache key omitted the tenant ID; two tenants briefly collided in the same cache namespace.
- **Cache stampede.** A high-traffic cache key expired and a thousand concurrent requests rebuilt the same value, hammering the database.

Each of these has informed the patterns in this document.

The third principle: cache where the read/write ratio is favourable and the staleness window is acceptable. Caching a frequently-changing value with strict freshness requirements is rarely worth it; caching a rarely-changing value with loose freshness requirements is almost always worth it. The decision matrix:

| Read/write ratio | Freshness tolerance | Cache decision |
|---|---|---|
| > 100:1 | Minutes-to-hours acceptable | Cache aggressively (TTL-based) |
| > 100:1 | Sub-second freshness required | Cache with event-driven invalidation |
| 10:1 to 100:1 | Minutes acceptable | Cache with moderate TTL |
| < 10:1 | Any | Usually skip the cache |
| Any | Tenant-billing-sensitive | Cache only with explicit testing |

## 2. The Three-Layer Cache Architecture

```
   ┌────────────────────────────────────────────────────────┐
   │                       User                             │
   └───────────────────────────┬────────────────────────────┘
                               │
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │   Layer 1: CDN (CloudFront)                            │
   │   - Static assets (Vite bundle)                        │
   │   - Public images                                      │
   │   - Selected API responses (catalog, public lookups)   │
   │   Cache size: ~120 GB across edges                     │
   │   Hit rate: ~92% (assets), ~45% (API)                  │
   └───────────────────────────┬────────────────────────────┘
                               │ (cache miss)
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │   Layer 2: Application (Node.js in-process + HTTP)     │
   │   - LRU memo for computed values                       │
   │   - HTTP response cache for idempotent reads           │
   │   - Per-request DataLoader batching                    │
   │   Cache size: ~500 MB per Node instance                │
   │   Hit rate: ~70% on hot endpoints                      │
   └───────────────────────────┬────────────────────────────┘
                               │ (cache miss)
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │   Layer 3: Redis (shared)                              │
   │   - Data cache (cross-instance)                        │
   │   - Session store                                      │
   │   - Queue backing for BullMQ                           │
   │   Cache size: ~8 GB working set                        │
   │   Hit rate: ~85% on data cache                         │
   └───────────────────────────┬────────────────────────────┘
                               │ (cache miss)
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │   Origin: PostgreSQL                                   │
   └────────────────────────────────────────────────────────┘
```

Each layer has progressively lower hit rate and progressively higher latency. The CDN is closest to the user (5–30 ms); Redis is in-region but cross-process (1–3 ms); PostgreSQL is the origin (5–50 ms typical).

## 3. Redis Topology — Data, Session, Queue

### 3.1 The Three Logical Roles

SalisAuto's Redis deployment serves three logical roles that have different operational characteristics:

| Role | Eviction policy | Persistence | TTL pattern | Failure tolerance |
|---|---|---|---|---|
| Data cache | `allkeys-lru` | RDB snapshots only | Mostly TTL'd | Fail-open (skip cache, hit DB) |
| Session store | `noeviction` | AOF + RDB | TTL = 7 days | Fail-closed (force re-auth) |
| Queue backing | `noeviction` | AOF + RDB | No TTL (jobs persist) | Fail-closed (block enqueue) |

These different requirements push the team to deploy them on logically separate Redis instances (separate databases on the same Redis cluster as a minimum, separate clusters in production).

### 3.2 Redis Cluster Layout

```
   ┌────────────────────────────────────────────────────┐
   │  Redis Cluster — Production                         │
   │                                                     │
   │  ┌──────────────────┐  ┌──────────────────┐        │
   │  │  Data Cache       │  │  Session Store    │        │
   │  │  (4 shards × 2    │  │  (2 shards × 2    │        │
   │  │   replicas)       │  │   replicas)       │        │
   │  │  Memory: 32 GB    │  │  Memory: 8 GB     │        │
   │  │  Eviction: LRU    │  │  Eviction: none   │        │
   │  └──────────────────┘  └──────────────────┘        │
   │                                                     │
   │  ┌────────────────────────────────────────────┐    │
   │  │  Queue Backing (BullMQ)                     │    │
   │  │  (3 shards × 2 replicas)                    │    │
   │  │  Memory: 16 GB                              │    │
   │  │  Eviction: none                             │    │
   │  └────────────────────────────────────────────┘    │
   └────────────────────────────────────────────────────┘
```

The data cache is the largest because it absorbs read traffic. The queue is second because BullMQ stores not just job payloads but completed/failed job archives (configurable retention; SalisAuto keeps completed jobs for 24 hours, failed jobs for 7 days for debugging).

### 3.3 Key Naming Convention

```
<role>:<entity>:<scope>:<identifier>[:<sub-identifier>]

Examples:
  data:customer:garage_07b3:cust_abc123
  data:job-card-list:garage_07b3:status=open:page=1
  data:zatca-status:garage_07b3:inv_xyz789
  data:parts-search:garage_07b3:query=brake-pad:locale=ar
  session:user:usr_def456
  session:csrf:usr_def456:r_2025_05_30_abc
  queue:notifications:bull
```

The `garage_<id>` scope prefix is non-negotiable on data cache keys. Without it, a bug in tenant resolution could leak data across tenants. The convention is enforced by a helper that constructs cache keys from a typed context object — direct string concatenation is forbidden.

```typescript
// shared/cache/key-builder.ts
export function dataCacheKey(parts: {
  entity: string;
  garageId: string;
  identifier: string;
  subIdentifier?: string;
}): string {
  const key = `data:${parts.entity}:${parts.garageId}:${parts.identifier}`;
  return parts.subIdentifier ? `${key}:${parts.subIdentifier}` : key;
}
```

### 3.4 Common Data Cache Patterns

```typescript
// Read-through cache with TTL
export async function getCustomer(garageId: string, customerId: string): Promise<Customer | null> {
  const key = dataCacheKey({ entity: 'customer', garageId, identifier: customerId });
  const cached = await redis.get(key);
  if (cached) {
    cacheHitMetric.inc({ entity: 'customer' });
    return JSON.parse(cached);
  }

  cacheMissMetric.inc({ entity: 'customer' });
  const customer = await db.query.customers.findFirst({
    where: and(eq(customers.garageId, garageId), eq(customers.id, customerId)),
  });

  if (customer) {
    await redis.set(key, JSON.stringify(customer), 'EX', 300); // 5 min TTL
  }
  return customer ?? null;
}
```

### 3.5 Single-Flight / Stampede Protection

A naive cache implementation suffers cache stampede: when a hot key expires, many concurrent requests rebuild the same value, all hitting the database in parallel. The single-flight pattern serialises rebuilds:

```typescript
import { Mutex } from 'async-mutex';
const rebuildMutexes = new Map<string, Mutex>();

async function getOrCompute<T>(
  key: string,
  ttlSeconds: number,
  compute: () => Promise<T>
): Promise<T> {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  // Per-key mutex prevents stampede
  let mutex = rebuildMutexes.get(key);
  if (!mutex) {
    mutex = new Mutex();
    rebuildMutexes.set(key, mutex);
  }

  return mutex.runExclusive(async () => {
    // Double-check after acquiring the mutex
    const cachedAgain = await redis.get(key);
    if (cachedAgain) return JSON.parse(cachedAgain);

    const value = await compute();
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    return value;
  });
}
```

For cross-process stampede protection (multiple Node instances all hitting the same expired key), the team uses Redis's `SETNX` with a short lock TTL:

```typescript
async function acquireRebuildLock(key: string, ttlMs: number = 5000): Promise<boolean> {
  const result = await redis.set(`lock:${key}`, '1', 'PX', ttlMs, 'NX');
  return result === 'OK';
}
```

The thread that acquires the lock rebuilds; the others wait briefly and re-read from cache.

### 3.6 Session Store Detail

Sessions are stored in PostgreSQL (via connect-pg-simple) for durability, with a Redis-backed read-through cache for performance. The session-lookup path:

1. Read from Redis. If found, return.
2. Read from PostgreSQL. If found, populate Redis with a 1-hour TTL, return.
3. If not found, return null (forces re-authentication).

This pattern keeps the hot-session reads on Redis (~1 ms) while ensuring session durability against Redis failure.

## 4. Cache Invalidation Patterns

### 4.1 TTL-Based Invalidation

The simplest pattern: every cache entry has a TTL, and stale-but-bounded reads are acceptable. Used for:

- Slow-changing entities (garage settings, role definitions, chart of accounts) with 1-hour TTL.
- Reference data (parts catalog, customer-tag taxonomy) with 6-hour TTL.
- Read-mostly entities (customer profile, vehicle record) with 5-minute TTL.

The TTL trade-off: longer TTL → higher hit rate, more staleness. The team chooses TTL per entity based on the staleness tolerance.

### 4.2 Event-Driven Invalidation

For entities that change frequently or where staleness is unacceptable, every write must invalidate the corresponding cache entries. The pattern:

```typescript
export async function updateCustomer(
  garageId: string,
  customerId: string,
  updates: CustomerUpdate
): Promise<Customer> {
  const updated = await db.update(customers)
    .set(updates)
    .where(and(eq(customers.garageId, garageId), eq(customers.id, customerId)))
    .returning();

  // Invalidate the affected cache keys
  await invalidateCustomerCache(garageId, customerId);

  return updated[0];
}

async function invalidateCustomerCache(garageId: string, customerId: string) {
  const keysToDelete = [
    dataCacheKey({ entity: 'customer', garageId, identifier: customerId }),
    dataCacheKey({ entity: 'customer-vehicles', garageId, identifier: customerId }),
    dataCacheKey({ entity: 'customer-balance', garageId, identifier: customerId }),
  ];
  await redis.del(...keysToDelete);

  // Invalidate any list cache that might include this customer
  await redis.del(dataCacheKey({ entity: 'customer-list', garageId, identifier: '*' }));
}
```

The challenge with event-driven invalidation is that the write path must know every cache key that depends on the entity. A change to the customer might invalidate the customer page, the customer-list page, the customer-balance display, and the customer's vehicle list. Missing one means stale data.

### 4.3 Write-Through Caching

Write-through updates the cache as part of the write transaction:

```typescript
async function setCustomerSetting(garageId: string, customerId: string, key: string, value: any) {
  await db.update(customerSettings)
    .set({ [key]: value })
    .where(and(eq(customerSettings.garageId, garageId), eq(customerSettings.customerId, customerId)));

  // Refresh the cache with the new value
  const fresh = await fetchCustomerWithSettings(garageId, customerId);
  await redis.set(
    dataCacheKey({ entity: 'customer', garageId, identifier: customerId }),
    JSON.stringify(fresh),
    'EX', 300
  );
}
```

Write-through trades a slightly slower write path (we must compute the new cache value) for a faster read path (no cache miss after the write).

### 4.4 Write-Behind / Write-Back

Write-behind defers the database write, updating cache immediately and persisting later. SalisAuto does not use write-behind because the consistency guarantee is too weak for an accounting/invoicing platform. The data we cache must be backed by a durable canonical source at write time.

### 4.5 Pub/Sub for Cross-Process Invalidation

When the application runs multiple Node instances, in-process caches must coordinate. The pattern: every write publishes an invalidation event to Redis pub/sub; every instance subscribes and clears its in-process cache:

```typescript
import { Redis } from 'ioredis';
const pub = new Redis(process.env.REDIS_URL);
const sub = new Redis(process.env.REDIS_URL);

sub.subscribe('cache-invalidate');
sub.on('message', (channel, message) => {
  const { entity, garageId, identifier } = JSON.parse(message);
  inProcessCache.delete(`${entity}:${garageId}:${identifier}`);
});

async function publishInvalidation(entity: string, garageId: string, identifier: string) {
  await pub.publish('cache-invalidate', JSON.stringify({ entity, garageId, identifier }));
}
```

### 4.6 Versioned Cache Keys

For entities where listing all dependent cache keys is impractical, the versioning pattern uses a "version counter" that is bumped on every write:

```typescript
async function getCustomerListVersion(garageId: string): Promise<number> {
  const version = await redis.get(`version:customer-list:${garageId}`);
  return version ? parseInt(version, 10) : 0;
}

async function bumpCustomerListVersion(garageId: string) {
  await redis.incr(`version:customer-list:${garageId}`);
}

async function getCustomerList(garageId: string, page: number): Promise<Customer[]> {
  const version = await getCustomerListVersion(garageId);
  const key = `data:customer-list:${garageId}:v${version}:page${page}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const customers = await fetchCustomerList(garageId, page);
  await redis.set(key, JSON.stringify(customers), 'EX', 600);
  return customers;
}
```

When the version bumps, all cached pages become unreachable (the keys with the old version number are orphaned, swept by LRU eviction). This pattern avoids the "find every key that includes this customer" complexity.

## 5. CDN Strategy — CloudFront for Static and API

### 5.1 Static Assets

The Vite-built static bundle (`dist/public/`) is served from S3 behind CloudFront. The bundle uses content-hashed filenames (`main-a3b9c7.js`), so cache-control is set to the maximum:

```
Cache-Control: public, max-age=31536000, immutable
```

The HTML entry (`index.html`) is short-cached so that new deploys propagate quickly:

```
Cache-Control: public, max-age=60, must-revalidate
```

When a deploy happens, the new hashed asset filenames are referenced from a new `index.html`. The CDN propagation is bounded by the 60-second HTML TTL plus the regional cache propagation time.

### 5.2 CDN-Cached API Responses

A subset of API responses are CDN-cacheable. The criteria:

- Public (no per-user data).
- Slow-changing (acceptable to be a few minutes stale).
- High traffic (justifies the CDN overhead).

Examples:

- `/api/public/parts-catalog/categories` — the public parts category tree, cacheable for 1 hour.
- `/api/public/garage/:slug/profile` — the public garage profile for the customer-facing portal, cacheable for 5 minutes.
- `/api/public/zatca-phase-status` — public statement of ZATCA compliance, cacheable for 24 hours.

These endpoints set:

```
Cache-Control: public, max-age=300, s-maxage=300
Vary: Accept-Language
```

The `Vary: Accept-Language` ensures separate cache entries for Arabic and English clients.

### 5.3 CDN Invalidation on Deploy

When a deploy ships, the CI pipeline:

1. Uploads the new static bundle to S3.
2. Invalidates only the `index.html` and any non-hashed assets from CloudFront.
3. Does not invalidate the hashed assets (they have new filenames and are populated lazily).

This minimises invalidation cost (CloudFront charges per invalidation path) and avoids the cache-warming-cost cliff.

### 5.4 Edge Functions for Personalisation

For pages that mix static and personalised content, CloudFront Functions or Lambda@Edge can inject personalisation at the edge. SalisAuto uses this sparingly:

- Geo-redirect to the appropriate locale (Saudi visitors to `/ar`, others to `/en`).
- A/B test variant selection cookie injection.

Heavy personalisation is handled in the application layer, not at the edge.

### 5.5 Image Optimisation at the CDN

Customer-uploaded images (vehicle damage photos, before/after job photos, profile photos) are processed by an image transformation Lambda@Edge function on first request:

- Convert to WebP / AVIF where the browser supports it.
- Resize to the requested dimensions (e.g., `?w=400&h=300`).
- Strip EXIF (privacy and size).

The transformed image is cached on the CDN, so subsequent requests are served from edge.

## 6. Application-Level Caching — In-Process and HTTP

### 6.1 LRU Memoization

In-process LRU caches store expensive computed values per Node instance. The team uses `lru-cache`:

```typescript
import { LRUCache } from 'lru-cache';

const featureFlagCache = new LRUCache<string, boolean>({
  max: 5000,
  ttl: 60_000, // 1 minute
});

const rbacPermissionCache = new LRUCache<string, Permission[]>({
  max: 10000,
  ttl: 5 * 60_000, // 5 minutes
});
```

Used for:

- Feature flag evaluation (queried per request; flag definitions change infrequently).
- RBAC permission resolution (queried per request; role definitions change rarely).
- ZATCA configuration (queried per invoice; configuration changes rarely).
- Currency conversion rates (queried per multi-currency operation; rates update hourly).

### 6.2 HTTP Response Cache

The Express app has an HTTP-response cache middleware for idempotent GET responses with strong cacheability:

```typescript
import { httpCache } from './middleware/http-cache';

router.get('/api/garage-config', httpCache({ ttlSeconds: 300, varyOn: ['garage_id'] }), getGarageConfig);
```

The middleware computes a cache key from `(request path + Vary headers + tenant ID)`, stores the JSON response in Redis, and serves on hit. The ttl is per-route; Vary keys ensure tenant isolation.

### 6.3 Per-Request DataLoader

DataLoader batches and caches lookups within a single request, eliminating the N+1 query pattern within a single response build:

```typescript
import DataLoader from 'dataloader';

export function createLoaders(garageId: string) {
  return {
    customerLoader: new DataLoader<string, Customer | null>(async (customerIds) => {
      const rows = await db.select().from(customers)
        .where(and(eq(customers.garageId, garageId), inArray(customers.id, customerIds as string[])));
      const byId = new Map(rows.map(r => [r.id, r]));
      return customerIds.map(id => byId.get(id) ?? null);
    }),
    vehicleLoader: new DataLoader<string, Vehicle | null>(async (vehicleIds) => { /* ... */ }),
    userLoader: new DataLoader<string, User | null>(async (userIds) => { /* ... */ }),
  };
}
```

A request that resolves 50 customer IDs scattered across nested resolvers makes one query, not fifty. The DataLoader instance is scoped per-request — no cross-request caching, no stale-data risk.

### 6.4 The In-Process Cache Hygiene Rules

The team enforces three rules on in-process caches:

1. **Size-bound them.** Every LRUCache has a `max` capped. Without a bound, a malicious tenant could push the cache size into memory pressure.
2. **TTL them.** Every in-process cache has a TTL. Without TTL, cross-instance staleness can persist for hours.
3. **Invalidate on event.** When an in-process cache mirrors something with event-driven invalidation, the cache subscribes to the invalidation pub/sub.

## 7. Page-Level Caching for Portal Screens

### 7.1 The Customer Portal's Cacheable Surface

The customer-facing portal has a high proportion of pages where the content is either (a) entirely public or (b) personalised but slow-changing. Examples:

- The garage's public profile page (services, hours, location, photos).
- The customer's "my vehicles" list (changes on vehicle add/remove only).
- The customer's "my booking history" list (changes on new booking only).
- The customer's "loyalty points" display (changes on every job-card close).

The team caches the page-render output (HTML) at the application level for the most static pages:

```typescript
import { pageCache } from './middleware/page-cache';

router.get(
  '/portal/garage/:slug',
  pageCache({ ttlSeconds: 300, varyOn: ['Accept-Language'] }),
  renderGaragePublicProfile,
);
```

The middleware caches the rendered HTML keyed on `(URL + Vary headers)`. A cache hit returns the cached HTML in < 5 ms.

### 7.2 Fragment Caching

For pages that mix cacheable and non-cacheable fragments, fragment caching caches the slow-changing parts and re-renders the rest. The pattern: a partial is rendered to a string, cached in Redis, and assembled into the response.

```typescript
async function renderCustomerVehiclesFragment(garageId: string, customerId: string): Promise<string> {
  const key = dataCacheKey({ entity: 'fragment-customer-vehicles', garageId, identifier: customerId });
  const cached = await redis.get(key);
  if (cached) return cached;

  const vehicles = await fetchCustomerVehicles(garageId, customerId);
  const html = renderVehiclesPartial(vehicles);
  await redis.set(key, html, 'EX', 60); // 1 minute TTL
  return html;
}
```

The fragment cache is invalidated on vehicle add/remove for the affected customer.

### 7.3 Edge-Side Includes (ESI)

For more sophisticated edge composition, CloudFront supports ESI-like patterns via Lambda@Edge. SalisAuto does not currently use this — the complexity has not paid back. It is a candidate for the 2027 roadmap if portal traffic continues to grow.

## 8. Cache Warming Strategy

### 8.1 Why Warm

A cold cache is a thundering herd waiting to happen. After a deploy that restarts all Node instances, every cache miss takes a full request through the database. Cache warming pre-populates the cache before user traffic hits.

### 8.2 What to Warm

The team warms the highest-leverage entries:

- The top 100 active garages' configuration.
- The active user sessions for the top 100 garages (this happens naturally as users reconnect).
- The hot parts catalog entries (the top 1,000 SKUs by query rate).
- The top 50 reports' materialised views.

### 8.3 The Warming Worker

A dedicated BullMQ worker runs on deploy:

```typescript
// server/queue/workers/cache-warmer.ts
export async function warmCachesOnDeploy() {
  const topGarages = await db.select({ id: garages.id })
    .from(garages)
    .where(eq(garages.activeWithin30Days, true))
    .orderBy(desc(garages.requestCountLast7d))
    .limit(100);

  for (const garage of topGarages) {
    await getGarageConfig(garage.id);
    await getGarageFeatureFlags(garage.id);
    await getTopActiveJobCards(garage.id);
  }
}
```

The worker runs in parallel with the rolling deploy. By the time the new Node instances are serving user traffic, the hot keys are populated.

### 8.4 Anticipatory Warming

For predictable workload patterns, the team pre-warms ahead of demand:

- Daily reports for "yesterday's revenue" are pre-computed at 02:00 KSA and cached for the 09:00 KSA dashboard rush.
- The weekly Nitaqat snapshot is pre-computed Saturday night for Sunday's HR-team review.
- The monthly ZATCA submission summary is pre-computed on month-end day.

The pre-computation happens via cron-scheduled BullMQ jobs.

## 9. Cache Observability and Tuning

### 9.1 Per-Layer Metrics

Each cache layer emits standard metrics:

- `cache_hit_total` — counter, labelled by layer and entity.
- `cache_miss_total` — counter, labelled by layer and entity.
- `cache_set_total` — counter, labelled by layer and entity.
- `cache_eviction_total` — counter, labelled by layer (Redis only).
- `cache_get_duration_seconds` — histogram.

The Grafana dashboard surfaces hit rate per entity. A hit rate that drops below the historical baseline triggers an investigation — often a missed invalidation, a TTL mistake, or a hot key being evicted.

### 9.2 Redis Memory Monitoring

The team tracks `redis_memory_used_bytes` against the configured `maxmemory`. The data cache instances are tuned for `maxmemory-policy = allkeys-lru` and a working set of 80% of available memory. Memory pressure above 90% triggers an investigation; sustained above 95% triggers a capacity expansion.

### 9.3 Hot Key Detection

`redis-cli --hotkeys` (with `maxmemory-policy = allkeys-lru` or `allkeys-lfu` enabled) identifies the hottest keys. The team runs this sampling weekly. A single key that accounts for a disproportionate share of traffic is a candidate for application-level memoization (avoiding the network round-trip) or for splitting the value (if it has grown large).

### 9.4 Cache Invalidation Audit

The team maintains a `cache-invalidation-log.md` document mapping each entity to the writes that should invalidate it. PR reviews check that new write paths invalidate the correct keys. The audit is also exercised through chaos engineering: the chaos tier runs "make the data slightly stale" experiments to validate that the invalidation logic actually fires.

## 10. Use Cases

### Use Case 1 — Black Friday-Scale Promotion

A multi-branch dealer-service group runs a promotion with TV advertising; the customer-portal booking page expects 50× normal load for a 4-hour window. The team pre-warms the affected garages' configs, raises the CDN TTL on the portal pages temporarily, and pre-builds the per-garage booking-slot availability into Redis with a 30-second refresh cron. Peak traffic hits 60× baseline; the database load increases only 8× (the cache absorbs the rest); the booking page p95 latency remains under 1.2 s.

### Use Case 2 — Stale-Invoice Bug Caught in Testing

A new product feature changes how invoice totals are calculated on partial-payment scenarios. The Playwright E2E test discovers that after a partial payment, the customer-portal invoice page shows the old total. The team traces the bug: the invoice cache was invalidated on full payment but not on partial payment. The fix adds the partial-payment write path to the invalidation list. The fix is verified by a regression test in the cache-invalidation test suite.

### Use Case 3 — CDN Cache-Hit Tuning

The team observes that CDN hit rate on `/api/public/parts-catalog/categories` is only 60%, when the response should be highly cacheable. Investigation reveals that the response includes a `Vary: Cookie` header (defensive default), which causes the CDN to consider every session-cookie value a distinct cache entry. The fix strips the Cookie vary for genuinely-public endpoints. Hit rate jumps to 96%.

### Use Case 4 — Hot Key Identified and Split

A weekly hot-keys run identifies that `data:garage-config:garage_enterprise_a` is responsible for 8% of all Redis GETs. The team adds in-process memoization for garage config (60-second TTL) on each Node instance. The Redis GET load on that key drops by 95% (only the first request per minute per instance hits Redis); the database load on that table is unchanged (it was already absorbed by the Redis cache); the request latency drops by 2 ms median for any operation that reads garage config.

### Use Case 5 — Cache-Warming on Deploy

A deploy ships at 16:00 KSA. The cache-warming worker runs in parallel with the rolling Node-instance rollout. The first user request after each instance comes up sees the configuration already cached; the request completes in 80 ms instead of 350 ms. The "deploy latency spike" pattern that the team had previously observed is eliminated.

## 11. Related Topics

- `00_theme_overview.md` — Operational SLA context.
- `02_observability_architecture.md` — Cache metrics integration.
- `03_database_performance_operations.md` — Database pressure the cache absorbs.
- `06_realtime_event_driven_architecture.md` — Redis pub/sub for invalidation events.
- `05_search_architecture.md` — Search-result caching.
- `_TOPIC_FULL/04_platform_architecture.md` — Tech stack and architectural context.

## 12. Sources

- *Redis Documentation 7.x* (2025).
- AWS CloudFront documentation (2025).
- *Designing Data-Intensive Applications.* Martin Kleppmann. O'Reilly, 2017.
- *Caching at Scale With Redis.* Lee Atchison (talk, AWS re:Invent 2022).
- *DataLoader.* Lee Byron, Facebook OSS (2025).
- BullMQ documentation (2025).
- Internal: `_TOPIC_FULL/04_platform_architecture.md`.

## 13. Audiences

- **Backend engineers** — primary owners.
- **SRE engineers** — operational interfaces.
- **Frontend performance engineers** — CDN strategy.
- **Platform architects** — capacity planning.
- **Enterprise prospects' technical reviewers** — performance posture.
