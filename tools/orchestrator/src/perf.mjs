// Shared device-performance sampling, used by the heartbeat command (each machine
// publishes its own CPU/RAM into the ledger) and by the dashboard (to read them).
import os from 'node:os'

function snap() {
  const a = { idle: 0, total: 0 }
  for (const c of os.cpus()) for (const k in c.times) { a.total += c.times[k]; if (k === 'idle') a.idle += c.times[k] }
  return a
}

// Measure this machine's CPU% (across a short settle window so a single call gives
// a real number), memory and load. `device` tags which fleet device this is.
export async function samplePerf({ settleMs = 350, device = process.env.FLEET_DEVICE || null } = {}) {
  const s1 = snap()
  await new Promise((r) => setTimeout(r, settleMs))
  const s2 = snap()
  const idleD = s2.idle - s1.idle, totalD = s2.total - s1.total
  const cpuPct = totalD > 0 ? Math.max(0, Math.min(100, Math.round(100 * (1 - idleD / totalD)))) : null
  const total = os.totalmem(), free = os.freemem(), cores = os.cpus().length
  const load = os.loadavg()[0]
  const freeCores = cpuPct == null ? cores : Math.max(0, +(cores * (1 - cpuPct / 100)).toFixed(1))
  return {
    host: os.hostname(), device, cores, cpuPct,
    memUsedPct: Math.round(100 * (1 - free / total)),
    memFreeGB: +(free / 1073741824).toFixed(1), memTotalGB: +(total / 1073741824).toFixed(1),
    load: load ? +load.toFixed(2) : null, freeCores, uptimeMin: Math.round(os.uptime() / 60),
    at: new Date().toISOString(),
  }
}

// "Can a machine with this live headroom run a task of this size right now?"
export function recommend(p, size) {
  if (!p || p.cpuPct == null) return { v: 'unknown', why: p ? 'measuring…' : 'no heartbeat' }
  const needCores = size === 'L' ? 3 : size === 'M' ? 2 : 1
  const needGB = size === 'L' ? 4 : size === 'M' ? 2 : 1
  if (p.memFreeGB < needGB || p.cpuPct >= 90)
    return { v: 'no', why: p.memFreeGB < needGB ? `low memory (${p.memFreeGB}GB free, ~${needGB}GB needed)` : `CPU busy ${p.cpuPct}%` }
  if (p.cpuPct >= 70 || p.freeCores < needCores * 0.6)
    return { v: 'tight', why: `CPU ${p.cpuPct}% · ${p.freeCores} cores free` }
  return { v: 'ok', why: `${p.cpuPct}% CPU · ${p.memFreeGB}GB free` }
}
