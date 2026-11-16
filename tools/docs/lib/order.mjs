/** Directory listings in a deterministic order.
 *
 *  `readdirSync` hands back NTFS-sorted names on Windows and ext4 hash order
 *  on CI's Linux runners, so anything built from a directory listing came out
 *  in a different order on each platform: the lifecycle tables, the endpoint
 *  registry, the migration list and the test catalogue are all built this
 *  way. `check.mjs` then called the cross-platform regeneration stale — a
 *  generated file that is not the same bytes everywhere is not a generated
 *  file.
 *
 *  The comparison is byte-wise, not `localeCompare`: the collation of a
 *  locale is a property of the machine, and the order here is part of the
 *  committed output.
 */
import { readdirSync } from 'node:fs'

/** Byte-wise comparison of two names. */
export function byBytes(a, b) {
  return a < b ? -1 : a > b ? 1 : 0
}

/** The names in `dir`, in byte-wise order. */
export function sortedNames(dir) {
  return readdirSync(dir).sort(byBytes)
}

/** The entries in `dir`, in byte-wise order by name. */
export function sortedDirents(dir) {
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => byBytes(a.name, b.name))
}
