# 05 — Source evidence and inspection limits

Author: Manus AI  
Date: 24 October 2026  
Scope: read-only evidence supporting the acquisition website copy and lead-handoff foundation.

## Directly inspected repository evidence

1. `VERIFIED_CLAIMS.md:36-54` lists approved product facts: lifecycle, estimate approval, independent quality check, bilingual support, multi-branch, tenant isolation, VAT handling, and auditability. `VERIFIED_CLAIMS.md:90-103` permits the qualified ZATCA wording and requires production-onboarding qualification.
2. `VERIFIED_CLAIMS.md:14-32,56-59,77-86,106-108` prohibits unsupported market/customer/outcome/certification claims, leaves hosting region and encryption-at-rest open, and requires “Sample data / بيانات توضيحية” where public figures appear.
3. `sites/salisauto/config.mjs:1-7` declares source constants for `salisauto.app`, `app.salisauto.app`, a public-portal demo path, and an email address. This is source evidence only; it does not verify live ownership, DNS, deployment, certificates, monitoring, mailbox coverage, or the route’s behavior.
4. `sites/salisauto/netlify.toml:1-17` and `sites/salisauto/vercel.json:1-7` contain prepared static-site build/deployment configuration. Neither was executed or deployed.
5. `sites/salisauto/SITE_PLAN.md:5-8,125-137` explicitly calls the marketing/application domain arrangement an assumption pending owner confirmation and lists the two domains as owner-pending.
6. `sites/salisauto/contact.html:141-156` says the static contact page has no form, includes a `mailto:` route, and links a demo CTA to the application public-portal path. `contact.html:192-195` labels product status pre-launch. These strings do not prove live behavior.
7. `sites/salisauto/pricing.html:143-162` shows committed commercial content including pricing, annual discount, limits, support/availability claims and terms. It was not used as approval for new public copy because the current execution brief declares pricing alternatives unapproved and this workstream does not own pricing recommendations.
8. `.work/marketing-department-build-2026-10-24/verified-pricing-evidence.md:1-43` confirms public vendor offers are advertising references, not buyer validation, Saudi suitability, cost-to-serve data, or authority to commit SalisAuto terms.

## Command-output evidence saved

- `05-source-discovery-narrow.txt`: top-level candidate location inventory. It is PowerShell-native encoded and was not used as a text citation because the file reader identified non-UTF-8 encoding.
- `05-immediate-source-directories.txt`: immediate directories only. It shows `sites/salisauto` contains `assets` and `resources`; application and server source contain multiple domain folders.
- `05-static-site-root-files.txt`: non-recursive list of static site root files, including `contact.html`, `pricing.html`, `SITE_PLAN.md`, `netlify.toml`, and `vercel.json`.
- `05-public-demo-source-matches.txt`: the top-level-only, non-recursive `findstr` result. It reports no match under the roots `app/src` and `server/src`; it cannot establish absence under nested directories.
- `05-command-log.md`: records the two broad inspection attempts that exceeded the device execution window. No conclusion was taken from either incomplete broad scan.

## Inspection limits

- No live URL, DNS, Vercel, Netlify, mailbox, social account, app route, provider, government, payment, form, booking, CRM, API, deployment, publishing, or outreach action was performed.
- No `.env` or secrets file was read.
- No source/config file outside this 05 output/work pack was edited.
- The public demo route was not directly located in nested app/server source in this bounded inspection. The foundation consequently treats it as an unverified source link, not a functional lead-receiving boundary.

## References

[1] `VERIFIED_CLAIMS.md`, “SALIS AUTO — Verified Claims Register,” inspected locally 24 October 2026.

[2] `sites/salisauto/config.mjs`, “SALIS AUTO site — addresses and the page list,” inspected locally 24 October 2026.

[3] `sites/salisauto/netlify.toml`, “SALIS AUTO marketing site (salisauto.app),” inspected locally 24 October 2026.

[4] `sites/salisauto/vercel.json`, Vercel configuration, inspected locally 24 October 2026.

[5] `sites/salisauto/SITE_PLAN.md`, “SALIS AUTO — خطة بنية الموقع والحركة والمشاهد ثلاثية الأبعاد,” inspected locally 24 October 2026.

[6] `sites/salisauto/contact.html`, committed static contact page, inspected locally 24 October 2026.

[7] `sites/salisauto/pricing.html`, committed static pricing page, inspected locally 24 October 2026.

[8] `.work/marketing-department-build-2026-10-24/verified-pricing-evidence.md`, “Verified public pricing evidence,” 24 October 2026.
