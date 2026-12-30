/** Staff certificates and training sessions: the calls and their hooks.
 *
 *  None of these is a registered collection: the certificate and session routes
 *  carry their own rules, and the two `mine` reads are authorised by who is
 *  signed in. Sent with `apiCall`, refused outright in a build with no API.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiCall, apiDownload } from '@/data/api-call'
import { RepositoryError, isLive } from '@/data/repository'
import { queryKeys } from '@/data/useCollection'
import type {
  CertificateTypeCreate,
  CertificateTypeRow,
  CertificateTypeUpdate,
  EmployeeCertificateCreate,
  EmployeeCertificateRow,
  MyTrainingRow,
  TrainingAttendance,
  TrainingSessionCreate,
  TrainingSessionRow,
  TrainingSessionUpdate,
} from '@contract'

export interface CertificateList {
  /** False when the person has no employee record to hold certificates on. */
  linked: boolean
  rows: EmployeeCertificateRow[]
}

export interface MyTrainingList {
  linked: boolean
  rows: MyTrainingRow[]
}

const KEY = 'certifications'
const SESSIONS = 'trainingSessions'

function useRead<T>(key: readonly unknown[], path: string, enabled = true) {
  return useQuery<T, RepositoryError>({
    queryKey: key,
    queryFn: () => apiCall<T>('GET', path),
    enabled: isLive && enabled,
  })
}

export const useCertificateTypes = () => useRead<{ rows: CertificateTypeRow[] }>([KEY, 'types'], 'certifications/types')
export const useCertificates = () => useRead<CertificateList>([KEY, 'records'], 'certifications/records')
export const useTechnicianCertificates = (technicianId: string, enabled: boolean) =>
  useRead<CertificateList>(
    [KEY, 'technician', technicianId],
    `certifications/records?technicianId=${encodeURIComponent(technicianId)}`,
    enabled && Boolean(technicianId),
  )
export const useMyCertificates = () => useRead<CertificateList>([KEY, 'mine'], 'certifications/mine')
export const useMyTraining = () => useRead<MyTrainingList>([SESSIONS, 'mine'], 'training/mine')
export const useTrainingSessions = () => useRead<{ rows: TrainingSessionRow[] }>([SESSIONS, 'list'], 'training/sessions')

/** A write that refreshes what it changed. */
function useWrite<TInput>(run: (input: TInput) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation<unknown, RepositoryError, TInput>({
    mutationFn: run,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: [KEY] }),
        client.invalidateQueries({ queryKey: [SESSIONS] }),
        client.invalidateQueries({ queryKey: queryKeys.all('trainingEnrolments') }),
      ])
    },
  })
}

const id = encodeURIComponent

export const useSaveCertificateType = () =>
  useWrite<{ id?: string; input: CertificateTypeCreate | CertificateTypeUpdate }>((v) =>
    v.id
      ? apiCall('PATCH', `certifications/types/${id(v.id)}`, { body: v.input })
      : apiCall('POST', 'certifications/types', { body: v.input }),
  )

/** Uploads the scan first, when there is one, then records the certificate
 *  naming it. */
export const useRecordCertificate = () =>
  useWrite<{ input: EmployeeCertificateCreate; file: File | null }>(async ({ input, file }) => {
    const documentId = file ? await uploadCertificateDocument(input.employeeId, file) : input.documentId
    return apiCall('POST', 'certifications/records', { body: { ...input, documentId } })
  })

async function uploadCertificateDocument(employeeId: string, file: File): Promise<string> {
  const body = new FormData()
  body.append('file', file)
  const filed = await apiCall<{ documentId: string }>('POST', 'certifications/documents', {
    body,
    query: { employeeId },
  })
  return filed.documentId
}

export const useAttachDocument = () =>
  useWrite<{ certificateId: string; employeeId: string; file: File }>(async (v) => {
    const documentId = await uploadCertificateDocument(v.employeeId, v.file)
    return apiCall('PATCH', `certifications/records/${id(v.certificateId)}`, { body: { documentId } })
  })

export const useRevokeCertificate = () =>
  useWrite<{ certificateId: string; reason: string }>((v) =>
    apiCall('POST', `certifications/records/${id(v.certificateId)}/revoke`, { body: { reason: v.reason } }),
  )

export async function openCertificateDocument(certificateId: string): Promise<void> {
  const blob = await apiDownload(`certifications/records/${id(certificateId)}/file`)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  /* `application/pdf` -> `.pdf`, so the saved file opens. */
  const extension = blob.type.split('/')[1]?.replace('jpeg', 'jpg')
  link.download = `certificate-${certificateId}${extension ? `.${extension}` : ''}`
  link.click()
  URL.revokeObjectURL(url)
}

export const useCreateSession = () =>
  useWrite<TrainingSessionCreate>((input) => apiCall('POST', 'training/sessions', { body: input }))
export const useUpdateSession = () =>
  useWrite<{ sessionId: string; input: TrainingSessionUpdate }>((v) =>
    apiCall('PATCH', `training/sessions/${id(v.sessionId)}`, { body: v.input }),
  )
export const useBookSeat = () =>
  useWrite<{ sessionId: string; employeeId: string }>((v) =>
    apiCall('POST', `training/sessions/${id(v.sessionId)}/enrolments`, { body: { employeeId: v.employeeId } }),
  )
export const useRemoveBooking = () =>
  useWrite<{ sessionId: string; enrolmentId: string }>((v) =>
    apiCall('DELETE', `training/sessions/${id(v.sessionId)}/enrolments/${id(v.enrolmentId)}`),
  )
export const useRecordAttendance = () =>
  useWrite<{ sessionId: string; enrolmentId: string; attendance: TrainingAttendance }>((v) =>
    apiCall('PATCH', `training/sessions/${id(v.sessionId)}/enrolments/${id(v.enrolmentId)}`, {
      body: { attendance: v.attendance },
    }),
  )
