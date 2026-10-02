/** NS5 collections — customer portals, CRM, quality, and compliance.
 *
 *  12 tables: client profiles, client reminders, client review chat,
 *  customer LTV, ISO quality, quality control, technician performance,
 *  technician docs, technician parts, technician software,
 *  compliance management, environmental compliance.
 *
 *  All tables are tenant-owned, RLS-scoped, and writable through the
 *  generic collection router. Money is integer halalas. */
import { z } from 'zod'
import { halalas, nonEmpty } from '../primitives'
import { appRow } from './common'

/* --------------------------------------------------------- client profiles */

export const clientProfileCreate = z.object({
  customerId: nonEmpty.max(100),
  fullName: nonEmpty.max(200),
  email: z.string().email().max(200).optional(),
  phone: z.string().max(40).optional(),
  vehicleCount: z.number().int().min(0).optional(),
  memberSince: z.string().max(40).optional(),
  preferredLanguage: z.string().max(10).optional(),
  notes: z.string().max(2000).optional(),
})
export type ClientProfileCreate = z.infer<typeof clientProfileCreate>

export const clientProfileUpdate = clientProfileCreate.partial()
export type ClientProfileUpdate = z.infer<typeof clientProfileUpdate>

export const clientProfileRow = appRow({
  customerId: z.string(),
  fullName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  vehicleCount: z.number().int(),
  memberSince: z.string().nullable(),
  preferredLanguage: z.string(),
  notes: z.string().nullable(),
})
export type ClientProfileRow = z.infer<typeof clientProfileRow>

/* -------------------------------------------------------- client reminders */

export const clientReminderStatus = z.enum(['pending', 'sent', 'cancelled'])
export type ClientReminderStatus = z.infer<typeof clientReminderStatus>

export const clientReminderChannel = z.enum(['sms', 'email', 'push', 'whatsapp'])
export type ClientReminderChannel = z.infer<typeof clientReminderChannel>

export const clientReminderCreate = z.object({
  customerId: nonEmpty.max(100),
  title: nonEmpty.max(200),
  message: nonEmpty.max(2000),
  reminderDate: nonEmpty.max(40),
  channel: clientReminderChannel.optional(),
  status: clientReminderStatus.optional(),
  notes: z.string().max(2000).optional(),
})
export type ClientReminderCreate = z.infer<typeof clientReminderCreate>

export const clientReminderUpdate = clientReminderCreate.partial()
export type ClientReminderUpdate = z.infer<typeof clientReminderUpdate>

export const clientReminderRow = appRow({
  customerId: z.string(),
  title: z.string(),
  message: z.string(),
  reminderDate: z.string(),
  channel: z.string(),
  status: clientReminderStatus,
  notes: z.string().nullable(),
})
export type ClientReminderRow = z.infer<typeof clientReminderRow>

/* ------------------------------------------------------ client review chat */

export const clientReviewStatus = z.enum(['open', 'resolved', 'flagged'])
export type ClientReviewStatus = z.infer<typeof clientReviewStatus>

export const clientReviewChatCreate = z.object({
  customerId: nonEmpty.max(100),
  jobCardId: z.string().max(100).optional(),
  rating: z.number().int().min(1).max(5).optional(),
  comment: nonEmpty.max(4000),
  status: clientReviewStatus.optional(),
  repliedBy: z.string().max(200).optional(),
  notes: z.string().max(2000).optional(),
})
export type ClientReviewChatCreate = z.infer<typeof clientReviewChatCreate>

export const clientReviewChatUpdate = clientReviewChatCreate.partial()
export type ClientReviewChatUpdate = z.infer<typeof clientReviewChatUpdate>

export const clientReviewChatRow = appRow({
  customerId: z.string(),
  jobCardId: z.string().nullable(),
  rating: z.number().int().nullable(),
  comment: z.string(),
  status: clientReviewStatus,
  repliedBy: z.string().nullable(),
  notes: z.string().nullable(),
})
export type ClientReviewChatRow = z.infer<typeof clientReviewChatRow>

/* ------------------------------------------------------------ customer LTV */

export const ltvSegment = z.enum(['high', 'medium', 'low'])
export type LtvSegment = z.infer<typeof ltvSegment>

export const churnRisk = z.enum(['high', 'medium', 'low', 'none'])
export type ChurnRisk = z.infer<typeof churnRisk>

export const customerLtvCreate = z.object({
  customerId: nonEmpty.max(100),
  customerName: nonEmpty.max(200),
  totalRevenueHalalas: halalas.optional(),
  visitCount: z.number().int().min(0).optional(),
  avgTicketHalalas: halalas.optional(),
  firstVisit: z.string().max(40).optional(),
  lastVisit: z.string().max(40).optional(),
  ltvSegment: ltvSegment.optional(),
  churnRisk: churnRisk.optional(),
  notes: z.string().max(2000).optional(),
})
export type CustomerLtvCreate = z.infer<typeof customerLtvCreate>

export const customerLtvUpdate = customerLtvCreate.partial()
export type CustomerLtvUpdate = z.infer<typeof customerLtvUpdate>

export const customerLtvRow = appRow({
  customerId: z.string(),
  customerName: z.string(),
  totalRevenueHalalas: z.number().int(),
  visitCount: z.number().int(),
  avgTicketHalalas: z.number().int(),
  firstVisit: z.string().nullable(),
  lastVisit: z.string().nullable(),
  ltvSegment: z.string(),
  churnRisk: z.string(),
  notes: z.string().nullable(),
})
export type CustomerLtvRow = z.infer<typeof customerLtvRow>

/* ------------------------------------------------------------- ISO quality */

export const isoQualityStatus = z.enum(['compliant', 'non_compliant', 'in_progress', 'pending_audit'])
export type IsoQualityStatus = z.infer<typeof isoQualityStatus>

export const isoQualityCreate = z.object({
  standardCode: nonEmpty.max(40),
  title: nonEmpty.max(200),
  category: nonEmpty.max(200),
  status: isoQualityStatus.optional(),
  lastAuditDate: z.string().max(40).optional(),
  nextAuditDate: z.string().max(40).optional(),
  owner: nonEmpty.max(200),
  notes: z.string().max(2000).optional(),
})
export type IsoQualityCreate = z.infer<typeof isoQualityCreate>

export const isoQualityUpdate = isoQualityCreate.partial()
export type IsoQualityUpdate = z.infer<typeof isoQualityUpdate>

export const isoQualityRow = appRow({
  standardCode: z.string(),
  title: z.string(),
  category: z.string(),
  status: isoQualityStatus,
  lastAuditDate: z.string().nullable(),
  nextAuditDate: z.string().nullable(),
  owner: z.string(),
  notes: z.string().nullable(),
})
export type IsoQualityRow = z.infer<typeof isoQualityRow>

/* --------------------------------------------------------- quality control */

export const qualityControlStatus = z.enum(['passed', 'failed', 'pending', 'rework'])
export type QualityControlStatus = z.infer<typeof qualityControlStatus>

export const qualityControlCreate = z.object({
  jobCardId: z.string().max(100).optional(),
  inspectionType: nonEmpty.max(200),
  inspector: nonEmpty.max(200),
  status: qualityControlStatus.optional(),
  defectsFound: z.number().int().min(0).optional(),
  checkedAt: nonEmpty.max(40),
  notes: z.string().max(2000).optional(),
})
export type QualityControlCreate = z.infer<typeof qualityControlCreate>

export const qualityControlUpdate = qualityControlCreate.partial()
export type QualityControlUpdate = z.infer<typeof qualityControlUpdate>

export const qualityControlRow = appRow({
  jobCardId: z.string().nullable(),
  inspectionType: z.string(),
  inspector: z.string(),
  status: qualityControlStatus,
  defectsFound: z.number().int(),
  checkedAt: z.string(),
  notes: z.string().nullable(),
})
export type QualityControlRow = z.infer<typeof qualityControlRow>

/* ------------------------------------------------- technician performance */

export const technicianPerformanceCreate = z.object({
  technicianId: nonEmpty.max(100),
  technicianName: nonEmpty.max(200),
  period: nonEmpty.max(40),
  jobsCompleted: z.number().int().min(0).optional(),
  avgCompletionMinutes: z.number().int().min(0).optional(),
  reworkRate: z.number().min(0).max(100).optional(),
  customerRating: z.number().min(0).max(5).optional(),
  utilizationPct: z.number().min(0).max(100).optional(),
  notes: z.string().max(2000).optional(),
})
export type TechnicianPerformanceCreate = z.infer<typeof technicianPerformanceCreate>

export const technicianPerformanceUpdate = technicianPerformanceCreate.partial()
export type TechnicianPerformanceUpdate = z.infer<typeof technicianPerformanceUpdate>

export const technicianPerformanceRow = appRow({
  technicianId: z.string(),
  technicianName: z.string(),
  period: z.string(),
  jobsCompleted: z.number().int(),
  avgCompletionMinutes: z.number().int(),
  reworkRate: z.number(),
  customerRating: z.number().nullable(),
  utilizationPct: z.number().nullable(),
  notes: z.string().nullable(),
})
export type TechnicianPerformanceRow = z.infer<typeof technicianPerformanceRow>

/* ---------------------------------------------------- technician docs */

export const technicianDocStatus = z.enum(['current', 'archived', 'draft'])
export type TechnicianDocStatus = z.infer<typeof technicianDocStatus>

export const technicianDocCreate = z.object({
  technicianId: z.string().max(100).optional(),
  title: nonEmpty.max(200),
  category: nonEmpty.max(200),
  documentUrl: z.string().url().max(2000).optional(),
  versionLabel: z.string().max(40).optional(),
  status: technicianDocStatus.optional(),
  notes: z.string().max(2000).optional(),
})
export type TechnicianDocCreate = z.infer<typeof technicianDocCreate>

export const technicianDocUpdate = technicianDocCreate.partial()
export type TechnicianDocUpdate = z.infer<typeof technicianDocUpdate>

export const technicianDocRow = appRow({
  technicianId: z.string().nullable(),
  title: z.string(),
  category: z.string(),
  documentUrl: z.string().nullable(),
  versionLabel: z.string(),
  status: technicianDocStatus,
  notes: z.string().nullable(),
})
export type TechnicianDocRow = z.infer<typeof technicianDocRow>

/* ---------------------------------------------------- technician parts */

export const technicianPartStatus = z.enum(['requested', 'issued', 'returned', 'consumed'])
export type TechnicianPartStatus = z.infer<typeof technicianPartStatus>

export const technicianPartCreate = z.object({
  technicianId: nonEmpty.max(100),
  partNumber: nonEmpty.max(100),
  partName: nonEmpty.max(200),
  quantityRequested: z.number().int().min(0).optional(),
  quantityIssued: z.number().int().min(0).optional(),
  status: technicianPartStatus.optional(),
  jobCardId: z.string().max(100).optional(),
  notes: z.string().max(2000).optional(),
})
export type TechnicianPartCreate = z.infer<typeof technicianPartCreate>

export const technicianPartUpdate = technicianPartCreate.partial()
export type TechnicianPartUpdate = z.infer<typeof technicianPartUpdate>

export const technicianPartRow = appRow({
  technicianId: z.string(),
  partNumber: z.string(),
  partName: z.string(),
  quantityRequested: z.number().int(),
  quantityIssued: z.number().int(),
  status: technicianPartStatus,
  jobCardId: z.string().nullable(),
  notes: z.string().nullable(),
})
export type TechnicianPartRow = z.infer<typeof technicianPartRow>

/* ------------------------------------------------- technician software */

export const technicianSoftwareLicenseStatus = z.enum(['active', 'expired', 'trial'])
export type TechnicianSoftwareLicenseStatus = z.infer<typeof technicianSoftwareLicenseStatus>

export const technicianSoftwareCreate = z.object({
  toolName: nonEmpty.max(200),
  toolVersion: nonEmpty.max(40),
  category: nonEmpty.max(200),
  licenseStatus: technicianSoftwareLicenseStatus.optional(),
  deviceCount: z.number().int().min(0).optional(),
  notes: z.string().max(2000).optional(),
})
export type TechnicianSoftwareCreate = z.infer<typeof technicianSoftwareCreate>

export const technicianSoftwareUpdate = technicianSoftwareCreate.partial()
export type TechnicianSoftwareUpdate = z.infer<typeof technicianSoftwareUpdate>

export const technicianSoftwareRow = appRow({
  toolName: z.string(),
  toolVersion: z.string(),
  category: z.string(),
  licenseStatus: technicianSoftwareLicenseStatus,
  deviceCount: z.number().int(),
  notes: z.string().nullable(),
})
export type TechnicianSoftwareRow = z.infer<typeof technicianSoftwareRow>

/* ------------------------------------------------ compliance management */

export const complianceStatus = z.enum(['compliant', 'non_compliant', 'in_progress', 'not_applicable'])
export type ComplianceStatus = z.infer<typeof complianceStatus>

export const complianceManagementCreate = z.object({
  regulation: nonEmpty.max(200),
  requirement: nonEmpty.max(500),
  category: nonEmpty.max(200),
  status: complianceStatus.optional(),
  owner: nonEmpty.max(200),
  dueDate: z.string().max(40).optional(),
  evidenceUrl: z.string().url().max(2000).optional(),
  notes: z.string().max(2000).optional(),
})
export type ComplianceManagementCreate = z.infer<typeof complianceManagementCreate>

export const complianceManagementUpdate = complianceManagementCreate.partial()
export type ComplianceManagementUpdate = z.infer<typeof complianceManagementUpdate>

export const complianceManagementRow = appRow({
  regulation: z.string(),
  requirement: z.string(),
  category: z.string(),
  status: complianceStatus,
  owner: z.string(),
  dueDate: z.string().nullable(),
  evidenceUrl: z.string().nullable(),
  notes: z.string().nullable(),
})
export type ComplianceManagementRow = z.infer<typeof complianceManagementRow>

/* ------------------------------------------- environmental compliance */

export const environmentalStatus = z.enum(['compliant', 'non_compliant', 'monitoring'])
export type EnvironmentalStatus = z.infer<typeof environmentalStatus>

export const environmentalComplianceCreate = z.object({
  regulation: nonEmpty.max(200),
  category: nonEmpty.max(200),
  metric: z.string().max(200).optional(),
  metricValue: z.number().optional(),
  metricUnit: z.string().max(40).optional(),
  status: environmentalStatus.optional(),
  lastInspection: z.string().max(40).optional(),
  nextInspection: z.string().max(40).optional(),
  notes: z.string().max(2000).optional(),
})
export type EnvironmentalComplianceCreate = z.infer<typeof environmentalComplianceCreate>

export const environmentalComplianceUpdate = environmentalComplianceCreate.partial()
export type EnvironmentalComplianceUpdate = z.infer<typeof environmentalComplianceUpdate>

export const environmentalComplianceRow = appRow({
  regulation: z.string(),
  category: z.string(),
  metric: z.string().nullable(),
  metricValue: z.number().nullable(),
  metricUnit: z.string().nullable(),
  status: environmentalStatus,
  lastInspection: z.string().nullable(),
  nextInspection: z.string().nullable(),
  notes: z.string().nullable(),
})
export type EnvironmentalComplianceRow = z.infer<typeof environmentalComplianceRow>
