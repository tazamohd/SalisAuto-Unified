/** NS4 collections — finance, reporting, and business intelligence.
 *
 *  11 tables: budgets, capital assets, cash-flow entries, loss entries,
 *  profit reports, heatmap cells, BI insights, BI dashboard widgets,
 *  KPI snapshots, portal activities, procurement reports.
 *
 *  All tables are tenant-owned, RLS-scoped, and writable through the
 *  generic collection router. Money is integer halalas; non-monetary
 *  decimals use numeric(12,3). */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty } from '../primitives'
import { appRow } from './common'

/* --------------------------------------------------------------- budgets */

export const budgetStatus = z.enum(['draft', 'approved', 'closed'])
export type BudgetStatus = z.infer<typeof budgetStatus>

export const budgetCreate = z.object({
  department: nonEmpty.max(200),
  category: nonEmpty.max(200),
  fiscalYear: z.number().int().min(2000).max(2100),
  period: nonEmpty.max(40),
  plannedHalalas: halalas,
  actualHalalas: halalas.optional(),
  status: budgetStatus.optional(),
  notes: z.string().max(2000).optional(),
})
export type BudgetCreate = z.infer<typeof budgetCreate>

export const budgetUpdate = budgetCreate.partial()
export type BudgetUpdate = z.infer<typeof budgetUpdate>

export const budgetRow = appRow({
  department: z.string(),
  category: z.string(),
  fiscalYear: z.number().int(),
  period: z.string(),
  plannedHalalas: z.number().int(),
  actualHalalas: z.number().int(),
  status: budgetStatus,
  notes: z.string().nullable(),
})
export type BudgetRow = z.infer<typeof budgetRow>

/* --------------------------------------------------------- capital assets */

export const capitalAssetStatus = z.enum(['active', 'disposed', 'under_review'])
export type CapitalAssetStatus = z.infer<typeof capitalAssetStatus>

export const depreciationMethod = z.enum(['straight_line', 'declining_balance', 'units_of_production'])
export type DepreciationMethod = z.infer<typeof depreciationMethod>

export const capitalAssetCreate = z.object({
  code: nonEmpty.max(32),
  name: nonEmpty.max(200),
  category: nonEmpty.max(200),
  acquisitionDate: isoDate.optional(),
  acquisitionCostHalalas: halalas,
  currentValueHalalas: halalas.optional(),
  depreciationMethod: depreciationMethod.optional(),
  usefulLifeMonths: z.number().int().min(1).max(1200).optional(),
  status: capitalAssetStatus.optional(),
  notes: z.string().max(2000).optional(),
})
export type CapitalAssetCreate = z.infer<typeof capitalAssetCreate>

export const capitalAssetUpdate = capitalAssetCreate.partial()
export type CapitalAssetUpdate = z.infer<typeof capitalAssetUpdate>

export const capitalAssetRow = appRow({
  code: z.string(),
  name: z.string(),
  category: z.string(),
  acquisitionDate: z.string().nullable(),
  acquisitionCostHalalas: z.number().int(),
  currentValueHalalas: z.number().int(),
  depreciationMethod: depreciationMethod,
  usefulLifeMonths: z.number().int(),
  status: capitalAssetStatus,
  notes: z.string().nullable(),
})
export type CapitalAssetRow = z.infer<typeof capitalAssetRow>

/* ---------------------------------------------------- cash flow entries */

export const cashFlowActivityType = z.enum(['operating', 'investing', 'financing'])
export type CashFlowActivityType = z.infer<typeof cashFlowActivityType>

export const cashFlowEntryCreate = z.object({
  activityType: cashFlowActivityType,
  category: nonEmpty.max(200),
  amountHalalas: halalas,
  entryDate: isoDate,
  description: z.string().max(500).optional(),
  reference: z.string().max(200).optional(),
  notes: z.string().max(2000).optional(),
})
export type CashFlowEntryCreate = z.infer<typeof cashFlowEntryCreate>

export const cashFlowEntryUpdate = cashFlowEntryCreate.partial()
export type CashFlowEntryUpdate = z.infer<typeof cashFlowEntryUpdate>

export const cashFlowEntryRow = appRow({
  activityType: cashFlowActivityType,
  category: z.string(),
  amountHalalas: z.number().int(),
  entryDate: z.string(),
  description: z.string().nullable(),
  reference: z.string().nullable(),
  notes: z.string().nullable(),
})
export type CashFlowEntryRow = z.infer<typeof cashFlowEntryRow>

/* ---------------------------------------------------------- loss entries */

export const lossEntryStatus = z.enum(['pending', 'confirmed', 'reversed'])
export type LossEntryStatus = z.infer<typeof lossEntryStatus>

export const lossEntryCreate = z.object({
  accountName: nonEmpty.max(200),
  category: nonEmpty.max(200),
  amountHalalas: halalas,
  lossDate: isoDate,
  description: z.string().max(500).optional(),
  status: lossEntryStatus.optional(),
  notes: z.string().max(2000).optional(),
})
export type LossEntryCreate = z.infer<typeof lossEntryCreate>

export const lossEntryUpdate = lossEntryCreate.partial()
export type LossEntryUpdate = z.infer<typeof lossEntryUpdate>

export const lossEntryRow = appRow({
  accountName: z.string(),
  category: z.string(),
  amountHalalas: z.number().int(),
  lossDate: z.string(),
  description: z.string().nullable(),
  status: lossEntryStatus,
  notes: z.string().nullable(),
})
export type LossEntryRow = z.infer<typeof lossEntryRow>

/* -------------------------------------------------------- profit reports */

export const periodType = z.enum(['monthly', 'quarterly', 'yearly'])
export type PeriodType = z.infer<typeof periodType>

export const profitReportCreate = z.object({
  period: nonEmpty.max(40),
  periodType: periodType,
  revenueHalalas: halalas,
  cogsHalalas: halalas,
  grossProfitHalalas: halalas,
  opexHalalas: halalas,
  netProfitHalalas: halalas,
  marginPct: z.number().min(-999).max(999).optional(),
  notes: z.string().max(2000).optional(),
})
export type ProfitReportCreate = z.infer<typeof profitReportCreate>

export const profitReportUpdate = profitReportCreate.partial()
export type ProfitReportUpdate = z.infer<typeof profitReportUpdate>

export const profitReportRow = appRow({
  period: z.string(),
  periodType: periodType,
  revenueHalalas: z.number().int(),
  cogsHalalas: z.number().int(),
  grossProfitHalalas: z.number().int(),
  opexHalalas: z.number().int(),
  netProfitHalalas: z.number().int(),
  marginPct: z.number().nullable(),
  notes: z.string().nullable(),
})
export type ProfitReportRow = z.infer<typeof profitReportRow>

/* ------------------------------------------------ business heatmap cells */

export const heatmapCellCreate = z.object({
  metric: nonEmpty.max(200),
  dimensionX: nonEmpty.max(200),
  dimensionY: nonEmpty.max(200),
  cellValue: z.number(),
  period: nonEmpty.max(40),
  notes: z.string().max(2000).optional(),
})
export type HeatmapCellCreate = z.infer<typeof heatmapCellCreate>

export const heatmapCellUpdate = heatmapCellCreate.partial()
export type HeatmapCellUpdate = z.infer<typeof heatmapCellUpdate>

export const heatmapCellRow = appRow({
  metric: z.string(),
  dimensionX: z.string(),
  dimensionY: z.string(),
  cellValue: z.number(),
  period: z.string(),
  notes: z.string().nullable(),
})
export type HeatmapCellRow = z.infer<typeof heatmapCellRow>

/* ----------------------------------------------------------- bi insights */

export const biTrend = z.enum(['up', 'down', 'stable', 'unknown'])
export type BiTrend = z.infer<typeof biTrend>

export const biInsightCreate = z.object({
  category: nonEmpty.max(200),
  title: nonEmpty.max(300),
  metricValue: z.number().optional(),
  metricUnit: z.string().max(40).optional(),
  trend: biTrend.optional(),
  period: nonEmpty.max(40),
  notes: z.string().max(2000).optional(),
})
export type BiInsightCreate = z.infer<typeof biInsightCreate>

export const biInsightUpdate = biInsightCreate.partial()
export type BiInsightUpdate = z.infer<typeof biInsightUpdate>

export const biInsightRow = appRow({
  category: z.string(),
  title: z.string(),
  metricValue: z.number().nullable(),
  metricUnit: z.string().nullable(),
  trend: biTrend,
  period: z.string(),
  notes: z.string().nullable(),
})
export type BiInsightRow = z.infer<typeof biInsightRow>

/* ------------------------------------------------ bi dashboard widgets */

export const widgetType = z.enum(['metric', 'chart', 'table', 'gauge'])
export type WidgetType = z.infer<typeof widgetType>

export const biDashboardWidgetCreate = z.object({
  widgetType: widgetType,
  title: nonEmpty.max(300),
  metricValue: z.number().optional(),
  metricUnit: z.string().max(40).optional(),
  config: z.record(z.unknown()).optional(),
  position: z.number().int().min(0).max(100).optional(),
  notes: z.string().max(2000).optional(),
})
export type BiDashboardWidgetCreate = z.infer<typeof biDashboardWidgetCreate>

export const biDashboardWidgetUpdate = biDashboardWidgetCreate.partial()
export type BiDashboardWidgetUpdate = z.infer<typeof biDashboardWidgetUpdate>

export const biDashboardWidgetRow = appRow({
  widgetType: widgetType,
  title: z.string(),
  metricValue: z.number().nullable(),
  metricUnit: z.string().nullable(),
  config: z.record(z.unknown()).nullable(),
  position: z.number().int(),
  notes: z.string().nullable(),
})
export type BiDashboardWidgetRow = z.infer<typeof biDashboardWidgetRow>

/* -------------------------------------------------------- kpi snapshots */

export const kpiStatus = z.enum(['on_track', 'at_risk', 'behind', 'exceeded'])
export type KpiStatus = z.infer<typeof kpiStatus>

export const kpiSnapshotCreate = z.object({
  kpiName: nonEmpty.max(200),
  category: nonEmpty.max(200),
  targetValue: z.number(),
  actualValue: z.number(),
  unit: nonEmpty.max(40),
  period: nonEmpty.max(40),
  status: kpiStatus.optional(),
  trend: biTrend.optional(),
  notes: z.string().max(2000).optional(),
})
export type KpiSnapshotCreate = z.infer<typeof kpiSnapshotCreate>

export const kpiSnapshotUpdate = kpiSnapshotCreate.partial()
export type KpiSnapshotUpdate = z.infer<typeof kpiSnapshotUpdate>

export const kpiSnapshotRow = appRow({
  kpiName: z.string(),
  category: z.string(),
  targetValue: z.number(),
  actualValue: z.number(),
  unit: z.string(),
  period: z.string(),
  status: kpiStatus,
  trend: biTrend,
  notes: z.string().nullable(),
})
export type KpiSnapshotRow = z.infer<typeof kpiSnapshotRow>

/* --------------------------------------------------- portal activities */

export const portalActivityCreate = z.object({
  portal: nonEmpty.max(100),
  action: nonEmpty.max(200),
  entityType: z.string().max(100).optional(),
  entityId: z.string().max(26).optional(),
  entityLabel: z.string().max(300).optional(),
  actorName: nonEmpty.max(200),
  description: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
})
export type PortalActivityCreate = z.infer<typeof portalActivityCreate>

export const portalActivityUpdate = portalActivityCreate.partial()
export type PortalActivityUpdate = z.infer<typeof portalActivityUpdate>

export const portalActivityRow = appRow({
  portal: z.string(),
  action: z.string(),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  entityLabel: z.string().nullable(),
  actorName: z.string(),
  description: z.string().nullable(),
  notes: z.string().nullable(),
})
export type PortalActivityRow = z.infer<typeof portalActivityRow>

/* ------------------------------------------------ procurement reports */

export const procurementReportType = z.enum(['spend', 'supplier', 'compliance', 'performance'])
export type ProcurementReportType = z.infer<typeof procurementReportType>

export const procurementReportCreate = z.object({
  reportType: procurementReportType,
  period: nonEmpty.max(40),
  metricName: nonEmpty.max(200),
  metricValue: z.number(),
  metricUnit: z.string().max(40).optional(),
  comparisonValue: z.number().optional(),
  notes: z.string().max(2000).optional(),
})
export type ProcurementReportCreate = z.infer<typeof procurementReportCreate>

export const procurementReportUpdate = procurementReportCreate.partial()
export type ProcurementReportUpdate = z.infer<typeof procurementReportUpdate>

export const procurementReportRow = appRow({
  reportType: procurementReportType,
  period: z.string(),
  metricName: z.string(),
  metricValue: z.number(),
  metricUnit: z.string().nullable(),
  comparisonValue: z.number().nullable(),
  notes: z.string().nullable(),
})
export type ProcurementReportRow = z.infer<typeof procurementReportRow>
