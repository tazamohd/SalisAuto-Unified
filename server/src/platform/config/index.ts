/** One place to read configuration from.
 *
 *  The server has four loaders, each owning the variables of one concern and
 *  each validating them with zod: `env.ts` (process, database, HTTP, security),
 *  `auth/config.ts`, `integrations/config.ts` and `ai/config.ts`. They stay
 *  where they are — every one is next to the code that knows what its values
 *  mean. This file is the front door: `loadConfig()` runs all four against the
 *  same source and returns them together, so the process entry point validates
 *  the whole environment before it opens a database connection, and a reader
 *  looking for "where does configuration come from" has one file to open.
 *
 *  New code should import configuration types and loaders from here rather
 *  than from the four files directly. Nothing outside this folder and the
 *  loaders themselves should read `process.env`.
 */
import { loadAiConfig, type AiConfig } from '../../ai/config'
import { loadAuthConfig, type AuthConfig } from '../../auth/config'
import { loadEnv, type AppEnv, type Env } from '../../env'
import { loadIntegrationConfig, type IntegrationConfig } from '../../integrations/config'
import { assertRegisteredCodeLifetime } from '../../integrations/otp-delivery'

export interface AppConfig {
  /** Process, database, HTTP and security settings. */
  env: Env
  auth: AuthConfig
  integrations: IntegrationConfig
  ai: AiConfig
}

/** Loads and validates every configuration group. Throws on the first group
 *  that is invalid, with that loader's own message. */
export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  /* `loadEnv` first: given `process.env` it folds `server/.env` into it, and
   * the other three then read the same, completed, source. */
  const env = loadEnv(source)
  const auth = loadAuthConfig(source)
  const integrations = loadIntegrationConfig(source)
  assertRegisteredCodeLifetime(auth, integrations)
  return { env, auth, integrations, ai: loadAiConfig(source) }
}

/** True for the three environments a deployment runs in (`stage`, `delivery`,
 *  `production`), false for a developer machine and a test run. */
export function isDeployed(appEnv: AppEnv): boolean {
  return appEnv === 'stage' || appEnv === 'delivery' || appEnv === 'production'
}

export { APP_ENVS } from '../../env'
export type { AiConfig, AppEnv, AuthConfig, Env, IntegrationConfig }
