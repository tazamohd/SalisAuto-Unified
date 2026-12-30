/** `npm run db:migrate:deploy` (scripts/deploy-migrate.ts).
 *
 *  The refusals are tested against an unresolvable host, as migrate-guard does:
 *  a missing guard fails by trying to connect, never by touching a database.
 *  The rest runs against the per-file database, and every negative case
 *  changes only which URL is passed — no shared cluster role is altered.
 */
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises'
import { tmpdir, platform } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { deployMigrate, verifyDeployment } from '../scripts/deploy-migrate'
import { resetDatabase } from './harness'
import type { Env } from '../src/env'

const POSIX_PERMISSIONS = platform() !== 'win32'

const TIMEOUT = 120_000
const quiet = () => {}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('refusals before any connection', () => {
  function stubInvalid(admin: string, app = 'postgresql://app:pw@example.invalid/salis') {
    vi.stubEnv('NODE_ENV', 'test')
    vi.stubEnv('DATABASE_URL', app)
    vi.stubEnv('DATABASE_ADMIN_URL', admin)
    vi.stubEnv('JWT_SECRET', 'p'.repeat(32))
  }

  it('refuses without DATABASE_ADMIN_URL', async () => {
    stubInvalid('')
    await expect(deployMigrate({ log: quiet })).rejects.toThrow(/DATABASE_ADMIN_URL/)
    stubInvalid('   ')
    await expect(deployMigrate({ log: quiet })).rejects.toThrow(/DATABASE_ADMIN_URL/)
  })

  it('never resets', async () => {
    stubInvalid('postgresql://owner:pw@example.invalid/salis')
    await expect(deployMigrate({ argv: ['--reset'], log: quiet })).rejects.toThrow(/never resets/)
    await expect(deployMigrate({ argv: ['--reset=yes'], log: quiet })).rejects.toThrow(/never resets/)
    await expect(deployMigrate({ argv: ['--force'], log: quiet })).rejects.toThrow(/unknown argument/)
  })

  it('refuses when the admin and application URLs are the same role', async () => {
    stubInvalid('postgresql://salis_app:pw@example.invalid/salis', 'postgresql://salis_app:pw@example.invalid/salis')
    await expect(deployMigrate({ log: quiet })).rejects.toThrow(/same role/)
  })
})

describe('against a migrated database', () => {
  let env: Env
  let dir: string

  beforeAll(async () => {
    env = await resetDatabase()
    dir = await mkdtemp(join(tmpdir(), 'salis-deploy-test-'))
  })

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('does not migrate when the backup fails', async () => {
    const migrate = vi.fn(async () => {})
    await expect(
      deployMigrate({
        log: quiet,
        backupDir: join(dir, 'never'),
        deps: {
          backup: async () => {
            throw new Error('disk full')
          },
          migrate,
        },
      }),
    ).rejects.toThrow(/disk full/)
    expect(migrate).not.toHaveBeenCalled()
  })

  it('says a failed first install resumes, and says so only when nothing was installed', async () => {
    const attempt = async () => {
      const lines: string[] = []
      await expect(
        deployMigrate({
          log: (s) => lines.push(s),
          deps: {
            backup: async () => ({ file: 'unused.dump', bytes: 1 }),
            migrate: async () => {
              throw new Error('stopped')
            },
          },
        }),
      ).rejects.toThrow(/stopped/)
      return lines.join('\n')
    }
    const upgrade = await attempt()
    expect(upgrade).toMatch(/pg_restore --clean/)
    expect(upgrade).not.toMatch(/run this again/)

    /* The maintenance database never holds migrations, and nothing here writes. */
    const empty = new URL(env.DATABASE_ADMIN_URL as string)
    empty.pathname = '/postgres'
    vi.stubEnv('DATABASE_ADMIN_URL', empty.toString())
    expect(await attempt()).toMatch(/nothing to restore.*run this again/)
  })

  it(
    'backs up (0600, in a 0700 directory), migrates, verifies, and is idempotent',
    async () => {
      const backupDir = join(dir, 'backups')
      const lines: string[] = []
      const first = await deployMigrate({ backupDir, log: (s) => lines.push(s) })
      expect(first.pendingBefore).toEqual([])
      expect(first.backupBytes).toBeGreaterThan(0)
      const info = await stat(first.backupFile)
      expect(info.size).toBe(first.backupBytes)
      if (POSIX_PERMISSIONS) {
        expect(info.mode & 0o077).toBe(0)
        expect((await stat(backupDir)).mode & 0o077).toBe(0)
      }
      expect(first.verify.probe.rlsEnforced).toBe(true)
      expect(first.verify.probe.observed).toBe(true)
      expect(first.verify.probe.foreignRowsVisible).toBe(0)
      expect(first.verify.journalRows).toBe(first.verify.journalEntries)
      expect(first.appliedAfter).toBe(first.verify.journalEntries)
      expect(lines.join('\n')).not.toMatch(/:salis@|:salis_app@/)

      const second = await deployMigrate({ backupDir, log: quiet })
      expect(second.pendingBefore).toEqual([])
      expect(second.appliedAfter).toBe(first.appliedAfter)
      expect(second.backupFile).not.toBe(first.backupFile)
      expect((await readdir(backupDir)).length).toBe(2)
    },
    TIMEOUT,
  )

  it(
    'refuses a backup role that cannot bypass RLS, before writing anything',
    async () => {
      vi.stubEnv('BACKUP_DATABASE_URL', env.DATABASE_URL)
      const backupDir = join(dir, 'no-bypass')
      const migrate = vi.fn(async () => {})
      await expect(deployMigrate({ backupDir, log: quiet, deps: { migrate } })).rejects.toThrow(/BYPASSRLS/)
      expect(migrate).not.toHaveBeenCalled()
      await expect(readdir(backupDir)).rejects.toThrow()
    },
    TIMEOUT,
  )

  it(
    'verification rejects an application role that is a superuser',
    async () => {
      await expect(
        verifyDeployment({ adminUrl: env.DATABASE_ADMIN_URL as string, appUrl: env.DATABASE_ADMIN_URL as string }),
      ).rejects.toThrow(/superuser or has BYPASSRLS/)
    },
    TIMEOUT,
  )
})
