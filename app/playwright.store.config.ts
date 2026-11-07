import { existsSync } from 'node:fs'
import { defineConfig, type Project } from '@playwright/test'

/** Store screenshots (MB4) — `npm run store:screenshots`.
 *
 *  A separate config, not a project in `playwright.config.ts`: that suite runs
 *  every spec under two projects on every CI push, and store screenshots are a
 *  release-time artefact that writes files into `fastlane/screenshots/` rather
 *  than asserting anything a push could break.
 *
 *  Each project is one store slot. The viewport × device scale factor is the
 *  pixel size the store asks for, so the PNG is uploadable as produced:
 *
 *  | Slot | Viewport × DPR | Pixels | Store requirement |
 *  |---|---|---|---|
 *  | `ios-6.9` | 440×956 @3 | 1320×2868 | App Store 6.9" iPhone (required) |
 *  | `ios-6.5` | 428×926 @3 | 1284×2778 | App Store 6.5" iPhone |
 *  | `ipad-13` | 1032×1376 @2 | 2064×2752 | App Store 13" iPad (required: the app is universal) |
 *  | `android-phone` | 360×640 @3 | 1080×1920 | Google Play phone, 9:16 |
 *  | `android-tablet-7` | 600×960 @2 | 1200×1920 | Google Play 7" tablet |
 *  | `android-tablet-10` | 800×1280 @2 | 1600×2560 | Google Play 10" tablet |
 *
 *  Runs against the fixture (demo) build — `VITE_API_URL` unset — so every
 *  name on screen is the design's sample data, never a real customer's. */
const CI_CHROMIUM = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ?? (existsSync(CI_CHROMIUM) ? CI_CHROMIUM : undefined)

const PORT = 4174

export interface StoreSlot {
  name: string
  store: 'ios' | 'android'
  width: number
  height: number
  scale: number
  /** Touch and mobile UA for phones/tablets, so the app renders its mobile
   *  shell the way it does on a device. */
  mobile: boolean
}

export const STORE_SLOTS: readonly StoreSlot[] = [
  { name: 'ios-6.9', store: 'ios', width: 440, height: 956, scale: 3, mobile: true },
  { name: 'ios-6.5', store: 'ios', width: 428, height: 926, scale: 3, mobile: true },
  { name: 'ipad-13', store: 'ios', width: 1032, height: 1376, scale: 2, mobile: true },
  { name: 'android-phone', store: 'android', width: 360, height: 640, scale: 3, mobile: true },
  { name: 'android-tablet-7', store: 'android', width: 600, height: 960, scale: 2, mobile: true },
  { name: 'android-tablet-10', store: 'android', width: 800, height: 1280, scale: 2, mobile: true },
]

const projects: Project[] = STORE_SLOTS.map((slot) => ({
  name: slot.name,
  metadata: slot,
  use: {
    viewport: { width: slot.width, height: slot.height },
    deviceScaleFactor: slot.scale,
    isMobile: slot.mobile,
    hasTouch: slot.mobile,
  },
}))

export default defineConfig({
  testDir: './store',
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: { VITE_API_URL: '', SALIS_BUILD_KIND: 'test' },
  },
  projects,
})
