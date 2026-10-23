/** Automated QC vision scoring — adapter interface, an honest mock, and
 *  nothing that fakes a model (§40, BLK-013 wave 2 · pack AC).
 *
 *  `Computer-Vision-QC` was designed around a model that looks at a repaired
 *  car's photos and scores its defects. There is no such model in any
 *  environment this code has run in. The same two ways to ship that exist as
 *  for the OBD bridge, and this takes the same one:
 *
 *   - NOT a handler that returns a plausible defect score, which is how a
 *     workshop hands a customer back a car "passed by AI" that nothing looked at;
 *   - this: the adapter shape is fixed, the unconfigured default refuses with a
 *     503 naming the settings that are missing, and the mock — for development
 *     and tests only — flags every response `mock: true` and returns NO score.
 *
 *  Nothing a scorer returns is persisted. The QC decision of record stays the
 *  human one: the `qc → delivery` transition, gated on `jobcards:a` and the
 *  segregation-of-duties check.
 */
import type { IntegrationConfig } from './config'
import type { IntegrationStatus } from './config'

export interface VisionScoreRequest {
  photoId: string
  mimeType: string
  bytes: Buffer
}

export interface VisionScoreResult {
  photoId: string
  /** A 0–100 defect score from a real model, or null when none produced one.
   *  Always null today: the only transport that answers is the mock. */
  score: number | null
  defects: { kind: string; confidence: number }[]
  scoredAt: string
  /** True when the result came from the mock, never a real model. */
  mock: boolean
}

export interface VisionScorer {
  readonly name: string
  readonly configured: boolean
  score(request: VisionScoreRequest): Promise<VisionScoreResult>
}

export class VisionScorerUnavailable extends Error {
  readonly requires: readonly string[]
  readonly detail: string
  constructor(requires: readonly string[]) {
    super('Automated vision scoring is not configured in this deployment.')
    this.name = 'VisionScorerUnavailable'
    this.requires = requires
    this.detail =
      `Set ${requires.join(', ')} and deploy a vision-model adapter, then set VISION_QC_TRANSPORT. ` +
      'Until then no photo is scored; the QC decision stays the inspector’s.'
  }
}

export const VISION_REQUIRES = ['VISION_QC_MODEL_URL', 'VISION_QC_MODEL_TOKEN'] as const

/** The default. Refuses rather than inventing a score. */
export const unconfiguredVisionScorer: VisionScorer = {
  name: 'unconfigured',
  configured: false,
  async score() {
    throw new VisionScorerUnavailable(VISION_REQUIRES)
  },
}

/** Development / test transport. It looks at nothing, so it scores nothing:
 *  `score` is null and `defects` empty, and `mock: true` says why. A consumer
 *  that shows this must say it was not a model's reading. */
export const mockVisionScorer: VisionScorer = {
  name: 'mock',
  configured: false,
  async score(request) {
    return {
      photoId: request.photoId,
      score: null,
      defects: [],
      scoredAt: new Date().toISOString(),
      mock: true,
    }
  },
}

export function visionScorerFor(config: IntegrationConfig): VisionScorer {
  return config.VISION_QC_TRANSPORT === 'mock' ? mockVisionScorer : unconfiguredVisionScorer
}

export function visionStatus(config: IntegrationConfig, scorer: VisionScorer): IntegrationStatus {
  return {
    id: 'vision_qc',
    configured: config.visionConfigured,
    requires: VISION_REQUIRES,
    state:
      scorer.name === 'mock'
        ? 'mock transport: responses flagged mock, no photo is analysed and no score is produced'
        : 'unconfigured: scoring refuses with 503 until a vision model is deployed',
    dependency: 'computer-vision defect model',
  }
}
