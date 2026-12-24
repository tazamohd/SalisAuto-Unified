# Object storage and the local document volume — open questions

Register row: **G-28**. Written by the external-dependency audit, 2026-11-18.
Third-party infrastructure dependency. No licence is required to store objects; the
obligations are the bucket's own controls, the KSA cloud-computing framework if the
bucket is outside the Kingdom, and PDPL for what the objects contain.

## Status: two stores, both real, neither configured for a provider

### Media — S3-compatible, adapter built, local by default

| What | File:line | Behaviour |
|---|---|---|
| S3 client | `server/src/storage/media.ts:192-195` | region, optional endpoint, path-style, scoped credentials |
| Key layout | `server/src/storage/media.ts:201-202` | `<S3_KEY_PREFIX><orgId>/<ulid>.<ext>` — the org id is the tenant prefix |
| Put | `server/src/storage/media.ts:219-227` | `PutObjectCommand`, optional server-side encryption |
| Get / delete | `server/src/storage/media.ts:239`, `:251` | the key must belong to the caller's organization |
| Presigned URL | `server/src/storage/media.ts:259-266` | `GET /inspection-media/:id/url`, TTL `S3_SIGNED_URL_TTL_SECONDS` (default 300) |
| Refusal | `server/src/storage/media.ts:288` | `STORAGE_DRIVER=s3` with a credential missing refuses with 503 and **never writes to local disk** |

The allow-list is enforced by the route *and* by the store: JPEG, PNG and WebP photos
up to 15 MB; MP4, QuickTime and WebM videos up to 150 MB. Every read, delete and
signed URL checks the key's tenant prefix before the store is contacted.

### Documents — local disk only, and it stays that way by decision

`server/src/storage/documents.ts` stores uploaded documents and the brand images a
printed invoice, estimate or job card inlines: PDF, PNG, JPEG and WebP up to 10 MB, the
type proved from the file's own signature and required to agree with the declared type.
There is **no object-storage driver for documents** — `GO_LIVE_RUNBOOK.md` lists this
as a persistent volume under decision **[D] OA-22**. Files are written mode 0600 on
POSIX, and `GET /documents/:id/file` requires `admin:v` and resolves the row under
row-level security, so another tenant's document is a 404.

Two gaps are recorded honestly in `docs/17_API_INTEGRATION/PROVIDERS.md` §5.3 and
repeated here because they are still open:

- **Encryption at rest for documents is not in code.** The volume's own encryption is
  the operator's arrangement; this module neither does nor checks it. The backup
  archive that carries the files *is* encrypted (`BACKUP_ENCRYPTION_KEY`).
- **Deletion and retention do not reach stored files.** `DELETE /documents/:id` is a
  soft delete: the row stops being served and the file is left where it is. The
  retention engine and data-subject erasure act on database columns. A document
  carrying personal data is therefore **not** covered by a `DATA_CLASSES` policy. This
  is a live PDPL question under G-07, not a behaviour this module implements.
- **One stored file is reached: the delivery signature** (since 2026-12-23,
  migration 0195). The `delivery_signature` class stops serving the image at once and
  `server/src/retention/erased-files.ts` deletes it from the media store after the
  commit; a store that is down leaves it queued for the nightly retention job.
  Inspection photos and videos and the other media are still not covered. **On a
  bucket with versioning on (question 3 below) the delete leaves the older version in
  place**, so the bucket needs a lifecycle rule that expires noncurrent versions, and
  backups keep the file until they age out.

### Credentials, by name only

`STORAGE_DRIVER`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE`, `S3_KEY_PREFIX`,
`S3_SERVER_SIDE_ENCRYPTION`, `S3_SIGNED_URL_TTL_SECONDS`, `MEDIA_STORAGE_DIR`,
`DOCUMENT_STORAGE_DIR`.

## KSA authorization, residency and PDPL questions

1. **Which bucket, in which region?** Inspection photos and delivery signatures are
   personal data, and the bucket region decides their residency. Our code asserts no
   region. The catalogue's Tier F #26 lists the in-Kingdom options — AWS Middle East,
   Google Cloud Dammam, Oracle Jeddah/Riyadh, Alibaba Riyadh, STC Cloud, SITE — and
   the KSA cloud-computing regulatory framework and the CST cloud framework make
   in-Kingdom hosting the defensible choice for government and enterprise tenants.
   **This is an owner decision with a sales consequence, not a technical detail.**
2. **If the bucket is outside the KSA**, the transfer basis must be recorded under
   G-07 and in the public privacy policy. `VERIFIED_CLAIMS.md` §7 keeps the
   data-residency claim **Open** for exactly this reason — do not publish a residency
   claim before the bucket exists and its region is known.
3. **Bucket controls.** Private bucket, public access blocked, versioning on, default
   encryption on; credentials limited to `s3:PutObject`, `s3:GetObject` and
   `s3:DeleteObject` on `arn:…:<bucket>/<prefix>*`; a CORS rule for the app origin
   if browsers fetch signed URLs directly.
4. **Should documents move to object storage?** The volume model works and is a
   recorded decision, but it leaves encryption-at-rest and erasure both outside the
   application. If the owner wants the PDPL answer to be "the platform handles it",
   documents need an object-store driver and an erasure path that reaches bytes.
5. **Which object store?** Any S3-compatible store works (AWS S3, MinIO, Cloudflare R2,
   Wasabi). The code says so; the owner picks.

## Owner actions, in order

1. Create the bucket with the controls above, in the chosen region.
2. Create the scoped credentials; put them in the deployment's secret store.
3. Copy any existing `MEDIA_STORAGE_DIR` files to
   `<prefix><orgId>/…` **with the same file names** — the stored keys do not change —
   then set `STORAGE_DRIVER=s3` and restart.
4. Confirm `s3` in `GET /diagnostics/integrations`, and read one presigned URL to
   confirm the browser path works.
5. For documents: record the decision under [D] OA-22 — keep the encrypted volume, or
   build an object-store driver — and record the erasure gap under G-07 either way.

## Does the MVP need it?

**Media: yes, and the local driver is a reasonable MVP answer.** The local driver
works, is exercised, and refuses cleanly. Object storage is a production-hardening
step (backup, durability, encryption, scale), not an MVP blocker.

**Documents: yes, and the local volume is also sufficient for the MVP** — the open
items are encryption-at-rest assurance and byte-level erasure, both of which are
already recorded as decisions rather than gaps in the code.
