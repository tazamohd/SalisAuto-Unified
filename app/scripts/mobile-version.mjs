/** The version a CI mobile build is stamped with.
 *
 *  No shebang: CI runs this via `node scripts/mobile-version.mjs`
 *  (.github/workflows/mobile.yml), and `tests/unit/mobile-version.test.ts`
 *  imports it as a module — a shebang line is a syntax error to that import.
 *
 *  - **Build number** (Android `versionCode`, iOS `CURRENT_PROJECT_VERSION`) is
 *    the workflow's run number. Both stores refuse an upload whose build number
 *    is not higher than the last one, and the run number only ever goes up.
 *  - **Version** (Android `versionName`, iOS `MARKETING_VERSION`) is the tag
 *    when the run was started from one — `v1.4.0` or `1.4.0` — and otherwise
 *    the committed default in `android/app/build.gradle`, which is also what
 *    `src/screens/native/native-build.ts` reports.
 *
 *  A tag that is not one to three dot-separated integers is refused rather than
 *  passed through: App Store Connect rejects anything else as a
 *  `CFBundleShortVersionString`, and finding that out at upload time, after a
 *  signed archive, is the expensive way.
 *
 *  Run in CI: `node scripts/mobile-version.mjs` — reads GITHUB_REF_TYPE,
 *  GITHUB_REF_NAME and GITHUB_RUN_NUMBER, prints the result and, when
 *  GITHUB_OUTPUT is set, writes `code=` and `name=` to it for later steps.
 */
import { appendFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = join(dirname(fileURLToPath(import.meta.url)), '..')

/** Android's ceiling for `versionCode`. */
const MAX_VERSION_CODE = 2_100_000_000

/** The committed defaults — read from build.gradle so there is one place to
 *  change them, and check-native compares that same place to the page. */
export function committedDefaults(gradle = readFileSync(join(APP, 'android/app/build.gradle'), 'utf8')) {
  const name = gradle.match(/defaultVersionName\s*=\s*"([^"]+)"/)?.[1]
  const code = gradle.match(/defaultVersionCode\s*=\s*(\d+)/)?.[1]
  if (!name || !code) throw new Error('android/app/build.gradle has no defaultVersionName/defaultVersionCode')
  return { name, code: Number(code) }
}

export function mobileVersion({ refType, refName, runNumber, defaults }) {
  let name = defaults.name
  if (refType === 'tag') {
    const match = /^v?(\d+(?:\.\d+){0,2})$/.exec(refName ?? '')
    if (!match) {
      throw new Error(
        `Tag "${refName}" is not a store version. Use v1, v1.2 or v1.2.3 — the App Store accepts nothing else.`
      )
    }
    name = match[1]
  }

  let code = defaults.code
  if (runNumber !== undefined && runNumber !== '') {
    code = Number(runNumber)
    if (!Number.isInteger(code) || code < 1 || code > MAX_VERSION_CODE) {
      throw new Error(`Run number "${runNumber}" is not a usable build number.`)
    }
  }
  return { name, code }
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (invokedDirectly) {
  try {
    const { name, code } = mobileVersion({
      refType: process.env.GITHUB_REF_TYPE,
      refName: process.env.GITHUB_REF_NAME,
      runNumber: process.env.GITHUB_RUN_NUMBER,
      defaults: committedDefaults(),
    })
    console.log(`mobile-version: ${name} (${code})`)
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `name=${name}\ncode=${code}\n`)
  } catch (error) {
    console.error(`mobile-version: ${error.message}`)
    process.exit(1)
  }
}
