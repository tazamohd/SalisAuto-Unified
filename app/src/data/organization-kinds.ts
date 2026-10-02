/** The kinds of business a tenant can register as, for the entry chunk.
 *
 *  The contract is the source of truth (`ORGANIZATION_KINDS` and
 *  `ORGANIZATION_KIND_META` in `packages/contract/src/entities/organization.ts`),
 *  but importing a value from `@contract` drags every zod schema in the
 *  package into whichever chunk does it — a schema is a top-level call the
 *  bundler cannot prove pure, so nothing is shaken. The session provider and
 *  the RBAC engine sit in the entry chunk, which has a 300 kB budget
 *  (`check-bundle`), and the first import of the contract there put it 55 kB
 *  over. So the five ids and their landing screens are repeated here, with
 *  only the *type* taken from the contract (erased at build), and
 *  `tests/test-account.test.tsx` pins this copy to the contract's so the two
 *  cannot drift. Lazy screens are free to import the contract directly. */
import type { OrganizationKind } from '@contract'

export type { OrganizationKind }

export const ORGANIZATION_KINDS: readonly OrganizationKind[] = [
  'garage',
  'fleet',
  'insurer',
  'parts_store',
  'supplier',
]

/** Where a kind's owner lands after registering — `ORGANIZATION_KIND_META[kind].home`. */
export const ORGANIZATION_KIND_HOME: Readonly<Record<OrganizationKind, string>> = {
  garage: '/dashboard',
  fleet: '/fleet-management',
  insurer: '/insurance-claims',
  parts_store: '/spare-parts',
  supplier: '/supplier-portal',
}

export function isOrganizationKind(value: unknown): value is OrganizationKind {
  return typeof value === 'string' && (ORGANIZATION_KINDS as readonly string[]).includes(value)
}
