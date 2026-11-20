/** `structuredClone` — the one runtime global the contract's own tests use.
 *
 *  It exists in Node 17+ and in every browser that matters, but TypeScript
 *  only declares it in `lib.dom.d.ts`. This package deliberately keeps `lib` at
 *  `["ES2022"]`: the contract is imported by the Node server as well as the
 *  browser app, and widening it to DOM would let contract source reference
 *  `window` or `document` and still typecheck — then crash on the server,
 *  which is the exact failure this package's narrow lib exists to prevent.
 *
 *  So the global is declared here, for the test tree only, and only the one
 *  that is used. The test runner is Node (see `vitest.config.ts`), where
 *  `structuredClone` is present at runtime. This file is not part of the
 *  published package (`files: ["src"]`), so the declaration cannot leak into
 *  a consumer's compilation. */
declare function structuredClone<T>(value: T): T
