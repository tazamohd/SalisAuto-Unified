# Mobile release — push notifications and store listing

**Status:** DRAFT · **Last reviewed:** 2026-12-26 · **Owner:** Mobile track (b3-mobile2) · **Scope:** H.10 batch 10 — MB2 (push) and MB4 (store release kit)

What this batch built, what it leaves to a person, and what blocks a
submission. Items marked **[H]** need a human with store or legal authority;
nothing in this repository submits a build for review.

---

## 1. Status at a glance

| Item | State |
| --- | --- |
| `@capacitor/push-notifications` in the app, both native projects wired | Done |
| `device_tokens` + `notification_preferences`, own-scope RLS | Done — `server/drizzle/0067_device_tokens_push.sql` |
| Register / unregister / list devices, per-category push preference | Done — `server/src/routes/push.ts` |
| FCM HTTP v1 and APNs providers, unconfigured / mock / live | Done — `server/src/notify/push.ts` |
| One event → inbox row + push per user preference | Done — `server/src/notify/notify.ts`, `POST /notifications/events` |
| Arabic opt-in before the OS permission dialog | Done — `app/src/providers/PushBridge.tsx` |
| fastlane metadata, Arabic and English, both stores | Done — `app/fastlane/metadata/` |
| Store screenshots at device sizes | Generator done — `npm run store:screenshots` |
| App Store privacy label and Google Play data-safety answers | Derived — `app/fastlane/privacy/data-inventory.json` |
| Firebase project, APNs key, store accounts, submission | **[H]** — §6 |
| In-app account deletion, plus a public web link | Done, with retention gaps to decide — §6.1 |
| Live and demo builds (`.github/workflows/mobile.yml`) | Done, not yet run — §7 |
| Brand app icons and splash screens | Done — §8 |
| iOS privacy manifest and export declaration | Done, owner to confirm — §9 |
| Return from a hosted payment page | App side done — §10 |
| Owner-only steps, in order | §11 |

---

## 2. Push notifications (MB2)

### 2.1 The inbox contract

The per-user inbox from the B1 track (AH) is **not merged**, and
`PARALLEL_TRACKS.md`, which was to hold its contract, is not in this
repository on any branch. So push was built against a port instead of a
guess:

```ts
interface InboxSink {
  write(tx, principal, event, meta): Promise<{ id: string, ... }>
}
```

The adapter shipped today, `notificationsInbox`, writes to the inbox that does
exist — the tenant `notifications` feed (`0023`), read by
`NotificationCenter`. When AH lands, its adapter replaces this one and the push
side is unchanged: it only needs the row's `id` and `category`.

One consequence of the current inbox: `notifications` is a staff feed that a
portal (`self`-scope) account is denied outright, so **push recipients are
staff only** today. A customer can register a device, and will receive pushes
once an inbox they can read exists.

### 2.2 Flow

```mermaid
sequenceDiagram
  participant P as Producer (system)
  participant API as notify()
  participant DB as PostgreSQL
  participant FCM as FCM / APNs
  P->>API: event (category, severity, title, message, recipients?)
  API->>DB: tx as filer: insert inbox row + audit, resolve staff recipients
  loop each recipient
    API->>DB: tx as recipient: preference for category, own device tokens
    API->>FCM: fixed category sentence + notificationId
    FCM-->>API: delivered / dead token / failure
    API->>DB: tx as recipient: delete dead tokens
  end
  API-->>P: inbox row + honest push counts
```

The inbox row commits **before** any push is attempted and outside the
provider call: a provider outage never costs the inbox row.

### 2.3 Own-scope RLS

Both tables carry `r_user` — `user_id = app_user()` — for **every** scope,
owner and platform included. `0001`'s `r_own` only narrows `own`/`self`/
`assigned`; that is right for a task and wrong for a push token, which is a way
to put text on one named person's lock screen. The dispatcher reads a
recipient's rows in a transaction whose principal *is* that recipient.
`server/tests/push-notifications.test.ts` proves another user, an owner and a
platform-scoped connection all see none of them, and that a forged insert for
another user is refused by the database.

A token names a **phone, not a person**, so it is unique per organization.
When a shared workshop tablet changes hands without a sign-out, the new user's
registration *claims* the row rather than adding a second one. That leaves the
previous user's pushes no longer reaching a screen someone else is holding.
`r_user` allows exactly this: it also matches the row whose token equals
`app.device_token`, a transaction-local setting that only
`POST /devices/push-token` sets, to the token the device just sent. Its
`WITH CHECK` stays own-only, so a claim can move the row to the caller and to
nobody else. Claims are audited with the previous holder. `user_id` references
`users` with `ON DELETE CASCADE`, so erasing a user takes their tokens and
preferences with them.

### 2.4 No personal data in the payload

`buildPushPayload(category, locale, notificationId)` does not accept the
event's title or message — the rule is in the function signature. A push
carries a fixed sentence per category, in the device's language, and two
opaque `data` fields:

| Category | Arabic | English |
| --- | --- | --- |
| job | تحديث على أمر العمل | Job card update |
| appointment | تحديث على موعد | Appointment update |
| invoice | تحديث على فاتورة | Invoice update |
| stock | تنبيه مخزون | Stock alert |
| system | إشعار جديد | New notification |

`data = { notificationId, category }`. A tap opens `/notification-center`; the
payload never chooses the screen (on Android it is reachable by other apps the
way a deep link is).

### 2.5 Providers

`PUSH_TRANSPORT` in `server/src/integrations/config.ts`:

| Value | Behaviour |
| --- | --- |
| `unconfigured` (default) | Inbox row written; every push reported `skippedUnconfigured` with the missing keys. Never reported as delivered. |
| `mock` | Records what it would send; every result `mock: true`. A token starting `invalid` is answered as dead, to exercise pruning. |
| `live` | FCM HTTP v1 for Android, APNs (token auth, HTTP/2) for iOS — each only if its credentials are present; a platform without them stays unconfigured, never mocked. |

Keys (documented with no values): `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`,
`FCM_PRIVATE_KEY`; `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY`,
`APNS_BUNDLE_ID` (defaults to `com.salisauto.app`), `APNS_ENVIRONMENT`
(`production` | `sandbox`). The state is reported on
`GET /diagnostics/integrations` under `push`.

The live adapters are tested against injected transports — the OAuth
assertion, the `messages:send` body, the APNs headers and ES256 provider
token, and the dead-token mapping — but **have not been exercised against
Google or Apple**; that needs the credentials in §6.2.

### 2.6 On the device

1. After sign-in on a live build, if the OS permission is undecided and the
   user's notifications setting is on, an in-app card explains push in the
   user's language — Arabic by default — **before** the OS dialog. iOS shows
   that dialog once per install, so only "Allow notifications" spends it.
   "Not now" is remembered.
2. With permission granted, the token is re-registered silently on start-up
   (tokens rotate) and sent with the device language.
3. Turning the notifications setting off, or signing out, removes the device
   from the server — sign-out does it while the access token still exists, so
   a shared workshop phone stops receiving the previous user's alerts.

### 2.7 Known limits

| Limit | Note |
| --- | --- |
| No delivery record or retry | Counts are returned and logged; a failed push is not retried. `docs/NOTIFICATIONS.md` §5 lists this. |
| Handover across tenants | A token is unique per organization. A phone moved between two *different* workshops without signing out keeps a row in each until the first reports it dead. |
| Staff-only recipients | Follows from the current inbox (§2.1). |
| One producer | `POST /notifications/events` (system grant `dashboard:c`). Wiring business events (job ready, invoice due) to `notify()` belongs with the AH inbox work. |

---

## 3. Store listing (MB4)

`app/fastlane/`:

| Path | What |
| --- | --- |
| `metadata/ios/{ar-SA,en-US}/` | App Store name, subtitle, promotional text, keywords, description, release notes, URLs |
| `metadata/ios/review_information/notes.txt` | Notes for the App Review team |
| `metadata/android/{ar,en-US}/` | Play title, short and full description, changelog |
| `app_privacy_details.json` | The App Store privacy label, uploaded by `fastlane ios privacy` |
| `privacy/data-inventory.json` | What is collected, each item citing the code that proves it (§4) |
| `Fastfile`, `Appfile` | Lanes that upload the listing only — no binary, no submission |

`npm run check-store` (in `npm run gates` and CI) fails on a field over its
store limit, a missing language, an Arabic file not in Arabic, a non-https URL,
a listing that advertises a feature `native-build.ts` lists as not built, a
privacy label that disagrees with the inventory, or an inventory entry whose
evidence has left the code.

### 3.1 Screenshots

`npm run store:screenshots` (from `app/`) builds the fixture build, serves it,
and captures six screens in Arabic and English at each store size:

| Slot | Pixels | Store |
| --- | --- | --- |
| `ios-6.9` | 1320×2868 | App Store 6.9" iPhone |
| `ios-6.5` | 1284×2778 | App Store 6.5" iPhone |
| `ipad-13` | 2064×2752 | App Store 13" iPad |
| `android-phone` | 1080×1920 | Play phone |
| `android-tablet-7` | 1200×1920 | Play 7" tablet |
| `android-tablet-10` | 1600×2560 | Play 10" tablet |

Screens: language selection, dashboard, job cards, appointments, customer app
home, invoices. Output goes where `deliver` and `supply` read it
and is git-ignored — screenshots are release artefacts, regenerated per
release.

They show the demo build's sample data — the design's fictional customers and
invoices, never a real tenant's. The mobile shell does not render the Demo
badge in these frames, so **[H]** must decide before upload whether sample data
is acceptable for the listing or the set should be reshot against a staging
tenant.

---

## 4. Privacy — derived from what the app collects

Source of truth: `app/fastlane/privacy/data-inventory.json`. The app has no
analytics, advertising or crash-reporting SDK, and nothing is used for tracking.
It talks to its own API, and to one other host: the OpenStreetMap tile servers,
which draw the Find a Garage map (§4.3). It reads the device's location in one
place, on request: "Garages near me" on Find a Garage.

### 4.1 App Store privacy label

All items: **not used for tracking**, purpose **App Functionality**. Every
item is **linked to the user** except Precise Location.

| Apple data type | What, and where |
| --- | --- |
| Name | Staff and customer names — `users`, `customers` |
| Email Address | Sign-in email; customer email when given |
| Phone Number | Customer phone — booking, estimate-approval codes |
| User ID | The account identifier |
| Device ID | Push token, only after the user allows notifications — `device_tokens` |
| Photos or Videos | Check-in walkaround photos (camera), inspection evidence, delivery sign-off signature |
| Other Financial Info | Invoice and payment amounts, VAT numbers, staff salary |
| Purchase History | A customer's estimates and invoices |
| Customer Support | Support tickets |
| Other User Content | Vehicle plate and VIN, notes |
| Product Interaction | The audit trail of who changed what |
| Other Data Types | IP address and browser/device string of sessions, for security |
| Precise Location | **Not linked.** Only when a visitor taps "Garages near me". It is sent once, as the `lat`/`lng` of `GET /public/garages`, to sort garages by distance. It is never stored, and request logs drop the query string. Apple does not count data used only to serve the request in real time, so this is a conservative declaration. |

### 4.2 Google Play data safety

| Question | Answer | Why |
| --- | --- | --- |
| Does the app collect or share user data? | Collects: yes | §4.1 |
| Is any data shared with third parties? | No | Hosting, FCM and APNs are service providers acting for us; Google's definition excludes them from "sharing". |
| Is data encrypted in transit? | Yes | HTTPS only; Android `allowMixedContent: false`. **[H]** confirm the production API is https-only. |
| Can users request deletion? | Yes | In the app (Profile → Delete account), and on the web at `https://app.salisauto.app/privacy-policy#delete-account` — §6.1. |
| Data types | Personal info: Name, Email address, Phone number, User IDs · Financial info: Purchase history, Other financial info · Photos and videos: Photos, Videos · Messages: Other in-app messages · App activity: App interactions, Other user-generated content · Device or other IDs · Location: Precise location, marked as processed ephemerally | Each from the inventory's `play` field |
| Purpose (all) | App functionality; Account management where marked; Security for session data | |
| Optional? | Push token, photos/videos, support messages and location are optional; the rest is required to use a workshop account | |

### 4.3 Sub-processors

The DPA (`docs/legal/data-processing-agreement.md` §4.1) and the code disagree,
and the listing follows the code:

| Recipient | In the DPA | In the code | Listing |
| --- | --- | --- | --- |
| Hosting provider | Yes | Yes | Declared |
| Google FCM (Android push) | **No** | Yes — this batch | Declared |
| Apple APNs (iOS push) | **No** | Yes — this batch | Declared |
| ZATCA Fatoora | Yes | With `ZATCA_MODE` set to `sandbox`, `simulation` or `production`, signed e-invoices are sent to Fatoora (`server/src/zatca/fatoora.ts`). The default is `off`, which sends nothing. | A disclosure to the tax authority under a legal obligation, not a sub-processor. The privacy policy should say so (**[H]** legal). |
| OpenStreetMap tile servers | **No** | Yes: Find a Garage's map loads tiles from `tile.openstreetmap.org` (`GarageMap.tsx`), which sees the visitor's IP address and the area viewed | Declared in the inventory's recipients. **[H]** The OSM tile usage policy does not allow heavy commercial use. Pick a tile provider, or self-host, before launch. |
| Stripe | Yes | No integration | Not declared |
| SMS provider | Yes | Unconfigured (`OTP_TRANSPORT`, `MESSAGING_TRANSPORT`) | Not declared |
| Email provider | Yes | None | Not declared |

**[H] legal:** FCM and APNs must be added to DPA §4.1, and §4.2.2 requires 30
days' written notice to controllers before a new sub-processor is engaged.
Push cannot go live for an existing tenant before that notice runs. The public
privacy policy (`/privacy-policy`) must also mention push notifications and the
two providers.

---

## 5. Release procedure

From `app/`:

```bash
npm run gates                      # includes check-native and check-store
npm run store:screenshots
npm run build && npx cap sync
```

Then, with credentials from the environment (never committed):

```bash
APP_STORE_CONNECT_API_KEY_PATH=… bundle exec fastlane ios metadata
FASTLANE_USER=… bundle exec fastlane ios privacy
SUPPLY_JSON_KEY=… bundle exec fastlane android metadata
```

Build, sign and upload the binary from Xcode / Android Studio (or a signing
lane added later), then submit in App Store Connect / Play Console. **[H]**

---

## 6. [H] checklist and blockers

### 6.1 Account deletion — built

App Store Review Guideline 5.1.1(v) requires in-app deletion for any app that
allows sign-up, and Google Play requires the same plus a web link. Both are
now in place.

- **In the app:** Profile → **Delete account**, in both the staff profile and
  the customer app, in Arabic and English (`app/src/components/account/DeleteAccount.tsx`).
  The first press only explains what happens; nothing is deleted until the
  password is entered and confirmed. The customer app also has, separately,
  **Request data erasure**, which asks the workshop to erase what *it* holds
  and deletes nothing by itself.
- **Server:** `POST /auth/delete-account` re-checks the password, then:
  - revokes every session;
  - removes the push devices and preferences;
  - overwrites the name and email and clears the password;
  - unlinks the portal customer;
  - sets `status = deleted`, which sign-in already refuses.

  The row's id and role stay, so the append-only audit trail still resolves to
  *a* deleted account. The audit entry records the deletion without the name
  or email it erased (`server/tests/account-deletion.test.ts`).
- **What the workshop keeps:** invoices, the `customers` record and vehicle
  history belong to the workshop, the controller under the DPA, and tax
  records must be retained. The UI and the privacy policy both say so, and
  point the person to the workshop for removal from those records.
- **Refused for the last owner** of an organization (409), with a message
  telling them to make someone else an owner first.
- **Web link for Play:** `https://app.salisauto.app/privacy-policy#delete-account`.
  It explains the in-app steps and the web sign-in route, and offers the
  Contact page for someone who cannot sign in.
- **Not erased today (owner and legal to decide):** the mobile number on the
  account row (`users.phone`; it can be registered again, and no sign-in
  matches a deleted row), the customer PIN and trusted devices
  (`customer_pins`, `customer_pin_devices`), and any passkey or authenticator
  rows. None of them can be used to sign in to a deleted account through the
  phone-code path; the others were not tested. Proposal: have
  `deleteAccount` also null `users.phone` and delete those rows, with tests.
  Question for the owner: *should deleting an account erase the mobile number
  and PIN with it, or is there a reason to keep them?*
- **A customer who forgot the password** (and signs in by code or PIN) has to
  reset it before they can delete: the server asks for the password.
- **Residual window:** a deleted account's already-issued access token lives
  out its lifetime (15 minutes by default), but cannot be refreshed, and
  `/auth/me` returns no user. The same holds after a password change today.

### 6.2 Credentials and accounts

- [ ] Firebase project for `com.salisauto.app`; `google-services.json` into
      `app/android/app/` (the build applies the plugin only when it is present);
      service-account key into the server environment as `FCM_*`.
- [ ] Apple: Push Notifications capability on the App ID; an APNs auth key
      (.p8) into the server environment as `APNS_*`. `App.entitlements` ships
      `aps-environment = development`; the distribution profile re-signs it.
- [ ] `PUSH_TRANSPORT=live` on the server; `GET /diagnostics/integrations`
      reports `push` configured.
- [ ] One real push to a real device on each platform, before submission.
- [ ] App Store Connect API key and Play service-account key for the lanes.

### 6.3 Listing

- [ ] Confirm the URLs: privacy `https://app.salisauto.app/privacy-policy`,
      support and marketing `https://salisauto.app`.
- [ ] A reviewer account (`metadata/ios/review_information/`), created on
      production for the review — never a real customer's.
- [ ] Play feature graphic (1024×500) and store icon — not produced here.
- [ ] Content rating questionnaire (Play) and age rating (App Store).
- [ ] Export compliance: confirm §9.2.
- [ ] Legal sign-off on §4.3 and on Privacy Policy v1.2 and v1.3 — `LEGAL_REVIEW_REQUIRED.md`.
      v1.2 added push notifications and account deletion; v1.3 adds Find a
      Garage's on-request location (`#location`), the OpenStreetMap map
      tiles, and e-invoices reported to ZATCA Fatoora (`#e-invoicing`). Both
      versions describe what the code does and are drafted, not reviewed.
- [x] Location in the native apps: `NSLocationWhenInUseUsageDescription` is in
      `Info.plist` with Arabic and English purpose strings, and the Android
      manifest declares `ACCESS_COARSE_LOCATION` and `ACCESS_FINE_LOCATION`
      (both, because Capacitor's WebView asks for the pair and Android 8–11
      refuses without FINE). `check-native` fails if either side goes missing
      while the app still calls `navigator.geolocation`.
- [ ] Submit. **[H]**

---

## 7. Live and demo builds

Actions → **Mobile** → *Run workflow*, input `build_kind`:

| | `live` (default for a manual run) | `demo` (every push to main) |
| --- | --- | --- |
| Data | The API in the repository variable `MOBILE_API_URL` | Fixtures, with the Demo badge; no API |
| Signing | Signed when the secrets exist | Never signed: debug APK and simulator app |
| Can go to a store | Yes, when signed | No. Neither store accepts those artifacts |

The artifact name and the job summary carry `live` or `demo`.

`MOBILE_API_URL` is `https://<api-host>/api/v1`. The host the repository
suggests for production is `api.salisauto.app`
(`deploy/env/production/.env.example`); whether it is serving has not been
checked here, and the workflow has no default. A live build without the
variable, or with a relative, `http:` or loopback address, fails in
`scripts/check-api-config.mjs`. The guard covers this workflow: a build made by
hand on a developer machine is not stopped from being a demo.

**The API must allow the apps.** Add `capacitor://localhost` (iOS) and
`https://localhost` (Android) to that environment's `CORS_ORIGINS`. The web
Content-Security-Policy is unchanged: HTTP security headers never reach a
packaged app, so `API_CSP_ORIGINS` stays as the web deployment needs it.

Known limits of the packaged app, not changed by this work:

- `AUTH_REFRESH_TRANSPORT` must stay `body` (the default). The `SameSite`
  cookies of `cookie` mode are not sent from the app's origin, so sessions
  would not survive a restart. The trusted-device cookie is not sent either.
- The packaged app has no Content-Security-Policy of its own. Adding one to the
  native bundle is a possible hardening step and needs a device test.
- Links built from `window.location.origin` (the waiting-room link, the SSO
  return address) point at the app's internal origin, not the website.

## 8. Icons and splash screens

`node scripts/build-native-icons.mjs` (from `app/`) draws every iOS and Android
launcher icon and splash screen from `public/assets/logo-reversed-white.svg` on
the brand navy, plus `app/store/play-icon-512.png` for the Play Console. They
have been viewed as images, not on a device.

## 9. Privacy manifest and export compliance

### 9.1 `ios/App/App/PrivacyInfo.xcprivacy`

Declares the categories of §4.1, none used for tracking. `check-store` fails if
it disagrees with `app_privacy_details.json`. It lists no required-reason API:
the app target's own Swift calls none. Capacitor ships its own manifest; the
camera and barcode libraries Swift Package Manager downloads could not be
inspected here, so **[H]** read Xcode's *Generate Privacy Report* on the first
archive, and any `ITMS-91053` mail from App Store Connect.

### 9.2 `ITSAppUsesNonExemptEncryption = false` — owner to confirm

The app encrypts only through the operating system: HTTPS/TLS to the API and
the map tile server. No encryption library or algorithm of its own is in
`app/src`. That is the exempt case under Apple's export-compliance questions.
The owner is the exporter of record and should confirm this before the first
upload; if a distribution country asks for more (France has its own
declaration), that is also theirs.

## 10. Returning from a hosted payment page

The app accepts:

```
com.salisauto.app://customer-app/payment-return?<provider query>
```

and opens `/customer-app/payment-return` with the query unchanged. Any app or
web page can open that URL, so the screen must read the payment's state from
the API. Card gateways generally expect an `https` return address: if the
provider refuses the custom scheme, `PAYMENT_CALLBACK_URL` should be a web
page that forwards to the URL above. That page is not built.

**Universal links / App Links** are not set up and are not needed for the
scheme above. They need values only the owner has: an
`apple-app-site-association` file naming `<Apple Team ID>.com.salisauto.app`
and an Associated Domains entitlement; an `assetlinks.json` naming
`com.salisauto.app` and the SHA-256 fingerprint of the Play App Signing
certificate, with a matching `autoVerify` intent filter. Both files are served
from `/.well-known/` on the web domain.

## 11. Only the owner can do these, in order

Nothing below is created, stored or submitted by the repository or its agents.

1. Enrol in the Apple Developer Program and the Google Play Console
   (organisation accounts; allow time for verification).
2. Apple: register the App ID `com.salisauto.app` with Push Notifications;
   create a distribution certificate and an App Store provisioning profile.
3. GitHub secrets for iOS: `IOS_CERTIFICATE_P12_BASE64`,
   `IOS_CERTIFICATE_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `IOS_TEAM_ID`.
4. Create the Android upload keystore, keep a copy offline, and set:
   `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
   `ANDROID_KEY_PASSWORD`.
5. Firebase project for `com.salisauto.app`; GitHub secret
   `ANDROID_GOOGLE_SERVICES_JSON_BASE64` (a signed Android build fails without
   it); server `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`.
6. APNs key; server `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY`, then
   `PUSH_TRANSPORT=live` (after the notice in §4.3).
7. GitHub repository variable `MOBILE_API_URL`; server `CORS_ORIGINS` with the
   two app origins (§7).
8. Run the Mobile workflow with `build_kind=live`; install on a real iPhone and
   Android phone; test sign-in, camera, push, account deletion.
9. Create the store listings. Run the lanes with
   `APP_STORE_CONNECT_API_KEY_PATH`, `FASTLANE_USER`, `SUPPLY_JSON_KEY`; upload
   the Play icon and a feature graphic (not produced) by hand.
10. Confirm §9.2, the privacy answers (§4), ratings, screenshots (§3.1) and a
    reviewer account.
11. Upload the signed IPA and AAB and submit.
