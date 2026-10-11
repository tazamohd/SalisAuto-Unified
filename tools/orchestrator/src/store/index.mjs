// Store factory. Every adapter implements the same tiny interface:
//
//   await store.read()            -> { tasks, usage, humanQueue, events }  (snapshot)
//   await store.transaction(fn)   -> load, run fn(ledger) which mutates it,
//                                    persist atomically, return the result.
//
// `transaction` is where each backend handles concurrency so two devices never
// clobber each other. Everything above the store (scheduler, runner, review,
// dashboard) is identical regardless of which backend is active.
import { GitStore } from './git.mjs'
import { ServerStore } from './server.mjs'
import { SupabaseStore } from './supabase.mjs'

export function makeStore(cfg) {
  switch (cfg.store.active) {
    case 'git': return new GitStore(cfg)
    case 'server': return new ServerStore(cfg)
    case 'supabase': return new SupabaseStore(cfg)
    default: throw new Error(`unknown store: ${cfg.store.active}`)
  }
}

// Shared empty ledger shape used by every adapter on first run.
export function emptyLedger() {
  return { tasks: [], usage: {}, humanQueue: [], events: [] }
}
