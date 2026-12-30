/** `rbacModule` lists the modules a tenant may override, per role
 *  (`rbac_matrix`) or per person (`user_access_grants`). It is written by hand
 *  beside `PERMS`, and it once fell three modules behind: overrides on them
 *  were refused as "Unknown module" with nothing saying whether that was
 *  meant. So every module `PERMS` enforces must be in exactly one of the two
 *  lists: overridable, or excluded with a reason. */
import { describe, expect, it } from 'vitest'
import {
  MODULE_IDS,
  PERMS,
  RBAC_MODULES_NOT_OVERRIDABLE,
  rbacMatrixCreate,
  rbacModule,
  userAccessGrantCreate,
} from '../src/index'

const overridable: readonly string[] = rbacModule.options
const excluded = Object.keys(RBAC_MODULES_NOT_OVERRIDABLE)

describe('rbacModule covers the permission matrix', () => {
  it.each(Object.keys(PERMS))('%s is either overridable or explicitly excluded, never both', (module) => {
    expect(
      Number(overridable.includes(module)) + Number(excluded.includes(module)),
      `"${module}" must be in exactly one of rbacModule and RBAC_MODULES_NOT_OVERRIDABLE`,
    ).toBe(1)
  })

  it('names no module the matrix does not enforce', () => {
    const known: readonly string[] = MODULE_IDS
    expect([...overridable, ...excluded].filter((module) => !known.includes(module))).toEqual([])
  })

  it('gives a reason for every exclusion', () => {
    for (const [module, reason] of Object.entries(RBAC_MODULES_NOT_OVERRIDABLE)) {
      expect(reason?.trim(), `no reason given for excluding "${module}"`).toBeTruthy()
    }
  })

  /* A new exclusion is a decision, so it has to be made here as well. */
  it('excludes impersonation and nothing else', () => {
    expect(excluded).toEqual(['impersonation'])
  })

  it.each(['receiving', 'signonbehalf'])('accepts a role cell and a personal grant on %s', (module) => {
    expect(rbacMatrixCreate.safeParse({ module, role: 'manager', actions: 'v' }).success).toBe(true)
    expect(userAccessGrantCreate.safeParse({ userId: 'u1', module, actions: 'v' }).success).toBe(true)
  })

  it('refuses a role cell and a personal grant on impersonation', () => {
    expect(rbacMatrixCreate.safeParse({ module: 'impersonation', role: 'owner', actions: 'vcd' }).success).toBe(false)
    expect(userAccessGrantCreate.safeParse({ userId: 'u1', module: 'impersonation', actions: 'vcd' }).success).toBe(false)
  })
})
