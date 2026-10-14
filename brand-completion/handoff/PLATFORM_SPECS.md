# Platform specifications — checked 2026-10-02

Official sources were fetched on **2026-10-02**. Where the official page could not be read,
the size used is marked **ASSUMED working dimension**. Re-check before each campaign: platforms
change these without notice.

## Verified from official sources (2026-10-02)

| Platform | Asset | Official requirement | Used in this package | Source |
|---|---|---|---|---|
| Apple App Store | iPhone 6.9" screenshot | 1320 × 2868 px portrait; JPEG/PNG; no alpha; 1–10 per set | 1320 × 2868 px, PNG flattened (no alpha) | developer.apple.com/help/app-store-connect/reference/screenshot-specifications |
| Apple App Store | iPhone 6.5" screenshot | 1284 × 2778 px portrait | 1284 × 2778 px | same |
| Apple App Store | iPad 13" screenshot | 2064 × 2752 px portrait (required if the app runs on iPad) | 2064 × 2752 px | same |
| Google Play | Phone screenshots | JPEG or 24-bit PNG (no alpha); min side 320 px, max side 3840 px; long side ≤ 2× short side; at least 2 screenshots | 1080 × 1920 px (9:16) | support.google.com/googleplay/android-developer/answer/9866151 |
| Google Play | Feature graphic | 1024 × 500 px, JPEG or 24-bit PNG (no alpha) | 1024 × 500 px | same |

## ASSUMED working dimensions (official page not readable on 2026-10-02)

| Platform | Asset | Working size | Note |
|---|---|---|---|
| Instagram / Facebook feed | Square post | 1080 × 1080 px | Widely used; confirm in Meta's current specs |
| Instagram / Facebook feed | Portrait post | 1080 × 1350 px (4:5) | Confirm |
| Instagram / Facebook / TikTok / YouTube Shorts | Story / reel cover | 1080 × 1920 px (9:16) | Keep text inside the central 1080 × 1420 safe zone (top 250 px and bottom 250 px reserved for UI) — assumption |
| LinkedIn | Document (carousel) post | 1080 × 1350 px pages, exported to PDF | LinkedIn's document-post page could not be read; PDF upload is the documented method in LinkedIn's UI |
| WhatsApp Business | Catalogue item image | 1080 × 1080 px square | Square images display best in the catalogue grid; confirm current minimums |

## What this package does not claim

- The store frames are **pre-launch mockups**. The apps are not published on the App Store or
  Google Play (`app/src/screens/native/native-build.ts`). No store badges, ratings or
  availability statements are used.
- Screens inside the frames are real product UI captured on demo data (brand/screenshots/MANIFEST.json).
