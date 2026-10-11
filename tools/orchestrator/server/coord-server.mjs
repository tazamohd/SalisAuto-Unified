#!/usr/bin/env node
// coord-server — the local coordination backend (store.active = "server").
//
// Run this on ONE device (e.g. the Dell, if it stays on) and point the other
// device's orchestrator.config.json store.server.url at this machine's LAN
// address. It owns one ledger file and serializes every transaction behind a
// single lock token, so devices never need to reason about concurrency.
//
//   FLEET_SERVER_TOKEN=secret node tools/orchestrator/server/coord-server.mjs
//
// Endpoints (all JSON, Bearer-authed if FLEET_SERVER_TOKEN is set):
//   GET  /ledger          -> current ledger snapshot
//   POST /ledger/lock     -> { lock, ledger }   (acquire the write lock)
//   POST /ledger/commit   -> { ok }             body { lock, ledger }
//   POST /ledger/unlock   -> { ok }             body { lock }
//   GET  /health          -> { ok, locked }
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DATA = process.env.FLEET_SERVER_DATA || path.join(HERE, 'ledger.json')
const PORT = Number(process.env.FLEET_SERVER_PORT || 7420)
const TOKEN = process.env.FLEET_SERVER_TOKEN || ''

const EMPTY = { tasks: [], usage: {}, humanQueue: [], events: [] }
let lock = null // { token, at }
let lockTimer = null

function readLedger() {
  try { return { ...EMPTY, ...JSON.parse(fs.readFileSync(DATA, 'utf8')) } } catch { return { ...EMPTY } }
}
function writeLedger(l) {
  const tmp = `${DATA}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(l, null, 2))
  fs.renameSync(tmp, DATA)
}
function authed(req) {
  if (!TOKEN) return true
  return (req.headers.authorization || '') === `Bearer ${TOKEN}`
}
function clearLock() { lock = null; if (lockTimer) { clearTimeout(lockTimer); lockTimer = null } }
function armLockTimeout() {
  if (lockTimer) clearTimeout(lockTimer)
  // Stale-lock guard: a crashed client must not wedge the fleet forever.
  lockTimer = setTimeout(() => { console.warn('lock expired, releasing'); clearLock() }, 10 * 60_000)
}

async function body(req) {
  const chunks = []
  for await (const c of req) chunks.push(c)
  if (!chunks.length) return {}
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { return {} }
}
function send(res, code, obj) { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }

const server = http.createServer(async (req, res) => {
  if (!authed(req)) return send(res, 401, { error: 'unauthorized' })
  const url = req.url.split('?')[0]
  try {
    if (req.method === 'GET' && url === '/health') return send(res, 200, { ok: true, locked: !!lock })
    if (req.method === 'GET' && url === '/ledger') return send(res, 200, readLedger())

    if (req.method === 'POST' && url === '/ledger/lock') {
      if (lock) return send(res, 423, { error: 'locked', since: lock.at })
      lock = { token: crypto.randomUUID(), at: new Date().toISOString() }
      armLockTimeout()
      return send(res, 200, { lock: lock.token, ledger: readLedger() })
    }
    if (req.method === 'POST' && url === '/ledger/commit') {
      const b = await body(req)
      if (!lock || b.lock !== lock.token) return send(res, 409, { error: 'stale-or-missing-lock' })
      writeLedger({ ...EMPTY, ...b.ledger })
      clearLock()
      return send(res, 200, { ok: true })
    }
    if (req.method === 'POST' && url === '/ledger/unlock') {
      const b = await body(req)
      if (lock && b.lock === lock.token) clearLock()
      return send(res, 200, { ok: true })
    }
    send(res, 404, { error: 'not found' })
  } catch (e) {
    send(res, 500, { error: e.message })
  }
})

server.listen(PORT, () => {
  console.log(`coord-server on :${PORT}  data=${DATA}  auth=${TOKEN ? 'on' : 'OFF (set FLEET_SERVER_TOKEN)'}`)
})
