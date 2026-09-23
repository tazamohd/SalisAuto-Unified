/** The Vite env object, isolated as a module so the repository seam's one
 *  import-time read of it can be substituted in a test.
 *
 *  `vi.stubEnv` cannot reach an import-time read in this setup — vitest fixes
 *  `import.meta.env` before any test code runs — which is how the seam's test
 *  once stubbed a variable the runtime never read (`VITE_API_BASE_URL`) and
 *  still passed for months: it never reached the module either. Substituting
 *  this module (`vi.doMock('./env', …)`) is the sanctioned pattern;
 *  `tests/finance-transport.test.ts` made the same discovery.
 *
 *  Read through a widened `import.meta` so this also imports cleanly outside
 *  Vite: the server's contract tests drive `createHttpRepository` in Node,
 *  and a bare `import.meta.env` would not type-check there. */
export const viteEnv: Record<string, string | undefined> | undefined = (
  import.meta as ImportMeta & { env?: Record<string, string | undefined> }
).env
