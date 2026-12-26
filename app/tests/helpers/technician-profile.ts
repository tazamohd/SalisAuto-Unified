import type { KpiBucket, KpiFigures, TechnicianOverview, TechnicianOverviewWeek } from '@contract'

const figures = (clockedMinutes: number, billedMinutes: number): KpiFigures => ({
  clockedMinutes,
  billedMinutes,
  scheduledMinutes: null,
  availableMinutes: null,
  utilisationBps: null,
  billedToClockedBps: clockedMinutes > 0 ? Math.round((billedMinutes * 10_000) / clockedMinutes) : null,
})

/** A week from Sunday 1 March 2026 plus `offset` days; the rest are empty. */
function week(offset: number, worked: readonly (readonly [number, number])[], leftOutOpenShift = false): TechnicianOverviewWeek {
  const days: KpiBucket[] = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 2, 1 + offset + index)).toISOString().slice(0, 10)
    return { start: date, end: date, ...figures(...(worked[index] ?? [0, 0] as const)) }
  })
  const sum = (key: 'clockedMinutes' | 'billedMinutes') => days.reduce((total, day) => total + day[key], 0)
  const totals = figures(sum('clockedMinutes'), sum('billedMinutes'))
  return { start: days[0]!.start, end: days[6]!.start, days, totals, efficiencyBps: totals.billedToClockedBps, leftOutOpenShift }
}

/** What `GET /reports/technician-kpis/:id/board` answers for a technician at
 *  work on Monday 2 March 2026. */
export function technicianOverviewFixture(over: Partial<TechnicianOverview> = {}): TechnicianOverview {
  const job = { code: 'JC-26-0002', vehicle: 'Camry' }
  return {
    technicianId: 't1',
    timeZone: 'Asia/Riyadh',
    today: '2026-03-02',
    efficiencyTargetPct: null,
    presence: 'working',
    openShift: { day: '2026-03-02', minutes: 270 },
    person: { nameAr: 'سعيد الزهراني', title: 'Senior technician' },
    bay: { name: 'Bay 1', nameAr: 'منصة 1' },
    shifts: [{ startMinute: 480, endMinute: 1080 }],
    week: week(0, [[510, 450]], true),
    lastWeek: week(-7, [[480, 240], [480, 300]]),
    comebacks: { completedJobs: 19, comebackJobs: 1, reworkBps: 526 },
    log: ([
      { at: '2026-03-02T04:58:00.000Z', kind: 'clock_in', endedAt: null, minutes: null, job: null, pause: null },
      {
        at: '2026-03-02T05:05:00.000Z',
        kind: 'job_start',
        endedAt: '2026-03-02T06:20:00.000Z',
        minutes: 75,
        job: { code: 'JC-26-0001', vehicle: 'Sonata' },
        pause: null,
      },
      { at: '2026-03-02T06:25:00.000Z', kind: 'job_start', endedAt: null, minutes: 235, job, pause: null },
      {
        at: '2026-03-02T09:05:00.000Z',
        kind: 'job_pause',
        endedAt: '2026-03-02T09:25:00.000Z',
        minutes: 20,
        job,
        pause: { reasonEn: 'Prayer', reasonAr: 'صلاة', counts: 'yes' },
      },
      { at: '2026-03-02T09:25:00.000Z', kind: 'job_resume', endedAt: null, minutes: null, job, pause: null },
    ] as const).map((line) => ({ carriedOver: false, paused: false, ...line })),
    fasterService: { service: 'repair', jobs: 12, fasterBps: 1800 },
    ...over,
  }
}
