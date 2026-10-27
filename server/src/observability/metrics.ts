/** Prometheus metrics, rendered by hand in text exposition format 0.0.4.
 *
 *  Hand-rolled rather than `prom-client` because this is one counter, one
 *  histogram and a dozen process gauges, and a dependency is a lockfile change,
 *  a supply-chain surface and an upgrade treadmill for about 150 lines. The
 *  format is small and stable: https://prometheus.io/docs/instrumenting/exposition_formats/
 *
 *  Label policy — the part that matters more than the numbers:
 *
 *    method        one of seven verbs, anything else is `OTHER`, so a client
 *                  cannot mint unbounded series with made-up methods.
 *    route         the caller passes the *route template* (`/api/v1/customers/:id`)
 *                  or `unmatched`, never the request URL. A URL carries ids,
 *                  phone numbers in query strings and, through ids, which
 *                  tenant was active — none of which may leave the process in
 *                  a scrape, and all of which would explode cardinality.
 *    status_class  `2xx` … `5xx`, not the exact code.
 *
 *  No tenant id, user id or organization appears in any label. Per-tenant
 *  metrics would disclose which tenants exist and how busy they are to anyone
 *  holding the scrape token, which is an operations credential, not a tenant
 *  one.
 *
 *  One registry per app instance, never a module singleton: the test suites
 *  build several apps in one process and must not see each other's counts.
 */
import { monitorEventLoopDelay, type IntervalHistogram } from 'node:perf_hooks'

/** The histogram's bucket boundaries, in seconds.
 *
 *  Two of them (0.3 s and 0.8 s) bracket the latency objectives the pilot SLO
 *  set proposes — the interactive read budget and the sign-in budget. A
 *  `histogram_quantile` computed over a bucket that spans the objective
 *  interpolates a number nobody can act on: with only 0.25 s and 0.5 s around
 *  it, "p95 ≤ 300 ms" and "p95 ≤ 500 ms" read off the same histogram, and the
 *  alert cannot tell which one the service broke. The boundaries the objectives
 *  are written against are therefore boundaries the histogram carries. */
export const DURATION_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.3, 0.5, 0.8, 1, 2.5, 5, 10] as const

const METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'])

export function normalizeMethod(method: string): string {
  const upper = method.toUpperCase()
  return METHODS.has(upper) ? upper : 'OTHER'
}

export function statusClass(code: number): string {
  const klass = Math.floor(code / 100)
  return klass >= 1 && klass <= 5 ? `${klass}xx` : 'other'
}

/** Label-value escaping per the exposition format: backslash, double quote
 *  and newline. */
export function escapeLabelValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')
}

function labels(pairs: [string, string][]): string {
  if (pairs.length === 0) return ''
  return `{${pairs.map(([k, v]) => `${k}="${escapeLabelValue(v)}"`).join(',')}}`
}

/** Prometheus float formatting: integers stay integers, the rest as JS prints
 *  them; non-finite values use the format's spellings. */
function num(value: number): string {
  if (Number.isNaN(value)) return 'NaN'
  if (value === Infinity) return '+Inf'
  if (value === -Infinity) return '-Inf'
  return String(value)
}

interface Series {
  method: string
  route: string
  statusClass: string
  count: number
  sum: number
  /** Non-cumulative per-bucket counts; the last slot is the +Inf overflow. */
  buckets: number[]
}

export class MetricsRegistry {
  private readonly series = new Map<string, Series>()
  private readonly loop: IntervalHistogram

  constructor() {
    this.loop = monitorEventLoopDelay({ resolution: 20 })
    this.loop.enable()
  }

  observeRequest(sample: { method: string; route: string; statusCode: number; seconds: number }): void {
    const method = normalizeMethod(sample.method)
    const klass = statusClass(sample.statusCode)
    const key = `${method}\u0000${sample.route}\u0000${klass}`
    let s = this.series.get(key)
    if (!s) {
      s = { method, route: sample.route, statusClass: klass, count: 0, sum: 0, buckets: new Array(DURATION_BUCKETS.length + 1).fill(0) }
      this.series.set(key, s)
    }
    const seconds = Number.isFinite(sample.seconds) && sample.seconds >= 0 ? sample.seconds : 0
    s.count += 1
    s.sum += seconds
    let index = DURATION_BUCKETS.findIndex((le) => seconds <= le)
    if (index === -1) index = DURATION_BUCKETS.length
    s.buckets[index] = (s.buckets[index] ?? 0) + 1
  }

  /** Stops the event-loop sampler; call on app close so tests leak no timers. */
  close(): void {
    this.loop.disable()
  }

  render(): string {
    const out: string[] = []
    const ordered = [...this.series.values()].sort((a, b) =>
      a.route === b.route ? (a.method + a.statusClass).localeCompare(b.method + b.statusClass) : a.route.localeCompare(b.route),
    )

    out.push('# HELP http_requests_total HTTP requests served, by method, route template and status class.')
    out.push('# TYPE http_requests_total counter')
    for (const s of ordered) {
      const l = labels([
        ['method', s.method],
        ['route', s.route],
        ['status_class', s.statusClass],
      ])
      out.push(`http_requests_total${l} ${num(s.count)}`)
    }

    out.push('# HELP http_request_duration_seconds HTTP request duration in seconds, by method, route template and status class.')
    out.push('# TYPE http_request_duration_seconds histogram')
    for (const s of ordered) {
      const base: [string, string][] = [
        ['method', s.method],
        ['route', s.route],
        ['status_class', s.statusClass],
      ]
      let cumulative = 0
      DURATION_BUCKETS.forEach((le, i) => {
        cumulative += s.buckets[i] ?? 0
        out.push(`http_request_duration_seconds_bucket${labels([...base, ['le', String(le)]])} ${cumulative}`)
      })
      cumulative += s.buckets[DURATION_BUCKETS.length] ?? 0
      out.push(`http_request_duration_seconds_bucket${labels([...base, ['le', '+Inf']])} ${cumulative}`)
      out.push(`http_request_duration_seconds_sum${labels(base)} ${num(s.sum)}`)
      out.push(`http_request_duration_seconds_count${labels(base)} ${num(s.count)}`)
    }

    const cpu = process.cpuUsage()
    const mem = process.memoryUsage()
    const gauge = (name: string, help: string, type: 'gauge' | 'counter', value: number, l = '') => {
      out.push(`# HELP ${name} ${help}`)
      out.push(`# TYPE ${name} ${type}`)
      out.push(`${name}${l} ${num(value)}`)
    }
    gauge('process_cpu_user_seconds_total', 'User CPU time spent, in seconds.', 'counter', cpu.user / 1e6)
    gauge('process_cpu_system_seconds_total', 'System CPU time spent, in seconds.', 'counter', cpu.system / 1e6)
    gauge('process_cpu_seconds_total', 'Total user and system CPU time spent, in seconds.', 'counter', (cpu.user + cpu.system) / 1e6)
    gauge('process_resident_memory_bytes', 'Resident memory size, in bytes.', 'gauge', mem.rss)
    gauge(
      'process_start_time_seconds',
      'Start time of the process since the Unix epoch, in seconds.',
      'gauge',
      Math.round(Date.now() / 1000 - process.uptime()),
    )
    gauge('process_uptime_seconds', 'Process uptime, in seconds.', 'gauge', process.uptime())
    gauge('nodejs_heap_size_total_bytes', 'V8 heap size, in bytes.', 'gauge', mem.heapTotal)
    gauge('nodejs_heap_size_used_bytes', 'V8 heap used, in bytes.', 'gauge', mem.heapUsed)
    gauge('nodejs_external_memory_bytes', 'Memory of C++ objects bound to JavaScript, in bytes.', 'gauge', mem.external)

    out.push('# HELP nodejs_eventloop_lag_seconds Event loop delay percentiles since start, in seconds.')
    out.push('# TYPE nodejs_eventloop_lag_seconds gauge')
    for (const q of [0.5, 0.99]) {
      const ns = this.loop.percentile(q * 100)
      out.push(`nodejs_eventloop_lag_seconds${labels([['quantile', String(q)]])} ${num(Number.isFinite(ns) ? ns / 1e9 : 0)}`)
    }

    out.push('# HELP nodejs_version_info Node.js version.')
    out.push('# TYPE nodejs_version_info gauge')
    out.push(`nodejs_version_info${labels([['version', process.version]])} 1`)

    return `${out.join('\n')}\n`
  }
}
