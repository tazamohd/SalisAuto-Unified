/** The job lease (M2 — make the automation durable).
 *
 *  The three scheduled workers — approval reminders, retention, expiry — run
 *  inside the API process. Two API replicas meant two ticks of the same job
 *  at the same minute: a customer told twice about their approval, a night
 *  with one `retention_runs` row per replica, a sweep walked twice.
 *
 *  The lease is an advisory lock taken inside a transaction that stays open
 *  for the length of the work, so PostgreSQL releases it when the tick ends —
 *  including when the process is killed, because the connection dies with it.
 *
 *  What this file pins:
 *
 *  - a second holder of the same job is refused while the first holds it;
 *  - a different job is not blocked by it;
 *  - the lock is released when the work finishes, so the next tick runs;
 *  - a work that throws releases it too — a failed tick must not block the
 *    job for ever.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { jobLockKey, withJobLease } from '../src/jobs/lease'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('the job lease', () => {
  it('gives the same job to one holder at a time', async () => {
    let running = 0
    let overlapped = false

    /* The first tick holds the lease while it works; the second asks for the
     * same lock while the first is still inside it. Neither "holds" nor
     * "still inside" is left to a timer. The first signals from inside its
     * work — which runs only once it holds the lock — and then waits at a
     * gate the test opens after the second has answered.
     *
     * It used to sleep 30ms and let the first work for 120ms, which silently
     * assumed both callers paid the same cost for a pooled connection. They
     * need not: with exactly one idle connection in the pool the first takes
     * it at once and has finished before the second, still opening its own,
     * asks — and the lock is free. That case failed in about 430ms and read as
     * a leak; with no idle connection, or two, it passed. */
    let signalStarted = () => {}
    const started = new Promise<void>((resolve) => {
      signalStarted = resolve
    })
    let openGate = () => {}
    const gate = new Promise<void>((resolve) => {
      openGate = resolve
    })
    const work = async () => {
      running += 1
      const holder = running
      if (holder > 1) overlapped = true
      if (holder === 1) {
        signalStarted()
        await gate
      }
      running -= 1
      return 'ran'
    }

    const first = withJobLease(harness.handle.db, 'lease-test-job', work)
    await Promise.race([
      started,
      first.then(() => {
        throw new Error('The first holder finished without ever running its work inside the lock.')
      }),
    ])
    const second = await withJobLease(harness.handle.db, 'lease-test-job', work)
    openGate()

    expect((await first).acquired).toBe(true)
    expect(second.acquired).toBe(false)
    expect(second.result).toBeUndefined()
    expect(overlapped).toBe(false)
  })

  it('does not block a different job', async () => {
    const other = await withJobLease(harness.handle.db, 'lease-test-other-job', async () => 'ran')
    expect(other.acquired).toBe(true)
    expect(other.result).toBe('ran')
  })

  it('releases the lock when the work finishes', async () => {
    const first = await withJobLease(harness.handle.db, 'lease-test-release', async () => 'ran')
    expect(first.acquired).toBe(true)
    const second = await withJobLease(harness.handle.db, 'lease-test-release', async () => 'ran again')
    expect(second.acquired).toBe(true)
    expect(second.result).toBe('ran again')
  })

  it('releases the lock when the work throws', async () => {
    await expect(
      withJobLease(harness.handle.db, 'lease-test-throws', async () => {
        throw new Error('the tick failed')
      }),
    ).rejects.toThrow('the tick failed')

    const after = await withJobLease(harness.handle.db, 'lease-test-throws', async () => 'ran')
    expect(after.acquired).toBe(true)
  })

  it('derives a stable key from the job name', () => {
    expect(jobLockKey('retention-sweep')).toBe(jobLockKey('retention-sweep'))
    expect(jobLockKey('retention-sweep')).not.toBe(jobLockKey('expiry-sweep'))
    /* Signed, and inside the bigint range PostgreSQL takes. */
    expect(jobLockKey('retention-sweep')).toBeGreaterThanOrEqual(-(2n ** 63n))
    expect(jobLockKey('retention-sweep')).toBeLessThan(2n ** 63n)
  })
})
