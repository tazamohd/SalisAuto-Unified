/** Staff certificates: the types HR manages, the certificates it records, the
 *  one a completed training course issues, and reading one's own.
 *
 *  A certificate is recorded by HR; nothing here asks an outside body about it.
 *  The route has checked the `hr` grant (or, for one's own, the identity)
 *  before any of this runs. Queries live in `certifications.repository.ts`.
 */
import { ulid } from 'ulid'
import {
  rules,
  type CertificateTypeCreate,
  type CertificateTypeRow,
  type CertificateTypeUpdate,
  type EmployeeCertificateCreate,
  type EmployeeCertificateRow,
  type EmployeeCertificateUpdate,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { orgDay } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import { ensureExpirySettings } from '../../expiry/engine'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { safeFileName, type DocumentStore } from '../../storage/documents'
import * as repo from './certifications.repository'
import type { CertificateRow, CertificateWithType, TypeRow } from './certifications.repository'

export type AuditMeta = Partial<RequestMeta>

const TYPE_ENTITY = 'certificate_type'
const ENTITY = 'employee_certificate'

const meta = (row: { id: string; version: number; createdAt: Date; updatedAt: Date }) => ({
  _id: row.id,
  _version: row.version,
  _createdAt: row.createdAt.toISOString(),
  _updatedAt: row.updatedAt.toISOString(),
})

export function presentType(row: TypeRow): CertificateTypeRow {
  return {
    ...meta(row),
    code: row.code,
    name: row.name,
    nameAr: row.nameAr,
    issuingBody: row.issuingBody,
    category: row.category as CertificateTypeRow['category'],
    validityMonths: row.validityMonths,
    reminderDays: row.reminderDays,
    requiresDocument: row.requiresDocument,
    issuedByCourseCode: row.issuedByCourseCode,
    active: row.active,
  }
}

function presentCertificate({ certificate, type }: CertificateWithType, today: string): EmployeeCertificateRow {
  const { state, daysLeft } = rules.certificateStateOn({
    revoked: certificate.status === 'revoked',
    expiresOn: certificate.expiresOn,
    reminderDays: type.reminderDays,
    today,
  })
  return {
    ...meta(certificate),
    employeeId: certificate.employeeId,
    employeeName: certificate.employeeName,
    certificateTypeId: certificate.certificateTypeId,
    typeName: type.name,
    typeNameAr: type.nameAr,
    certificateNumber: certificate.certificateNumber,
    issuedOn: certificate.issuedOn,
    expiresOn: certificate.expiresOn,
    state,
    daysLeft,
    source: certificate.source as EmployeeCertificateRow['source'],
    documentId: certificate.documentId,
    /* A course issues the certificate before anybody has a scan of it. */
    documentMissing: certificate.status === 'active' && type.requiresDocument && !certificate.documentId,
    notes: certificate.notes,
    revokedAt: certificate.revokedAt?.toISOString() ?? null,
    revokeReason: certificate.revokeReason,
  }
}

async function presentOne(tx: Tx, principal: Principal, row: CertificateRow): Promise<EmployeeCertificateRow> {
  const type = await repo.findType(tx, principal.orgId, row.certificateTypeId)
  if (!type) throw notFound('Certificate type')
  return presentCertificate({ certificate: row, type }, await orgDay(tx, principal.orgId))
}

/* ─────────────────────────────────────────────────────────────── types */

export async function listTypes(tx: Tx, principal: Principal): Promise<CertificateTypeRow[]> {
  return (await repo.listTypes(tx, principal.orgId)).map(presentType)
}

/** A linked course must be this organization's and name one type only. */
async function assertCourseFree(tx: Tx, orgId: string, courseCode: string, typeId?: string): Promise<void> {
  if (!(await repo.courseExists(tx, orgId, courseCode))) throw notFound('Training course')
  const other = await repo.findTypeByCourse(tx, orgId, courseCode)
  if (other && other.id !== typeId) {
    throw conflict('That course already issues another certificate type.', {
      en: 'That course already issues another certificate type.',
      ar: 'هذه الدورة تُصدر بالفعل نوع شهادة آخر.',
    })
  }
}

/** The next `CRT_` number nobody holds; HR may have typed one by hand. */
async function nextCode(tx: Tx, orgId: string): Promise<string> {
  await repo.lockTypeCodes(tx, orgId)
  const used = await repo.usedCodes(tx, orgId)
  const code = (n: number) => `CRT_${String(n).padStart(4, '0')}`
  let n = used.size + 1
  while (used.has(code(n))) n += 1
  return code(n)
}

export async function createType(
  tx: Tx,
  principal: Principal,
  input: CertificateTypeCreate,
  request: AuditMeta = {},
): Promise<CertificateTypeRow> {
  const { orgId } = principal
  const code = input.code ?? (await nextCode(tx, orgId))
  if (await repo.codeTaken(tx, orgId, code)) throw conflict('That certificate code is already in use.')
  if (input.issuedByCourseCode) await assertCourseFree(tx, orgId, input.issuedByCourseCode)
  const row = await repo.insertType(tx, {
    ...input,
    id: ulid(),
    orgId,
    /* Organization-wide, always. */
    branchId: null,
    code,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  const shown = presentType(row)
  await writeAudit(tx, { actor: principal, action: 'create', entity: TYPE_ENTITY, entityId: row.id, after: shown, ...request })
  return shown
}

export async function updateType(
  tx: Tx,
  principal: Principal,
  id: string,
  input: CertificateTypeUpdate,
  request: AuditMeta = {},
): Promise<CertificateTypeRow> {
  const before = await repo.findType(tx, principal.orgId, id)
  if (!before) throw notFound('Certificate type')
  if (input.issuedByCourseCode) await assertCourseFree(tx, principal.orgId, input.issuedByCourseCode, id)
  const row = await repo.updateType(tx, principal.orgId, id, { ...input, updatedBy: principal.userId })
  if (!row) throw notFound('Certificate type')
  const shown = presentType(row)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: TYPE_ENTITY,
    entityId: id,
    before: presentType(before),
    after: shown,
    ...request,
  })
  return shown
}

/* ──────────────────────────────────────────────────────── certificates */

export async function listCertificates(
  tx: Tx,
  principal: Principal,
  employeeId?: string,
): Promise<EmployeeCertificateRow[]> {
  if (employeeId && !(await repo.findEmployee(tx, principal.orgId, employeeId))) throw notFound('Employee')
  const rows = await repo.listCertificates(tx, principal.orgId, employeeId)
  const today = await orgDay(tx, principal.orgId)
  return rows.map((row) => presentCertificate(row, today))
}

/** The certificates of the employee record linked to this login. `linked` is
 *  false when there is none, which is not the same as holding nothing. */
async function certificatesOfUser(
  tx: Tx,
  principal: Principal,
  userId: string | null,
): Promise<{ linked: boolean; rows: EmployeeCertificateRow[] }> {
  const employee = userId ? await repo.findEmployeeByUser(tx, principal.orgId, userId) : undefined
  if (!employee) return { linked: false, rows: [] }
  return { linked: true, rows: await listCertificates(tx, principal, employee.id) }
}

export function ownCertificates(tx: Tx, principal: Principal) {
  return certificatesOfUser(tx, principal, principal.userId)
}

export async function certificatesOfTechnician(tx: Tx, principal: Principal, technicianId: string) {
  const technician = await repo.findTechnician(tx, principal.orgId, technicianId)
  if (!technician) throw notFound('Technician')
  return certificatesOfUser(tx, principal, technician.userId)
}

/** What a new certificate does to the reminders: the ones it replaces go
 *  quiet, and the organization is known to the daily expiry job. */
async function afterRecorded(tx: Tx, principal: Principal, row: CertificateRow): Promise<void> {
  await repo.retireAlerts(tx, principal.orgId, await repo.olderOfSameType(tx, principal.orgId, row))
  await ensureExpirySettings(tx, principal.orgId)
}

function assertDates(issuedOn: string, expiresOn: string | null, today: string): void {
  if (issuedOn > today) throw ruleViolated('The issue date cannot be in the future.', 'issuedOn')
  if (expiresOn !== null && expiresOn <= issuedOn) {
    throw ruleViolated('The expiry date must be after the issue date.', 'expiresOn')
  }
}

export async function recordCertificate(
  tx: Tx,
  principal: Principal,
  input: EmployeeCertificateCreate,
  request: AuditMeta = {},
): Promise<EmployeeCertificateRow> {
  const { orgId } = principal
  const employee = await repo.findEmployee(tx, orgId, input.employeeId)
  if (!employee) throw notFound('Employee')
  const type = await repo.findType(tx, orgId, input.certificateTypeId)
  if (!type) throw notFound('Certificate type')
  if (!type.active) throw ruleViolated('That certificate type is no longer in use.', 'certificateTypeId')
  if (input.documentId && !(await repo.findEmployeeDocument(tx, orgId, employee.id, input.documentId))) {
    throw notFound('Document')
  }
  if (type.requiresDocument && !input.documentId) {
    throw ruleViolated('This certificate type needs its document attached.', 'documentId')
  }
  const expiresOn =
    input.expiresOn !== undefined
      ? input.expiresOn
      : type.validityMonths
        ? rules.addMonthsToDay(input.issuedOn, type.validityMonths)
        : null
  assertDates(input.issuedOn, expiresOn, await orgDay(tx, orgId))

  const row = await repo.insertCertificate(tx, {
    id: ulid(),
    orgId,
    branchId: null,
    employeeId: employee.id,
    employeeName: employee.name,
    certificateTypeId: type.id,
    certificateNumber: input.certificateNumber || null,
    issuedOn: input.issuedOn,
    expiresOn,
    documentId: input.documentId ?? null,
    notes: input.notes ?? null,
    recordedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await afterRecorded(tx, principal, row)
  const shown = await presentOne(tx, principal, row)
  await writeAudit(tx, { actor: principal, action: 'create', entity: ENTITY, entityId: row.id, after: shown, ...request })
  return shown
}

export async function updateCertificate(
  tx: Tx,
  principal: Principal,
  id: string,
  input: EmployeeCertificateUpdate,
  request: AuditMeta = {},
): Promise<EmployeeCertificateRow> {
  const { orgId } = principal
  const before = await repo.lockCertificate(tx, orgId, id)
  if (!before) throw notFound('Certificate')
  if (before.status === 'revoked') throw conflict('A revoked certificate cannot be changed.')
  if (input.documentId && !(await repo.findEmployeeDocument(tx, orgId, before.employeeId, input.documentId))) {
    throw notFound('Document')
  }
  if (input.documentId === null) {
    const type = await repo.findType(tx, orgId, before.certificateTypeId)
    if (type?.requiresDocument) {
      throw ruleViolated('This certificate type needs its document attached.', 'documentId')
    }
  }
  const row = await repo.updateCertificate(tx, orgId, id, { ...input, updatedBy: principal.userId })
  if (!row) throw notFound('Certificate')
  const shown = await presentOne(tx, principal, row)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: id,
    before: await presentOne(tx, principal, before),
    after: shown,
    ...request,
  })
  return shown
}

export async function revokeCertificate(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string,
  request: AuditMeta = {},
): Promise<EmployeeCertificateRow> {
  const before = await repo.lockCertificate(tx, principal.orgId, id)
  if (!before) throw notFound('Certificate')
  if (before.status === 'revoked') throw conflict('That certificate is already revoked.')
  const row = await repo.updateCertificate(tx, principal.orgId, id, {
    status: 'revoked',
    revokedAt: new Date(),
    revokedBy: principal.userId,
    revokeReason: reason,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Certificate')
  await repo.retireAlerts(tx, principal.orgId, [id])
  /* Revoking a renewal makes what it replaced current again. */
  await repo.restoreAlerts(tx, principal.orgId, await repo.currentOfSameType(tx, principal.orgId, row))
  const shown = await presentOne(tx, principal, row)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: id,
    before: { status: before.status },
    after: shown,
    reason,
    ...request,
  })
  return shown
}

/* ─────────────────────────────────────────────────── attached documents */

/** Files a certificate's scan against its holder, as an `hr` document, and
 *  returns the id a certificate then names. */
export async function fileDocument(
  tx: Tx,
  principal: Principal,
  store: DocumentStore,
  employeeId: string,
  file: { name: string; mimeType: string; bytes: Buffer },
  request: AuditMeta = {},
): Promise<{ documentId: string; fileName: string }> {
  const employee = await repo.findEmployee(tx, principal.orgId, employeeId)
  if (!employee) throw notFound('Employee')
  /* The type is proved from the file's signature before anything is kept. */
  const saved = await store.save({ orgId: principal.orgId, declaredMime: file.mimeType, bytes: file.bytes })
  try {
    const row = await repo.insertDocument(tx, {
      id: ulid(),
      orgId: principal.orgId,
      /* The employee's branch: another branch's staff must not reach the file. */
      branchId: employee.branchId,
      title: `Certificate — ${employee.name}`.slice(0, 200),
      category: 'hr',
      entityType: 'employee',
      entityId: employee.id,
      fileName: safeFileName(file.name),
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
      sha256: saved.sha256,
      storageKey: saved.storageKey,
      uploadedBy: principal.userId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'document',
      entityId: row.id,
      after: { ...row, storageKey: undefined },
      ...request,
    })
    return { documentId: row.id, fileName: row.fileName }
  } catch (cause) {
    await store.remove(saved.storageKey)
    throw cause
  }
}

/** The stored file behind a certificate, for someone who reads staff records. */
export async function certificateDocument(tx: Tx, principal: Principal, id: string) {
  const certificate = await repo.lockCertificate(tx, principal.orgId, id)
  if (!certificate?.documentId) throw notFound('Document')
  const document = await repo.findEmployeeDocument(
    tx,
    principal.orgId,
    certificate.employeeId,
    certificate.documentId,
  )
  if (!document) throw notFound('Document')
  return document
}

/* ─────────────────────────────────────────────── training completions */

/** A completed enrolment issues the certificate its course is linked to, once.
 *  A course linked to no active type issues nothing. */
export async function issueFromCompletion(
  tx: Tx,
  principal: Principal,
  enrolment: { id: string; courseCode: string; employeeId: string; employeeName: string; completedAt: Date },
): Promise<void> {
  const { orgId } = principal
  const type = await repo.findTypeByCourse(tx, orgId, enrolment.courseCode)
  if (!type?.active) return
  const issuedOn = await orgDay(tx, orgId, enrolment.completedAt)
  const row = await repo.insertOncePerEnrolment(tx, {
    id: ulid(),
    orgId,
    branchId: null,
    employeeId: enrolment.employeeId,
    employeeName: enrolment.employeeName,
    certificateTypeId: type.id,
    issuedOn,
    expiresOn: type.validityMonths ? rules.addMonthsToDay(issuedOn, type.validityMonths) : null,
    source: 'training',
    trainingEnrolmentId: enrolment.id,
    recordedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) return
  await afterRecorded(tx, principal, row)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: ENTITY,
    entityId: row.id,
    after: await presentOne(tx, principal, row),
  })
}

/** Refuses to take a completion back, or delete it, while the certificate it
 *  issued is still active. */
export async function assertCompletionRemovable(tx: Tx, principal: Principal, enrolmentId: string): Promise<void> {
  if (await repo.activeForEnrolment(tx, principal.orgId, enrolmentId)) {
    throw conflict('Revoke the certificate this completion issued first.', {
      en: 'Revoke the certificate this completion issued first.',
      ar: 'ألغِ أولاً الشهادة التي أصدرها هذا الإكمال.',
    })
  }
}
