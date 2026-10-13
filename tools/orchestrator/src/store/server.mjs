// Local-server store. Talks to coord-server.mjs running on one device (e.g. the
// Dell) over the LAN. The server owns the ledger file and serializes every
// transaction behind a mutex, so devices never need to think about concurrency.
import { emptyLedger } from './index.mjs'

export class ServerStore {
  constructor(cfg) {
    this.cfg = cfg
    this.base = cfg.store.server.url.replace(/\/$/, '')
    this.token = process.env.FLEET_SERVER_TOKEN || ''
  }

  headers() {
    return { 'content-type': 'application/json', ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) }
  }

  async read() {
    const res = await fetch(`${this.base}/ledger`, { headers: this.headers() })
    if (!res.ok) throw new Error(`coord-server read failed: ${res.status} ${await res.text()}`)
    return { ...emptyLedger(), ...(await res.json()) }
  }

  // The server applies a transaction by name on its side; the client sends the
  // intent + payload and gets back the updated snapshot. The actual mutations
  // run server-side via the same core modules, so logic stays in one place.
  async transaction(fn, opts = {}) {
    // For the server backend, the caller's fn runs client-side against a
    // snapshot the server hands out under a lock, then we post the result back
    // with the lock token. The server rejects a stale token (optimistic lock).
    const lockRes = await fetch(`${this.base}/ledger/lock`, { method: 'POST', headers: this.headers() })
    if (!lockRes.ok) throw new Error(`coord-server lock failed: ${lockRes.status}`)
    const { lock, ledger } = await lockRes.json()
    const full = { ...emptyLedger(), ...ledger }
    let result
    try {
      result = await fn(full)
    } catch (e) {
      await fetch(`${this.base}/ledger/unlock`, { method: 'POST', headers: this.headers(), body: JSON.stringify({ lock }) })
      throw e
    }
    const commit = await fetch(`${this.base}/ledger/commit`, {
      method: 'POST', headers: this.headers(),
      body: JSON.stringify({ lock, ledger: full, message: opts.message || 'update' }),
    })
    if (!commit.ok) throw new Error(`coord-server commit failed: ${commit.status} ${await commit.text()}`)
    return result
  }
}
