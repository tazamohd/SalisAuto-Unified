/** NS6 collections — advanced pricing, partners, workflow, and external integrations.
 *
 *  12 tables: contract management, dynamic pricing, emerging technologies,
 *  equipment calibration, intelligent price optimizer, next-gen technologies,
 *  partners current account, parts marketplace, portal communications,
 *  safety incidents, workflow builder, parts availability.
 *
 *  All tables are tenant-owned, RLS-scoped, and writable through the
 *  generic collection router. Money is integer halalas. */
import { z } from 'zod'
import { halalas, nonEmpty } from '../primitives'
import { appRow } from './common'

/* ------------------------------------------------------ contract management */

export const contractManagementCreate = z.object({
  partyName: nonEmpty.max(200),
  contractType: z.enum(['service', 'supply', 'maintenance', 'lease']),
  startDate: z.string().max(40),
  endDate: z.string().max(40).optional(),
  valueHalalas: halalas,
  status: z.enum(['active', 'expired', 'pending', 'cancelled']).optional(),
  renewalDate: z.string().max(40).optional(),
  autoRenew: z.boolean().optional(),
  terms: z.string().max(4000).optional(),
  notes: z.string().max(2000).optional(),
})
export type ContractManagementCreate = z.infer<typeof contractManagementCreate>

export const contractManagementUpdate = contractManagementCreate.partial()
export type ContractManagementUpdate = z.infer<typeof contractManagementUpdate>

export const contractManagementRow = appRow({
  partyName: z.string(),
  contractType: z.string(),
  startDate: z.string(),
  endDate: z.string().nullable(),
  valueHalalas: z.bigint(),
  status: z.string(),
  renewalDate: z.string().nullable(),
  autoRenew: z.boolean(),
  terms: z.string().nullable(),
  notes: z.string().nullable(),
})
export type ContractManagementRow = z.infer<typeof contractManagementRow>

/* --------------------------------------------------------- dynamic pricing */

export const dynamicPricingCreate = z.object({
  partNumber: nonEmpty.max(100),
  partName: nonEmpty.max(200),
  basePriceHalalas: halalas,
  currentPriceHalalas: halalas,
  priceSource: z.enum(['manual', 'market', 'formula']).optional(),
  trend: z.enum(['up', 'down', 'stable']).optional(),
  marginPercent: z.number().min(0).max(100).optional(),
  lastUpdated: z.string().max(40).optional(),
  notes: z.string().max(2000).optional(),
})
export type DynamicPricingCreate = z.infer<typeof dynamicPricingCreate>

export const dynamicPricingUpdate = dynamicPricingCreate.partial()
export type DynamicPricingUpdate = z.infer<typeof dynamicPricingUpdate>

export const dynamicPricingRow = appRow({
  partNumber: z.string(),
  partName: z.string(),
  basePriceHalalas: z.bigint(),
  currentPriceHalalas: z.bigint(),
  priceSource: z.string(),
  trend: z.string(),
  marginPercent: z.number().nullable(),
  lastUpdated: z.string().nullable(),
  notes: z.string().nullable(),
})
export type DynamicPricingRow = z.infer<typeof dynamicPricingRow>

/* -------------------------------------------------- emerging technologies */

export const emergingTechnologiesCreate = z.object({
  name: nonEmpty.max(200),
  category: z.enum(['ev', 'hybrid', 'autonomous', 'connected', 'hydrogen']),
  maturity: z.enum(['research', 'pilot', 'early_adoption', 'mainstream']).optional(),
  relevance: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  description: z.string().max(4000).optional(),
  impactAssessment: z.string().max(4000).optional(),
  adoptionTarget: z.string().max(40).optional(),
})
export type EmergingTechnologiesCreate = z.infer<typeof emergingTechnologiesCreate>

export const emergingTechnologiesUpdate = emergingTechnologiesCreate.partial()
export type EmergingTechnologiesUpdate = z.infer<typeof emergingTechnologiesUpdate>

export const emergingTechnologiesRow = appRow({
  name: z.string(),
  category: z.string(),
  maturity: z.string(),
  relevance: z.string(),
  description: z.string().nullable(),
  impactAssessment: z.string().nullable(),
  adoptionTarget: z.string().nullable(),
})
export type EmergingTechnologiesRow = z.infer<typeof emergingTechnologiesRow>

/* ------------------------------------------------- equipment calibration */

export const equipmentCalibrationCreate = z.object({
  equipmentName: nonEmpty.max(200),
  equipmentCode: nonEmpty.max(100),
  calibrationType: z.string().max(200).optional(),
  lastCalibration: z.string().max(40).optional(),
  nextCalibration: z.string().max(40).optional(),
  calibratedBy: z.string().max(200).optional(),
  certificateNumber: z.string().max(100).optional(),
  status: z.enum(['valid', 'due', 'overdue', 'failed']).optional(),
  notes: z.string().max(2000).optional(),
})
export type EquipmentCalibrationCreate = z.infer<typeof equipmentCalibrationCreate>

export const equipmentCalibrationUpdate = equipmentCalibrationCreate.partial()
export type EquipmentCalibrationUpdate = z.infer<typeof equipmentCalibrationUpdate>

export const equipmentCalibrationRow = appRow({
  equipmentName: z.string(),
  equipmentCode: z.string(),
  calibrationType: z.string().nullable(),
  lastCalibration: z.string().nullable(),
  nextCalibration: z.string().nullable(),
  calibratedBy: z.string().nullable(),
  certificateNumber: z.string().nullable(),
  status: z.string(),
  notes: z.string().nullable(),
})
export type EquipmentCalibrationRow = z.infer<typeof equipmentCalibrationRow>

/* -------------------------------------------- intelligent price optimizer */

export const intelligentPriceOptimizerCreate = z.object({
  partNumber: nonEmpty.max(100),
  partName: nonEmpty.max(200),
  currentPriceHalalas: halalas,
  suggestedPriceHalalas: halalas,
  confidence: z.number().min(0).max(100).optional(),
  reason: z.string().max(2000).optional(),
  status: z.enum(['pending', 'accepted', 'rejected']).optional(),
  appliedAt: z.string().max(40).optional(),
})
export type IntelligentPriceOptimizerCreate = z.infer<typeof intelligentPriceOptimizerCreate>

export const intelligentPriceOptimizerUpdate = intelligentPriceOptimizerCreate.partial()
export type IntelligentPriceOptimizerUpdate = z.infer<typeof intelligentPriceOptimizerUpdate>

export const intelligentPriceOptimizerRow = appRow({
  partNumber: z.string(),
  partName: z.string(),
  currentPriceHalalas: z.bigint(),
  suggestedPriceHalalas: z.bigint(),
  confidence: z.number().nullable(),
  reason: z.string().nullable(),
  status: z.string(),
  appliedAt: z.string().nullable(),
})
export type IntelligentPriceOptimizerRow = z.infer<typeof intelligentPriceOptimizerRow>

/* --------------------------------------------------- next-gen technologies */

export const nextGenTechnologiesCreate = z.object({
  name: nonEmpty.max(200),
  domain: z.enum(['diagnostics', 'repair', 'parts', 'customer', 'operations']),
  readiness: z.enum(['concept', 'prototype', 'testing', 'production']).optional(),
  investmentHalalas: halalas.optional(),
  expectedRoi: z.string().max(200).optional(),
  timeline: z.string().max(200).optional(),
  status: z.enum(['evaluating', 'approved', 'in_progress', 'deployed']).optional(),
  description: z.string().max(4000).optional(),
})
export type NextGenTechnologiesCreate = z.infer<typeof nextGenTechnologiesCreate>

export const nextGenTechnologiesUpdate = nextGenTechnologiesCreate.partial()
export type NextGenTechnologiesUpdate = z.infer<typeof nextGenTechnologiesUpdate>

export const nextGenTechnologiesRow = appRow({
  name: z.string(),
  domain: z.string(),
  readiness: z.string(),
  investmentHalalas: z.bigint().nullable(),
  expectedRoi: z.string().nullable(),
  timeline: z.string().nullable(),
  status: z.string(),
  description: z.string().nullable(),
})
export type NextGenTechnologiesRow = z.infer<typeof nextGenTechnologiesRow>

/* ----------------------------------------------- partners current account */

export const partnersCurrentAccountCreate = z.object({
  partnerName: nonEmpty.max(200),
  partnerType: z.enum(['supplier', 'dealer', 'franchisee']),
  transactionDate: z.string().max(40),
  transactionType: z.enum(['debit', 'credit', 'adjustment']),
  amountHalalas: halalas,
  balanceHalalas: halalas.optional(),
  reference: z.string().max(200).optional(),
  description: z.string().max(2000).optional(),
})
export type PartnersCurrentAccountCreate = z.infer<typeof partnersCurrentAccountCreate>

export const partnersCurrentAccountUpdate = partnersCurrentAccountCreate.partial()
export type PartnersCurrentAccountUpdate = z.infer<typeof partnersCurrentAccountUpdate>

export const partnersCurrentAccountRow = appRow({
  partnerName: z.string(),
  partnerType: z.string(),
  transactionDate: z.string(),
  transactionType: z.string(),
  amountHalalas: z.bigint(),
  balanceHalalas: z.bigint(),
  reference: z.string().nullable(),
  description: z.string().nullable(),
})
export type PartnersCurrentAccountRow = z.infer<typeof partnersCurrentAccountRow>

/* ---------------------------------------------------- parts marketplace */

export const partsMarketplaceCreate = z.object({
  listingCode: nonEmpty.max(100),
  partNumber: nonEmpty.max(100),
  partName: nonEmpty.max(200),
  sellerName: z.string().max(200).optional(),
  priceHalalas: halalas,
  condition: z.enum(['new', 'refurbished', 'used']).optional(),
  quantity: z.number().int().min(0).optional(),
  status: z.enum(['active', 'sold', 'expired']).optional(),
  listedAt: z.string().max(40).optional(),
})
export type PartsMarketplaceCreate = z.infer<typeof partsMarketplaceCreate>

export const partsMarketplaceUpdate = partsMarketplaceCreate.partial()
export type PartsMarketplaceUpdate = z.infer<typeof partsMarketplaceUpdate>

export const partsMarketplaceRow = appRow({
  listingCode: z.string(),
  partNumber: z.string(),
  partName: z.string(),
  sellerName: z.string().nullable(),
  priceHalalas: z.bigint(),
  condition: z.string(),
  quantity: z.number().int(),
  status: z.string(),
  listedAt: z.string().nullable(),
})
export type PartsMarketplaceRow = z.infer<typeof partsMarketplaceRow>

/* ------------------------------------------------ portal communications */

export const portalCommunicationsCreate = z.object({
  sender: nonEmpty.max(200),
  recipient: nonEmpty.max(200),
  channel: z.enum(['email', 'sms', 'push', 'in_app']),
  subject: z.string().max(400).optional(),
  body: z.string().max(8000).optional(),
  status: z.enum(['sent', 'delivered', 'read', 'failed']).optional(),
  sentAt: z.string().max(40).optional(),
})
export type PortalCommunicationsCreate = z.infer<typeof portalCommunicationsCreate>

export const portalCommunicationsUpdate = portalCommunicationsCreate.partial()
export type PortalCommunicationsUpdate = z.infer<typeof portalCommunicationsUpdate>

export const portalCommunicationsRow = appRow({
  sender: z.string(),
  recipient: z.string(),
  channel: z.string(),
  subject: z.string().nullable(),
  body: z.string().nullable(),
  status: z.string(),
  sentAt: z.string().nullable(),
})
export type PortalCommunicationsRow = z.infer<typeof portalCommunicationsRow>

/* --------------------------------------------------- safety incidents */

export const safetyIncidentsCreate = z.object({
  incidentDate: z.string().max(40),
  location: nonEmpty.max(200),
  incidentType: z.enum(['injury', 'near_miss', 'property_damage', 'fire', 'chemical']),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  reportedBy: z.string().max(200).optional(),
  description: z.string().max(4000).optional(),
  rootCause: z.string().max(2000).optional(),
  correctiveAction: z.string().max(2000).optional(),
  status: z.enum(['open', 'investigating', 'resolved', 'closed']).optional(),
})
export type SafetyIncidentsCreate = z.infer<typeof safetyIncidentsCreate>

export const safetyIncidentsUpdate = safetyIncidentsCreate.partial()
export type SafetyIncidentsUpdate = z.infer<typeof safetyIncidentsUpdate>

export const safetyIncidentsRow = appRow({
  incidentDate: z.string(),
  location: z.string(),
  incidentType: z.string(),
  severity: z.string(),
  reportedBy: z.string().nullable(),
  description: z.string().nullable(),
  rootCause: z.string().nullable(),
  correctiveAction: z.string().nullable(),
  status: z.string(),
})
export type SafetyIncidentsRow = z.infer<typeof safetyIncidentsRow>

/* --------------------------------------------------- workflow builder */

export const workflowBuilderCreate = z.object({
  name: nonEmpty.max(200),
  trigger: z.enum(['on_create', 'on_update', 'on_status_change', 'scheduled']),
  entityType: z.string().max(200).optional(),
  conditions: z.string().max(4000).optional(),
  actions: z.string().max(4000).optional(),
  status: z.enum(['active', 'inactive', 'draft']).optional(),
  lastRun: z.string().max(40).optional(),
})
export type WorkflowBuilderCreate = z.infer<typeof workflowBuilderCreate>

export const workflowBuilderUpdate = workflowBuilderCreate.partial()
export type WorkflowBuilderUpdate = z.infer<typeof workflowBuilderUpdate>

export const workflowBuilderRow = appRow({
  name: z.string(),
  trigger: z.string(),
  entityType: z.string().nullable(),
  conditions: z.string().nullable(),
  actions: z.string().nullable(),
  status: z.string(),
  lastRun: z.string().nullable(),
})
export type WorkflowBuilderRow = z.infer<typeof workflowBuilderRow>

/* -------------------------------------------------- parts availability */

export const partsAvailabilityCreate = z.object({
  partNumber: nonEmpty.max(100),
  partName: nonEmpty.max(200),
  currentStock: z.number().int().min(0),
  reorderLevel: z.number().int().min(0).optional(),
  leadTimeDays: z.number().int().min(0).optional(),
  supplier: z.string().max(200).optional(),
  status: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'discontinued']).optional(),
  lastChecked: z.string().max(40).optional(),
})
export type PartsAvailabilityCreate = z.infer<typeof partsAvailabilityCreate>

export const partsAvailabilityUpdate = partsAvailabilityCreate.partial()
export type PartsAvailabilityUpdate = z.infer<typeof partsAvailabilityUpdate>

export const partsAvailabilityRow = appRow({
  partNumber: z.string(),
  partName: z.string(),
  currentStock: z.number().int(),
  reorderLevel: z.number().int(),
  leadTimeDays: z.number().int().nullable(),
  supplier: z.string().nullable(),
  status: z.string(),
  lastChecked: z.string().nullable(),
})
export type PartsAvailabilityRow = z.infer<typeof partsAvailabilityRow>
