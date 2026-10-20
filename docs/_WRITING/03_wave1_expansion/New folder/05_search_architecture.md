# Search Architecture — Full-Text, Faceted, Arabic

**Document type:** Engineering practice deep dive
**Audience:** Backend engineers, search engineers, frontend engineers, product engineers, Arabic linguists
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/09_saudi_localization_and_compliance.md`

---

## Executive Summary

Search is the single most-used interaction in SalisAuto after job-card edit and customer lookup. A service advisor searches for a customer by name, phone, or plate number dozens of times per shift. A parts clerk searches for an SKU by description, OEM code, or aftermarket alternative many times per hour. A workshop manager searches for job cards by date, technician, status, and customer. A customer in the portal searches for a service by description. Every one of these search interactions must be fast (sub-100 ms perceived latency), tolerant (typo-tolerant, partial-match), bilingual (Arabic and English first-class, with French, Spanish, German, Chinese, Hindi present), and tenant-isolated (a search must never leak across garages). This document is the deep reference for how that surface is built: the trade-off between Postgres full-text search, Meilisearch, and Elasticsearch; the faceted-filter design; the fuzzy-matching strategy for customer / vehicle / parts lookup; the Arabic-search treatment of root-based stemming and diacritics; the relevance-tuning workflow; and the autocomplete implementation. It is written for an engineer who needs to extend or operate the search tier.

---

## Table of Contents

1. The Search Problem at SalisAuto
2. Engine Choice — Postgres FTS vs Meilisearch vs Elasticsearch
3. The Hybrid Architecture
4. Indexing Strategy and Data Flow
5. Faceted Filter Design
6. Fuzzy Matching for Customer / Vehicle / Parts
7. Arabic Search — Root Stemming, Diacritics, Direction
8. Relevance Tuning
9. Autocomplete and Typeahead
10. Search Operability and Observability
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. The Search Problem at SalisAuto

### 1.1 The Distinct Search Surfaces

SalisAuto has at least eight distinct search surfaces, each with different requirements:

| Surface | Primary use | Latency budget | Fuzzy | Faceted | Arabic |
|---|---|---|---|---|---|
| Customer lookup | Service advisor finds returning customer | < 100 ms | Yes | No | Yes |
| Vehicle lookup | Service advisor finds vehicle by VIN/plate | < 100 ms | Yes | No | Yes |
| Parts catalog | Parts clerk finds SKU | < 200 ms | Yes | Yes | Yes |
| Job-card list | Manager filters job cards | < 300 ms | No | Yes | Light |
| Invoice search | Cashier or accountant finds invoice | < 200 ms | No | Yes | Light |
| Audit log | Compliance reviewer finds events | < 1 s | No | Yes | No |
| Customer portal — service search | Customer finds service | < 300 ms | Yes | Yes | Yes |
| Global search | Power-user "find anything" | < 500 ms | Yes | Yes | Yes |

A single engine cannot optimally serve all eight surfaces. The hybrid strategy chooses the right tool per surface.

### 1.2 The Search Quality Standards

SalisAuto's search must:

- **Find what the user means.** A search for "ahmed" must find "Ahmed", "Ahmad", "أحمد", "احمد" (without alif-hamza), and tolerate typos like "ahmd".
- **Rank by relevance.** Exact matches first, prefix matches second, fuzzy matches third, with tenant signals (recent activity, recency, the user's branch).
- **Respect tenancy.** Tenant isolation is non-negotiable; a customer record from garage A must not appear in garage B's search results under any circumstance.
- **Respect access control.** A junior service advisor may not be permitted to see the full customer list; search must respect role-based restrictions.
- **Be fast.** Sub-100 ms for the interactive surfaces; sub-300 ms for the heavier listings.

## 2. Engine Choice — Postgres FTS vs Meilisearch vs Elasticsearch

### 2.1 The Three Candidates

| Property | Postgres FTS | Meilisearch | Elasticsearch |
|---|---|---|---|
| Operational footprint | Zero (already running PG) | Light (one container) | Heavy (cluster, JVM tuning) |
| Memory requirement | Embedded in PG | ~500 MB per million docs | ~1 GB per million docs minimum |
| Typo tolerance | Limited (trigram extension) | Built-in, excellent | Configurable |
| Arabic support | Basic (`'simple'` config; no stemming) | Good (built-in language support) | Excellent (with `analysis-icu` plugin) |
| Faceted search | Hand-rolled | Built-in | Built-in (aggregations) |
| Relevance tuning | Manual (`ts_rank`, `tsquery` ops) | Customisable via ranking rules | Highly customisable (function score, etc.) |
| Synonyms | Manual | Built-in | Built-in |
| Distributed scaling | Single-node | Single-node (Cloud has clustering) | Native cluster |
| Real-time indexing | Synchronous via triggers | Near-real-time | Near-real-time |
| Operational complexity | Low | Low | High |
| Self-hosting cost (KSA region) | Included | Modest | Significant |
| Vendor lock-in | None | Low | Low |
| Tenant isolation | Easy (WHERE clause) | Per-index filterable attributes | Per-index or document-level |
| Suitability for SalisAuto | Good for simple cases | Sweet spot for our needs | Overkill |

### 2.2 The Decision

SalisAuto uses a **hybrid Postgres FTS + Meilisearch architecture**:

- **Postgres FTS** for tightly transactional lookups where the source-of-truth must be queried directly: invoice search, audit log search, exact-VIN lookup. The query joins to many tables and the data is mutated frequently; the lag of an external index is unacceptable.
- **Meilisearch** for the user-facing search surfaces where typo tolerance, relevance, and faceting matter: customer search, parts catalog, customer-portal service search, global search.

The decision against Elasticsearch is operational: SalisAuto's team is four engineers. Elasticsearch's operational overhead (cluster sizing, JVM tuning, version upgrade planning, shard management) is real and the benefits Elasticsearch provides above Meilisearch are not benefits SalisAuto needs at current scale. The reassessment trigger would be either (a) a tenant whose catalog exceeds 5 million documents (where Meilisearch's single-node performance starts to degrade), or (b) a search analytics requirement that needs Elasticsearch's aggregation depth.

### 2.3 The Self-Hosted vs Cloud Meilisearch Decision

Meilisearch Cloud is convenient but routes data through a non-KSA region (currently). For PDPL data-residency reasons, SalisAuto self-hosts Meilisearch in the same AWS Riyadh region as the application, with the same backup and operational practices.

## 3. The Hybrid Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                     React Frontend                              │
└────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌────────────────────────────────────────────────────────────────┐
│                Express API — Search Routes                      │
│                                                                 │
│   /api/search/customers   ──┐                                   │
│   /api/search/parts       ──┤                                   │
│   /api/search/portal      ──┼──→ Meilisearch                    │
│   /api/search/global      ──┘                                   │
│                                                                 │
│   /api/search/invoices    ──┐                                   │
│   /api/search/audit       ──┼──→ Postgres FTS                   │
│   /api/lookup/vin         ──┘                                   │
└────────────────────────────────────────────────────────────────┘
                                          │              │
                                          ▼              ▼
                              ┌─────────────────┐  ┌────────────┐
                              │  Meilisearch    │  │ PostgreSQL │
                              │  (Riyadh AWS)   │  │            │
                              │                 │  │            │
                              │  Indexes:       │  │  pg_trgm    │
                              │  - customers    │  │  tsvector   │
                              │  - parts        │  │  GIN idx    │
                              │  - services     │  │            │
                              │  - global       │  │            │
                              └─────────────────┘  └────────────┘
                                          ▲              ▲
                                          │              │
                              ┌─────────────────┐        │
                              │ Indexing worker │────────┘
                              │ (BullMQ)        │
                              │                 │
                              │ Listens to      │
                              │ DB change       │
                              │ events,         │
                              │ updates         │
                              │ Meilisearch     │
                              └─────────────────┘
```

The indexing worker bridges the source-of-truth (Postgres) to the search index (Meilisearch). It listens to write events emitted by the application (via Redis pub/sub) and updates Meilisearch's indexes accordingly.

## 4. Indexing Strategy and Data Flow

### 4.1 What Gets Indexed Where

| Entity | Postgres FTS | Meilisearch | Notes |
|---|---|---|---|
| `customers` | Yes (`tsvector` on name + phone + email + plate) | Yes (separate index with rich attributes) | Both — FTS for transactional, Meili for UX |
| `vehicles` | Yes | Indirect (via customer doc) | Vehicles indexed as customer sub-docs in Meili |
| `parts` | Light (basic name match) | Yes | Meili is primary |
| `job_cards` | Yes (filterable by status, dates) | No | Faceted filter, not really "search" |
| `invoices` | Yes | No | Transactional |
| `audit_logs` | Yes (BRIN + GIN) | No | Forensic, not user-facing |
| `services` (catalog) | No | Yes | Customer-portal only |

### 4.2 Indexing Approach — Event-Driven

Every write to an indexed table emits an event:

```typescript
// server/storage/customers.ts (excerpt)
export async function upsertCustomer(garageId: string, customer: CustomerInput): Promise<Customer> {
  const result = await db.insert(customers).values({ ...customer, garageId }).onConflictDoUpdate(...).returning();
  await indexingQueue.add('reindex-customer', {
    garageId,
    customerId: result[0].id,
    operation: 'upsert',
  });
  return result[0];
}

export async function deleteCustomer(garageId: string, customerId: string): Promise<void> {
  await db.update(customers).set({ deletedAt: new Date() })
    .where(and(eq(customers.garageId, garageId), eq(customers.id, customerId)));
  await indexingQueue.add('reindex-customer', {
    garageId,
    customerId,
    operation: 'delete',
  });
}
```

The indexing worker dequeues these and updates Meilisearch:

```typescript
// server/queue/workers/indexer.ts (excerpt)
indexingQueue.process('reindex-customer', async (job) => {
  const { garageId, customerId, operation } = job.data;

  if (operation === 'delete') {
    await meiliSearch.index('customers').deleteDocument(customerId);
    return;
  }

  const customer = await db.query.customers.findFirst({
    where: and(eq(customers.garageId, garageId), eq(customers.id, customerId)),
    with: { vehicles: true, recentJobCards: { limit: 3 } },
  });

  if (!customer) return;

  const doc = buildCustomerSearchDoc(customer);
  await meiliSearch.index('customers').addDocuments([doc]);
});
```

### 4.3 Indexing Latency

The end-to-end indexing latency (DB write → Meilisearch queryable) is targeted at:

- **P50: < 1 second**
- **P95: < 5 seconds**
- **P99: < 30 seconds** (allowing for occasional Meili indexing batches)

This is a customer-visible SLO: a service advisor who adds a customer expects to be able to search for them immediately. The < 1 second median holds in practice through tuning the BullMQ worker concurrency and the Meili indexing batch size.

### 4.4 Reindexing — The Full Rebuild

Periodically (and after schema changes that affect search attributes), a full reindex rebuilds the Meilisearch indexes from scratch. The procedure:

1. Create a new Meilisearch index with the version suffix (`customers_v3`).
2. Stream all rows from Postgres into the new index, batched (5,000 docs per batch).
3. Verify document count matches Postgres row count.
4. Atomically swap the index alias (`customers` → `customers_v3`).
5. Drop the previous index.

The atomic alias swap means no search downtime during a reindex. The full reindex of the 4 million customer documents takes approximately 35 minutes.

### 4.5 The "Search Document" Shape

A customer document in Meilisearch is denormalised:

```json
{
  "id": "cust_abc123",
  "garage_id": "garage_07b3",
  "name": "Ahmed Al-Saud",
  "name_ar": "أحمد آل سعود",
  "name_normalized": "ahmed alsaud",
  "name_ar_normalized": "احمد ال سعود",
  "phone": "+966501234567",
  "phone_digits": "966501234567",
  "email": "ahmed@example.com",
  "national_id_hash": "sha256...",
  "vehicles": [
    { "vin": "1HGCM82633A123456", "plate": "ABC 1234", "make": "Toyota", "model": "Camry", "year": 2022 },
    { "vin": "1HGCM82633A123457", "plate": "XYZ 9876", "make": "Honda", "model": "Civic", "year": 2020 }
  ],
  "plate_numbers_searchable": "ABC 1234 ABC1234 XYZ 9876 XYZ9876",
  "tags": ["VIP", "Fleet"],
  "branch_id": "branch_001",
  "last_visit_at": 1716580800000,
  "total_revenue_sar": 28450.00,
  "visit_count": 17
}
```

The denormalisation is deliberate: search docs are not the source of truth, so denormalisation does not compromise data integrity, and it eliminates the join cost at query time.

## 5. Faceted Filter Design

### 5.1 The Facet Surface

A search-with-filters page like "find job cards" typically offers facets across:

- Status (Estimate, Approved, In Progress, QC, Ready, Delivered, Cancelled)
- Date range (today, this week, this month, this quarter, custom)
- Branch (all branches the user can see)
- Assigned technician
- Customer tag (VIP, Fleet, Insurance, etc.)
- Vehicle make
- Service type (Maintenance, Repair, Inspection, Tyre, etc.)

Each facet shows the count of matching results, updating as the user applies filters.

### 5.2 Meilisearch Filterable Attributes

For Meilisearch-backed indexes, the facetable attributes are declared per index:

```javascript
await meiliSearch.index('customers').updateFilterableAttributes([
  'garage_id',
  'branch_id',
  'tags',
  'vehicles.make',
  'last_visit_at',
  'visit_count',
]);
```

The query then includes filters:

```javascript
const results = await meiliSearch.index('customers').search('ahmed', {
  filter: 'garage_id = "garage_07b3" AND tags = "VIP"',
  facets: ['tags', 'vehicles.make', 'branch_id'],
  limit: 50,
});
```

Meilisearch returns `facetDistribution` alongside the hits — the count of results per facet value, exactly what the UI needs to render the filter sidebar.

### 5.3 Postgres FTS With Facets

For Postgres-FTS-backed surfaces (job-card list, invoice list), facets are computed via SQL aggregations:

```sql
-- Search hits
SELECT id, customer_id, status, total_amount, created_at
FROM job_cards
WHERE garage_id = $1
  AND ($2::text IS NULL OR status = $2)
  AND ($3::date IS NULL OR created_at::date >= $3)
  AND ($4::uuid IS NULL OR branch_id = $4)
  AND search_vector @@ to_tsquery('simple', $5)
ORDER BY created_at DESC
LIMIT 50;

-- Facet: status counts
SELECT status, COUNT(*) AS count
FROM job_cards
WHERE garage_id = $1
  AND ($3::date IS NULL OR created_at::date >= $3)
  AND ($4::uuid IS NULL OR branch_id = $4)
  AND search_vector @@ to_tsquery('simple', $5)
GROUP BY status;
```

The pattern: each facet's aggregation excludes its own filter (so the user sees counts for all status values, even those they haven't selected) but includes all other facets' filters. The team factors this into a query builder.

### 5.4 Facet Performance

Facet aggregations on multi-million-row tables can be expensive. The optimisations:

- Composite indexes on `(garage_id, facet_column, created_at)`.
- Materialised views for very large per-facet aggregations (e.g., "job-card status counts per garage per day"), refreshed every minute.
- For very high-cardinality facets (e.g., "all customers"), the facet is dropped from the UI in favour of an autocomplete.

## 6. Fuzzy Matching for Customer / Vehicle / Parts

### 6.1 Why Fuzzy Matters

A service advisor types fast and makes typos. A customer name is in Arabic and they type the English transliteration with the wrong vowel. A plate number is typed with or without spaces. A parts SKU is typed with a hyphen omitted. Exact-match search fails on every one of these; the user gives up and creates a duplicate customer record. Fuzzy matching prevents the duplicate.

### 6.2 Meilisearch's Typo Tolerance

Meilisearch has built-in typo tolerance with configurable thresholds:

```javascript
await meiliSearch.index('customers').updateTypoTolerance({
  enabled: true,
  minWordSizeForTypos: {
    oneTypo: 4,    // words ≥ 4 chars allow 1 typo
    twoTypos: 8,   // words ≥ 8 chars allow 2 typos
  },
  disableOnAttributes: ['phone', 'plate_numbers_searchable'],
  disableOnWords: [],
});
```

The `disableOnAttributes` list excludes fields where typos would be incorrect (a phone number with a "typo" is a different person; a plate number with a typo is a different vehicle).

### 6.3 Trigram Search on Postgres

Where Postgres FTS is used and typo tolerance is needed, the `pg_trgm` extension provides trigram-similarity search:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX idx_customers_name_trgm
ON customers
USING GIN (name gin_trgm_ops);

-- Query with similarity threshold
SELECT id, name, similarity(name, $2) AS sim
FROM customers
WHERE garage_id = $1
  AND name % $2  -- pg_trgm "similar to" operator
ORDER BY sim DESC
LIMIT 20;
```

The trigram approach works well for typos in Latin-script names and SKU codes.

### 6.4 Phonetic Matching — Soundex and Metaphone

For names where transliteration is ambiguous ("Mohammed" vs "Muhamad" vs "Mahmoud"), phonetic matching catches what trigram cannot. Postgres's `fuzzystrmatch` extension provides Soundex and Double Metaphone:

```sql
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;

-- Find customers whose name sounds like the input
SELECT id, name
FROM customers
WHERE garage_id = $1
  AND dmetaphone(name) = dmetaphone($2);
```

The team uses Double Metaphone for the customer-search fallback when the primary fuzzy match returns no results.

### 6.5 Plate Number — Normalised Form

Saudi plate numbers come in many surface forms ("ABC 1234", "ABC-1234", "ABC1234", "ا ب ج 1234"). The team stores both the original and a normalised form:

```typescript
function normalisePlate(plate: string): string {
  return plate
    .toUpperCase()
    .replace(/[^A-Z0-9ء-ي]/g, '')  // strip non-alphanumeric
    .replace(/[ء-ي]/g, transliterateArabicLetter);  // transliterate to Latin
}
```

Search queries normalise the input the same way and match against the normalised column.

## 7. Arabic Search — Root Stemming, Diacritics, Direction

### 7.1 The Arabic Search Challenge

Arabic is morphologically rich. A single verb root like "ك ت ب" (k-t-b, "to write") generates dozens of inflected forms: كاتب (writer), مكتوب (written), كتاب (book), مكتبة (library), كَتَبَ (he wrote), يَكتُب (he writes), and many more. A user searching for "writer" might type any of these and expect to find the others.

Beyond morphology, Arabic search must handle:

- **Diacritics (tashkeel).** Marks like fatha, damma, kasra, sukun appear in formal Arabic but are usually omitted in everyday text. Search must match with or without diacritics.
- **Hamza variants.** أ, إ, آ, ء are all variants of the hamza. Users routinely type the unhamzed form ا.
- **Ta marbuta vs ha.** ة and ه are visually similar; mistakes are common.
- **Alef variants.** ا, أ, إ, آ are different letters that users frequently treat as interchangeable.
- **Direction (RTL).** Arabic is right-to-left. The frontend must handle this; the search engine generally need not (it operates on Unicode codepoints).

### 7.2 Meilisearch Arabic Support

Meilisearch supports Arabic out of the box with reasonable defaults. The team configures:

```javascript
await meiliSearch.index('customers').updateSettings({
  searchableAttributes: ['name', 'name_ar', 'phone', 'email', 'plate_numbers_searchable'],
  // Normalize Arabic text — strip diacritics and unify hamza variants
  // (Done at indexing time via the buildSearchDoc function)
});
```

### 7.3 The Pre-Processing Pipeline

At indexing time, every Arabic-language field is normalised before insertion into Meilisearch:

```typescript
function normaliseArabic(input: string): string {
  return input
    // Strip tatweel
    .replace(/ـ/g, '')
    // Strip all diacritics
    .replace(/[ً-ٰٟ]/g, '')
    // Normalise hamza variants
    .replace(/[أإآ]/g, 'ا')  // أ إ آ → ا
    // Normalise ta marbuta to ha
    .replace(/ة/g, 'ه')  // ة → ه
    // Normalise alef maksura to ya
    .replace(/ى/g, 'ي')  // ى → ي
    // Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim();
}
```

The original text is preserved in a separate field for display; the normalised text drives search. The same normalisation is applied to the search query before issuing it to Meilisearch.

### 7.4 Root-Based Stemming

For more sophisticated Arabic search, the team uses the SnowballArabic stemmer (via a small Node binding) to reduce inflected forms to their roots. The stemmed text is indexed in a separate field:

```typescript
const arabicStemmer = require('snowball-arabic');

function stemArabic(input: string): string {
  return input.split(/\s+/).map(w => arabicStemmer.stem(w)).join(' ');
}
```

The customer document then includes:

```json
{
  "name_ar": "أحمد آل سعود",
  "name_ar_normalized": "احمد ال سعود",
  "name_ar_stemmed": "احمد ال سعود"
}
```

For very short names (most Arabic given names), stemming is a no-op; for longer descriptive fields (parts descriptions, service descriptions, customer-portal service-search), stemming improves recall significantly.

### 7.5 The Bilingual Search Query

A search query may be in Arabic, English, or mixed. The team's search handler runs the query against both the Arabic-normalised and the English-normalised fields, weighting English matches slightly higher if the query is detected as English (Latin script majority) and Arabic matches if Arabic script majority:

```typescript
async function searchCustomers(garageId: string, query: string) {
  const isArabicQuery = detectScript(query) === 'arabic';
  const normalisedAr = normaliseArabic(query);
  const normalisedEn = query.toLowerCase().trim();

  return meiliSearch.index('customers').search(query, {
    filter: `garage_id = "${garageId}"`,
    attributesToSearchOn: isArabicQuery
      ? ['name_ar_normalized', 'name_ar_stemmed', 'name']
      : ['name', 'name_normalized', 'phone', 'email', 'plate_numbers_searchable'],
    limit: 20,
  });
}
```

### 7.6 The Audit — What Worked and What Didn't

Through 2025, the team ran a "search quality audit" — a sample of 200 real user queries with the expected result curated by a bilingual subject-matter expert. The accuracy metrics (was the correct customer in the top 5 results?) improved from 78% (pre-normalisation, pre-stemming) to 94% (post-normalisation, post-stemming, post-fuzzy). The remaining 6% are typically edge cases (nicknames not stored on the customer record, transliterations the team hasn't anticipated, queries that should clearly fail because the customer doesn't exist).

## 8. Relevance Tuning

### 8.1 The Default Ranking

Meilisearch's default ranking applies a set of rules in order:

```
1. words           — match more search terms first
2. typo            — fewer typos first
3. proximity       — terms closer in the doc first
4. attribute       — terms in higher-priority attributes first
5. sort            — declared sort rules
6. exactness       — exact-match terms first
```

The team customises slightly for the customer search:

```javascript
await meiliSearch.index('customers').updateRankingRules([
  'words',
  'typo',
  'attribute',
  'proximity',
  'exactness',
  'last_visit_at:desc',   // Recently-visited customers rank higher
  'visit_count:desc',     // Frequent customers rank higher
]);
```

The two custom rules (recency and frequency) capture the intuition that the customer a service advisor is searching for is more likely to be a recently-active, frequently-visited customer than a customer from three years ago.

### 8.2 Boosting High-Signal Attributes

The team boosts matches in high-signal attributes:

```javascript
await meiliSearch.index('customers').updateSearchableAttributes([
  'name',              // highest priority
  'phone',
  'plate_numbers_searchable',
  'name_ar_normalized',
  'email',             // lower priority
  'vehicles.vin',
  'vehicles.make',     // lowest priority
]);
```

Order matters — the order of `searchableAttributes` determines the `attribute` ranking rule's weight.

### 8.3 Synonyms

Meilisearch's synonym feature is invaluable for the parts catalog:

```javascript
await meiliSearch.index('parts').updateSynonyms({
  'oil filter': ['filtre huile', 'فلتر زيت', 'oil-filter', 'oilfilter'],
  'brake pad': ['brake-pad', 'brakepad', 'bremsbelag', 'فرامل', 'كحاكات'],
  'spark plug': ['spark-plug', 'بوجيه', 'بوجي'],
  // ... thousands more
});
```

The team maintains a synonym dictionary as part of the parts catalog data. New synonyms are added when parts clerks report search failures.

### 8.4 The Relevance Tuning Workflow

The team treats relevance as a product. The workflow:

1. **Capture failed searches.** A search that returns zero results, or where the user clicks past the first page, is logged.
2. **Weekly review.** The product engineer reviews the failed-search log.
3. **Diagnose.** Why did the search fail? Missing synonym? Missing fuzzy tolerance? Bad ranking?
4. **Iterate.** Add the synonym, adjust the ranking rule, update the searchable attributes.
5. **Measure.** The "search success rate" (queries leading to a click on a result) is tracked over time.

## 9. Autocomplete and Typeahead

### 9.1 The Typeahead Experience

When a user types in the customer-search box, results appear after every keystroke (debounced 150 ms). The latency budget for this is tight — the user perceives anything over 100 ms as sluggish.

### 9.2 Implementation

The frontend debounces input and issues a search request:

```typescript
const useCustomerAutocomplete = (query: string) => {
  const debouncedQuery = useDebouncedValue(query, 150);

  return useQuery({
    queryKey: ['/api/search/customers', { q: debouncedQuery, limit: 8 }],
    enabled: debouncedQuery.length >= 2,
    staleTime: 30_000,
  });
};
```

The backend serves the request from Meilisearch directly — the index is already optimised for sub-50 ms response on this size of query.

### 9.3 Prefix Search

For very short queries (one or two characters), the team falls back to prefix search for performance. Meilisearch's `placeholderSearch` feature serves this well.

### 9.4 Caching Recent Queries

Within a session, the user often re-types the same partial query. The frontend caches recent autocomplete responses for 30 seconds.

## 10. Search Operability and Observability

### 10.1 Search Metrics

The search tier emits:

- `search_queries_total` — counter, labelled by index, locale.
- `search_query_duration_seconds` — histogram, labelled by index.
- `search_results_count` — histogram (how many results per query).
- `search_zero_results_total` — counter (key signal for relevance issues).
- `search_click_through_total` — counter (which result was clicked).

### 10.2 The Search Quality Dashboard

A Grafana dashboard surfaces:

- Queries per second per index.
- p95 latency per index.
- Zero-result rate per index (alert threshold: > 5%).
- Click-through rate (the fraction of searches followed by a click on a result).
- Mean reciprocal rank of clicked results (lower is better — measures whether users find what they want quickly).

### 10.3 Indexing Lag Monitoring

The end-to-end indexing-lag metric (DB write → Meili queryable) is tracked. A canary tenant has a synthetic write-then-search every 60 seconds; the round-trip is the indexing-lag SLI.

### 10.4 Backup and Recovery

Meilisearch's snapshot feature runs nightly, with snapshots uploaded to S3 (encrypted at rest, KSA region). The full reindex from Postgres is the disaster-recovery path (45 minutes for the customer index, 90 minutes for the parts catalog). The team runs an annual recovery drill.

## 11. Use Cases

### Use Case 1 — Service Advisor Finds Returning Customer

A returning customer walks in. The service advisor types "ahmed alsaud" in the search box. Meilisearch returns five matches in 35 ms. The advisor sees the correct customer (Ahmed Al-Saud, plate ABC 1234, last visit 4 months ago) ranked first. One click and the customer is selected. No duplicate created.

### Use Case 2 — Plate-Number Lookup

A customer arrives without an appointment. The service advisor sees the plate "س ح ج 4567" on the windshield. The advisor types into search "س ح ج 4567" or "schj 4567" — the normalisation pipeline handles both. The customer is found.

### Use Case 3 — Parts Clerk Searches for an Aftermarket

The parts clerk searches "oil flter toyota camry 2022" (note the typo "flter"). Meilisearch's typo tolerance handles the typo; the synonym mapping handles "oil filter"; the make/model filters apply. The clerk sees the matching OEM and aftermarket alternatives ranked by price and stock availability.

### Use Case 4 — Customer Portal Service Search

A customer in the portal types "تغيير زيت" (oil change). The Arabic normalisation produces "تغيير زيت" (already normalised); the Arabic stemming reduces the inflected forms. The matching service entries (oil change, oil change with filter, oil change premium) appear in 60 ms. The customer books.

### Use Case 5 — Power-User Global Search

A workshop manager types "civic 2020" into the global search bar. The result panel shows: 12 customers who have a 2020 Honda Civic, 47 job cards across all status for 2020 Civics, 23 parts compatible with the Civic 2020, and 8 service templates for the Civic 2020. The manager clicks into the parts section and proceeds.

## 12. Related Topics

- `00_theme_overview.md` — Operational SLA context.
- `02_observability_architecture.md` — Search metrics integration.
- `03_database_performance_operations.md` — Postgres FTS performance.
- `04_caching_strategy.md` — Search-result caching at the edge.
- `06_realtime_event_driven_architecture.md` — Indexing event pipeline.
- `_TOPIC_FULL/09_saudi_localization_and_compliance.md` — Arabic localisation context.

## 13. Sources

- Meilisearch documentation (2024–2025).
- *Search Engines: Information Retrieval in Practice.* Croft, Metzler, Strohman. Pearson, 2015.
- *Introduction to Information Retrieval.* Manning, Raghavan, Schütze. Cambridge, 2008.
- *Arabic Language Processing.* Habash, Nizar. Morgan & Claypool, 2010.
- pg_trgm and fuzzystrmatch PostgreSQL extensions (2025).
- snowball-arabic stemmer (npm) (2025).
- Internal: `_TOPIC_FULL/04_platform_architecture.md`.

## 14. Audiences

- **Backend engineers** — primary owners.
- **Frontend engineers** — autocomplete UX.
- **Product engineers** — search relevance tuning.
- **Arabic linguists and localisation engineers** — normalisation and stemming.
- **SRE engineers** — operational interfaces.
- **Customer-success engineers** — debugging customer-reported search issues.
