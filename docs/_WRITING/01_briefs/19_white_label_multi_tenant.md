# White-Label & Multi-Tenant Customization

## Executive Summary

The White-Label Customization System lets franchises and partners brand SalisAuto with their own logo, color palette, typography, domain, and feature mix while sharing the core platform. Branding is per-tenant and persisted across four Drizzle tables — `tenantBranding`, `tenantFeatures`, `customPages`, `tenantEmailTemplates` — and applied at runtime by `client/src/lib/themeLoader.ts → loadTenantTheme(tenantId)`, which sets CSS variables on `documentElement`, swaps `.brand-logo` `src`, updates the favicon, and rewrites `document.title`. Custom domains attach via DNS CNAME plus a `tenantBranding.customDomain` row, with server middleware resolving `req.hostname` to a tenant. Feature toggles selectively enable modules per tenant (AI Chatbot, Predictive Maintenance, Parts Marketplace, Video Estimates, Barcode Scanner, Customer Portal). Branded invoice PDFs and branded email templates use tenant logo + primary color interpolated as `{{primaryColor}}`.

## Key Facts

- Status: planned v1.0 (2025-11-03)
- 4 Drizzle tables: `tenantBranding`, `tenantFeatures`, `customPages`, `tenantEmailTemplates`
- Per-tenant assets: main logo, light-mode logo, dark-mode logo, favicon
- Color system: primaryColor (default `#2980b9`), secondaryColor (`#8e44ad`), accentColor (`#3498db`)
- Typography: fontFamily (default `Inter`), optional separate headingFont
- Font options: Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, Playfair Display
- Custom domain via CNAME → `your-salis-auto.replit.app`, TTL 3600
- Server middleware resolves `req.hostname` → attaches `req.tenantId`
- 6 named feature toggles: AI Chatbot, Predictive Maintenance, Parts Marketplace (eBay/Amazon), Video Estimates, Barcode Scanner, Customer Portal
- Custom pages: homepage, about, T&C, privacy policy, contact
- Branded email templates with `{{primaryColor}}` HTML interpolation
- Branded invoice PDFs via `generateBrandedInvoice`
- "Powered by" toggle on/off (`showPoweredBy`, default true)
- Social URL fields: facebook, twitter, instagram, linkedin
- Live preview block in Typography settings
- ColorSchemeEditor updates `--color-primary/-secondary/-accent` CSS vars in real time
- LogoUploader POSTs to `/api/branding/upload-logo`
- Theme loader fetches `/api/branding/:tenantId`
- Base CSS variables defined in `index.css`
- Feature toggles persisted via `POST /api/features { featureKey, enabled }`
- Custom workflows + integration preferences also customizable per tenant

## Database Schema (Drizzle)

`tenantBranding` — id (uuid PK), tenantId (→ franchises.id), logoUrl / logoLightUrl / logoDarkUrl / faviconUrl, primaryColor (default `#2980b9`) / secondaryColor (`#8e44ad`) / accentColor (`#3498db`), fontFamily (default `'Inter'`) / headingFont, companyName (NOT NULL), companyAddress / companyPhone / companyEmail / companyWebsite, social URLs (facebook / twitter / instagram / linkedin), customDomain, showPoweredBy (bool, default true), createdAt / updatedAt.

`tenantFeatures` — id, tenantId, featureKey (text), enabled (bool, default true), config (JSON), updatedAt.

`customPages` — id, tenantId, slug, title, content (text), isPublished, seoTitle, seoDescription, createdAt / updatedAt.

`tenantEmailTemplates` — id, tenantId, templateType, subject, header (HTML), footer (HTML), customCSS, updatedAt.

## Branding Editor UI

The Branding Editor splits into three focused controls. **LogoUploader** handles main logo, light-mode logo, dark-mode logo, and favicon — all POSTed to `/api/branding/upload-logo`. **ColorSchemeEditor** exposes color pickers for primary, secondary, and accent that live-update the `--color-primary`, `--color-secondary`, and `--color-accent` CSS variables on the document. **TypographySettings** presents a font dropdown (Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, Playfair Display), an optional separate heading font (with "same as primary" default), and a live preview block.

## Theme Application & Custom Domains

`client/src/lib/themeLoader.ts → loadTenantTheme(tenantId)` orchestrates runtime theming: it fetches `/api/branding/:tenantId`, sets CSS variables on `documentElement`, updates the `.brand-logo` `src`, updates the favicon link, and sets `document.title = branding.companyName`. Base CSS variables defined in `index.css`:

```
--color-primary: #2980b9;
--color-secondary: #8e44ad;
--color-accent: #3498db;
--font-family: 'Inter', sans-serif;
--font-heading: var(--font-family);
```

**Custom domains.** Tenants point a CNAME at `your-salis-auto.replit.app` with TTL 3600. The DB row updates via `update tenantBranding set customDomain = 'garage.yourcompany.com' where tenantId = ?`. Server middleware looks up the tenant by `req.hostname` and attaches `req.tenantId` so downstream handlers automatically scope data and apply the right theme.

## Feature Toggles, Branded Templates & Custom Pages

Available feature toggles (configurable per tenant): **AI Chatbot**, **Predictive Maintenance**, **Parts Marketplace** (eBay/Amazon), **Video Estimates**, **Barcode Scanner**, **Customer Portal**. Toggles persist via `POST /api/features { featureKey, enabled }` and flip nav-sidebar visibility plus module gating. **Branded invoice PDFs** are produced through `generateBrandedInvoice`: it inserts the tenant logo, sets the primary color for the company-name heading, then renders the standard invoice content (line items, VAT 15%, ZATCA QR). **Branded email templates** are HTML with `{{primaryColor}}` interpolation for the header background; subject, header, footer, and customCSS are stored per template type in `tenantEmailTemplates`. **Custom pages** stored in `customPages` cover homepage, about, T&C, privacy policy, and contact, each with slug, content, SEO title/description, and an `isPublished` flag.

## Additional content - 2026-06-23

The watcher routed 1 source file(s) into this topic on 2026-06-23 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/feature_pack_15_brand_expansion_layer_franchise_branding_and_white_labeling_v2.md` - **# ✅ Module 1: Franchise Management System**. **Feature Pack 15 – Brand Expansion Layer: Franchise, Branding, and White-Labeling** --- Allows master garages or enterprise operators to manage multiple branches or franchisees with regional control and oversight. - Franchise Dashboard (KPIs per location) - Branch Setup Wizard - Role Delegation & A...

## Sources

- `_ORGANIZED/product_features/reporting_and_whitelabel.md` (Part 2 — White-Label Customization System)

## Audiences

- Franchise owners and partners deploying branded SalisAuto instances
- Implementation consultants configuring tenant branding and feature mix
- Frontend engineers extending the theme loader and Branding Editor UI
- DevOps engineers configuring CNAME-based custom domains


## Additional content - 2026-09-11

The watcher routed 1 source file into this topic on 2026-09-11. The substantive new material relative to the existing document is summarized below.

### Multi-tenant inventory API data-isolation fix

Source: `_ORGANIZED/overview/title_give_the_inventory_quantity_api_a_proper_multi_tenant_filter_so_each_garag.md`

A data-isolation gap was identified in the `/api/spare-part-inventories` endpoint. The endpoint had been relaxed to allow queries without a `garage_id` parameter (to accommodate store keepers with no garage assigned), which inadvertently allowed store keepers without a `garageId` to see aggregate stock across ALL garages -- a multi-tenancy violation.

**Required fix:**
- The `storekeeper@salisauto.com` seed user must have a valid `garageId` in seed data (`server/seedUsers.ts` or `server/seed-comprehensive.ts`)
- The `/api/spare-part-inventories` endpoint (in `server/routes.ts` around line 1868) must use the user's `garageId` from the session when no `garage_id` query parameter is provided, rather than returning all-garage inventory
- The `getSparePartInventories` method in `server/storage.ts` (around line 2425) needs corresponding enforcement
- Other pages depending on this endpoint must continue to work normally after the fix

This reinforces the core multi-tenancy principle: every data-access endpoint must enforce garage/tenant scoping by default, falling back to the authenticated user's assigned garage rather than returning cross-tenant results.
