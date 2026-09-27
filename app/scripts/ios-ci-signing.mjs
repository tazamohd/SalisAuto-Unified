#!/usr/bin/env node
/** Switches the App target's Release configuration to manual signing, for one
 *  CI run only. Never committed: the workflow runs this on its own checkout.
 *
 *  Why patch the project instead of passing build settings to `xcodebuild`: a
 *  setting given on the command line applies to every target in the build,
 *  and the Capacitor plugins are Swift packages. Handing a package
 *  `PROVISIONING_PROFILE_SPECIFIER` fails the archive ("does not support
 *  provisioning profiles"). Only the app itself is signed, so only its own
 *  Release block — the one carrying `PRODUCT_BUNDLE_IDENTIFIER` — is changed.
 *
 *  Reads IOS_TEAM_ID and IOS_PROFILE_NAME (the provisioning profile's Name,
 *  which the workflow extracts from the decoded profile).
 *
 *    node scripts/ios-ci-signing.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PROJECT = join(dirname(fileURLToPath(import.meta.url)), '..', 'ios/App/App.xcodeproj/project.pbxproj')

const team = process.env.IOS_TEAM_ID?.trim()
const profile = process.env.IOS_PROFILE_NAME?.trim()
if (!team || !profile) {
  console.error('ios-ci-signing: IOS_TEAM_ID and IOS_PROFILE_NAME are both required')
  process.exit(1)
}
if (!/^[A-Z0-9]{10}$/.test(team)) {
  console.error('ios-ci-signing: IOS_TEAM_ID is not a 10-character Apple team ID')
  process.exit(1)
}

const source = readFileSync(PROJECT, 'utf8')

/* The App target's Release block: an XCBuildConfiguration named Release whose
 * settings carry the bundle identifier. The project-level Release block has no
 * bundle identifier, so it is left alone. */
const block =
  /(\/\* Release \*\/ = \{\s*isa = XCBuildConfiguration;(?:(?!name = )[\s\S])*?buildSettings = \{)((?:(?!name = )[\s\S])*?PRODUCT_BUNDLE_IDENTIFIER = com\.salisauto\.app;(?:(?!name = )[\s\S])*?)(\n\t\t\t\};\s*name = Release;)/
const match = block.exec(source)
if (!match) {
  console.error('ios-ci-signing: could not find the App target Release configuration')
  process.exit(1)
}

const quoted = (value) => `"${value.replace(/(["\\])/g, '\\$1')}"`
const settings = match[2]
  .replace(/\n\t*CODE_SIGN_STYLE = [^;]+;/, '')
  .replace(/\n\t*DEVELOPMENT_TEAM = [^;]+;/, '')
  .replace(/\n\t*PROVISIONING_PROFILE_SPECIFIER = [^;]+;/, '')
  .replace(/\n\t*"CODE_SIGN_IDENTITY\[sdk=iphoneos\*\]" = [^;]+;/, '')
const signing = [
  `CODE_SIGN_STYLE = Manual;`,
  `DEVELOPMENT_TEAM = ${team};`,
  `PROVISIONING_PROFILE_SPECIFIER = ${quoted(profile)};`,
  `"CODE_SIGN_IDENTITY[sdk=iphoneos*]" = "Apple Distribution";`,
]
  .map((line) => `\n\t\t\t\t${line}`)
  .join('')

writeFileSync(PROJECT, source.replace(block, `${match[1]}${signing}${settings}${match[3]}`))
console.log(`ios-ci-signing: App/Release set to manual signing for team ${team}`)
