/** Screens owned by agent 15 — AI / Automation.
 *
 *  The AI hub, prompt library, knowledge base, workflow builder and automation rules — every consequential action behind a human confirmation gate.
 *
 *  Nobody else edits this file. `screens/registry.ts` composes it with the other
 *  domains and refuses to let two of them claim the same screen name, which is
 *  why ten agents can add routes at once without meeting in `routes/index.tsx`.
 *
 *  A bare component renders in the operational shell. Use the object form to say
 *  otherwise — `shell: null` for a screen with no chrome, or a shell component
 *  this domain owns and imports here. */
import type { DomainScreens } from '../registry'
import { AIAssistant } from '../ai/AIAssistant'
import { AIAnalytics } from '../ai/AIAnalytics'
import { PromptLibrary } from '../ai/PromptLibrary'
import { ModelSettings } from '../ai/ModelSettings'
import { KnowledgeBase } from '../ai/KnowledgeBase'
/* AI-Automation is the same surface as Automation Rules (batch 8, AI3): one
 * rule engine, one screen, two routes the design gave it. */
import { AutomationRules } from '../admin/AutomationRules'
import { SmartDamageAssessment } from '../ai/SmartDamageAssessment'
import { MLFraudDetection } from '../ai/MLFraudDetection'
import { NeuralNetworkPrediction } from '../ai/NeuralNetworkPrediction'
import {
  AIScheduling,
  PredictiveDiagnostics,
  PredictiveMaintenance,
  SmartAssignment,
  SmartInventoryForecasting,
  SmartPartsRecommendations,
  SmartPartsRecommender,
} from '../ai/Recommenders'
import { IntelligentPriceOptimizer } from '../ai/IntelligentPriceOptimizer'
import { RoutingOptimizer } from '../ai/RoutingOptimizer'
import { VoiceCommands } from '../ai/VoiceCommands'
import { VoiceCommandInterface } from '../ai/VoiceCommandInterface'

export const SCREENS: DomainScreens = {
  AIAssistant,
  AIAnalytics,
  PromptLibrary,
  ModelSettings,
  KnowledgeBase,
  'AI-Automation': AutomationRules,
  'Smart-Damage-Assessment': SmartDamageAssessment,
  'ML-Fraud-Detection': MLFraudDetection,
  'Neural-Network-Prediction': NeuralNetworkPrediction,
  'Smart-Parts-Recommendations': SmartPartsRecommendations,
  // Batch 8 (AI2): feature-map screens graduated from the generic kit to the
  // deterministic recommenders and statistical predictors they describe.
  'Smart-Parts-Recommender': SmartPartsRecommender,
  'AI-Scheduling': AIScheduling,
  'Smart-Assignment': SmartAssignment,
  'Predictive-Maintenance': PredictiveMaintenance,
  'Predictive-Diagnostics': PredictiveDiagnostics,
  'Smart-Inventory-Forecasting': SmartInventoryForecasting,
  'Intelligent-Price-Optimizer': IntelligentPriceOptimizer,
  // BLK-013 wave 2 (pack AJ): an honest gap — nothing records a location and
  // no maps service is integrated, so no route is optimised.
  'Routing-Optimizer': RoutingOptimizer,
  // Feature-map screens graduated from the generic kit to their real
  // implementations. Both are EXTERNAL_DEPENDENCY (speech provider credential):
  // they ship the full UI, adapter and failure state, exempt only from live data.
  // Batch 8 (AI4) made the registry actually say so — see build-registry.mjs.
  'Voice-Commands': VoiceCommands,
  'Voice-Command-Interface': VoiceCommandInterface,
}
