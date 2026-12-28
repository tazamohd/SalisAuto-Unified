/** Postgres errors translated into HTTP answers.
 *
 *  The central error handler in `app.ts` asks `translateDbError` first after
 *  the API and Zod branches; anything it does not recognise falls through to
 *  the framework-4xx and 500 branches there. Pure: no reply, no logging, no
 *  request id — the handler adds those.
 *
 *  Why the driver error is dug out rather than read off the thrown value:
 *  drizzle-orm 0.44 began wrapping every driver failure in a
 *  `DrizzleQueryError` whose message is the generated SQL and whose `code` is
 *  undefined; the `PostgresError` carrying the SQLSTATE moved to `.cause`.
 *  Reading `error.code` directly therefore stopped seeing 23505 and 23503, and
 *  a duplicate phone answered 500 instead of 409 — the failure was silent
 *  because both shapes are plain objects and neither TypeScript nor the
 *  driver complains about a property that is simply absent.
 *
 *  The chain is walked rather than the wrapper class imported, so this keeps
 *  working whether or not a given drizzle version wraps, and if a future one
 *  adds another layer. `code` is only trusted in SQLSTATE shape — five
 *  alphanumerics — so an unrelated error carrying, say, `code: 'ENOENT'` is
 *  not mistaken for a constraint violation. The depth bound is there because
 *  a cause chain is attacker-adjacent data and need not be acyclic. The walk
 *  itself is `driverErrorOf` in `db/driver-error.ts`. */
import { driverErrorOf, type DriverError } from '../../db/driver-error'

/** What the handler sends for a recognised database error, less `requestId`. */
export interface DbErrorReply {
  status: number
  error: { code: string; message: string; field?: string; messages?: { en: string; ar: string } }
}

/** The colliding column out of a 23505's constraint name (F-018).
 *
 *  Every unique index in the schema is named `<table>_org_<column>_idx`, so
 *  the middle segment is the field the form control is bound to: a duplicate
 *  phone/plate/VIN/SKU can land on its own field instead of at form level.
 *  The postgres driver reports it as `constraint_name`; `constraint` is read
 *  too in case a wrapper renames it. An unrecognised name yields undefined
 *  and the envelope stays field-less rather than guessing. */
export function uniqueViolationField(driver: DriverError): string | undefined {
  const constraint = driver.constraint_name ?? driver.constraint
  if (typeof constraint !== 'string') return undefined
  /* The canonical-plate guard trigger (`drizzle/0219`) raises 23505 under this
   * name; the form field it belongs to is the same plate box. */
  if (constraint === 'vehicles_org_plate_canon_idx') return 'plate'
  const match = /^[a-z0-9_]+_org_([a-z0-9_]+)_idx$/.exec(constraint)
  if (!match?.[1]) return undefined
  /* Column names are snake_case; row fields are camelCase. */
  return match[1].replace(/_([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())
}

/** What a deadlock's loser is told. PostgreSQL rolled its work back, so doing
 *  the same thing again is safe. */
const OUTSIDE_ACCESS = {
  en: 'That record is outside what your access may reach.',
  ar: 'هذا السجل خارج نطاق صلاحيتك.',
}

const TRY_AGAIN = {
  en: 'Someone else was changing the same records at the same time. Nothing was saved. Try again.',
  ar: 'كان شخص آخر يغيّر السجلات نفسها في الوقت ذاته. لم يُحفظ شيء. حاول مرة أخرى.',
}

/** The HTTP answer for a database error, or undefined when it is not one this
 *  maps. Checked in this order: 23505, 23503, 42501, 40P01, 23P01, 23514. */
export function translateDbError(error: unknown): DbErrorReply | undefined {
  const driver = driverErrorOf(error)
  const driverCode = driver?.code
  if (driver && driverCode === '23505') {
    /* F-018: the constraint name carries which column collided —
     * `customers_org_phone_idx` means the phone. Without the field, a
     * duplicate phone/plate/VIN lands at form level instead of on the
     * control that caused it. */
    const field = uniqueViolationField(driver)
    return {
      status: 409,
      error: {
        code: 'conflict',
        message: field ? `That ${field} is already in use.` : 'That value is already in use.',
        ...(field ? { field } : {}),
      },
    }
  }
  if (driverCode === '23503') {
    return {
      status: 422,
      error: {
        code: 'rule_violated',
        message: 'That reference does not exist.',
      },
    }
  }
  /* 42501 insufficient_privilege — what PostgreSQL raises when a row-level
   * security policy refuses the row. Every tenant table here is under RLS, so
   * this is the database answering "not yours" to a write the caller was never
   * entitled to make: a `self`-scoped login writing to a staff table, for
   * instance. It is a refusal of the request, not a fault in the server, and it
   * used to fall through to the 500 branch — which told the client the server
   * had broken and logged a stack trace for a request that was correctly
   * denied. The policy name is not forwarded: it names a table and a policy,
   * which is the schema's business rather than the caller's. */
  if (driverCode === '42501') {
    return {
      status: 403,
      error: {
        code: 'forbidden',
        message: OUTSIDE_ACCESS.en,
        messages: OUTSIDE_ACCESS,
      },
    }
  }
  /* 40P01 deadlock_detected: a clash with another transaction, not a fault. */
  if (driverCode === '40P01') {
    return { status: 409, error: { code: 'conflict', message: TRY_AGAIN.en, messages: TRY_AGAIN } }
  }
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  /* 23P01 exclusion_violation. The first exclusion constraint in the schema is
   * `staff_schedules_no_overlap` (drizzle/0040): the database's guarantee that
   * one employee's shifts never overlap, across branches the writer's own
   * check cannot see. It is a clash with an existing row, so 409 like a
   * unique violation, not a 500. */
  if (driverCode === '23P01') {
    const name = driver?.constraint_name ?? driver?.constraint ?? ''
    /* Each sentence names the rule and nothing about the other row, which may
     * be in a branch the caller cannot see. */
    const known: Record<string, { message: string; field: string }> = {
      staff_schedules_no_overlap: {
        message: 'That shift overlaps another shift for the same employee.',
        field: 'startMinute',
      },
      rotation_assignments_no_overlap: {
        message: 'This employee is already on a rotation for some of those days.',
        field: 'effectiveFrom',
      },
    }
    return {
      status: 409,
      error: { code: 'conflict', ...(known[name] ?? { message: 'That conflicts with an existing record.' }) },
    }
  }
  /* 23514 check_violation, for two named constraints only. Linking an employee to a
   * login re-copies it onto their open reviews (the
   * `employees_user_link_to_reviews` trigger, drizzle/0040); when that login
   * is the reviewer of one of them, `performance_reviews_no_self_review`
   * refuses the copy and with it the link. That is a rule the caller can act
   * on, so 422 — every other CHECK falls through to the 500 it was before. */
  if (driverCode === '23514') {
    const name = driver?.constraint_name ?? driver?.constraint ?? ''
    if (name === 'performance_reviews_no_self_review') {
      return {
        status: 422,
        error: {
          code: 'rule_violated',
          message: 'That login is the reviewer of an open review of this employee, and nobody reviews themselves.',
          field: 'userId',
        },
      }
    }
    /* `employees_no_self_link` (drizzle/0040): the caller's own login is the
     * old or the new value of the link. Someone else moves it. */
    if (name === 'employees_no_self_link') {
      return {
        status: 422,
        error: {
          code: 'rule_violated',
          message: 'You cannot link or unlink the employee record tied to your own login; another HR officer or the owner does that.',
          field: 'userId',
        },
      }
    }
  }
  /* ── end pack U ── */
  /* The trigger of drizzle/0210, which sees a certificate the caller's branch
   * view may not. Same answer as `assertCompletionRemovable`. */
  if (driverCode === '23514') {
    const name = driver?.constraint_name ?? driver?.constraint ?? ''
    if (name === 'training_enrolments_certificate_active') {
      const en = 'Revoke the certificate this completion issued first.'
      return {
        status: 409,
        error: { code: 'conflict', message: en, messages: { en, ar: 'ألغِ أولاً الشهادة التي أصدرها هذا الإكمال.' } },
      }
    }
  }
  return undefined
}
