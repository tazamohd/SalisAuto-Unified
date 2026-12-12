/** The Postgres driver error behind a thrown value, if there is one.
 *
 *  Drizzle and postgres.js wrap the driver's error, sometimes more than once,
 *  so this walks the `cause` chain (at most eight links) and returns the first
 *  object carrying a five-character SQLSTATE `code`. Callers read its
 *  `constraint_name` (or `constraint`) and `message` to turn a database guard
 *  into the same answer a route gives when it catches the case first. */
export interface DriverError {
  code?: string
  constraint_name?: string
  constraint?: string
  message?: string
}

export function driverErrorOf(error: unknown): DriverError | undefined {
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const code = (current as DriverError).code
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return current as DriverError
    current = (current as { cause?: unknown }).cause
  }
  return undefined
}
