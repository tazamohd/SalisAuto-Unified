/** Retention and freshness rules (`src/ops/backup/policy.ts`).
 *
 *  These are the decisions that are expensive to get wrong and cheap to test:
 *  what may be deleted, when a missing backup is late, and whether the schedule
 *  can honestly claim the committed RPO. The two published retention figures
 *  disagree; the tests pin the conservative reading and the floor.
 */
import { describe, expect, it } from 'vitest'
import {
  RETENTION_BASELINE,
  backupPolicyFrom,
  classifyKey,
  evaluateFreshness,
  positiveInt,
  prunePlan,
  rpoAssessment,
  type RetainedObject,
} from '../src/ops/backup/policy'

const NOW = new Date('2026-10-25T12:00:00.000Z')
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString()

describe('policy from the environment', () => {
  it('keeps database backups 30 days (D-160) and media 90', () => {
    const policy = backupPolicyFrom({})
    expect(policy.dumpDays).toBe(RETENTION_BASELINE.fullDumpDays)
    expect(policy.dumpDays).toBe(30)
    expect(policy.mediaDays).toBe(90)
    expect(policy.intervalHours).toBe(24)
    expect(policy.warnings).toEqual([])
  })

  it('raises a configured retention below the 30-day floor and says why', () => {
    const policy = backupPolicyFrom({ BACKUP_RETENTION_DAYS: '3', BACKUP_MEDIA_RETENTION_DAYS: '1' })
    expect(policy.dumpDays).toBe(30)
    expect(policy.mediaDays).toBe(30)
    expect(policy.warnings.join(' ')).toMatch(/BACKUP_RETENTION_DAYS=3 is below the 30-day floor/)
    expect(policy.warnings.join(' ')).toMatch(/BACKUP_MEDIA_RETENTION_DAYS=1/)
  })

  it('accepts a longer window without a warning, and refuses zero or nonsense', () => {
    expect(backupPolicyFrom({ BACKUP_RETENTION_DAYS: '365' }).dumpDays).toBe(365)
    expect(positiveInt('0', 7)).toBe(7)
    expect(positiveInt('-4', 7)).toBe(7)
    expect(positiveInt('1.5', 7)).toBe(7)
    expect(positiveInt(undefined, 7)).toBe(7)
    expect(backupPolicyFrom({ BACKUP_INTERVAL_HOURS: '48' }).warnings.join(' ')).toMatch(/achieved RPO is 48 hours/)
  })
})

describe('object class', () => {
  it('reads the bucket layout without being confused by a database name', () => {
    expect(classifyKey('db/salis_auto/2026/10/x.dump.enc')).toBe('database-dump')
    expect(classifyKey('media/2026/10/x.media.enc')).toBe('media-archive')
    expect(classifyKey('manifest/2026/10/x.json')).toBe('manifest')
    expect(classifyKey('something/db/x')).toBe('database-dump')
    expect(classifyKey('notes/readme.txt')).toBe('other')
  })
})

describe('pruning', () => {
  const policy = backupPolicyFrom({})

  it('deletes only objects older than their class window', () => {
    const objects: RetainedObject[] = [
      { key: 'db/salis/2026/07/old.dump.enc', lastModified: daysAgo(120) },
      { key: 'db/salis/2026/09/edge.dump.enc', lastModified: daysAgo(29) },
      { key: 'db/salis/2026/09/past.dump.enc', lastModified: daysAgo(31) },
      { key: 'media/2026/09/kept.media.enc', lastModified: daysAgo(89) },
      { key: 'db/salis/2026/10/new.dump.enc', lastModified: daysAgo(1) },
      { key: 'media/2026/07/old.media.enc', lastModified: daysAgo(100) },
      { key: 'manifest/2026/07/old.json', lastModified: daysAgo(100) },
      { key: 'notes/readme.txt', lastModified: daysAgo(1000) },
    ]
    const plan = prunePlan(objects, NOW, policy)
    expect(plan.prune.map((o) => o.key).sort()).toEqual([
      'db/salis/2026/07/old.dump.enc',
      'db/salis/2026/09/past.dump.enc',
      'manifest/2026/07/old.json',
      'media/2026/07/old.media.enc',
    ])
    expect(plan.keep.map((o) => o.key)).toContain('notes/readme.txt')
    expect(plan.keep.map((o) => o.key)).toContain('db/salis/2026/09/edge.dump.enc')
    expect(plan.keep.map((o) => o.key)).toContain('media/2026/09/kept.media.enc')
  })

  it('never deletes the newest database dump, even when it is ancient', () => {
    const plan = prunePlan([{ key: 'db/salis/2026/01/only.dump.enc', lastModified: daysAgo(400) }], NOW, policy)
    expect(plan.prune).toEqual([])
    expect(plan.keep).toHaveLength(1)
  })

  it('prunes the newest media archive and manifest once they are outside the window', () => {
    const plan = prunePlan(
      [
        { key: 'db/salis/2026/10/new.dump.enc', lastModified: daysAgo(1) },
        { key: 'media/2026/01/only.media.enc', lastModified: daysAgo(400) },
        { key: 'manifest/2026/01/only.json', lastModified: daysAgo(400) },
      ],
      NOW,
      policy,
    )
    expect(plan.prune.map((o) => o.key).sort()).toEqual(['manifest/2026/01/only.json', 'media/2026/01/only.media.enc'])
  })

  it('keeps an object whose timestamp cannot be read, and says it did', () => {
    const plan = prunePlan(
      [
        { key: 'db/salis/2026/10/a.dump.enc', lastModified: daysAgo(1) },
        { key: 'db/salis/2026/01/b.dump.enc', lastModified: 'not a date' },
      ],
      NOW,
      policy,
    )
    expect(plan.prune).toEqual([])
    expect(plan.unknown.map((o) => o.key)).toEqual(['db/salis/2026/01/b.dump.enc'])
  })
})

describe('freshness', () => {
  const policy = backupPolicyFrom({})

  it('is ok inside the interval plus grace', () => {
    const freshness = evaluateFreshness(
      { lastSuccessAt: daysAgo(0.5), lastFinishedAt: daysAgo(0.5), lastOutcome: 'success' },
      NOW,
      policy,
    )
    expect(freshness.state).toBe('ok')
  })

  it('is late past interval plus grace', () => {
    const freshness = evaluateFreshness(
      { lastSuccessAt: daysAgo(2), lastFinishedAt: daysAgo(2), lastOutcome: 'success' },
      NOW,
      policy,
    )
    expect(freshness.state).toBe('late')
    expect(freshness.detail).toMatch(/48 hours old/)
  })

  it('is failed when the newest run failed, even if a success is still inside the window', () => {
    const freshness = evaluateFreshness(
      { lastSuccessAt: daysAgo(0.2), lastFinishedAt: daysAgo(0.1), lastOutcome: 'failure' },
      NOW,
      policy,
    )
    expect(freshness.state).toBe('failed')
  })

  it('is missing with no success at all', () => {
    expect(evaluateFreshness({ lastSuccessAt: null, lastFinishedAt: null, lastOutcome: null }, NOW, policy).state).toBe('missing')
  })

  it('treats a future timestamp as wrong rather than fresh', () => {
    const future = new Date(NOW.getTime() + 60 * 60 * 1000).toISOString()
    const freshness = evaluateFreshness({ lastSuccessAt: future, lastFinishedAt: future, lastOutcome: 'success' }, NOW, policy)
    expect(freshness.state).toBe('late')
    expect(freshness.detail).toMatch(/in the future/)
  })
})

describe('RPO', () => {
  it('does not pretend a daily dump meets the one-hour commitment', () => {
    const assessment = rpoAssessment(backupPolicyFrom({}))
    expect(assessment.meetsCommitment).toBe(false)
    expect(assessment.achievedRpoMs).toBe(24 * 60 * 60 * 1000)
    expect(assessment.detail).toMatch(/does not meet the one-hour commitment/)
    expect(assessment.detail).toMatch(/WAL archiving/)
  })
})
