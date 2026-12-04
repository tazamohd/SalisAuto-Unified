import { request } from './http'
import { API_URL } from './active'

/* One slice of `../repository.ts`, the module every importer uses. The AI
 * platform (batch 8). */

/* ------------------------------------------------------ AI platform (batch 8)
 *
 * Mirrors `packages/contract/src/entities/ai.ts`. Live only, with no fixture
 * and no mock: an assistant reply, a recommendation or a consent record that a
 * build without an API invented would be exactly the fabrication the AI
 * governance document forbids. Every screen that reads these renders an honest
 * gap when `aiApi` is null. */

export type AiLocale = 'ar' | 'en'
export type Confidence = 'low' | 'medium' | 'high'

export interface AiSettings {
  enabled: boolean
  pdplOptIn: boolean
  consentAt: string | null
  consentBy: string | null
  subProcessor: string
  subProcessorRegion: string
  model: string
  monthlyTokenBudget: number
  tokensUsedThisMonth: number
  automationEnabled: boolean
  providerConfigured: boolean
}

export interface AiSettingsUpdate {
  enabled: boolean
  pdplOptIn?: boolean
  subProcessorAcknowledged?: boolean
  monthlyTokenBudget?: number
  automationEnabled?: boolean
}

export type AiTemplateKey = 'assistant.system' | 'explain.recommendation'

export interface AiTemplate {
  id: string
  templateKey: AiTemplateKey
  locale: AiLocale
  version: number
  title: string
  /** Omitted by the server for a role without `aiadmin:v` (L5/P0-4). */
  body?: string
  builtin: boolean
  active: boolean
  createdAt: string | null
}

export interface AiOutput {
  id: string
  surface: 'assistant' | 'explain' | 'damage'
  subjectRef: string | null
  templateId: string
  model: string
  locale: AiLocale
  content: string
  stopReason: string | null
  inputTokens: number
  outputTokens: number
  aiGenerated: true
  userId: string
  createdAt: string
}

export interface AssistantThread {
  id: string
  title: string
  locale: AiLocale
  createdAt: string
  updatedAt: string
}

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  outputId: string | null
  aiGenerated: boolean
  templateId: string | null
  model: string | null
  createdAt: string
}

export interface PendingAction {
  id: string
  threadId: string
  tool: string
  method: 'POST' | 'PUT' | 'PATCH'
  path: string
  body: unknown
  summary: string
  status: 'pending' | 'confirmed' | 'rejected' | 'failed'
  resultStatus: number | null
  resultRef: string | null
  decidedAt: string | null
  createdAt: string
}

export interface AssistantThreadDetail extends AssistantThread {
  messages: AssistantMessage[]
  actions: PendingAction[]
}

export type RecommendationKind =
  | 'parts'
  | 'assignment'
  | 'schedule'
  | 'maintenance'
  | 'diagnostics'
  | 'inventory'
  | 'damage'

export interface PartsRecommendation {
  service: string
  makeModel: string | null
  basis: { serviceEstimates: number; makeEstimates: number }
  confidence: Confidence
  recommendations: {
    sku: string
    name: string
    score: number
    serviceSupport: number
    makeSupport: number
    available: number
    inStock: boolean
    priceHalalas: number | null
  }[]
}

export interface AssignmentRecommendation {
  jobCardId: string
  service: string
  confidence: Confidence
  ranking: {
    techId: string
    name: string
    score: number
    specialtyMatch: boolean
    serviceHistory: number
    openJobs: number
  }[]
}

export interface ScheduleRecommendation {
  date: string
  durationMins: number
  bays: string[]
  confidence: Confidence
  slots: { bay: string; startMinute: number; timeLabel: string; freeTechnicianIds: string[] }[]
}

export interface MaintenancePrediction {
  vehicleId: string
  basis: 'vehicle' | 'fleet' | 'none'
  visits: number
  meanIntervalDays: number | null
  stddevDays: number | null
  lastVisit: string | null
  predictedNext: string | null
  window: { earliest: string; latest: string } | null
  confidence: Confidence
}

export interface DiagnosticsPrediction {
  vehicleId: string
  makeModel: string | null
  peerVehicles: number
  confidence: Confidence
  recurring: { code: string; description: string | null; reads: number; recurrences: number; lastRead: string }[]
  likely: { code: string; description: string | null; probability: number; peers: number }[]
}

export interface InventoryForecast {
  windowDays: number
  leadTimeDays: number
  horizonDays: number
  serviceLevel: number
  rows: {
    partId: string
    sku: string
    name: string
    available: number
    meanDailyUsage: number
    stddevDailyUsage: number
    daysOfCover: number | null
    safetyStock: number
    reorderPoint: number
    suggestedOrderQty: number
    belowReorderPoint: boolean
    confidence: Confidence
  }[]
}

export type AutomationEvent =
  | 'job.created'
  | 'job.stage_changed'
  | 'appointment.created'
  | 'estimate.created'
  | 'part.low_stock'

export interface AutomationCondition {
  field: string
  op: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains'
  value: string | number | boolean | string[]
}

export interface AutomationRule {
  id: string
  name: string
  event: AutomationEvent
  conditions: AutomationCondition[]
  action: 'notify' | 'assign' | 'create_draft'
  actionParams: Record<string, unknown>
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export interface AutomationRuleCreate {
  name: string
  event: AutomationEvent
  conditions: AutomationCondition[]
  enabled: boolean
  action: AutomationRule['action']
  actionParams: Record<string, unknown>
}

export interface AutomationRun {
  id: string
  ruleId: string
  event: AutomationEvent
  subjectRef: string | null
  action: string
  outcome: 'done' | 'skipped' | 'failed' | 'killed' | 'dry_run'
  detail: string | null
  createdAt: string
}

export type DamageZone =
  | 'front_bumper'
  | 'rear_bumper'
  | 'hood'
  | 'trunk'
  | 'roof'
  | 'front_left_fender'
  | 'front_right_fender'
  | 'rear_left_quarter'
  | 'rear_right_quarter'
  | 'left_front_door'
  | 'right_front_door'
  | 'left_rear_door'
  | 'right_rear_door'
  | 'windshield'
  | 'headlight'
  | 'taillight'
  | 'side_mirror'

export interface DamageObservation {
  zone: DamageZone
  type: 'scratch' | 'dent' | 'crack' | 'broken' | 'paint'
  severity: 'minor' | 'moderate' | 'severe'
}

export interface DamageDraftLine {
  zone: DamageZone
  operation: 'refinish' | 'repair' | 'replace'
  description: string
  descriptionAr: string
  kind: 'part' | 'labour'
  qty: number
  labourMinutes: number
  partSku: string | null
  unitPriceHalalas: number | null
}

export interface DamageAssessment {
  id: string
  jobCardId: string | null
  vehicleId: string | null
  observations: DamageObservation[]
  draft: { lines: DamageDraftLine[]; advisory: true; basis: string }
  labourMinutes: number
  status: 'advisory' | 'discarded'
  createdAt: string
}

export interface AiApi {
  settings(): Promise<AiSettings>
  updateSettings(input: AiSettingsUpdate): Promise<AiSettings>
  templates(): Promise<{ data: AiTemplate[] }>
  createTemplate(input: { templateKey: AiTemplateKey; locale: AiLocale; title: string; body: string }): Promise<AiTemplate>
  outputs(): Promise<{ data: AiOutput[] }>
  threads(): Promise<{ data: AssistantThread[] }>
  createThread(input: { title?: string; locale: AiLocale }): Promise<AssistantThread>
  thread(id: string): Promise<AssistantThreadDetail>
  send(threadId: string, content: string): Promise<AssistantThreadDetail>
  confirm(actionId: string): Promise<{ action: PendingAction; result: unknown }>
  reject(actionId: string): Promise<PendingAction>
  recommendParts(jobCardId: string): Promise<PartsRecommendation>
  recommendAssignment(jobCardId: string): Promise<AssignmentRecommendation>
  recommendSchedule(date: string, durationMins: number): Promise<ScheduleRecommendation>
  predictMaintenance(vehicleId: string): Promise<MaintenancePrediction>
  predictDiagnostics(vehicleId: string): Promise<DiagnosticsPrediction>
  forecastInventory(): Promise<InventoryForecast>
  explain(input: { kind: RecommendationKind; subjectRef?: string; locale: AiLocale; result: object }): Promise<AiOutput>
  damageAssessments(jobCardId?: string): Promise<{ data: DamageAssessment[] }>
  createDamageAssessment(input: { jobCardId?: string; vehicleId?: string; observations: DamageObservation[] }): Promise<DamageAssessment>
  discardDamageAssessment(id: string): Promise<DamageAssessment>
  automationRules(): Promise<{ data: AutomationRule[] }>
  createAutomationRule(input: AutomationRuleCreate): Promise<AutomationRule>
  toggleAutomationRule(id: string, enabled: boolean): Promise<AutomationRule>
  deleteAutomationRule(id: string): Promise<void>
  automationRuns(): Promise<{ data: AutomationRun[] }>
}

export function createAiApi(baseUrl: string): AiApi {
  const root = `${baseUrl.replace(/\/$/, '')}/ai`
  const q = (params: Record<string, string | number | undefined>) => {
    const search = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) if (value !== undefined) search.set(key, String(value))
    return search.toString()
  }
  const json = (method: string, body: unknown = {}) => ({ method, body: JSON.stringify(body) })
  const id = encodeURIComponent
  return {
    async settings() {
      return request<AiSettings>(`${root}/settings`)
    },
    async updateSettings(input) {
      return request<AiSettings>(`${root}/settings`, json('PUT', input))
    },
    async templates() {
      return request<{ data: AiTemplate[] }>(`${root}/templates`)
    },
    async createTemplate(input) {
      return request<AiTemplate>(`${root}/templates`, json('POST', input))
    },
    async outputs() {
      return request<{ data: AiOutput[] }>(`${root}/outputs`)
    },
    async threads() {
      return request<{ data: AssistantThread[] }>(`${root}/assistant/threads`)
    },
    async createThread(input) {
      return request<AssistantThread>(`${root}/assistant/threads`, json('POST', input))
    },
    async thread(threadId) {
      return request<AssistantThreadDetail>(`${root}/assistant/threads/${id(threadId)}`)
    },
    async send(threadId, content) {
      return request<AssistantThreadDetail>(`${root}/assistant/threads/${id(threadId)}/messages`, json('POST', { content }))
    },
    async confirm(actionId) {
      return request<{ action: PendingAction; result: unknown }>(`${root}/assistant/actions/${id(actionId)}/confirm`, json('POST'))
    },
    async reject(actionId) {
      return request<PendingAction>(`${root}/assistant/actions/${id(actionId)}/reject`, json('POST'))
    },
    async recommendParts(jobCardId) {
      return request<PartsRecommendation>(`${root}/recommend/parts?${q({ jobCardId })}`)
    },
    async recommendAssignment(jobCardId) {
      return request<AssignmentRecommendation>(`${root}/recommend/assignment?${q({ jobCardId })}`)
    },
    async recommendSchedule(date, durationMins) {
      return request<ScheduleRecommendation>(`${root}/recommend/schedule?${q({ date, durationMins })}`)
    },
    async predictMaintenance(vehicleId) {
      return request<MaintenancePrediction>(`${root}/predict/maintenance?${q({ vehicleId })}`)
    },
    async predictDiagnostics(vehicleId) {
      return request<DiagnosticsPrediction>(`${root}/predict/diagnostics?${q({ vehicleId })}`)
    },
    async forecastInventory() {
      return request<InventoryForecast>(`${root}/predict/inventory`)
    },
    async explain(input) {
      return request<AiOutput>(`${root}/explain`, json('POST', input))
    },
    async damageAssessments(jobCardId) {
      return request<{ data: DamageAssessment[] }>(`${root}/damage-assessments${jobCardId ? `?${q({ jobCardId })}` : ''}`)
    },
    async createDamageAssessment(input) {
      return request<DamageAssessment>(`${root}/damage-assessments`, json('POST', input))
    },
    async discardDamageAssessment(assessmentId) {
      return request<DamageAssessment>(`${root}/damage-assessments/${id(assessmentId)}/discard`, json('POST'))
    },
    async automationRules() {
      return request<{ data: AutomationRule[] }>(`${root}/automation/rules`)
    },
    async createAutomationRule(input) {
      return request<AutomationRule>(`${root}/automation/rules`, json('POST', input))
    },
    async toggleAutomationRule(ruleId, enabled) {
      return request<AutomationRule>(`${root}/automation/rules/${id(ruleId)}`, json('PATCH', { enabled }))
    },
    async deleteAutomationRule(ruleId) {
      return request<void>(`${root}/automation/rules/${id(ruleId)}`, { method: 'DELETE' })
    },
    async automationRuns() {
      return request<{ data: AutomationRun[] }>(`${root}/automation/runs`)
    },
  }
}

/** The AI platform (batch 8), live only — see the block above. */
export const aiApi: AiApi | null = API_URL ? createAiApi(API_URL) : null
