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

  const byId = (arr) => Object.fromEntries(arr.map((x) => [x.id, x]))
  _cfg = {
    ...main,
    devices,
    agents,
    devicesById: byId(devices),
    agentsById: byId(agents),
    workers: agents.filter((a) => a.kind === 'worker'),
    reviewers: agents.filter((a) => a.kind === 'reviewer'),
  }
  return _cfg
}

// Which device is this process? From FLEET_DEVICE env, must match a device id.
export function thisDevice(cfg) {
  const id = process.env.FLEET_DEVICE
  if (!id) die('FLEET_DEVICE is not set. Run via run.ps1, or set it to HP or DELL.')
  const dev = cfg.devicesById[id]
  if (!dev) die(`FLEET_DEVICE="${id}" is not in config/devices.json`)
  return dev
}
