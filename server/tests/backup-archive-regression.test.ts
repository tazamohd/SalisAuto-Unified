import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { verifyArchive, writeArchive } from '../src/ops/backup/archive'

const SERVER = resolve(dirname(fileURLToPath(import.meta.url)), '..')

describe('archive source roots', () => {
  it('round-trips identical relative paths from different roots without overwriting either', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'salis-archive-roots-'))
    try {
      const media = join(dir, 'media')
      const documents = join(dir, 'documents')
      await mkdir(join(media, 'org-a'), { recursive: true })
      await mkdir(join(documents, 'org-a'), { recursive: true })
      await writeFile(join(media, 'org-a', 'evidence.bin'), 'media bytes')
      await writeFile(join(documents, 'org-a', 'evidence.bin'), 'document bytes')
      const archive = join(dir, 'backup.archive')
      const target = join(dir, 'restored')

      const written = await writeArchive({ roots: [media, documents], outFile: archive })
      expect(written.header.v).toBe(2)
      expect(written.header.entries.map((entry) => entry.root)).toEqual(['documents', 'media'])
      const verified = await verifyArchive({ file: archive, extractTo: target })

      expect(verified.ok).toBe(true)
      expect(await readFile(join(target, 'media', 'org-a', 'evidence.bin'), 'utf8')).toBe('media bytes')
      expect(await readFile(join(target, 'documents', 'org-a', 'evidence.bin'), 'utf8')).toBe('document bytes')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('continues to restore a legacy SALISAR1 archive in its original layout', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'salis-archive-v1-'))
    try {
      const payload = Buffer.from('legacy bytes')
      const header = {
        v: 1,
        createdAt: '2026-10-25T12:00:00.000Z',
        roots: ['media'],
        entries: [{
          path: 'org-a/legacy.bin',
          bytes: payload.byteLength,
          sha256: createHash('sha256').update(payload).digest('hex'),
          mode: 0o600,
          mtime: '2026-10-25T12:00:00.000Z',
        }],
      }
      const headerBytes = Buffer.from(JSON.stringify(header), 'utf8')
      const headerLength = Buffer.alloc(4)
      headerLength.writeUInt32BE(headerBytes.byteLength)
      const compressed = gzipSync(payload)
      const compressedLength = Buffer.alloc(8)
      compressedLength.writeBigUInt64BE(BigInt(compressed.byteLength))
      const archive = join(dir, 'legacy.archive')
      await writeFile(archive, Buffer.concat([
        Buffer.from('SALISAR1', 'ascii'), headerLength, headerBytes, compressedLength, compressed,
      ]))

      const target = join(dir, 'restored')
      const verified = await verifyArchive({ file: archive, extractTo: target })
      expect(verified.ok).toBe(true)
      expect(await readFile(join(target, 'org-a', 'legacy.bin'), 'utf8')).toBe('legacy bytes')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe('archive writer memory', () => {
  it('does not retain the compressed archive in memory', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'salis-archive-memory-test-'))
    try {
      const script = join(dir, 'measure.ts')
      const archiveModule = pathToFileURL(resolve(SERVER, 'src/ops/backup/archive.ts')).href
      await writeFile(script, `
        import { randomBytes } from 'node:crypto'
        import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
        import { tmpdir } from 'node:os'
        import { join } from 'node:path'
        import { writeArchive } from ${JSON.stringify(archiveModule)}
        async function main() {
          const dir = await mkdtemp(join(tmpdir(), 'salis-archive-memory-'))
          try {
            const root = join(dir, 'media')
            await mkdir(root)
            for (let index = 0; index < 12; index += 1) {
              await writeFile(join(root, String(index) + '.bin'), randomBytes(1024 * 1024))
            }
            globalThis.gc?.()
            const baseline = process.memoryUsage().external
            let peak = baseline
            const timer = setInterval(() => {
              globalThis.gc?.()
              peak = Math.max(peak, process.memoryUsage().external)
            }, 2)
            const written = await writeArchive({ roots: [root], outFile: join(dir, 'backup.archive') })
            clearInterval(timer)
            console.log(JSON.stringify({ increase: peak - baseline, archiveBytes: written.archiveBytes }))
          } finally {
            await rm(dir, { recursive: true, force: true })
          }
        }
        main().catch((error) => {
          console.error(error)
          process.exitCode = 1
        })
      `)
      const child = spawn(process.execPath, ['--expose-gc', '--import', 'tsx', script], {
        cwd: SERVER,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      let stdout = ''
      let stderr = ''
      child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk })
      child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk })
      const [code] = await once(child, 'exit') as [number | null]
      expect(code, stderr).toBe(0)
      const result = JSON.parse(stdout.trim()) as { increase: number; archiveBytes: number }
      expect(result.archiveBytes).toBeGreaterThan(12 * 1024 * 1024)
      expect(result.increase).toBeLessThan(8 * 1024 * 1024)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }, 30_000)
})
