/** The seam between screens and their data.
 *
 *  Screens never import the mock tables directly — they go through a
 *  `Repository`. Swapping the fixtures for the REST API in `API_ENDPOINTS.md`
 *  is then a matter of setting `VITE_API_URL`, and no screen has to move. That
 *  is the whole point of this file: the shape below is the contract, and both
 *  implementations satisfy it.
 *
 *  Money crossing this boundary is already formatted by the server. A row also
 *  carries the underlying halalas (`totalHalalas`, `amountHalalas`, …) for the
 *  rare case a screen needs to compare two amounts — but a total a screen
 *  computes is a display convenience, never a value the server will accept
 *  back.
 */

/* The implementation lives in `./repository/`, split along the seams this file
 * always had, and this module is the one public path to it: every screen, hook
 * and test imports `@/data/repository`, and `scripts/build-registry.mjs` credits
 * a screen as data-backed by that import. Dependency direction inside the
 * directory is one-way — types → rows-blk013 → rows → endpoints → mock/http →
 * apis → active → apis-blk013 — so there is no import cycle and the token
 * provider in `http.ts` exists once.
 *
 * `http.ts` is re-exported by name because it also exports `request`, the
 * shared fetch primitive, and `buildUrl`, for the sibling `apis-*` files only;
 * both were private to this module before the split and stay out of the public
 * surface. */
export * from './repository/types'
export * from './repository/rows-blk013'
export * from './repository/rows'
export * from './repository/endpoints'
export * from './repository/mock'
export { setAccessTokenProvider, getAccessToken, createHttpRepository } from './repository/http'
export * from './repository/apis-core'
export * from './repository/apis-lifecycle'
export * from './repository/active'
export * from './repository/apis-blk013'
