/** Backups of the bytes that are not in the database: inspection photos,
 *  videos, delivery signatures and uploaded documents.
 *
 *  The database dump covers rows; `MEDIA_STORAGE_DIR` and
 *  `DOCUMENT_STORAGE_DIR` cover the files those rows point at. A restored
 *  database whose photos are gone is not a restored workshop, so the archive
 *  travels with the dump, under the same encryption key and the same retention.
 *
 *  Format — deliberately ours, deliberately small:
 *
 *      "SALISAR1"         8 bytes   magic + version
 *      header length      4 bytes   uint32
 *      header             N bytes   UTF-8 JSON: entries with root, path,
 *                                   bytes, sha256, mode, mtime
 *      per entry:         8 bytes   uint64 compressed length
 *                         M bytes   gzip of the file's bytes
 *
 *  Version 2 adds the source-root label to every entry, so identical relative
 *  paths from media and documents cannot overwrite one another on restore.
 *  Version 1 remains readable in its original flat layout. The magic retains
 *  its historical SALISAR1 bytes; the header's `v` field selects the format.
 *
 *  Every entry is hashed before it is written and hashed again when it is
 *  verified, so a flipped bit in storage is a named failure rather than a
 *  corrupt photo nobody notices until a claim is disputed. Compressed entries
 *  are spooled to a temporary file and copied sequentially, which bounds memory
 *  by the largest accepted upload rather than the size of the whole archive.
 *
 *  Restore refuses an entry whose path escapes the target directory, reads
 *  nothing through a symlink, and writes every file `0600`. An archive is
 *  untrusted input at restore time: it has been sitting in a bucket.
 */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, mkdir, mkdtemp, open, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, basename, join, relative, resolve, sep } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'

const MAGIC = Buffer.from('SALISAR1', 'ascii')
const VERSION = 2
const MAX_HEADER_BYTES = 32 * 1024 * 1024
const MAX_ENTRY_BYTES = 512 * 1024 * 1024
const MAX_ENTRIES = 200_000

export class ArchiveError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ArchiveError'
  }
}

export interface ArchiveEntry {
  /** Source-root label in `ArchiveHeader.roots`. Required in v2; absent in v1. */
  root?: string
  /** POSIX-separated path relative to the archived root. */
  path: string
  bytes: number
  sha256: string
  mode: number
  mtime: string
}

export interface ArchiveHeader {
  v: 1 | 2
  createdAt: string
  /** Unique source-root labels. Absolute paths are **not** stored: they leak a
   *  host layout into a bucket. */
  roots: string[]
  entries: ArchiveEntry[]
}

/** Every regular file under `root`, depth-first and sorted, so two archives of
 *  unchanged bytes have identical headers. Symlinks are refused rather than
 *  followed: following one archives a file that belongs to another tree, and
 *  the operator would have no way to know. */
export async function walkFiles(root: string): Promise<{ path: string; absolute: string; bytes: number; mode: number; mtime: string }[]> {
  const resolvedRoot = resolve(root)
  const rootStat = await lstat(resolvedRoot).catch(() => null)
  if (!rootStat) return []
  if (rootStat.isSymbolicLink()) throw new ArchiveError(`${root} is a symlink; archive the directory it points at instead`)
  if (!rootStat.isDirectory()) throw new ArchiveError(`${root} is not a directory`)

  const files: { path: string; absolute: string; bytes: number; mode: number; mtime: string }[] = []
  async function visit(directory: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const absolute = join(directory, entry.name)
      if (entry.isSymbolicLink()) throw new ArchiveError(`${absolute} is a symlink; refusing to archive outside the tree`)
      if (entry.isDirectory()) {
        await visit(absolute)
        continue
      }
      if (!entry.isFile()) continue
      const info = await lstat(absolute)
      if (files.length >= MAX_ENTRIES) throw new ArchiveError(`${root} holds more than ${MAX_ENTRIES} files`)
      if (info.size > MAX_ENTRY_BYTES) {
        throw new ArchiveError(`${absolute} is larger than the ${MAX_ENTRY_BYTES}-byte archive entry ceiling`)
      }
      files.push({
        path: relative(resolvedRoot, absolute).split(sep).join('/'),
        absolute,
        bytes: info.size,
        mode: info.mode & 0o777,
        mtime: info.mtime.toISOString(),
      })
    }
  }
  await visit(resolvedRoot)
  return files
}

export interface WriteArchiveOptions {
  roots: string[]
  outFile: string
  createdAt?: Date
}

function archiveRootLabels(roots: string[]): string[] {
  const used = new Set<string>()
  return roots.map((root) => {
    const base = basename(resolve(root)) || 'root'
    let label = base
    for (let suffix = 2; used.has(label); suffix += 1) label = `${base}-${suffix}`
    used.add(label)
    return label
  })
}

export async function writeArchive(options: WriteArchiveOptions): Promise<{ header: ArchiveHeader; sourceBytes: number; archiveBytes: number }> {
  const createdAt = (options.createdAt ?? new Date()).toISOString()
  const rootLabels = archiveRootLabels(options.roots)
  const files: (ArchiveEntry & { absolute: string; root: string })[] = []
  for (const [rootIndex, root] of options.roots.entries()) {
    for (const file of await walkFiles(root)) {
      files.push({
        root: rootLabels[rootIndex] as string,
        path: file.path,
        absolute: file.absolute,
        bytes: file.bytes,
        sha256: '',
        mode: file.mode,
        mtime: file.mtime,
      })
    }
  }
  files.sort((a, b) => a.root.localeCompare(b.root) || a.path.localeCompare(b.path))

  /* The header needs each compressed length before the output starts. Spool the
   * payloads instead of retaining them: only the current source file and its
   * compressed bytes are resident, while the final copy streams in chunks. */
  const temporaryDir = await mkdtemp(join(tmpdir(), 'salis-archive-'))
  const spoolFile = join(temporaryDir, 'entries.bin')
  let spool: Awaited<ReturnType<typeof open>> | undefined
  let sourceBytes = 0
  try {
    spool = await open(spoolFile, 'w', 0o600)
    for (const file of files) {
      const bytes = await readFileBytes(file.absolute)
      if (bytes.byteLength !== file.bytes) {
        throw new ArchiveError(`${file.absolute} changed while the archive was being written (${file.bytes} → ${bytes.byteLength} bytes)`)
      }
      file.sha256 = createHash('sha256').update(bytes).digest('hex')
      sourceBytes += bytes.byteLength
      const compressed = gzipSync(bytes)
      const length = Buffer.alloc(8)
      length.writeBigUInt64BE(BigInt(compressed.byteLength))
      await spool.write(length)
      await spool.write(compressed)
    }
    await spool.close()
    spool = undefined

    const header: ArchiveHeader = {
      v: VERSION,
      createdAt,
      roots: rootLabels,
      entries: files.map(({ root, path, bytes, sha256, mode, mtime }) => ({ root, path, bytes, sha256, mode, mtime })),
    }
    const headerBytes = Buffer.from(JSON.stringify(header), 'utf8')
    if (headerBytes.byteLength > MAX_HEADER_BYTES) throw new ArchiveError('archive header is too large')
    const length = Buffer.alloc(4)
    length.writeUInt32BE(headerBytes.byteLength)

    const handle = await open(options.outFile, 'w', 0o600)
    try {
      await handle.write(MAGIC, 0, MAGIC.byteLength, 0)
      await handle.write(length, 0, 4, MAGIC.byteLength)
      await handle.write(headerBytes, 0, headerBytes.byteLength, MAGIC.byteLength + 4)
      let offset = MAGIC.byteLength + 4 + headerBytes.byteLength
      for await (const chunk of createReadStream(spoolFile)) {
        const buffer = chunk as Buffer
        await handle.write(buffer, 0, buffer.byteLength, offset)
        offset += buffer.byteLength
      }
    } finally {
      await handle.close()
    }
    const { size } = await stat(options.outFile)
    return { header, sourceBytes, archiveBytes: size }
  } finally {
    await spool?.close().catch(() => {})
    await rm(temporaryDir, { recursive: true, force: true })
  }
}

async function readFileBytes(file: string): Promise<Buffer> {
  const stream = createReadStream(file)
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of stream) {
    const buffer = chunk as Buffer
    total += buffer.byteLength
    if (total > MAX_ENTRY_BYTES) throw new ArchiveError(`${file} exceeded the archive entry ceiling while reading`)
    chunks.push(buffer)
  }
  return Buffer.concat(chunks)
}

export async function readArchiveHeader(file: string): Promise<ArchiveHeader> {
  return (await openArchive(file)).header
}

/** Header plus the byte where the first entry starts — the one place the
 *  fixed prefix is decoded, so verification cannot disagree with reading. */
async function openArchive(file: string): Promise<{ header: ArchiveHeader; dataStart: number }> {
  const handle = await open(file, 'r')
  try {
    const { size } = await handle.stat()
    if (size < MAGIC.byteLength + 4) throw new ArchiveError(`${file} is too short to be an archive`)
    const prefix = Buffer.alloc(MAGIC.byteLength + 4)
    await handle.read(prefix, 0, prefix.byteLength, 0)
    if (!prefix.subarray(0, MAGIC.byteLength).equals(MAGIC)) throw new ArchiveError(`${file} is not a SALIS archive (bad magic)`)
    const headerLength = prefix.readUInt32BE(MAGIC.byteLength)
    if (headerLength === 0 || headerLength > MAX_HEADER_BYTES || MAGIC.byteLength + 4 + headerLength > size) {
      throw new ArchiveError(`${file} has an implausible header length (${headerLength})`)
    }
    const headerBytes = Buffer.alloc(headerLength)
    await handle.read(headerBytes, 0, headerLength, MAGIC.byteLength + 4)
    const header = JSON.parse(headerBytes.toString('utf8')) as ArchiveHeader
    if ((header.v !== 1 && header.v !== 2) || !Array.isArray(header.entries) || !Array.isArray(header.roots)) {
      throw new ArchiveError(`${file} uses an unsupported archive version or header`)
    }
    return { header, dataStart: MAGIC.byteLength + 4 + headerLength }
  } finally {
    await handle.close()
  }
}

/** Refuses a path that would land outside `target`. Checked on the entry, not
 *  on a prefix string, and rejects Windows drive letters and backslashes so a
 *  POSIX build cannot be tricked by an archive written on Windows. */
export function safeEntryPath(target: string, entryPath: string): string {
  if (entryPath.length === 0 || entryPath.includes('\\') || entryPath.includes('\0') || /^[A-Za-z]:/.test(entryPath)) {
    throw new ArchiveError(`refusing archive entry "${entryPath}": not a relative POSIX path`)
  }
  const resolved = resolve(target, entryPath)
  const rel = relative(resolve(target), resolved)
  if (rel === '' || isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`)) {
    throw new ArchiveError(`refusing archive entry "${entryPath}": it escapes the restore directory`)
  }
  return resolved
}

export interface VerifyArchiveOptions {
  file: string
  /** When set, verified entries are written here (mode 0600). Omit for a
   *  read-only check. */
  extractTo?: string
}

export interface VerifyArchiveResult {
  ok: boolean
  header: ArchiveHeader
  entries: number
  bytes: number
  failures: string[]
  extractedTo: string | null
}

/**
 * Checks every entry against the hash and length in the header, optionally
 * extracting it. A failure does not stop the walk unless the stream itself is
 * unreadable: an operator wants the complete list of damaged entries in one
 * pass, not the first one.
 */
export async function verifyArchive(options: VerifyArchiveOptions): Promise<VerifyArchiveResult> {
  const { header, dataStart } = await openArchive(options.file)
  const failures: string[] = []
  let offset: number
  let handle: Awaited<ReturnType<typeof open>> | undefined
  try {
    handle = await open(options.file, 'r')
    const { size } = await handle.stat()
    offset = dataStart
    if (offset > size) {
      failures.push('archive header is longer than the file')
      return { ok: false, header, entries: 0, bytes: 0, failures, extractedTo: null }
    }
    let total = 0
    let extractedRoot: string | null = null
    if (options.extractTo) {
      extractedRoot = resolve(options.extractTo)
      await mkdir(extractedRoot, { recursive: true, mode: 0o700 })
    }
    for (const entry of header.entries) {
      if (offset + 8 > size) {
        failures.push(`${entry.path}: archive ends before its length field`)
        break
      }
      const lengthBytes = Buffer.alloc(8)
      await handle.read(lengthBytes, 0, 8, offset)
      offset += 8
      const compressedLength = Number(lengthBytes.readBigUInt64BE())
      if (compressedLength < 0 || offset + compressedLength > size) {
        failures.push(`${entry.path}: declared length ${compressedLength} runs past the end of the archive`)
        break
      }
      const compressed = Buffer.alloc(compressedLength)
      await handle.read(compressed, 0, compressedLength, offset)
      offset += compressedLength
      let bytes: Buffer
      try {
        bytes = gunzipSync(compressed)
      } catch (error) {
        failures.push(`${entry.path}: not a readable gzip entry (${(error as Error).message})`)
        continue
      }
      if (bytes.byteLength !== entry.bytes) {
        failures.push(`${entry.path}: ${entry.bytes} bytes in the manifest, ${bytes.byteLength} restored`)
      }
      const digest = createHash('sha256').update(bytes).digest('hex')
      if (digest !== entry.sha256) {
        failures.push(`${entry.path}: sha256 ${digest.slice(0, 12)}… does not match the manifest's ${entry.sha256.slice(0, 12)}…`)
      }
      total += bytes.byteLength
      if (extractedRoot) {
        try {
          if (header.v === 2 && (!entry.root || !header.roots.includes(entry.root))) {
            throw new ArchiveError(`entry ${entry.path} has no declared source root`)
          }
          /* V1 was flat and stays flat for compatibility. V2 always namespaces
           * by its root label, including single-root archives. */
          const entryPath = header.v === 2 ? `${entry.root}/${entry.path}` : entry.path
          const destination = safeEntryPath(extractedRoot, entryPath)
          await mkdir(dirname(destination), { recursive: true })
          await writeFile(destination, bytes, { mode: 0o600 })
        } catch (error) {
          failures.push(`${entry.path}: could not extract (${(error as Error).message})`)
        }
      }
    }
    if (offset !== size) {
      failures.push(`archive has ${size - offset} trailing bytes after the last entry`)
    }
    return {
      ok: failures.length === 0 && header.entries.length > 0,
      header,
      entries: header.entries.length,
      bytes: total,
      failures: header.entries.length === 0 ? [...failures, 'archive holds no files'] : failures,
      extractedTo: extractedRoot,
    }
  } finally {
    await handle?.close().catch(() => {})
  }
}
