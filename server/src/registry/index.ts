/** The collection registry: one description per collection, from which the
 *  generic routes are generated (`routes/collections.ts`).
 *
 *    types.ts        `CollectionDef` and the `define` helper
 *    domains/*.ts    the collection descriptions, one file per business area
 *    collections.ts  `COLLECTIONS` in its fixed order, and the key/path lookups
 *    derive.ts       derivations the presenters and `augment` hooks share
 *    present.ts      presentation shared with bespoke routes
 *    redactions.ts   per-collection field redaction
 */
export type { CollectionDef, RelationSearch } from './types'
export { COLLECTIONS, collectionByKey, collectionByPath } from './collections'
export { REDACTIONS } from './redactions'
export { presentPerformanceReview } from './present'
