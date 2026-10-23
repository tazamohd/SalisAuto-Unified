import { useQuery } from '@tanstack/react-query'
import type { RepositoryError } from '@/data/repository'
import {
  opsApi,
  type BayBoard,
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

export const useBayBoard = () => useQuery<BayBoard, RepositoryError>(live('bay-board', (api) => api.bayBoard()))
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
