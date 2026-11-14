/** The lease every scheduled job takes before it does its work.
 *
 *  The three workers — the approval-link reminders, the retention sweep and
 *  the expiry sweep — run on a `setInterval` inside the API process. That is
 *  fine for one process and wrong for two: a second API replica runs the same
 *  tick at the same minute, so the reminders are sent twice, the expiry sweep
 *  is walked twice, and the retention screen shows one `retention_runs` row
 *  per replica per night. The audit called the deployment "single-process by
 *  construction", and this is the part of that which is a correctness problem
 *  rather than a smell: a duplicate reminder is a customer told twice.
 *
 *  **The lease is an advisory lock held for the length of the tick.** It is
 *  taken inside a transaction that stays open while the work runs, and
 *  PostgreSQL releases it when that transaction ends — including when the
 *  process is killed, because the connection dies with it. That is the
 *  durability: there is no lease row to expire and no stale holder to reap.
 *  A process that crashes mid-tick leaves nothing behind but the work it had
 *  not yet done, and the next tick does it — every worker's own state says
 *  what is still due (`approval_links.last_reminder_at`,
 *  `document_expiry_settings.last_swept_on`, the retention engine's own
 *  idempotence), so the work is re-derived from the database rather than
 *  remembered by the process.
 *
 *  **The lock also stops one process running two ticks at once.** A tick that
 *  takes longer than the interval — a retention sweep over many tenants — is
 *  still running when the next interval fires, and `setInterval` does not
 *  wait. The second tick asks for the same lock and is refused, so the work is
 *  never done twice over.
 *
 *  The key is derived from the job's name with FNV-1a rather than with
 *  PostgreSQL's `hashtext`, which is an internal function whose output is not
 *  guaranteed stable between versions: a lock key that changed with a
 *  PostgreSQL upgrade would let two replicas hold two locks for one job.
 */
import { sql } from 'drizzle-orm'
import type { Database } from '../db/client'

/** A stable 64-bit key for a job name.
 *
 *  PostgreSQL's advisory locks are keyed by a `bigint`, and the range is
 *  signed — so the top bit is folded down rather than left to overflow. */
export function jobLockKey(jobName: string): bigint {
  const mask = 0xffffffffffffffffn
  const offset = 0x10000000000000000n
  let hash = 0xcbf29ce484222325n
  for (const byte of Buffer.from(jobName, 'utf8')) {
    hash = ((hash ^ BigInt(byte)) * 0x100000001b3n) & mask
  }
  return hash >= 0x8000000000000000n ? hash - offset : hash
}

export interface JobLeaseResult<T> {
  /** Whether this process took the lease and the work should run. */
  acquired: boolean
  /** The work's own result, when the lease was taken. */
  result?: T
}

/** Runs `work` under the lease for `jobName`, if this process can take it.
 *
 *  The transaction that holds the lock stays open for the length of the work,
 *  so the lease covers the whole tick rather than the moment it started. The
 *  work itself runs in its own tenant transactions, on their own connections;
 *  this one is held open only to keep the lock.
 *
 *  A refused lease is not an error: it means another process is doing this
 *  work now, which is the point. */
export async function withJobLease<T>(
  db: Database,
  jobName: string,
  work: () => Promise<T>,
): Promise<JobLeaseResult<T>> {
  return db.transaction(async (tx) => {
    const rows = (await tx.execute(
      sql`select pg_try_advisory_xact_lock(${jobLockKey(jobName)}::bigint) as locked`,
    )) as unknown as { locked: boolean }[]
    if (!rows[0]?.locked) return { acquired: false }
    const result = await work()
    return { acquired: true, result }
  })
}
