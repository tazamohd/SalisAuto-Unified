#!/usr/bin/env node
/** The Permissions-Policy gate.
 *
 *  `check-headers` proves the deploy configs still match
 *  `app/security-headers.mjs`. It cannot tell whether what they all agree on is
 *  right: edit the module and every config follows it, silently, including into
 *  `camera=*`. This gate is the other half — it pins the policy itself, and
 *  pins it to the code and to the native manifests that have to agree with it.
 *
 *  Five checks, each a way this header has already gone wrong somewhere:
 *
 *    1. The policy matches EXPECTED below, feature for feature. Widening or
 *       dropping one means editing this table in the same commit, which is a
 *       line a reviewer sees rather than a token inside a 300-character string.
 *    2. No `*`. A wildcard hands the feature to every embedded third party.
 *    3. The code and the header agree: a media-capture call appearing under
 *       `src/` while its feature is denied fails here, with the token to add.
 *       This is what makes a strict default safe to keep — the gate, not a
 *       memory of an audit, is what catches the screen that needs widening.
 *    4. Every config in the delivery path carries the identical value. Two of
 *       them had drifted to `geolocation=()` while the generated pair said
 *       `(self)`, so "garages near me" was dead on those hosts only.
 *    5. The native manifests declare the hardware the web half denies, and
 *       nothing more. Capacitor loads the bundle from the app package, so the
 *       header never reaches it and the OS permission list is the real policy
 *       there — an Android or iOS build that asks for a microphone nothing
 *       calls is a store review question with no answer.
 *
 *  Run: node scripts/check-permissions-policy.mjs   (npm run check-permissions)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SECURITY_HEADERS } from '../security-headers.mjs'

const APP = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = join(APP, '..')

const failures = []
const note = (message) => failures.push(message)

/** The policy, declared rather than parsed out of the string under test.
 *
 *  `camera` and `microphone` are `()` — fully denied — because nothing in the
 *  browser build calls a media-capture API: photos, video evidence and barcode
 *  scanning all go through a file input, and `capture="environment"` on it
 *  opens the camera app through the picker, which this header does not govern.
 *  `geolocation` is the one allowance, for "garages near me" on the public
 *  directory, and `(self)` keeps it to our own documents — an embedded frame
 *  still cannot ask. See docs/19_SECURITY/PERMISSIONS_POLICY.md. */
const EXPECTED = {
  accelerometer: '()',
  autoplay: '()',
  camera: '()',
  'display-capture': '()',
  geolocation: '(self)',
  gyroscope: '()',
  magnetometer: '()',
  microphone: '()',
  payment: '()',
  usb: '()',
}

const POLICY = SECURITY_HEADERS['Permissions-Policy'] ?? ''

/** `feature=(allowlist)` pairs, in the order the header lists them. */
function parse(header) {
  const found = new Map()
  for (const part of header.split(',')) {
    const token = part.trim()
    if (!token) continue
    const match = /^([a-z-]+)=(.*)$/.exec(token)
    if (!match) {
      note(`"${token}" is not a feature=allowlist pair`)
      continue
    }
    found.set(match[1], match[2])
  }
  return found
}

// 1. The policy is the policy this repository decided on.
const declared = parse(POLICY)
for (const [feature, allowlist] of Object.entries(EXPECTED)) {
  if (!declared.has(feature)) {
    note(`${feature} is no longer in the policy — it is now allowed by default`)
  } else if (declared.get(feature) !== allowlist) {
    note(
      `${feature} is ${declared.get(feature)}, expected ${allowlist} — ` +
        `if that is intended, change EXPECTED in this script and the row in ` +
        `docs/19_SECURITY/PERMISSIONS_POLICY.md in the same commit`
    )
  }
}
for (const feature of declared.keys()) {
  if (!(feature in EXPECTED)) {
    note(`${feature} was added to the policy but not to EXPECTED in this script`)
  }
}

// 2. No wildcard, under any feature.
if (POLICY.includes('*')) {
  note('the policy contains `*` — that grants the feature to every embedded third party')
}

// 3. The code and the header agree.
//    Each API is gated by the feature beside it, so a call appearing while that
//    feature is denied is a screen that will fail in production and nowhere
//    else — the browser refuses silently, with no console error on some paths.
const CAPTURE_APIS = [
  [/\bgetUserMedia\s*\(/, 'camera', 'navigator.mediaDevices.getUserMedia'],
  [/\bgetDisplayMedia\s*\(/, 'display-capture', 'navigator.mediaDevices.getDisplayMedia'],
  [/\bnew MediaRecorder\b/, 'microphone', 'new MediaRecorder'],
  [/\bnew BarcodeDetector\b/, 'camera', 'new BarcodeDetector'],
]

/** Every TypeScript source under `src/`, tests included — a test that calls a
 *  capture API is a test for a screen that does. */
function* sources(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      yield* sources(full)
    } else if (/\.(ts|tsx)$/.test(entry)) {
      yield full
    }
  }
}

for (const file of sources(join(APP, 'src'))) {
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, index) => {
    // A mention in prose is not a call. Every one of these patterns needs the
    // call syntax, so a comment naming the API reads past them.
    if (line.trimStart().startsWith('*') || line.trimStart().startsWith('//')) return
    for (const [pattern, feature, api] of CAPTURE_APIS) {
      if (!pattern.test(line)) continue
      if (declared.get(feature) === '()') {
        note(
          `${relative(ROOT, file)}:${index + 1} calls ${api}, which the policy denies ` +
            `(${feature}=()). Add \`${feature}=(self)\` to Permissions-Policy in ` +
            `app/security-headers.mjs, change EXPECTED in this script, run ` +
            `\`npm run gen:headers\`, and record the screen in ` +
            `docs/19_SECURITY/PERMISSIONS_POLICY.md`
        )
      }
    }
  })
}

// 4. Every host config in the delivery path says the same thing.
//    nginx repeats the set three times — the server block, the service worker
//    and the asset block — because a nested `add_header` drops every inherited
//    one, so a hand-edit to a single block is exactly the drift to catch.

/** Every `Permissions-Policy` value a config file declares.
 *
 *  The JSON configs are read as JSON rather than scanned: a text search for the
 *  header name there lands on the `"key"` string and captures `"value"` as the
 *  policy, which compares unequal for the wrong reason and reads as a drift that
 *  is not one. nginx and Apache are line-oriented, so the directive form is the
 *  thing to match. */
function declaredValues(relativePath, source) {
  if (relativePath.endsWith('.json')) {
    return (JSON.parse(source).headers ?? [])
      .flatMap((rule) => rule.headers ?? [])
      .filter((header) => header.key === 'Permissions-Policy')
      .map((header) => header.value)
  }
  return [...source.matchAll(/(?:add_header|Header always set) Permissions-Policy "([^"]*)"/g)].map(
    (match) => match[1]
  )
}

const SURFACES = [
  ['nginx.conf', 3],
  ['vercel.json', 1],
  [join('app', 'vercel.json'), 1],
  [join('app', 'public', '.htaccess'), 1],
]

for (const [relativePath, expectedCount] of SURFACES) {
  const source = readFileSync(join(ROOT, relativePath), 'utf8')
  const values = declaredValues(relativePath, source)
  if (values.length !== expectedCount) {
    note(
      `${relativePath} declares Permissions-Policy ${values.length} time(s), expected ${expectedCount}`
    )
  }
  for (const value of values) {
    if (value !== POLICY) {
      note(`${relativePath} serves a Permissions-Policy that is not the one in security-headers.mjs`)
      break
    }
  }
}

// `vite.config.ts` serves `preview`, and the E2E suite runs against it. It must
// take the set from the module rather than carry a copy, or the suite certifies
// a policy no host serves.
const viteConfig = readFileSync(join(APP, 'vite.config.ts'), 'utf8')
if (!/headers:\s*SECURITY_HEADERS/.test(viteConfig)) {
  note('vite.config.ts no longer serves SECURITY_HEADERS verbatim — preview and the E2E suite would test a different policy')
}

// 5. The native manifests ask for the hardware the app actually uses.
const manifest = readFileSync(join(APP, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8')
const plist = readFileSync(join(APP, 'ios', 'App', 'App', 'Info.plist'), 'utf8')

// Camera: denied on the web, used on a device through @capacitor/camera and
// @capacitor/barcode-scanner, so both manifests have to declare it.
if (!manifest.includes('android.permission.CAMERA')) {
  note('AndroidManifest.xml does not declare CAMERA — walkaround photos and barcode scanning fail on a device')
}
if (!plist.includes('NSCameraUsageDescription')) {
  note('Info.plist has no NSCameraUsageDescription — iOS terminates the app the moment the camera opens')
}

// Microphone: nothing calls it on either half, so neither manifest should ask.
if (manifest.includes('android.permission.RECORD_AUDIO')) {
  note('AndroidManifest.xml declares RECORD_AUDIO, but nothing in the app records audio — remove it or document the screen that needs it')
}
if (plist.includes('NSMicrophoneUsageDescription')) {
  note('Info.plist declares NSMicrophoneUsageDescription, but nothing in the app records audio — remove it or document the screen that needs it')
}

if (failures.length) {
  console.error(
    'check-permissions-policy: FAIL\n' +
      failures.map((f) => `  - ${f}`).join('\n') +
      '\n\nThe policy and its rationale: docs/19_SECURITY/PERMISSIONS_POLICY.md\n'
  )
  process.exit(1)
}

const denied = Object.entries(EXPECTED).filter(([, v]) => v === '()').length
console.log(
  `check-permissions-policy: OK — ${declared.size} features (${denied} denied outright), ` +
    `${SURFACES.length} host configs in agreement, native manifests consistent.`
)
