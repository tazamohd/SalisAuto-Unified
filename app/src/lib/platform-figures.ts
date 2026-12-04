/** The role/permission-matrix figures the public pages publish.
 *
 *  These are read from the generated RBAC matrix (`data/generated/rbac.ts`)
 *  rather than typed into the copy. The published figure had already drifted
 *  28 → 34 → 37 → 38 while the registry moved on without it, which is the
 *  drift `VERIFIED_CLAIMS.md` and `scripts/check-verified-claims.mjs` exist to
 *  stop; a derived number cannot drift at all.
 *
 *  `PERMS` and `ROLES` are the frontend copy of the matrix the server
 *  enforces — `server/tests/rbac-parity.test.ts` asserts the two are
 *  identical, and `project-control/PERMISSION_REGISTRY.json` is generated from
 *  the same source — so counting them here agrees with the registry by
 *  construction. `tests/public-pages.test.tsx` asserts the rendered figure
 *  against that registry. */
import { PERMS, ROLES } from '@/data/generated/rbac'

/** `test` is the all-access demo account, not an operational role — the same
 *  exclusion the registry check and the public-pages test both make. */
export const OPERATIONAL_ROLES: number = ROLES.filter((role) => role.id !== 'test').length

/** Every module the permission matrix gates. */
export const PERMISSION_MODULES: number = Object.keys(PERMS).length

/** The matrix as published, e.g. `14 × 39`. Latin digits on purpose: every
 *  surface that shows it renders it inside `dir="ltr"`. */
export const ROLE_MODULE_MATRIX = `${OPERATIONAL_ROLES} × ${PERMISSION_MODULES}`
