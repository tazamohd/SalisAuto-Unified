import { useQuery } from '@tanstack/react-query'
import type { RepositoryError } from '@/data/repository'
import {
  opsApi,
  type BayBoard,
  type TechnicianBoard,
  type UnassignedJobs,
  type ChecklistSummary,
  type LoanerSummary,
  type PartWarrantySettings,
  type QcResults,
  type QcSummary,
  type ServiceTemplateSummary,
  type StorageSummary,
  type TyreSummary,
  type WalkaroundSummary,
} from './ops-api'

/** The server-computed reads of pack AC (§A10), through TanStack Query.
 *
 *  No fixture fallback, deliberately. `opsApi` is null on a build with no API,
 *  so every hook stays disabled there and the screen shows the honest note
 *  naming the endpoint instead of a figure counted from the rows it holds.
 *
 *  Each hook is named for the endpoint it reads so the registry builder
 *  (`REPORT_HOOK_CALL` in `scripts/build-registry.mjs`) records what backs the
 *  screen. */
function live<T>(key: string, read: (api: NonNullable<typeof opsApi>) => Promise<T>) {
  return {
    queryKey: ['workshop-ops', key],
    queryFn: () => read(opsApi!),
    enabled: opsApi !== null,
  }
}

/** The floor changes while the board is open, so its three reads repeat. */
const FLOOR_REFRESH_MS = 60_000

export const useTechnicianBoard = (allowed: boolean) => {
  const read = live('technician-board', (api) => api.technicianBoard())
  return useQuery<TechnicianBoard, RepositoryError>({
    ...read,
    enabled: read.enabled && allowed,
    refetchInterval: FLOOR_REFRESH_MS,
  })
}

export const useUnassignedJobs = () =>
  useQuery<UnassignedJobs, RepositoryError>({
    ...live('unassigned-jobs', (api) => api.unassignedJobs()),
    refetchInterval: FLOOR_REFRESH_MS,
  })

export const useBayBoard = () =>
  useQuery<BayBoard, RepositoryError>({
    ...live('bay-board', (api) => api.bayBoard()),
    refetchInterval: FLOOR_REFRESH_MS,
  })
export const useQcResults = () => useQuery<QcResults, RepositoryError>(live('qc-results', (api) => api.qcResults()))
export const useQcSummary = () => useQuery<QcSummary, RepositoryError>(live('qc-summary', (api) => api.qcSummary()))
export const useChecklistSummary = () =>
  useQuery<ChecklistSummary, RepositoryError>(live('checklist-summary', (api) => api.checklistSummary()))
export const useWalkaroundSummary = () =>
  useQuery<WalkaroundSummary, RepositoryError>(live('walkaround-summary', (api) => api.walkaroundSummary()))
export const useServiceTemplateSummary = () =>
  useQuery<ServiceTemplateSummary, RepositoryError>(live('service-template-summary', (api) => api.serviceTemplateSummary()))
export const useTyreSummary = () => useQuery<TyreSummary, RepositoryError>(live('tyre-summary', (api) => api.tyreSummary()))
export const useStorageSummary = () =>
  useQuery<StorageSummary, RepositoryError>(live('storage-summary', (api) => api.storageSummary()))
export const useLoanerSummary = () =>
  useQuery<LoanerSummary, RepositoryError>(live('loaner-summary', (api) => api.loanerSummary()))
/** GL-07 — whether the garage requires part photos before a part line closes. */
export const usePartWarrantySettings = () =>
  useQuery<PartWarrantySettings, RepositoryError>(live('part-warranty-settings', (api) => api.partWarrantySettings()))
