// Supabase-backed store. Uses the PostgREST REST API (no SDK dependency) against
// a single state row with an integer version column for optimistic locking:
// transaction reads {ledger, version}, runs fn, then UPDATEs ... WHERE version =
// old. If another device committed first the update matches zero rows and we
// retry. Device-independent and real-time-friendly.
//
// Needs SUPABASE_URL and SUPABASE_SERVICE_KEY in the environment, and the table
// from supabase/schema.sql. The service key is used server-side only (on your
// own laptops) and must never be committed — it is read from env.
import { emptyLedger } from './index.mjs'

export class SupabaseStore {
  constructor(cfg) {
    this.cfg = cfg
    this.s = cfg.store.supabase
    this.url = (process.env[this.s.urlEnv] || '').replace(/\/$/, '')
    this.key = process.env[this.s.serviceKeyEnv] || ''
    this.table = `${this.s.tablePrefix}state`
    if (!this.url || !this.key) {
      throw new Error(`Supabase store needs ${this.s.urlEnv} and ${this.s.serviceKeyEnv} in the environment`)
    }
  }

  headers(extra = {}) {
    return {
      apikey: this.key,
      authorization: `Bearer ${this.key}`,
      'content-type': 'application/json',
      ...extra,
    }
  }

  async fetchRow() {
    const res = await fetch(`${this.url}/rest/v1/${this.table}?id=eq.1&select=ledger,version`, { headers: this.headers() })
    if (!res.ok) throw new Error(`supabase read failed: ${res.status} ${await res.text()}`)
    const rows = await res.json()
    if (!rows.length) {
      // Seed the single state row on first use.
      const seed = { id: 1, version: 0, ledger: emptyLedger() }
      const ins = await fetch(`${this.url}/rest/v1/${this.table}`, {
        method: 'POST', headers: this.headers({ prefer: 'return=representation' }), body: JSON.stringify(seed),
      })
      if (!ins.ok) throw new Error(`supabase seed failed: ${ins.status} ${await ins.text()}`)
      return { ledger: emptyLedger(), version: 0 }
    }
    return { ledger: { ...emptyLedger(), ...rows[0].ledger }, version: rows[0].version }
  }

  async read() {
    return (await this.fetchRow()).ledger
  }

  async transaction(fn) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const { ledger, version } = await this.fetchRow()
      const result = await fn(ledger)
      const res = await fetch(
        `${this.url}/rest/v1/${this.table}?id=eq.1&version=eq.${version}`,
        {
          method: 'PATCH',
          headers: this.headers({ prefer: 'return=representation' }),
          body: JSON.stringify({ ledger, version: version + 1 }),
        },
      )
      if (!res.ok) throw new Error(`supabase commit failed: ${res.status} ${await res.text()}`)
      const updated = await res.json()
      if (updated.length) return result // our version matched; committed
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1))) // lost the race; retry
    }
    throw new Error('supabase store: optimistic lock contention after 5 attempts')
  }
}
