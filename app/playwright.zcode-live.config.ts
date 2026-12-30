/* Temporary, for this session only: the live lane against a stack started by
 * hand — the API on 3102 and the preview on 4274, both on this session's own
 * disposable database — instead of the config's own build-and-preview, which
 * would write the shared `dist/` and listen on the ports another session is
 * using. Removed when the session ends; nothing in the repository refers to it.
 *
 *   SALIS_E2E_LIVE=1 npx playwright test --config playwright.zcode-live.config.ts <spec>
 *
 * `SALIS_E2E_LIVE=1` makes the base config build its `live` project; the
 * webServer that comes with it is dropped here because the stack is up. */
import type { PlaywrightTestConfig } from '@playwright/test'
import base from './playwright.config'

const config = base as PlaywrightTestConfig
const live = config.projects?.find((project) => project.name === 'live')
const baseURL = process.env.ZCODE_LIVE_BASE_URL ?? 'http://localhost:4274'

export default {
  ...config,
  outputDir: process.env.ZCODE_PLAYWRIGHT_OUTPUT ?? config.outputDir,
  webServer: undefined,
  use: { ...config.use, baseURL },
  projects: live ? [{ ...live, use: { ...live.use, baseURL } }] : [],
} satisfies PlaywrightTestConfig
