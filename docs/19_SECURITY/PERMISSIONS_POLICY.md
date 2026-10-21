# Permissions-Policy — what the delivered app is allowed to ask for

- **Owner:** 21 Security Audit
- **Source of truth:** `app/security-headers.mjs`
- **Generated into:** `nginx.conf`, `vercel.json`, `app/vercel.json`, `app/public/.htaccess`
- **Gates:** `npm run check-headers` (configs match the module), `npm run check-permissions` (the module matches this document)
- **Finding addressed:** N53 — "nginx sets `camera=()` `microphone=()`; allow them only where needed"

## The header

Identical on every host, every response, including error responses:

```
Permissions-Policy: accelerometer=(), autoplay=(), camera=(),
  display-capture=(), geolocation=(self), gyroscope=(), magnetometer=(),
  microphone=(), payment=(), usb=()
```

| Feature | Allowlist | Why |
| --- | --- | --- |
| `accelerometer` | `()` | No caller. |
| `autoplay` | `()` | No caller: inspection video is started by the viewer, never auto-played. |
| `camera` | `()` | No media-capture call exists — see below. |
| `display-capture` | `()` | No caller. Screen capture is never part of a workshop flow. |
| `geolocation` | `(self)` | "Garages near me" on the public directory. `(self)` only: no embedded frame can ask. |
| `gyroscope` | `()` | No caller. |
| `magnetometer` | `()` | No caller. |
| `microphone` | `()` | No caller on either the web or the native half. |
| `payment` | `()` | Payment Request API is not used; invoices are settled through the API. |
| `usb` | `()` | No caller. A keyboard-wedge barcode scanner is a keyboard, not WebUSB. |

### Before and after

The policy itself is **unchanged** — `camera=()` and `microphone=()` before,
`camera=()` and `microphone=()` after. The audit assumed the deny was blocking
screens; it is not, for the reason in the next section, and widening it would
hand an injected script a camera in exchange for nothing.

What did change is how many surfaces agree and what happens when one drifts:

| | Before | After |
| --- | --- | --- |
| `nginx.conf` | `geolocation=(self)`, generated | unchanged |
| `vercel.json` | `geolocation=(self)`, generated | unchanged |
| `app/vercel.json` | **`geolocation=()`**, hand-maintained, and an `img-src` without the map tile host | generated from the module |
| `app/public/.htaccess` | **`geolocation=()`**, hand-maintained, same stale `img-src` | generated from the module |
| Regression check | drift between generated files only | the policy's own values, the code that depends on them, all four configs, and both native manifests |

Those two stale copies are a live defect this task found rather than
introduced: a Vercel project rooted at `app/`, or the shared-hosting build that
ships `public/.htaccess`, served the SPA with geolocation denied and the
OpenStreetMap tile host missing from the CSP — so "garages near me" and the
garage map were dead on those hosts only, with nothing in the build to say so.
Both are now written by `app/scripts/gen-headers.mjs`.

`sites/salisauto/` (`vercel.json`, `netlify.toml`) is the separate marketing
site, with its own narrower policy and no geolocation feature. It is
deliberately **not** generated from this module.

## Why camera and microphone stay denied

`Permissions-Policy` gates the **media-capture APIs**: `getUserMedia`,
`getDisplayMedia`, `MediaRecorder`, `BarcodeDetector`. A grep over `app/src`
finds no call to any of them. Every capture path in a browser is an
`<input type="file">`, and the `capture="environment"` hint on it
(`app/src/components/ui/CameraCapture.tsx:130`) opens the phone's own camera app
through the **file picker**, which is not a policy-controlled feature and is
unaffected by `camera=()`.

On a device the same screens take a different path entirely:
`@capacitor/camera` and `@capacitor/barcode-scanner` through
`app/src/lib/capture.ts`. Capacitor loads the bundle from the app package
(`capacitor.config.ts` sets no `server.url`), so no HTTP response header from
nginx, Vercel or Apache ever reaches the native WebView. The OS permission list
is the policy there, and it is checked separately — see *Native parity* below.

### The screens that use a camera or a microphone

Every one of them works under `camera=()`. None uses a microphone.

| Screen | Route | How it captures | Microphone |
| --- | --- | --- | --- |
| Workshop check-in — walkaround photos (`screens/workshop/WalkaroundPhotos.tsx`, hosted in `WorkshopCheckIn.tsx`) | `/workshop-check-in` | File input, `capture="environment"`; `@capacitor/camera` on a device | no |
| Workshop inspection — photo/video evidence (`screens/workshop/InspectionEvidence.tsx`, hosted in `WorkshopInspection.tsx`) | `/workshop-inspection` | File input accepting image **and** video; the video is uploaded or played back, never recorded in-browser | no |
| Barcode scanner (`screens/parts/BarcodeScanner.tsx`) | `/barcode-scanner` | Typed code in a browser (no scan button is offered); `@capacitor/barcode-scanner` on a device | no |
| VIN / part scan button on any form (`components/ui/form/Field.tsx` → `ScanButton`) | every screen with a VIN or part field | Same as above — the button only appears where a plugin can answer it | no |
| Kiosk check-in (`screens/portals/KioskCheckIn.tsx`) | `/kiosk-check-in` | No capture control at all; the audit's list was wrong about this one | no |

No OCR screen and no "estimate video" capture screen exists in the tree; the
only video on an estimate is an uploaded inspection evidence file, played with
`<video controls>`.

Proof that this is empirical rather than argued: `app/e2e/native-capture.spec.ts`
drives the walkaround file input, the VIN field and the part lookup against
`vite preview`, which serves this exact header set (`app/vite.config.ts`
`headers: SECURITY_HEADERS`). Those three fallbacks are exercised under
`camera=()`.

## Native parity

| | Android | iOS |
| --- | --- | --- |
| Camera | `android.permission.CAMERA` + `uses-feature … required="false"` | `NSCameraUsageDescription` |
| Microphone | **not declared** | **not declared** |

Both are correct and both are now gated: `check-permissions-policy.mjs` fails if
the camera declaration disappears (walkaround photos would fail on a device, and
iOS terminates an app that opens a camera with no usage string) and fails if
`RECORD_AUDIO` or `NSMicrophoneUsageDescription` appears while nothing records
audio — a permission with no caller is a store review question with no answer.

## When a screen really does need `getUserMedia`

Do not edit the header first. `npm run check-permissions` fails the build the
moment a media-capture call appears under `app/src` while its feature is denied,
and the failure names the token to add. The change is then, in one commit:

1. add `camera=(self)` (or `microphone=(self)`) to `SECURITY_HEADERS` in
   `app/security-headers.mjs` — `(self)` and not `*`, so no embedded frame
   inherits it;
2. update `EXPECTED` in `app/scripts/check-permissions-policy.mjs`;
3. run `npm run gen:headers` so all four configs follow;
4. add the row to the screen table above;
5. declare the matching native permission, with its localized rationale, in
   `AndroidManifest.xml` and `Info.plist`.

A per-route policy is not an option worth reaching for: `Permissions-Policy` is
a response header, the SPA is one document that client-routes between screens,
and the header the document loaded with governs every route it then shows. The
narrower grant is `(self)` plus the gate, not a path pattern.
