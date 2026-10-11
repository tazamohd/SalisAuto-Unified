// Loads and validates the fleet configuration (the three JSON config files).
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, REPO, readJson, die } from './util.mjs'

let _cfg = null

// Load secrets from a gitignored .env.fleet (repo root or tools/orchestrator),
// without overriding anything already set in the real environment. This is how
// provider API keys reach the fleet — they live here, never in the committed JSON.
function loadEnvFile() {
  for (const p of [path.join(REPO, '.env.fleet'), path.join(ROOT, '.env.fleet')]) {
    if (!fs.existsSync(p)) continue
    for (const raw of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const line = raw.trim()
      if (!line || line.startsWith('#')) continue
      const eq = line.indexOf('=')
      if (eq < 0) continue
      const key = line.slice(0, eq).trim()
      let val = line.slice(eq + 1).trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1)
      if (process.env[key] === undefined) process.env[key] = val
    }
  }
}

export function loadConfig() {
  if (_cfg) return _cfg
  loadEnvFile()
  const main = readJson(path.join(ROOT, 'orchestrator.config.json'))
  const devices = readJson(path.join(ROOT, 'config', 'devices.json')).devices
  const agents = readJson(path.join(ROOT, 'config', 'agents.json')).agents

  // FLEET_STORE lets you override the active backend without editing the file
  // (handy for testing, or temporarily forcing one device onto a backend).
  if (process.env.FLEET_STORE) main.store.active = process.env.FLEET_STORE
  const storeKind = main.store.active
  if (!['git', 'server', 'supabase'].includes(storeKind)) {
    die(`orchestrator.config.json: store.active must be git|server|supabase, got "${storeKind}"`)
  }
  if (!['auto-with-queue', 'attended'].includes(main.permissions.mode)) {
    die(`orchestrator.config.json: permissions.mode must be auto-with-queue|attended`)
  }

  // Run mode (normal | high | max): a throughput profile that overrides scheduler
  // concurrency and per-device caps. Selected by FLEET_MODE or config/fleet-mode.json
  // (written by `fleet mode <name>` or the Autopilot dashboard). Applied before the
  // config object is frozen so the scheduler — a fresh process each tick — picks up
  // a mode change on its next run without a restart.
  const modeName = resolveMode()
  const profile = readModes()[modeName]
  if (profile) {
    if (profile.maxPerAgent != null) main.scheduler.maxPerAgent = profile.maxPerAgent
    if (profile.maxTasksPerDevice != null) main.scheduler.maxTasksPerDevice = profile.maxTasksPerDevice
    for (const d of devices) { const c = profile.deviceCaps && profile.deviceCaps[d.id]; if (c != null) d.maxConcurrent = c }
  }

  const byId = (arr) => Object.fromEntries(arr.map((x) => [x.id, x]))
  _cfg = {
    ...main,
    devices,
    agents,
    devicesById: byId(devices),
    agentsById: byId(agents),
    workers: agents.filter((a) => a.kind === 'worker'),
    reviewers: agents.filter((a) => a.kind === 'reviewer'),
    mode: modeName,
    modeProfile: profile || null,
  }
  return _cfg
}

// ---- run modes ----
const MODES_FILE = path.join(ROOT, 'config', 'modes.json')
const MODE_STATE = path.join(ROOT, 'config', 'fleet-mode.json')

export function readModes() {
  try { return readJson(MODES_FILE).modes || {} } catch { return {} }
}

// Active mode: FLEET_MODE env wins, else the saved state file, else 'high'.
export function resolveMode() {
  const modes = readModes()
  const env = (process.env.FLEET_MODE || '').toLowerCase()
  if (modes[env]) return env
  try { const s = readJson(MODE_STATE); if (s && modes[s.mode]) return s.mode } catch {}
  return modes.high ? 'high' : (Object.keys(modes)[0] || 'high')
}

// Persist the chosen mode (per machine). The scheduler re-reads it each tick.
export function writeMode(mode) {
  const modes = readModes()
  if (!modes[mode]) throw new Error(`unknown mode "${mode}" (have: ${Object.keys(modes).join(', ') || 'none'})`)
  fs.writeFileSync(MODE_STATE, JSON.stringify({ mode, at: new Date().toISOString() }, null, 2))
  return mode
}

// ---- device identity (persisted per machine) ----
const DEVICE_STATE = path.join(ROOT, 'config', 'fleet-device.json')

// Active device id: FLEET_DEVICE env wins, else the saved state file. Returns null
// if neither is set (callers decide whether that's fatal).
export function resolveDevice() {
  const env = process.env.FLEET_DEVICE
  if (env) return env
  try { const s = readJson(DEVICE_STATE); if (s && s.device) return s.device } catch {}
  return null
}

// Remember which machine this is, so later commands need no -Device / FLEET_DEVICE.
export function writeDevice(cfg, id) {
  if (!cfg.devicesById[id]) throw new Error(`unknown device "${id}" (have: ${Object.keys(cfg.devicesById).join(', ')})`)
  fs.writeFileSync(DEVICE_STATE, JSON.stringify({ device: id, at: new Date().toISOString() }, null, 2))
  return id
}

// Which device is this process? FLEET_DEVICE env, else the saved state file.
export function thisDevice(cfg) {
  const id = resolveDevice()
  if (!id) die('No device set. Run `fleet device HP|DELL` once, pass --device, or set FLEET_DEVICE.')
  const dev = cfg.devicesById[id]
  if (!dev) die(`device "${id}" is not in config/devices.json`)
  return dev
}
