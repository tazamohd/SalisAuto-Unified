/** Shift templates and staff rotation: the reads and writes behind the
 *  Rotation view.
 *
 *  `/rotation`, the three resources under it and the two generation actions are
 *  bespoke routes, not registered collections, so — as `hr/api.ts` documents —
 *  each is sent with `apiCall`, through the same `request()` and bearer token
 *  the collections use. The view only exists in a live build. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiCall } from '@/data/api-call'
import { queryKeys } from '@/data/useCollection'

type RotationGenerate = { branchId: string; from: string; to: string }

/* The answers, as `packages/contract/src/entities/rotation.ts` declares them;
 * the app does not import that package. */

export interface ShiftTemplate {
  id: string
  branchId: string | null
  code: string
  name: string
  nameAr: string | null
  startMinute: number
  endMinute: number
  breakMinutes: number
  roleLabel: string | null
  active: boolean
}

export interface RotationPattern {
  id: string
  branchId: string
  name: string
  nameAr: string | null
  anchorDate: string
  days: (string | null)[]
  active: boolean
  notes: string | null
}

export interface RotationAssignment {
  id: string
  patternId: string
  employeeId: string
  employeeName: string
  offsetDays: number
  effectiveFrom: string
  effectiveTo: string | null
}

export interface RotationOverview {
  templates: ShiftTemplate[]
  patterns: RotationPattern[]
  assignments: RotationAssignment[]
}

export interface RotationShift {
  employeeName: string
  workDate: string
  startMinute: number
  endMinute: number
}

/** What a generation did, or (for a preview) would do. `skippedClash` is one
 *  number on purpose: saying whose shift, where or when it clashed with would
 *  disclose rosters the caller may not be allowed to read. */
export interface RotationResult {
  created: number
  /** Earlier rotation drafts in the range that this run removed first. */
  replaced: number
  skippedClash: number
  skippedLeave: number
  /** Rotation days left alone: published, or edited, moved or deleted by hand. */
  kept: number
  /** Assigned people who are no longer active at this branch. */
  skippedPeople: number
  shifts: RotationShift[]
}

export type RotationResource = 'shift-templates' | 'rotation-patterns' | 'rotation-assignments'

export function useRotationOverview(branchId: string) {
  return useQuery({
    queryKey: ['rotation', branchId],
    queryFn: () => apiCall<RotationOverview>('GET', `rotation?branchId=${encodeURIComponent(branchId)}`),
    enabled: Boolean(branchId),
  })
}

/** Create (no `id`), change (`id` and `body`) or delete (`id` alone). Removing
 *  an assignment also removes drafts, so the roster is read again. */
export function useRotationWrite() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ resource, id, body }: { resource: RotationResource; id?: string; body?: unknown }) =>
      apiCall<unknown>(
        id ? (body === undefined ? 'DELETE' : 'PATCH') : 'POST',
        id ? `${resource}/${encodeURIComponent(id)}` : resource,
        { body },
      ),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['rotation'] }),
        client.invalidateQueries({ queryKey: queryKeys.all('staffSchedules') }),
      ]),
  })
}

export function useRotationRun() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ action, input }: { action: 'preview' | 'generate'; input: RotationGenerate }) =>
      apiCall<RotationResult>('POST', `rotation/${action}`, { body: input }),
    onSuccess: (_result, { action }) =>
      action === 'generate' ? client.invalidateQueries({ queryKey: queryKeys.all('staffSchedules') }) : undefined,
  })
}
