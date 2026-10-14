/**
 * Dumps the ground truth the proof-suite generator needs, v2:
 *  1. defs.json  — every collection def (key, path, module, entity, writable,
 *                  writer present) from the live registry.
 *  2. payloads.json — a valid CREATE payload per writable collection,
 *                  introspected from the same zod schema the server enforces
 *                  (WRITERS[key].create — no name guessing), with known
 *                  SEED-provided foreign keys substituted (branchId etc.).
 *
 * The generated payloads are exported as a TS module the suites import, so the
 * tests exercise the real contract, not a copy of it.
 */
import { writeFileSync } from 'node:fs'
import { COLLECTIONS } from '../src/registry'
import { WRITERS } from '../src/writers'

type ZodLike = any

function kindOf(z: ZodLike): string {
  return z?._def?.typeName ?? 'unknown'
}

function isZod(v: unknown): v is ZodLike {
  return !!v && typeof v === 'object' && typeof (v as ZodLike)._def === 'object'
}

let counter = 0
function uniq(prefix: string): string {
  counter += 1
  return `${prefix}-${String(counter).padStart(3, '0')}`
}

/** SEED values the contract validates as 26-char ULIDs — used when a required
 *  field looks like a tenant/branch/seed reference the seed already provides. */
const SEED_FIELDS: Record<string, string> = {
  branchId: "'01JAAAAAAAAAAAAAAAAAAABR01'",
  orgId: "'01JAAAAAAAAAAAAAAAAAAAAAA1'",
  technicianId: "'01JAAAAAAAAAAAAAAAAAAAUSR2'",
}

/** Hand-chosen values for regex-constrained fields the generic synthesis
 *  cannot guess (phone formats, plate shapes). Keyed `key.field`. */
const FIELD_OVERRIDES: Record<string, string> = {
  'customers.phone': "'+966500000001'",
  'vehicles.plate': "'ABC 1234'",
  'appointments.plate': "'ABC 1234'",
  'appointments.scheduledDate': "'2026-09-30'",
  'appointments.bay': "'B1'",
  'appointments.timeLabel': "'9:00 AM'",
  'payrollRuns.period': "'2026-09'",
  /* Foreign keys to real rows cannot be invented: the emitted suites resolve
   * these placeholders at runtime from the seeded parents (an employees row,
   * the posted payroll run, an open parts-network request). The generator
   * swaps the quoted placeholder for a variable reference. */
  'partsNetworkQuotations.requestId': '"__REQUEST_ID__"',
  'payrollLines.payrollRunId': '"__PAYROLL_RUN_ID__"',
  'payrollLines.employeeId': '"__EMPLOYEE_ID__"',
  'timesheets.employeeId': '"__EMPLOYEE_ID__"',
  'leaveRequests.employeeId': '"__EMPLOYEE_ID__"',
  'trainingEnrolments.employeeId': '"__EMPLOYEE_ID__"',
  'trainingEnrolments.courseCode': '"__COURSE_CODE__"',
}

function stringFor(cur: ZodLike, field: string): string {
  if (FIELD_OVERRIDES[field]) return FIELD_OVERRIDES[field]
  const checks = (cur._def.checks ?? []) as Array<{ kind: string; regex?: RegExp; value?: number }>
  let min = 0
  for (const c of checks) if (c.kind === 'min') min = Math.max(min, c.value ?? 0)
  const has = (k: string) => checks.some((c) => c.kind === k)
  if (has('email')) return `'proof${counter}@salisauto.sa'`
  // The contract's YYYY-MM-DD primitive is a regex check (zod keeps it on
  // `c.regex`, not `c.value`), not z.datetime().
  const regexes = checks.filter((c) => c.kind === 'regex' && c.regex).map((c) => c.regex as RegExp)
  if (regexes.some((r) => r.source.includes('d{4}'))) return `'2026-09-30'`
  if (has('datetime')) return `'2026-09-30T09:00:00.000Z'`
  if (regexes.length > 0) throw new Error(`regex-constrained string at ${field} needs an override`)
  if (has('uuid')) return `'01JPROOF0000000000000000000'`
  if (SEED_FIELDS[field]) return SEED_FIELDS[field]
  if (min <= 1) return `'${uniq('Proof')}'`
  const base = uniq('Proof')
  return `'${(base + base).slice(0, Math.max(min, base.length))}'`
}

function numberFor(cur: ZodLike): number {
  const checks = (cur._def.checks ?? []) as Array<{ kind: string; value?: number }>
  let v = 1
  for (const c of checks) if (c.kind === 'min' && typeof c.value === 'number') v = c.value
  const int = checks.some((c) => c.kind === 'int')
  return int ? Math.ceil(v) : v
}

/** Emits a TS expression literal for a value satisfying this schema. */
function exprFor(z: ZodLike, field: string, depth = 0): string {
  if (depth > 10) throw new Error(`too deep at ${field}`)
  let cur = z
  for (;;) {
    const t = kindOf(cur)
    if (t === 'ZodOptional' || t === 'ZodNullable') {
      cur = cur._def.innerType
      continue
    }
    if (t === 'ZodDefault') {
      return `${JSON.stringify(cur._def.innerType.parse(cur._def.defaultValue()))}`
    }
    if (t === 'ZodEffects') {
      cur = cur._def.schema
      continue
    }
    if (t === 'ZodBranded') {
      cur = cur._def.type
      continue
    }
    break
  }
  const t = kindOf(cur)
  switch (t) {
    case 'ZodString':
      return stringFor(cur, field)
    case 'ZodNumber':
      return String(numberFor(cur))
    case 'ZodEnum':
      return JSON.stringify(cur._def.values[0])
    case 'ZodNativeEnum': {
      const vals = Object.values(cur._def.values ?? {})
      return JSON.stringify(vals[0])
    }
    case 'ZodBoolean':
      return 'true'
    case 'ZodLiteral':
      return JSON.stringify(cur._def.value)
    case 'ZodDate':
      return `new Date('2026-09-30T09:00:00.000Z')`
    case 'ZodArray':
      return `[${exprFor(cur._def.type, field + '[]', depth + 1)}]`
    case 'ZodObject': {
      const shape = cur.shape as Record<string, ZodLike>
      const parts: string[] = []
      for (const [k, v] of Object.entries(shape)) {
        let inner = v
        let optional = false
        let loop = true
        while (loop && inner) {
          const kt = kindOf(inner)
          switch (kt) {
            case 'ZodOptional':
            case 'ZodNullable':
              optional = true
              inner = inner._def.innerType
              break
            case 'ZodDefault':
              parts.push(`${k}: ${JSON.stringify(inner._def.innerType.parse(inner._def.defaultValue()))}`)
              optional = true
              loop = false
              break
            case 'ZodEffects':
              inner = inner._def.schema
              break
            case 'ZodBranded':
              inner = inner._def.type
              break
            default:
              loop = false
          }
        }
        if (optional) continue
        parts.push(`${k}: ${exprFor(v, `${field}.${k}`, depth + 1)}`)
      }
      return `{ ${parts.join(', ')} }`
    }
    case 'ZodUnion': {
      const opts = cur._def.options as ZodLike[]
      for (const o of opts) {
        try {
          return exprFor(o, field, depth + 1)
        } catch {
          /* try next */
        }
      }
      throw new Error(`union unresolvable at ${field}`)
    }
    case 'ZodDiscriminatedUnion': {
      const opts = [...cur._def.options.values()] as ZodLike[]
      return exprFor(opts[0], field, depth + 1)
    }
    case 'ZodRecord':
      return '{}'
    case 'ZodAny':
    case 'ZodUnknown':
      return 'null'
    case 'ZodNever':
      throw new Error(`ZodNever at ${field}`)
    default:
      throw new Error(`unsupported ${t} at ${field}`)
  }
}

interface Row {
  key: string
  path: string
  module: string
  entity: string
  writable: boolean
  hasWriter: boolean
}

const defs: Row[] = COLLECTIONS.map((d: any) => ({
  key: d.key,
  path: d.path,
  module: d.module,
  entity: d.entity,
  writable: !!d.writable,
  hasWriter: !!WRITERS[d.key],
}))

const payloads: Record<string, { expr: string; error?: string }> = {}
const failures: string[] = []
for (const d of defs) {
  if (!d.writable || !d.hasWriter) continue
  const schema = (WRITERS[d.key] as { create: ZodLike }).create
  try {
    const expr = exprFor(schema, d.key)
    if (expr.trim().startsWith('{')) {
      payloads[d.key] = { expr }
    } else {
      failures.push(`${d.key}: create schema is not an object (${expr.slice(0, 40)})`)
    }
  } catch (e) {
    const msg = (e as Error).message
    if (msg.includes('ZodNever')) {
      failures.push(`${d.key}: create is z.never() by design (action-route born rows)`)
    } else {
      failures.push(`${d.key}: ${msg}`)
    }
  }
}

writeFileSync(
  'scripts/proof-ground-truth.json',
  JSON.stringify({ defs, failures }, null, 2),
)
writeFileSync('scripts/proof-payloads.json', JSON.stringify(payloads, null, 2))
console.log('defs:', defs.length, 'payloads:', Object.keys(payloads).length, 'failures:', failures.length)
for (const f of failures) console.log('  ', f)
