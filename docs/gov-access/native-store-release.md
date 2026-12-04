# Native store release — Google Play Console and App Store Connect — open questions

Register row: **G-34**. Written by the D-Native.Android / D-Native.iOS MVP-gap task,
2026-11-22. Commercial third-party platforms, not KSA authorities: Google Play
Console and App Store Connect are regulated distribution channels whose accounts,
signing identities and review processes the repository cannot hold. No licence
question arises from KSA; the obligations are the stores' own programme terms, the
PDPL-facing privacy labels (G-07 vocabulary, not a new one), and the custody of
signing material.

## What stops where

**No code in this repository calls either store.** There is no server port and
deliberately none: nothing in our runtime has a reason to talk to a store, so a
`server/src/gov/ports/store-submission.ts` would be dead code by construction. The
boundary sits in the app and CI, at three exact places:

| Boundary | File | What it does | What it never does |
|---|---|---|---|
| Build provenance | `app/src/screens/native/native-build.ts` (`CI_BUILD`) | renders what CI stamped into the artifact — run, version, signed or not — and nothing when CI built nothing | never asserts a store build, a listing, or a published state |
| The store boundary on the screens | `app/src/screens/native/native-build.ts` (`DISTRIBUTION`) | the localized not-configured state: "Publishing needs the store developer accounts and the signing keys, which are not configured yet." | never says "download on the App Store"; there is no listing to download from |
| The upload kit | `app/fastlane/Fastfile` | metadata-only lanes (`deliver` / `supply` with `skip_binary_upload` / `skip_upload_aab`) for listing text and privacy labels, both languages | never uploads a binary, never submits for review — `submit_for_review: false`; submission is a human decision ([H], `docs/22_PORTALS_CHANNELS/MOBILE_RELEASE.md` §6) |

CI produces the artifacts a submission would need:
`.github/workflows/mobile.yml` builds both platforms on every main push — a signed
release (AAB + APK; App Store IPA) when the signing secrets exist, and an unsigned
debug APK / simulator app when they do not, so the pipeline is proven before anyone
pays for an account. `scripts/check-native-claims.mjs` holds the pages' claims to
the projects and to this workflow; `scripts/check-store-metadata.mjs` holds the
listing text to the stores' limits and to the code's own behaviour.

## What already exists (and is gate-checked)

- Both native projects build in CI: iOS unsigned simulator build passing on
  `macos-15` runners; Android debug build wired (the `gradlew` exec-bit failure
  that had every Android run failing with exit 126 was repaired 2026-11-22).
- Version stamping: `app/scripts/mobile-version.mjs` — build number is the run
  number, version is the tag; the stores' monotonic-build-number rules are
  enforced at the source.
- Listing text, Arabic and English, both stores: `app/fastlane/metadata/` — held
  inside character limits and checked against the app's real capabilities by
  `npm run check-store`.
- Store privacy answers derived, not asserted: `app/fastlane/privacy/data-inventory.json`
  names the code that proves each collection; `app_privacy_details.json` is what
  the privacy lane would upload.
- Permission purpose strings (camera, photos, location) in Arabic and English in
  `ios/App/App/{en,ar}.lproj/InfoPlist.strings`; Android manifest permissions
  declared for camera and location; deep links registered on both platforms.
- Store screenshots: `npm run store:screenshots` generates them at device sizes
  into `app/fastlane/screenshots/` — **not yet generated**; the directory does not
  exist in a fresh checkout.

## Credentials, by name only

CI signing: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `IOS_CERTIFICATE_P12_BASE64`,
`IOS_CERTIFICATE_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `IOS_TEAM_ID`.
Fastfile lanes: `APP_STORE_CONNECT_API_KEY_PATH`, `FASTLANE_USER`,
`FASTLANE_TEAM_NAME`, `SUPPLY_JSON_KEY`. None is set; none may ever be committed
(`check-native-claims.mjs` fails on signing material under `android/` or `ios/`).

## Open questions (the owner must provide or decide)

1. **Accounts.** Is there (or will there be) a Google Play developer account
   (one-time $25) and an Apple Developer Program membership ($99/year; an
   organization membership needs a D-U-N-S number)? Under whose legal entity —
   the same entity that will hold the ZATCA and PDPL obligations, or a separate
   app-publishing entity?
2. **Android signing-key custody.** Who generates the upload keystore, on what
   machine, and where does it live — GitHub secrets only, or a password manager
   with a break-glass copy? Is Play App Signing (Google holds the app signing
   key) opted into, and who can access the reset flow? Losing the upload key
   with no Play App Signing enrolment is unrecoverable; this decision precedes
   the first signed release.
3. **iOS signing identity.** Who holds the distribution certificate and its
   password, and which provisioning profile type — manual (what
   `scripts/ios-ci-signing.mjs` and the workflow assume today) or automatic?
   Bundle id `com.salisauto.app` must be registered as an explicit App ID in the
   developer portal before profiles can be built for it.
4. **Bundle ID.** Is `com.salisauto.app` (both platforms today) the final store
   identity? It is baked into every artifact, the deep-link scheme
   (`com.salisauto.app://`) and the pages; changing it later means new listings,
   new profiles and a migration for any installed device.
5. **Review requirements.** Apple: the export-compliance answer (the app uses
   standard HTTPS only — does the owner want the ITSAppUsesNonExemptEncryption
   exemption declared in the plist, or to answer the question every release?),
   the demo-account note App Review needs for a sign-in-gated app
   (`fastlane/metadata/ios/review_information/notes.txt` is a stub to write), and
   a hosted privacy policy — `privacy_url.txt` names
   `https://app.salisauto.app/privacy-policy`, which must actually exist and
   match G-07's PDPL wording before a listing can go up. Google: IARC content
   ratings questionnaire, the data-safety form (the derived inventory is the
   draft; a human must confirm it), and the target-audience declaration.
6. **TestFlight / Play tracks.** Internal testers need no review on either
   store once accounts exist — is the owner's intent internal-only first, then a
   closed track, then production? The Fastfile deliberately has no lane for
   binary upload; decide whether fastlane gains one (pilot/ supply with an AAB)
   or submission stays manual per `MOBILE_RELEASE.md`.
7. **Screenshots.** `store:screenshots` has never been run. Which device sizes
   and which flows (Arabic first, both languages) represent the app?

## Who else would reuse this

Checked before writing: no other screen, route or doc reads the native build
facts today. `D-Native.Android` and `D-Native.iOS` render everything here; the
public website (`src/screens/public/*`) and the customer app have no download
CTA to keep honest. When the stores go live, the first consumer of the published
state will be a website/customer-app download link — it should read
`native-build.ts`'s `DISTRIBUTION` (or replace it), not hardcode a second copy of
the store URLs. Until then: none found.
