# 04 — Brand evidence and release governance

**Prepared artifact status:** prepared  
**Business activation status:** needs_human  
**Date:** 24 October 2026  
**Scope:** Riyadh-first SalisAuto launch preparation. This document governs use of already-present identity materials and evidence-backed copy; it does not approve publication, change the product, create visuals, establish ownership, or assert a parent-company relationship.

## What was inspected and what was not

The local audit found a documented vector-master kit at `docs/brand-kit/`, token sources at `app/src/styles/tokens/`, English and Arabic SVG logo sources under `sites/salisauto/assets/`, application PNG logo copies, and existing social PNG exports under `docs/social-kit/`. The brand-kit README identifies the kit as vector masters and says its palette files are read from `app/src/styles/tokens/colors.css`; it also describes the main logo as untouched artwork and says colourways change fills only. [1] The actual token source contains the shipping blue, blue-bright, navy, orange, and contrast-ink tokens. [2]

Asset dimensions were measured locally from file metadata or SVG `viewBox` data and are recorded in the bounded [asset inventory](04-brand-asset-inventory.csv). This is an inventory of identified source/export representatives, not a statement that every repository asset has been reviewed or cleared.

Visual inspection did **not** occur. The required `read`-tool transfer of both `app/public/assets/logo-full-colour.png` and `app/public/assets/logo-blue-orange.png` failed twice with a device-to-file-storage transfer error; following the image-inspection guidance, no scripted content description was substituted for a human visual read. No assertion in this report is therefore based on how a PNG or social image looks. The local image-processing guidance was read before the final audit method: it directs image understanding to the `read` tool and permits deterministic local handling for metadata rather than invented visual conclusions. [3]

No licence, assignment, creator agreement, model/property release, customer permission, or owner approval for external asset use was found in the scoped materials. A repository statement that artwork is “approved” is not evidence of ownership, external-release rights, or campaign approval. Each asset remains held until those items are recorded.

## Recommended brand architecture — DRAFT, owner decision required

Use **SalisAuto / SALIS AUTO** as the public-facing product identity for the workshop-management offer. Use the local Arabic logo master only after native-Arabic and brand review; the Arabic wordmark is expressly described as awaiting a type-designer pass in the existing guidelines. [4] Do not state or imply that SalisAuto is a subsidiary, division, product line, or endorsed brand of SALISCO or any other parent. No relationship evidence was supplied in this workstream.

The proposed relationship line, if one is later needed, is deliberately blank: `Product relationship: [owner-approved legal and brand relationship]`. It must not be filled from file locations, code comments, or a name similarity. Until then, product materials should use the SalisAuto name only, without a parent endorsement lock-up.

The marketing destination supplied by the owner is `salisauto.app`, but domain ownership, deployed source, and the receiving journey remain unverified. That planning input does not release a logo, a social asset, or an external page.

## Proposed bilingual voice — DRAFT pending review

The existing guideline describes the product voice as precise, accountable, plain, and respectful, but explicitly marks voice and messaging as proposals needing Marketing Director sign-off. [4] Adopt the following as a reviewable bilingual draft rather than an approved style guide.

**English draft.** Name the operational object and the next decision. Prefer short, specific sentences. Explain a workflow mechanism without promising business results. Be calm with busy workshop professionals; do not exaggerate, apologise for the product, or rely on slogans such as “leading,” “world-class,” “seamless,” or “enterprise-grade.” The verified-claims register separately prohibits those unsupported formulations. [5]

**مسودة عربية — بانتظار مراجعة لغوية عربية أصلية.** اذكر الإجراء أو السجل المقصود والخطوة التالية بوضوح. استخدم جملاً قصيرة ومباشرة تحترم وقت فريق الورشة. اشرح آلية سير العمل من دون وعد بنتيجة تجارية أو قانونية. لا تُعرّب مصطلحات الجهات التنظيمية آلياً، ولا تترك مصطلحات تسويقية إنجليزية داخل النص العربي التفسيري. هذا يتفق مع قواعد العربية والاتجاه من اليمين إلى اليسار في الدليل الحالي، لكنه ليس مراجعة لغوية أو قانونية نهائية. [4]

A neutral, evidence-safe CTA draft is: **“Request a workflow walkthrough” / “اطلب عرضًا لسير العمل.”** Both versions are DRAFT copy only. They must be connected to a verified, owner-approved receiving boundary before use; they do not indicate that a booking or enquiry has been received.

## Existing visual system and source hierarchy

Treat `app/src/styles/tokens/colors.css` as the current implementation source of truth for visual values. The brand guideline reaches the same conclusion and records an unresolved conflict between an older press-kit palette and shipping code; it recommends that the code palette govern until the Marketing Director resolves the conflict. [4] New marketing work should therefore reference token names, not recreate values from a screenshot or from the contradictory press-kit palette.

For source selection, use this hierarchy:

1. Start with the original language-appropriate SVG master in `docs/brand-kit/logo-original/`; it is editable vector source, not a screenshot.
2. Use the matching export only when the receiving tool requires a raster. Retain the original master path in the release record.
3. Treat `logo-redrawn/` as an optional alternate family, not a replacement for the main logo. The kit README distinguishes it from the untouched original. [1]
4. Select English or Arabic master deliberately per locale. The observed application `BrandLogo` switches light/dark PNGs, but it does not choose an Arabic logo source; do not infer locale selection from that component. [6]
5. Do not redraw, recolour outside the shipping palette, detach logo elements, or add effects. Existing logo guidance requires these restrictions and specifies clear-space/minimum-use rules. [4]

Orange is reserved by the tokens for warnings and critical calls to action; blue carries primary, active, and success semantics. The guidance also prohibits green, red, yellow, purple, pink, and teal in the product identity. [2][4] A final export still needs an accessibility check in its actual background and text pairing; token use is not a blanket assertion that every composed social image meets contrast requirements.

## Reusable production template specification — no image is created by this document

This specification is a blank production control, not a finished post, ad, thumbnail, or logo.

**Naming.** Use `salis-auto_{channel}_{asset-purpose}_{message-id}_{locale}_{canvas}_vNN.{format}`. Examples of fields, not prepared files: channel `ig`, `li`, `yt`, `web`; locale `en`, `ar`, `bi`; canvas in actual pixels; format `svg`, `png`, or `pdf`. Preserve the source-master path and the reviewer initials in the release register rather than encoding private approvals in the filename.

**Master fields.** Record an owner-requested purpose, audience, channel, locale, source logo, source token names, editable copy source, claim-register IDs, intended alt text, and export dimensions. Keep editable text separate from raster artwork so English and Arabic can be reviewed independently. Never use a raster logo as the only master.

**Composition rules.** Reserve the guideline’s required logo clear space; use the correct language master; use logical start/end alignment in any companion HTML/CSS; keep Latin identifiers within Arabic copy directionally isolated where needed; and provide visible textual equivalents for material information. Do not make colour the sole carrier of warning, status, or CTA meaning. The final reviewer must check crop safety, small-size legibility, contrast in the actual image, reading order, Arabic rendering, and alt text before export.

**Copy fields.** `Headline EN (DRAFT)`, `Headline AR (DRAFT; native review pending)`, `supporting line EN/AR (DRAFT)`, `CTA EN/AR (DRAFT)`, `claim IDs`, `alt text EN/AR`, and `required disclosure`. A field stays blank when no evidence-backed claim is available; it is never filled with an outcome, certification, customer story, or market-ranking claim.

## Claims evidence and release controls

The [claims release register](04-claims-release-register.csv) is the only release-facing copy list created by this workstream. It contains only wording traceable to the local verified-claims register, together with the required public-release hold. It intentionally omits numerical architecture counts because the claims register records historical count drift. [5]

Evidence-backed wording is not automatically publishable. Before external use, a Marketing Director or owner must approve the exact placement and audience, product must confirm that the demonstrated capability still exists in the release environment, an Arabic reviewer must approve Arabic wording, and legal/compliance must review regulated wording. For e-invoicing, the verified register permits a narrowly scoped “Built for ZATCA Phase 2 e-invoicing” formulation but prohibits certification/approval/guarantee language and requires environment-specific production status. [5]

The following material is quarantined, not softened: outcome figures, savings, speed claims, customer totals or logos without permission, market leadership, historical uptime, security certifications, and any “ZATCA certified/approved” wording. The legacy brand guideline includes both an outcome example and a “ZATCA-compliant from day one” tagline; those are not evidence of permitted public claims and are recorded as quarantined in the CSV. [4][5]

## Release workflow and accountable handoffs

1. A requester opens a release entry with the actual source path, intended channel, locale, audience, and publish owner. No asset is assumed reusable because it is present locally.
2. The content reviewer maps every material statement to a non-quarantined claim ID in the claims register. If no ID exists, the statement is removed or held for evidence; it is not rewritten into a smaller invented claim.
3. The design reviewer confirms original-vector use, token names, language logo, actual export dimensions, and that no old press-kit colour/font rule was followed.
4. The Arabic reviewer checks Arabic text, official regulatory terminology, directionality, and typographic treatment. The product/legal reviewer checks capability and regulated wording in the proposed release context.
5. The rights owner supplies asset ownership/licence evidence and written permissions for any person, workshop, logo, quotation, photograph, testimonial, or customer data. No evidence means no external release.
6. The owner or delegated Marketing Director approves the finished file, target account, destination, spend if any, and date. This workstream does not perform those actions.
7. Archive the approved master, export, approval reference, source path, claim IDs, rights evidence, final alt text, and release URL in a controlled release record. If a product or claim changes, withdraw or re-review the asset.

## Activation blockers and first decisions

This artifact is prepared for internal use, but business activation remains **needs_human**. The immediate decisions are: confirm the legal/parent relationship (or explicitly confirm none should be shown); appoint the brand/marketing, product, Arabic, legal/compliance, and rights approvers; resolve the press-kit versus shipping-token conflict; verify the Arabic wordmark’s type review; and establish a rights/permission evidence location. Separately, verify the selected domain/deployment and receiving boundary before any CTA is connected.

No image was generated, no logo was changed, no asset was published, no paid media was produced, and no customer/partner permission was sought.

## References

[1] Local source: `docs/brand-kit/README.md`, lines 1–22 — kit purpose, original versus redrawn logo families, palette sources, and stated artwork treatment.

[2] Local source: `app/src/styles/tokens/colors.css`, lines 1–45 — shipping colour-token names, semantic mappings, contrast-ink notes, and dark-mode definitions.

[3] Local source: `C:\Users\Salisco\.manus\skills\image-processing\SKILL.md`, lines 15–38 — use `read` for image understanding; preserve originals and avoid fabricated visual output. The failed asset transfers are recorded in `.work/marketing-department-build-2026-10-24/04-recovery-notes.md`.

[4] Local source: `docs/brand-guidelines.md`, lines 8–18, 63–150, 185–245, 301–383 — draft status of voice/messaging, bilingual rules, existing visual rules, Arabic-wordmark caveat, and unresolved palette conflict.

[5] Local source: `VERIFIED_CLAIMS.md`, lines 14–32, 36–58, 62–102, and 112–124 — permitted capability wording, prohibited outcomes/certifications, ZATCA wording limits, and historical numeric-claim drift.

[6] Local source: `app/src/components/shell/BrandLogo.tsx`, lines 4–38 — observed light/dark PNG switching and fixed English default alt text.
