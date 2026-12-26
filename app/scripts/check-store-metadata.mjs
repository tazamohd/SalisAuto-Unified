#!/usr/bin/env node
/** The store-listing gate (MB4): `fastlane/` against the stores' limits and
 *  against the code.
 *
 *  1. **Limits.** Every field inside its App Store / Google Play character
 *     limit, both languages present with the same fields, Arabic files
 *     actually in Arabic, every URL https.
 *  2. **The privacy label is derived, not asserted.** Every entry in
 *     `fastlane/privacy/data-inventory.json` names code that proves the
 *     collection; if that code disappears the entry is stale and this fails.
 *     `fastlane/app_privacy_details.json` (what fastlane uploads to App Store
 *     Connect) must list exactly the inventory's categories — nothing the code
 *     does not collect, nothing it does left off.
 *  3. **"Not collected" stays true.** No analytics, ads or crash SDK in the
 *     app's dependencies; a geolocation call only in a file the inventory's
 *     location entry cites.
 *  4. **The listing promises only what exists.** No description may advertise
 *     a feature `native-build.ts` lists as a gap (camera VIN scan, barcode,
 *     NFC, offline sync, biometrics) — the same rule `check-native` applies to
 *     the in-app pages.
 *
 *  Run: node scripts/check-store-metadata.mjs   (npm run check-store)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(APP, '..')
const META = join(APP, 'fastlane', 'metadata')

const failures = []
const note = (message) => failures.push(message)
/** The one trailing newline fastlane tolerates, stripped on either platform's
 *  line ending. `/\n$/` alone left the `\r` of a CRLF checkout attached, and
 *  the URL rule below (`/^https:\/\/\S+$/`, where `\S` cannot match `\r`)
 *  then reported all six store URLs as "not an https URL" on Windows while
 *  the committed files were correct — a gate that failed only off Linux. */
const read = (path) => readFileSync(path, 'utf8').replace(/\r?\n$/, '')
/** Store limits count characters, not UTF-16 units or bytes. */
const length = (text) => [...text].length

const LIMITS = {
  ios: {
    'name.txt': 30,
    'subtitle.txt': 30,
    'promotional_text.txt': 170,
    'keywords.txt': 100,
    'description.txt': 4000,
    'release_notes.txt': 4000,
    'privacy_url.txt': 255,
    'support_url.txt': 255,
    'marketing_url.txt': 255,
  },
  android: {
    'title.txt': 30,
    'short_description.txt': 80,
    'full_description.txt': 4000,
  },
}
const LOCALES = { ios: ['ar-SA', 'en-US'], android: ['ar', 'en-US'] }
const ARABIC = /[؀-ۿ]/

// ── 1. Limits and completeness ──────────────────────────────────────────────

for (const [store, fields] of Object.entries(LIMITS)) {
  for (const locale of LOCALES[store]) {
    const dir = join(META, store, locale)
    if (!existsSync(dir)) {
      note(`${store}/${locale}: missing`)
      continue
    }
    for (const [file, max] of Object.entries(fields)) {
      const path = join(dir, file)
      if (!existsSync(path)) {
        note(`${store}/${locale}/${file}: missing`)
        continue
      }
      const text = read(path)
      if (!text.trim()) note(`${store}/${locale}/${file}: empty`)
      if (length(text) > max) note(`${store}/${locale}/${file}: ${length(text)} characters, limit ${max}`)
      if (file.endsWith('_url.txt') && !/^https:\/\/\S+$/.test(text)) {
        note(`${store}/${locale}/${file}: not an https URL`)
      }
      const prose = !file.endsWith('_url.txt') && file !== 'name.txt' && file !== 'title.txt'
      if (locale.startsWith('ar') && prose && !ARABIC.test(text)) {
        note(`${store}/${locale}/${file}: the Arabic listing is not in Arabic`)
      }
    }
  }
}
for (const locale of LOCALES.android) {
  const log = join(META, 'android', locale, 'changelogs', '1.txt')
  if (!existsSync(log)) note(`android/${locale}/changelogs/1.txt: missing`)
  else if (length(read(log)) > 500) note(`android/${locale}/changelogs/1.txt: over 500 characters`)
}
for (const locale of LOCALES.ios) {
  const keywords = join(META, 'ios', locale, 'keywords.txt')
  if (existsSync(keywords) && /,\s|\s,/.test(read(keywords))) {
    note(`ios/${locale}/keywords.txt: spaces around commas waste the 100-character budget`)
  }
}

// ── 2. The privacy label, against the code ──────────────────────────────────

const inventory = JSON.parse(readFileSync(join(APP, 'fastlane', 'privacy', 'data-inventory.json'), 'utf8'))
for (const entry of inventory.collected) {
  for (const { file, contains } of entry.evidence) {
    const path = join(REPO, file)
    if (!existsSync(path)) {
      note(`privacy: ${entry.id} cites ${file}, which does not exist`)
    } else if (!readFileSync(path, 'utf8').includes(contains)) {
      note(`privacy: ${entry.id} cites "${contains}" in ${file}, which is no longer there — re-derive the entry`)
    }
  }
}
const inventoryCategories = [...new Set(inventory.collected.map((e) => e.apple))].sort()
const label = JSON.parse(readFileSync(join(APP, 'fastlane', 'app_privacy_details.json'), 'utf8'))
const labelCategories = label.map((e) => e.category).sort()
if (JSON.stringify(inventoryCategories) !== JSON.stringify(labelCategories)) {
  note(
    `privacy: app_privacy_details.json lists ${labelCategories.join(', ')}; ` +
      `the inventory derives ${inventoryCategories.join(', ')}`
  )
}
for (const entry of label) {
  if (entry.data_protections.includes('DATA_USED_TO_TRACK_YOU') || inventory.tracking) {
    note(`privacy: ${entry.category} is declared as tracking — nothing in this app tracks`)
  }
  for (const purpose of entry.purposes) {
    if (/ADVERTISING|ANALYTICS/.test(purpose)) note(`privacy: ${entry.category} declares ${purpose}, which nothing here does`)
  }
}

// The manifest inside the iOS app says the same as the label.
const manifest = readFileSync(join(APP, 'ios/App/App/PrivacyInfo.xcprivacy'), 'utf8')
const squash = (value) => value.replace(/_/g, '').toLowerCase()
const declared = [
  ...manifest.matchAll(
    /<key>NSPrivacyCollectedDataType<\/key>\s*<string>NSPrivacyCollectedDataType(\w+)<\/string>\s*<key>NSPrivacyCollectedDataTypeLinked<\/key>\s*<(true|false)\/>/g
  ),
].map((m) => `${squash(m[1])}:${m[2]}`)
const expected = label.map(
  (e) => `${squash(e.category)}:${e.data_protections.includes('DATA_LINKED_TO_YOU')}`
)
if (JSON.stringify(declared.sort()) !== JSON.stringify(expected.sort())) {
  note('privacy: PrivacyInfo.xcprivacy does not declare the same data types as app_privacy_details.json')
}
if (!/<key>NSPrivacyTracking<\/key>\s*<false\/>/.test(manifest)) {
  note('privacy: PrivacyInfo.xcprivacy must declare NSPrivacyTracking false')
}
if (!readFileSync(join(APP, 'ios/App/App.xcodeproj/project.pbxproj'), 'utf8').includes('PrivacyInfo.xcprivacy in Resources')) {
  note('privacy: PrivacyInfo.xcprivacy is not in the Xcode resources, so it is never bundled')
}
if (!readFileSync(join(APP, 'ios/App/App/Info.plist'), 'utf8').includes('<key>ITSAppUsesNonExemptEncryption</key>')) {
  note('export compliance: Info.plist does not declare ITSAppUsesNonExemptEncryption')
}

// ── 3. "Not collected" stays true ───────────────────────────────────────────

const pkg = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8'))
const TRACKERS = /sentry|bugsnag|crashlytics|analytics|amplitude|mixpanel|segment|posthog|admob|appsflyer|adjust|branch|facebook|onesignal|datadog|newrelic|logrocket|hotjar/i
for (const dep of pkg.dependencies ? Object.keys(pkg.dependencies) : []) {
  if (TRACKERS.test(dep)) note(`privacy: ${dep} is a dependency, but the inventory says no analytics/ads/crash SDK is`)
}

function walk(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) out.push(...walk(path))
    else if (/\.(ts|tsx)$/.test(name)) out.push(path)
  }
  return out
}
/* Location is declared, so a geolocation call is allowed only in a file the
 * location entry cites: a new caller has to be added to the inventory (and
 * its purpose to the label) before this passes. */
const locationEntry = inventory.collected.find((e) => /LOCATION/.test(e.apple))
const locationFiles = new Set((locationEntry?.evidence ?? []).map((e) => join(REPO, e.file)))
for (const file of walk(join(APP, 'src'))) {
  if (/navigator\.geolocation|@capacitor\/geolocation/.test(readFileSync(file, 'utf8')) && !locationFiles.has(file)) {
    note(`privacy: ${relative(APP, file)} reads location, but the inventory's location entry does not cite it`)
  }
}

// ── 4. Only what exists ─────────────────────────────────────────────────────

const UNBUILT = [
  [/scan(ning)?\s+(a\s+)?(vin|plate)|vin\s+scan|camera/i, 'camera VIN/plate scanning'],
  [/barcode|باركود/i, 'barcode scanning'],
  [/\bnfc\b/i, 'NFC'],
  [/offline|بدون (اتصال|إنترنت)/i, 'offline use'],
  [/fingerprint|face id|biometric|بصمة/i, 'biometric unlock'],
]
for (const store of ['ios', 'android']) {
  for (const locale of LOCALES[store]) {
    for (const file of ['description.txt', 'full_description.txt', 'promotional_text.txt', 'short_description.txt']) {
      const path = join(META, store, locale, file)
      if (!existsSync(path)) continue
      const text = read(path)
      for (const [pattern, what] of UNBUILT) {
        if (pattern.test(text)) note(`${store}/${locale}/${file}: advertises ${what}, which native-build.ts lists as not built`)
      }
    }
  }
}

if (failures.length) {
  console.error('check-store: FAIL\n' + failures.map((f) => `  - ${f}`).join('\n'))
  process.exit(1)
}
console.log(
  `check-store: OK — ${LOCALES.ios.length} App Store and ${LOCALES.android.length} Google Play locales within limits; ` +
    `privacy label = ${inventoryCategories.length} categories, each backed by code`
)
