#!/usr/bin/env node
/** The native-claims gate: what `/native/android` and `/native/i-os` say,
 *  against the projects and the plugin list they describe.
 *
 *  Those two screens used to be invented store listings — version 3.2.1,
 *  38.2 MB, "Last Updated Aug 12, 2026", 4.6 stars, camera VIN scanning, NFC,
 *  barcode scanning, push notifications, background sync. Not one of those
 *  things existed, and nothing in the build could have said so: a screen that
 *  renders a made-up number renders it perfectly.
 *
 *  So the claims moved into `src/screens/native/native-build.ts` and this
 *  checks them. Both directions matter, and the second is the one that keeps
 *  working a year from now:
 *
 *    - every **capability** must name a plugin that is installed, so the page
 *      cannot advertise something that was removed;
 *    - every **gap** must name a plugin that is *not* installed, so the page
 *      cannot keep apologising for something that has since been built.
 *
 *  It also holds the native projects to what the installed plugins need: each
 *  iOS purpose string Info.plist declares is localized in Arabic and English
 *  and bundled, each claimed plugin actually imported by the app, both store
 *  bundle identifiers the pages print, and no signing material or signing
 *  password committed anywhere under android/ or ios/ (MB1, MB3). Two more
 *  pairs tie the pages' remaining lines to their sources: the store-listing
 *  lines to the `fastlane/metadata` directory both languages' text lives in,
 *  and the CI-build block to the workflow that stamps it — the gate cannot
 *  verify an env-injected value, so it verifies the mechanism that injects it.
 *
 *  Run: node scripts/check-native-claims.mjs   (npm run check-native)
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = join(dirname(fileURLToPath(import.meta.url)), '..')

const failures = []
const note = (message) => failures.push(message)

const read = (relative) => readFileSync(join(APP, relative), 'utf8')

/** Pulls the exported literals out of `native-build.ts` without importing it —
 *  the file is TypeScript, and this script runs in plain node. The shapes are
 *  simple and fixed, so a targeted read is honest here; anything it cannot find
 *  is reported rather than skipped. */
function claims() {
  const source = read('src/screens/native/native-build.ts')

  const constant = (name, field) => {
    const block = source.match(new RegExp(`export const ${name}: PlatformBuild = \\{([\\s\\S]*?)\\n\\}`))
    if (!block) return null
    return block[1].match(new RegExp(`${field}: '([^']*)'`))?.[1] ?? null
  }

  const listed = (name, field) => {
    const block = source.match(new RegExp(`export const ${name}[^=]*= \\[([\\s\\S]*?)\\n\\]`))
    if (!block) return null
    return [...block[1].matchAll(new RegExp(`${field}: (?:'([^']*)'|(null))`, 'g'))].map(
      (m) => (m[2] === 'null' ? null : m[1])
    )
  }

  return {
    android: {
      appId: constant('ANDROID', 'appId'),
      version: constant('ANDROID', 'version'),
      build: constant('ANDROID', 'build'),
      minimumRaw: constant('ANDROID', 'minimumRaw'),
    },
    ios: {
      appId: constant('IOS', 'appId'),
      version: constant('IOS', 'version'),
      build: constant('IOS', 'build'),
      minimumRaw: constant('IOS', 'minimumRaw'),
    },
    scheme: source.match(/export const URL_SCHEME = '([^']*)'/)?.[1] ?? null,
    capabilityPlugins: listed('CAPABILITIES', 'plugin'),
    gapPlugins: listed('GAPS', 'plugin'),
    /* The store-boundary lines. Each one is a claim the checks below tie to a
     * directory or a workflow, so a field removed here silently would be the
     * gate's failure, not the page's. */
    distribution: {
      status: source.match(/export const DISTRIBUTION = \{[\s\S]*?status:\s*'([^']*)'/)?.[1] ?? null,
      submission: source.match(/export const DISTRIBUTION = \{[\s\S]*?submission:\s*'([^']*)'/)?.[1] ?? null,
      listing: source.match(/export const DISTRIBUTION = \{[\s\S]*?listing:\s*'([^']*)'/)?.[1] ?? null,
    },
  }
}

const said = claims()
for (const [key, value] of Object.entries({ ...said.android, scheme: said.scheme })) {
  if (value === null) note(`could not read ${key} out of native-build.ts`)
}
if (!said.capabilityPlugins?.length) note('could not read the CAPABILITIES plugin list')
if (!said.gapPlugins?.length) note('could not read the GAPS plugin list')
for (const [key, value] of Object.entries(said.distribution)) {
  if (!value) note(`could not read DISTRIBUTION.${key} out of native-build.ts`)
}

// ── Android ─────────────────────────────────────────────────────────────────

const variables = read('android/variables.gradle')
const appGradle = read('android/app/build.gradle')
const manifest = read('android/app/src/main/AndroidManifest.xml')
const strings = read('android/app/src/main/res/values/strings.xml')

const minSdk = variables.match(/minSdkVersion\s*=\s*(\d+)/)?.[1]
if (minSdk !== said.android.minimumRaw) {
  note(`Android minimum: the page says API ${said.android.minimumRaw}, variables.gradle says ${minSdk}`)
}
/* The committed defaults. CI overrides both from the tag and the run number
 * (`scripts/mobile-version.mjs`); what a local build — and this page — carries
 * is the default. */
const versionName = appGradle.match(/defaultVersionName\s*=\s*"([^"]+)"/)?.[1]
if (versionName !== said.android.version) {
  note(`Android version: the page says ${said.android.version}, build.gradle says ${versionName}`)
}
const versionCode = appGradle.match(/defaultVersionCode\s*=\s*(\d+)/)?.[1]
if (versionCode !== said.android.build) {
  note(`Android build: the page says ${said.android.build}, build.gradle says ${versionCode}`)
}
const packageName = strings.match(/name="package_name">([^<]+)</)?.[1]
if (packageName !== said.android.appId) {
  note(`Android identifier: the page says ${said.android.appId}, strings.xml says ${packageName}`)
}
/* strings.xml names the scheme and the resources; `applicationId` is what the
 * built APK actually carries and what a store listing would be keyed on. */
const applicationId = appGradle.match(/applicationId\s+"([^"]+)"/)?.[1]
if (applicationId !== said.android.appId) {
  note(`Android identifier: the page says ${said.android.appId}, build.gradle applicationId says ${applicationId}`)
}

/* The deep-link claim. Without a VIEW/BROWSABLE intent filter carrying the
 * scheme, Android never routes the URL to the app, and the `appUrlOpen`
 * listener the page describes can never fire. */
const schemeString = strings.match(/name="custom_url_scheme">([^<]+)</)?.[1]
if (schemeString !== said.scheme) {
  note(`Android scheme: the page says ${said.scheme}, strings.xml says ${schemeString}`)
}
if (!/android\.intent\.action\.VIEW/.test(manifest) || !/android\.intent\.category\.BROWSABLE/.test(manifest)) {
  note('Android: no VIEW/BROWSABLE intent filter — a deep link cannot reach the app')
}
if (!/android:scheme="@string\/custom_url_scheme"/.test(manifest)) {
  note('Android: the intent filter does not carry @string/custom_url_scheme')
}

// ── iOS ─────────────────────────────────────────────────────────────────────

const pbxproj = read('ios/App/App.xcodeproj/project.pbxproj')
const plist = read('ios/App/App/Info.plist')

const deploymentTargets = [...pbxproj.matchAll(/IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);/g)].map(
  (m) => m[1]
)
if (!deploymentTargets.length) note('iOS: no IPHONEOS_DEPLOYMENT_TARGET in the Xcode project')
else if (!deploymentTargets.every((target) => target === said.ios.minimumRaw)) {
  note(
    `iOS minimum: the page says ${said.ios.minimumRaw}, the project says ` +
      `${[...new Set(deploymentTargets)].join(', ')}`
  )
}
const marketing = [...pbxproj.matchAll(/MARKETING_VERSION = ([\d.]+);/g)].map((m) => m[1])
if (!marketing.every((version) => version === said.ios.version)) {
  note(`iOS version: the page says ${said.ios.version}, the project says ${[...new Set(marketing)].join(', ')}`)
}
const projectVersion = [...pbxproj.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map((m) => m[1])
if (!projectVersion.every((v) => v === said.ios.build)) {
  note(`iOS build: the page says ${said.ios.build}, the project says ${[...new Set(projectVersion)].join(', ')}`)
}
if (!plist.includes('CFBundleURLTypes') || !plist.includes(`<string>${said.scheme}</string>`)) {
  note(`iOS: ${said.scheme}:// is not registered in Info.plist — a deep link cannot reach the app`)
}
/* The identifier both pages print. The bundle id is what a store listing is
 * keyed on, and what the provisioning profile must name; every build
 * configuration has to agree. */
const bundleIds = [...pbxproj.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1].trim())
if (!bundleIds.length) note('iOS: no PRODUCT_BUNDLE_IDENTIFIER in the Xcode project')
else if (!bundleIds.every((id) => id === said.ios.appId)) {
  note(`iOS identifier: the page says ${said.ios.appId}, the Xcode project says ${[...new Set(bundleIds)].join(', ')}`)
}

/* The identifier both pages print. `capacitor.config.ts` is what actually sets
 * it on both platforms, so it is the thing worth comparing against. */
const appId = read('capacitor.config.ts').match(/appId:\s*'([^']+)'/)?.[1]
if (appId !== said.ios.appId || appId !== said.android.appId) {
  note(`identifier: the pages say ${said.android.appId}/${said.ios.appId}, capacitor.config.ts says ${appId}`)
}

// ── Plugins, in both directions ─────────────────────────────────────────────

const pkg = JSON.parse(read('package.json'))
const installed = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
])

for (const plugin of said.capabilityPlugins ?? []) {
  if (plugin === null) continue // the app's own code provides it
  if (!installed.has(plugin)) {
    note(`capability claims ${plugin}, which is not a dependency — the page promises what is not there`)
  }
}
/* Installed is not the same as used. A plugin in package.json that nothing in
 * src/ imports is a capability the page would advertise and the app would never
 * exercise, so each one must be imported somewhere — statically or through the
 * lazy `import('…')` that keeps a heavy plugin out of the entry chunk. */
const sourceFiles = []
const walkSrc = (dir) => {
  for (const name of readdirSync(join(APP, dir))) {
    const relative = `${dir}/${name}`
    if (statSync(join(APP, relative)).isDirectory()) walkSrc(relative)
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) sourceFiles.push(read(relative))
  }
}
walkSrc('src')
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
const imported = (plugin) => {
  const pattern = new RegExp(`(from\\s+|import\\(\\s*)'${escape(plugin)}'`)
  return sourceFiles.some((source) => pattern.test(source))
}
for (const plugin of new Set(said.capabilityPlugins ?? [])) {
  if (plugin === null || !installed.has(plugin)) continue
  if (!imported(plugin)) {
    note(`capability claims ${plugin}, which is installed but imported nowhere in src/ — nothing uses it`)
  }
}

for (const plugin of said.gapPlugins ?? []) {
  if (installed.has(plugin)) {
    note(
      `${plugin} is installed, but the page still lists it as missing — ` +
        'move the entry from GAPS to CAPABILITIES'
    )
  }
}

// ── Permissions, in both languages ──────────────────────────────────────────

/* What the app needs the OS to grant, and what the user reads when it asks.
 *
 * Two directions, both load-bearing:
 *   1. every permission the installed code needs is *declared* — on iOS a
 *      missing purpose string is an App Store rejection and a crash on first
 *      use; on Android an undeclared permission makes the call refuse;
 *   2. every purpose string Info.plist *declares* is localized in Arabic and
 *      English. Keyed on the plist rather than a fixed list, so a new
 *      NS*UsageDescription cannot ship with an Arabic user staring at an
 *      English prompt: the purpose string is what the user reads when
 *      deciding, so it is copy like any other. */
const usesCamera = installed.has('@capacitor/camera') || installed.has('@capacitor/barcode-scanner')

/* Find a Garage's "Near me" calls the browser geolocation API. Inside the
 * native shells that call is refused unless the OS permission is declared.
 * Keyed on the source rather than a plugin, because no plugin is involved. */
const srcFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? srcFiles(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []
  )
const usesLocation = srcFiles(join(APP, 'src')).some((f) => readFileSync(f, 'utf8').includes('navigator.geolocation.'))

const requiredIosKeys = []
const requiredAndroidPermissions = []
if (usesCamera) {
  requiredIosKeys.push('NSCameraUsageDescription')
  if (installed.has('@capacitor/camera')) {
    requiredIosKeys.push('NSPhotoLibraryUsageDescription', 'NSPhotoLibraryAddUsageDescription')
  }
  requiredAndroidPermissions.push('CAMERA')
}
if (usesLocation) {
  /* Capacitor's WebView asks for COARSE and FINE together, and before Android
   * 12 it refuses unless both are granted. */
  requiredIosKeys.push('NSLocationWhenInUseUsageDescription')
  requiredAndroidPermissions.push('ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION')
}
for (const key of requiredIosKeys) {
  if (!plist.includes(`<key>${key}</key>`)) {
    note(`iOS: ${key} is missing from Info.plist — the feature it serves cannot be used`)
  }
}
for (const perm of requiredAndroidPermissions) {
  if (!new RegExp(`<uses-permission android:name="android\\.permission\\.${perm}"`).test(manifest)) {
    note(`Android: ${perm} is not declared — the feature it serves is refused in the app`)
  }
}

const declaredPurposeKeys = [...plist.matchAll(/<key>(NS\w*UsageDescription)<\/key>/g)].map((m) => m[1])
if (declaredPurposeKeys.length) {
  for (const [locale, script] of [['en', /[A-Za-z]/], ['ar', /[\u0600-\u06FF]/]]) {
    let strings = null
    try {
      strings = read(`ios/App/App/${locale}.lproj/InfoPlist.strings`)
    } catch {
      /* Reported below, together with the keys it would have carried. */
    }
    if (!pbxproj.includes(`path = ${locale}.lproj/InfoPlist.strings;`)) {
      note(`iOS: ${locale}.lproj/InfoPlist.strings is not in the Xcode project, so it is never bundled`)
    }
    if (strings === null) {
      note(`iOS: ${locale}.lproj/InfoPlist.strings is missing — the permission prompts have no ${locale} copy`)
      continue
    }
    for (const key of declaredPurposeKeys) {
      const value = strings.match(new RegExp(`"${key}"\\s*=\\s*"([^"]+)"`))?.[1]
      if (!value || !script.test(value)) note(`iOS: ${locale}.lproj/InfoPlist.strings has no ${locale} ${key}`)
    }
  }
  if (!/knownRegions = \([^)]*\bar,/.test(pbxproj)) note('iOS: Arabic (ar) is not a known region of the Xcode project')
}

// ── Signing material stays out of the repository ────────────────────────────

/* Keys, certificates and provisioning profiles come from CI secrets
 * (.github/workflows/mobile.yml). One committed here is a leaked key, and a
 * password literal in build.gradle is the same thing in a different file. */
const SIGNING_FILE = /\.(jks|keystore|p12|pfx|mobileprovision|p8|cer)$/i
const signingFiles = []
const walkNative = (dir) => {
  for (const name of readdirSync(join(APP, dir))) {
    if (['node_modules', 'build', '.gradle', 'Pods', 'DerivedData', 'public'].includes(name)) continue
    const relative = `${dir}/${name}`
    if (statSync(join(APP, relative)).isDirectory()) walkNative(relative)
    else if (SIGNING_FILE.test(name)) signingFiles.push(relative)
  }
}
walkNative('android')
walkNative('ios')
for (const file of signingFiles) note(`signing material is committed: ${file} — it belongs in a CI secret`)
if (/(storePassword|keyPassword)\s*[=(]?\s*['"]/.test(appGradle)) {
  note('android/app/build.gradle carries a signing password literal — read it from the environment')
}

// ── The store-listing lines the pages make ──────────────────────────────────

/* `DISTRIBUTION.listing` claims listing text prepared in the repository, in
 * both languages, for both stores. `check-store-metadata.mjs` holds that
 * directory to the stores' field limits; this only holds the *pages' claim*
 * to the directory: if the metadata moves, or a language is dropped, the page
 * may not keep describing it. The submission line makes no claim to verify —
 * it states the boundary, and its continued presence is asserted above. */
const LISTING_LOCALES = [
  'fastlane/metadata/android/ar',
  'fastlane/metadata/android/en-US',
  'fastlane/metadata/ios/ar-SA',
  'fastlane/metadata/ios/en-US',
]
for (const dir of LISTING_LOCALES) {
  if (!existsSync(join(APP, dir))) {
    note(`store listing: ${dir} is missing, but the pages say listing text is prepared for both languages`)
  }
}

// ── The CI stamp the pages render ───────────────────────────────────────────

/* `CI_BUILD` is `null` in every bundle the mobile workflow did not build, and
 * the pages show a CI result only through it. Nothing in this checkout can
 * verify an env-injected value — it is not in the source — so the gate
 * verifies the mechanism instead:
 *   - native-build.ts reads exactly the four `VITE_MOBILE_BUILD_*` names, and
 *     nothing else can turn `CI_BUILD` non-null;
 *   - mobile.yml passes those four into the web build of *both* jobs, fed
 *     from the same step outputs that stamp the native projects
 *     (`steps.version` for gradle's SALIS_VERSION_* and xcodebuild's
 *     MARKETING_VERSION/CURRENT_PROJECT_VERSION, `steps.signing` for the
 *     signed/unsigned verdict) — so the page and the artifact's own manifest
 *     cannot disagree. */
const buildSource = read('src/screens/native/native-build.ts')
for (const name of ['VITE_MOBILE_BUILD_URL', 'VITE_MOBILE_BUILD_VERSION', 'VITE_MOBILE_BUILD_CODE', 'VITE_MOBILE_BUILD_SIGNED']) {
  if (!buildSource.includes(name)) note(`CI stamp: native-build.ts does not read ${name}`)
}
if (!/export const CI_BUILD: CiBuild \| null = viteEnv\?\.VITE_MOBILE_BUILD_URL/.test(buildSource)) {
  note('CI stamp: CI_BUILD must default to null unless the workflow passed VITE_MOBILE_BUILD_URL')
}
const workflow = read('../.github/workflows/mobile.yml')
const stampEnv = {
  VITE_MOBILE_BUILD_URL: 2, // once per job: android, ios
  'VITE_MOBILE_BUILD_VERSION: ${{ steps.version.outputs.name }}': 2,
  'VITE_MOBILE_BUILD_CODE: ${{ steps.version.outputs.code }}': 2,
  'VITE_MOBILE_BUILD_SIGNED: ${{ steps.signing.outputs.signed }}': 2,
}
for (const [needle, times] of Object.entries(stampEnv)) {
  const found = workflow.split(needle).length - 1
  if (found !== times) {
    note(`CI stamp: mobile.yml passes ${needle.split(':')[0]} ${found}×, expected ${times} (once per job)`)
  }
}

/** The fabrications that were there before, so they cannot come back by hand.
 *  A star rating is the clearest: there is no listing to be rated.
 *
 *  Comments are stripped first. The doc comment on each page names the
 *  invented figures it replaced — "38.2 MB", "Last Updated Aug 12, 2026" — and
 *  that history is worth keeping; the ban is on what the page *renders*. */
const stripComments = (source) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

const pages = ['NativeAppPage.tsx', 'NativeAndroid.tsx', 'NativeIOS.tsx']
  .map((file) => stripComments(read(`src/screens/native/${file}`)))
  .join('\n')
const banned = [
  [/name="Star"/, 'a star rating for a store listing that does not exist'],
  [/\b\d+(\.\d+)?\s?MB\b/, 'an invented download size'],
  [/Last Updated/, 'an invented release date'],
]
for (const [pattern, what] of banned) {
  if (pattern.test(pages)) note(`the native pages render ${what}`)
}

if (failures.length) {
  console.error('check-native: FAIL\n' + failures.map((f) => `  - ${f}`).join('\n'))
  process.exit(1)
}

console.log(
  `check-native: OK — Android ${said.android.version} (API ${said.android.minimumRaw}+), ` +
    `iOS ${said.ios.version} (${said.ios.minimumRaw}+), ${said.scheme}:// registered on both, ` +
    `${said.capabilityPlugins.filter(Boolean).length} plugin-backed claims, ` +
    `${said.gapPlugins.length} gaps still uninstalled, ` +
    `listing text for both stores in both languages, CI stamp wired to both mobile jobs`
)
