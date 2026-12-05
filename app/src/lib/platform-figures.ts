import { OPERATIONAL_ROLES, PERMISSION_MODULES } from '@/data/generated/platform-figures'

/** The role and permission-module figures the public pages publish.
 *
 *  These were typed into each page and drifted 28 → 34 → 37 → 38 behind the
 *  permission registry before `check-verified-claims` caught it, so they are
 *  derived rather than written.
 *
 *  They come from a generated module holding just the two scalars rather than
 *  from `generated/rbac`, so the public marketing pages do not depend on the
 *  whole 67 kB permission matrix to render two numbers. That is decoupling,
 *  not a bundle saving: `generated/rbac` is already in the entry chunk by way
 *  of `SessionProvider` → `data/rbac`, so measured against the same build this
 *  costs and saves nothing (307.7 kB either way). It means these pages stop
 *  relying on that being true. */
export { OPERATIONAL_ROLES, PERMISSION_MODULES }

/** `roles × modules`, as the proof HUD and command deck publish it.
 *  `dir="ltr"` at the call site: the figure is LTR inside Arabic copy. */
export const ROLE_MODULE_MATRIX = `${OPERATIONAL_ROLES} × ${PERMISSION_MODULES}`
