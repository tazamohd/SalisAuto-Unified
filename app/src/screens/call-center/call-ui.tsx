import type { CallDirection, CallOutcome } from '@/data/repository'

/** Shared labels for the call-centre screens (BLK-013 wave 2, pack AG). */
export const OUTCOME_LABEL: Record<CallOutcome, string> = {
  resolved: 'Resolved',
  follow_up: 'Needs follow-up',
  booked: 'Appointment booked',
  no_answer: 'No answer',
  voicemail: 'Voicemail',
  wrong_number: 'Wrong number',
}

export const DIRECTION_LABEL: Record<CallDirection, string> = {
  inbound: 'Inbound',
  outbound: 'Outbound',
}

/** Local midnight as an ISO instant — "today" is the agent's own day. */
export function startOfToday(): string {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
}

/** `185` → `3:05`; a call with no recorded duration shows a dash. */
export function Duration({ seconds }: { seconds: number | null }) {
  if (seconds === null) return <span className="text-muted">—</span>
  return (
    <span dir="ltr" className="font-mono text-[12.5px]">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  )
}
