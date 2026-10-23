# White-Label and Multi-Tenant Customization

## Executive Summary

The White-Label and Multi-Tenant Customization subsystem is the layer that turns SalisAuto from a single-brand SaaS product into a tenant-aware platform that franchises, partners, and resellers can publish under their own brand. Every visible element of the staff workspace and customer-facing portal can be rewritten per tenant — logos with light and dark variants, the three-color CSS palette, typography pair, favicon, hero pages, terms and privacy text, branded email templates, branded ZATCA-compliant invoice PDFs, and the active set of feature toggles. The platform persists all of this in four Drizzle tables — `tenantBranding`, `tenantFeatures`, `customPages`, and `tenantEmailTemplates` — and applies it at runtime through `client/src/lib/themeLoader.ts → loadTenantTheme(tenantId)`, which mutates CSS variables on `documentElement`, swaps the `.brand-logo` image source, rewrites the favicon link, and sets `document.title` to the tenant's company name. Custom domains attach via a single DNS CNAME plus a row in `tenantBranding`, with server middleware resolving `req.hostname` to a tenant ID and attaching it to every downstream request for data scoping. Six named feature toggles selectively enable AI Chatbot, Predictive Maintenance, Parts Marketplace, Video Estimates, Barcode Scanner, and Customer Portal. The system shipped in planning form on 2025-11-03 and is targeted for v1.0 rollout.

## Table of Contents

1. Customization Surfaces and Strategy
2. Database Schema (Drizzle)
3. Branding Editor UI
4. Theme Application and the Runtime Loader
5. Custom Domains and Server Routing
6. Feature Toggles and Module Visibility
7. Custom Pages and Marketing Content
8. Branded Templates: Invoices and Email
9. Practical Use Cases and Operational Playbooks
10. Cross-References and Sources

## 1. Customization Surfaces and Strategy

White-labeling in SalisAuto is built around the conviction that a tenant should never need a custom build of the platform in order to feel "owned" by their end users. Every customization surface is data-driven: branding state is stored in tables, the runtime reads it, the UI re-renders. There is no per-tenant code branch, no per-tenant deployment, and no per-tenant CSS bundle. This keeps the operational footprint small while still letting a tenant present a fully distinct identity to their staff and customers.

### 1.1 Three Categories of Customization

The customization surface decomposes into three orthogonal categories. Brand customization addresses the visible chrome — logos, color palette, typography, and favicon — and extends into the email and PDF artifacts that leave the platform. Content customization covers the text-heavy pages that prospects and customers read: homepage, about page, terms and conditions, privacy policy, and contact. Functional customization governs what the platform actually does — which feature toggles are on, which modules show in the navigation, which payment gateways are accepted, and which workflows are wired up.

Brand customization is the most visually obvious and the most frequently exercised. A tenant uploads a primary logo, optionally separate light-mode and dark-mode variants for backgrounds where contrast would otherwise be lost, and a favicon for browser tabs. The tenant then chooses three colors — primary, secondary, accent — which feed straight into the CSS variable system. Finally the tenant selects a font (with optional separate heading font), and from that moment forward every page in the platform renders in the tenant's voice.

Content customization is operationally lighter but legally important. A franchise that operates under its own LLC needs to publish its own terms and privacy policy, not SalisAuto's defaults. The `customPages` table supports per-slug content with SEO title and description metadata, plus an `isPublished` flag for staging edits before they go live. Social URLs (Facebook, Twitter, Instagram, LinkedIn) attach to the footer.

Functional customization is the lever for product packaging. A premium tenant might enable every module; a price-sensitive tenant might disable the Parts Marketplace and AI Chatbot to slim down the surface area. Custom workflows and integration preferences also customize per tenant, allowing the same platform binary to behave like several different products at once.

### 1.2 Defaults and the Default Brand

When a tenant is first provisioned but has not yet uploaded branding, the platform falls back to SalisAuto's default scheme: primary `#2980b9` (a confident mid-blue), secondary `#8e44ad` (a complementary purple), accent `#3498db` (a brighter blue used for links and call-to-action elements), and the Inter typeface. The default heading font is the same as the primary font family — this is intentional, since most modern UI typography systems use a single family across weights rather than mixing two faces. Tenants who want a separate heading face can choose one from the dropdown (covered in section 3.3).

The `showPoweredBy` flag defaults to true on a fresh tenant, which surfaces a small "Powered by SalisAuto" credit. Premium and enterprise tenants typically flip this off; it remains visible on lower price points as a form of platform marketing.

## 2. Database Schema (Drizzle)

Four Drizzle-defined tables hold the entire white-label state. The schema is intentionally narrow — there is one row per tenant per table type — which keeps reads cheap and makes tenant cloning straightforward.

### 2.1 `tenantBranding`

This is the central table. Its columns are listed below.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | Generated server-side |
| `tenantId` | uuid FK → `franchises.id` | One row per tenant |
| `logoUrl` | text | Primary logo |
| `logoLightUrl` | text | Light-mode variant |
| `logoDarkUrl` | text | Dark-mode variant |
| `faviconUrl` | text | Browser tab icon |
| `primaryColor` | text | Default `#2980b9` |
| `secondaryColor` | text | Default `#8e44ad` |
| `accentColor` | text | Default `#3498db` |
| `fontFamily` | text | Default `'Inter'` |
| `headingFont` | text | Optional separate heading face |
| `companyName` | text NOT NULL | Used in browser title and PDFs |
| `companyAddress` | text | Footer + invoice |
| `companyPhone` | text | Footer + invoice |
| `companyEmail` | text | Footer + invoice |
| `companyWebsite` | text | Footer link |
| `facebook` | text | Social URL |
| `twitter` | text | Social URL |
| `instagram` | text | Social URL |
| `linkedin` | text | Social URL |
| `customDomain` | text | e.g. `garage.yourcompany.com` |
| `showPoweredBy` | bool, default true | "Powered by SalisAuto" toggle |
| `createdAt` | timestamp | |
| `updatedAt` | timestamp | |

The `companyName` column is the only branding column that is `NOT NULL`. Everything else may be null, in which case the runtime falls back to the SalisAuto default. The `customDomain` column is unique by convention (enforced at provisioning time, not by the schema, since a tenant may legitimately have a null custom domain while still living on the platform's default Replit domain).

### 2.2 `tenantFeatures`

This table holds one row per (tenant, feature key) pair. Its purpose is the feature toggle system described in section 6.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `tenantId` | uuid FK | |
| `featureKey` | text | e.g. `aiChatbot` |
| `enabled` | bool, default true | |
| `config` | jsonb | Per-feature settings |
| `updatedAt` | timestamp | |

The `config` JSON column is the escape hatch for feature-specific configuration. For example, the Parts Marketplace toggle may carry a config block of `{ "marketplaces": ["ebay", "amazon"] }` to indicate which external catalogs to query.

### 2.3 `customPages`

One row per (tenant, slug) pair. Holds the text content for the public-facing pages of a tenant's website.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `tenantId` | uuid FK | |
| `slug` | text | `home`, `about`, `terms`, `privacy`, `contact` |
| `title` | text | Page title |
| `content` | text | Body (typically markdown or HTML) |
| `isPublished` | bool | Draft vs live |
| `seoTitle` | text | `<title>` tag |
| `seoDescription` | text | `<meta name="description">` |
| `createdAt` | timestamp | |
| `updatedAt` | timestamp | |

### 2.4 `tenantEmailTemplates`

One row per (tenant, template type). Holds the HTML envelope and CSS overrides for transactional emails.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `tenantId` | uuid FK | |
| `templateType` | text | `appointmentReminder`, `invoiceReady`, `jobComplete`, ... |
| `subject` | text | Subject line (supports `{{var}}` interpolation) |
| `header` | text (HTML) | Top of email |
| `footer` | text (HTML) | Bottom of email |
| `customCSS` | text | Tenant-specific CSS overrides |
| `updatedAt` | timestamp | |

## 3. Branding Editor UI

The Branding Editor is the staff-facing surface where tenants exercise their brand. It is intentionally split into three focused panels, each with a tight scope: logos, colors, typography. This separation keeps the cognitive load low and aligns the user's mental model with the data shape.

### 3.1 LogoUploader

The LogoUploader panel exposes four upload slots — main logo, light-mode logo, dark-mode logo, and favicon. Each slot accepts PNG or SVG (SVG preferred for logos, PNG with transparency acceptable for raster brands). Uploads POST to `/api/branding/upload-logo` with the slot identifier as a form field; the server stores the asset in the tenant's object storage bucket and writes the resulting URL back to the appropriate column on `tenantBranding`.

The main logo is required; the light and dark variants are optional. When only the main logo is present, the runtime uses it for both light and dark contexts, which can degrade contrast if the logo has dark text on a transparent background. The Branding Editor surfaces a contrast warning when this happens.

### 3.2 ColorSchemeEditor

The ColorSchemeEditor exposes three color pickers: primary, secondary, and accent. Each picker is a standard hex-input field paired with a swatch. The crucial UX detail is that changes are wired straight to CSS variable updates on `documentElement` — `--color-primary`, `--color-secondary`, `--color-accent` — so the entire surrounding UI re-themes instantly as the tenant drags the picker. There is no separate "preview" mode; the editor is the preview.

The hex values are written to `tenantBranding` only when the tenant clicks Save, but the live preview is non-destructive. Closing the editor without saving reverts to the persisted values on next page load.

### 3.3 TypographySettings

TypographySettings provides a font dropdown with seven curated options: Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, and Playfair Display. These are loaded from Google Fonts at runtime when selected, which keeps the platform's base bundle small. A second optional dropdown selects a separate heading font; by default it follows the primary font ("same as primary" is the default entry).

Below the dropdowns sits a live preview block that renders sample headings (H1, H2, H3) and body copy in the chosen pair so the tenant can judge readability before saving. This is critical because some fonts that read beautifully in marketing materials become exhausting at body sizes.

```
+--------------------------------------------------+
| Typography                                       |
|--------------------------------------------------|
| Body font:    [ Inter            ▾ ]             |
| Heading font: [ Same as primary  ▾ ]             |
|                                                  |
| --- Live Preview ---                             |
| The quick brown fox  (H1)                        |
| The quick brown fox  (H2)                        |
| The quick brown fox jumps over the lazy dog.     |
| (body, 16px)                                     |
+--------------------------------------------------+
```

## 4. Theme Application and the Runtime Loader

The runtime loader is the bridge between the database and the rendered UI. It is a single TypeScript module — `client/src/lib/themeLoader.ts` — exporting `loadTenantTheme(tenantId)`. This function is called early in the application's bootstrap, before the React tree mounts, so that the first paint reflects tenant branding instead of the SalisAuto default.

### 4.1 Sequence of Operations

`loadTenantTheme` performs five operations in sequence:

```
                  loadTenantTheme(tenantId)
                            |
                            v
            fetch /api/branding/:tenantId
                            |
                            v
           returns { logoUrl, colors, fonts, companyName, ... }
                            |
                            v
   set CSS vars on documentElement:
       --color-primary, --color-secondary, --color-accent,
       --font-family, --font-heading
                            |
                            v
   update <img class="brand-logo"> src
                            |
                            v
   update <link rel="icon"> href (favicon)
                            |
                            v
   document.title = branding.companyName
```

The CSS variables on `documentElement` cascade into every styled element across the application. Components don't reference the brand colors directly; they reference `var(--color-primary)`, `var(--color-secondary)`, etc. The result is that re-theming costs a single CSS variable write — no React state, no re-renders, no remounts.

### 4.2 Base CSS Variables

The base CSS variables that the loader overrides are defined once in `client/src/index.css`:

```css
:root {
  --color-primary:   #2980b9;
  --color-secondary: #8e44ad;
  --color-accent:    #3498db;
  --font-family:     'Inter', sans-serif;
  --font-heading:    var(--font-family);
}
```

These constitute the fallback when no tenant branding is loaded — for example, on the public marketing site or when a user is signed out and the tenant context has not yet been resolved.

### 4.3 First-Paint Considerations

Because `loadTenantTheme` issues a network round-trip to `/api/branding/:tenantId`, there is a brief window where the page renders in default colors before the tenant theme arrives. The platform mitigates this in three ways. First, the server-side resolved tenant ID (from the hostname) is rendered into a `<meta name="x-tenant-id">` tag in the HTML head, so the JavaScript bundle can issue the fetch immediately without waiting for client-side routing. Second, the `tenantBranding` payload is small enough (typically <2 KB) that the round-trip completes within the first paint frame on most connections. Third, critical branding hints — the primary color and company name — are inlined into the HTML head as a small `<style>` block, so the first frame is already tenant-themed even if `loadTenantTheme` hasn't run yet.

## 5. Custom Domains and Server Routing

Custom domains are how a tenant escapes from `their-tenant-id.replit.app` to `garage.yourcompany.com`. The setup is intentionally lightweight: a single DNS CNAME at the registrar plus a single column update in `tenantBranding`.

### 5.1 DNS Setup

The tenant adds a CNAME record at their domain registrar with these properties:

| Field | Value |
|---|---|
| Type | CNAME |
| Hostname | `garage` (or whatever subdomain they prefer) |
| Value | `your-salis-auto.replit.app` |
| TTL | 3600 |

The TTL of 3600 (one hour) balances propagation speed with caching. After DNS propagation completes (typically 15 minutes, occasionally up to 48 hours), the hostname resolves to the platform's Replit deployment.

### 5.2 Database Mapping

Once DNS is in place, a privileged user updates the tenant's `customDomain` column:

```sql
update tenantBranding
set customDomain = 'garage.yourcompany.com'
where tenantId = '...';
```

From this point, the platform recognizes the custom domain as belonging to the tenant.

### 5.3 Server Middleware

The server uses a hostname-based middleware to resolve which tenant owns each request. The middleware reads `req.hostname`, queries `tenantBranding` for a matching `customDomain`, and attaches the resulting `tenantId` to the request:

```
Incoming request
       |
       v
 Read req.hostname
       |
       v
 Lookup tenantBranding.customDomain = req.hostname
       |
       v
 req.tenantId = tenantBranding.tenantId
       |
       v
 Downstream handlers scope all queries by req.tenantId
```

This middleware runs once per request and is cheap — it hits a small, indexed table. The result is that every downstream handler — list customers, fetch invoices, send notification — automatically scopes its data and applies the right theme. There is no need for each handler to know about tenants; the tenancy is ambient.

### 5.4 SSL and HTTPS

When deployed on Replit, the platform auto-issues free SSL certificates against custom domains shortly after DNS verification (typically 15–30 minutes). Auto-renewal is automatic, and HTTP → HTTPS redirects are enabled by default, so tenants get end-to-end encryption without lifting a finger.

## 6. Feature Toggles and Module Visibility

The feature toggle system is how the platform packages itself differently for different tenants. A tenant on a premium plan has every toggle on; a tenant on a starter plan has only the core toggles on. The same code path serves both — the feature toggle simply gates the UI surface and the relevant API handlers.

### 6.1 The Six Named Toggles

The platform ships with six headline feature toggles. Each maps to a key in `tenantFeatures.featureKey`:

| Feature Key | UI Surface | Effect when disabled |
|---|---|---|
| `aiChatbot` | `/ai-chatbot`, `/ai-chatbot-assistant` | Chatbot routes 404; sidebar entries hidden |
| `predictiveMaintenance` | `/predictive-maintenance` | Module gone from sidebar |
| `partsMarketplace` | eBay/Amazon integrations | External lookups disabled |
| `videoEstimates` | Video estimate workflow | Estimate workflow simplifies |
| `barcodeScanner` | `/barcode-scanner`, camera input on parts | Manual entry only |
| `customerPortal` | `/portal/dashboard`, `/client/*` | Portal disabled, public link only |

### 6.2 Persistence and Application

Toggles persist via `POST /api/features` with a payload of `{ featureKey, enabled }`. The handler upserts a row in `tenantFeatures` for the request's tenant. The frontend reads the toggle state at startup and uses it to filter the navigation sidebar and to short-circuit feature-gated handlers. The result is a UI that genuinely doesn't show the feature when it's off — there is no greyed-out menu item teasing an upsell.

```
+----------------------+      +-------------------+      +---------------------+
| Branding Editor      |  --> | POST /api/features|  --> | tenantFeatures row  |
| (admin toggles AI    |      | { aiChatbot,      |      | upserted            |
|  Chatbot off)        |      |   enabled: false }|      |                     |
+----------------------+      +-------------------+      +----------+----------+
                                                                     |
                                              +----------------------+
                                              v
+----------------------+      +--------------------------+     +-----------------+
| Sidebar component    |  <-- | feature flag check       | <-- | Page reload or  |
| filters out "AI      |      | useFeature('aiChatbot')  |     | navigation      |
|  Chatbot" entry      |      | returns false            |     |                 |
+----------------------+      +--------------------------+     +-----------------+
```

### 6.3 Beyond the Six: Custom Workflows and Integration Preferences

In addition to the six headline toggles, tenants can also customize their workflow definitions (which steps a job card moves through, which approvals trigger), their payment gateway selection (Stripe vs PayPal vs cash), and their integration preferences (whether OpenAI, TecDoc, Google Calendar are wired up). These live alongside the named toggles in `tenantFeatures` with different `featureKey` values and richer `config` payloads. The same upsert API handles them all.

## 7. Custom Pages and Marketing Content

The `customPages` table stores the textual content that appears on a tenant's public website. Each row is keyed by tenant and slug, and the platform renders any matching slug at the URL `/page/:slug` (or as the homepage when slug = `home`).

### 7.1 Default Slugs

Five default slugs ship with every tenant:

- `home` — the landing page, typically the tenant's marketing hero
- `about` — the "About Us" page, surfacing team, mission, and history
- `terms` — terms and conditions
- `privacy` — privacy policy
- `contact` — contact information, hours, and embedded map

Tenants can add additional slugs through the Branding Editor's Custom Pages tab, which is useful for promotions, service catalogs, and seasonal landing pages.

### 7.2 SEO and Drafting

Each custom page row carries `seoTitle` and `seoDescription` columns that render into the page `<head>` for search engines. The `isPublished` flag lets tenants edit a page over multiple sessions and only flip it live when they're satisfied. Editing surfaces use a simple Markdown or rich-text editor (the database stores the raw text; rendering happens at request time).

### 7.3 Social Links in the Footer

The four social URLs on `tenantBranding` (Facebook, Twitter, Instagram, LinkedIn) render automatically into the public site footer when they're present. Empty URLs hide the corresponding icon.

## 8. Branded Templates: Invoices and Email

The two artifacts that most often leave the platform — invoices and emails — both pick up tenant branding so that customers see a consistent brand even outside the portal.

### 8.1 Branded Invoice PDF

The invoice PDF generator, `generateBrandedInvoice`, takes a tenant ID and an invoice ID, fetches the tenant branding, and produces a PDF that opens with the tenant's logo at the top and the company name in the tenant's primary color. Below the header, the invoice content is standard SalisAuto layout: line items, subtotal, VAT 15% (Saudi VAT), total, and a ZATCA-compliant QR code at the bottom. The QR code itself is rendered from a TLV-encoded payload of seller name, TRN, timestamp, total, and VAT amount — this is unchanged by branding because ZATCA mandates the exact structure.

```
+----------------------------------------------------------+
| [TENANT LOGO]            INVOICE #00012345               |
|                                                          |
| TENANT COMPANY NAME (in tenant primary color)            |
| Address line 1                                           |
| Address line 2     TRN: 300123456700003                  |
+----------------------------------------------------------+
| Bill To: <customer name>                                 |
| Date: 2025-11-03                                         |
+------------------+--------+--------+--------+------------+
| Item             | Qty    | Price  | VAT    | Total      |
+------------------+--------+--------+--------+------------+
| Oil change       | 1      | 200.00 | 30.00  | 230.00     |
| Brake pads       | 2      | 150.00 | 45.00  | 345.00     |
+------------------+--------+--------+--------+------------+
| Subtotal: 500.00  VAT 15%: 75.00   Total: 575.00         |
+----------------------------------------------------------+
|  [ZATCA QR CODE]                                         |
+----------------------------------------------------------+
```

### 8.2 Branded Email Templates

Email templates live in `tenantEmailTemplates`, one row per template type. The schema separates the header (top of email, typically a colored banner with the tenant logo), the footer (bottom of email, typically address and unsubscribe link), the customCSS overrides, and the subject line. The header HTML supports a small interpolation grammar — most importantly `{{primaryColor}}`, which the email renderer substitutes for the tenant's primary color before sending. This way a single template HTML works across all tenants while still rendering in the right brand color.

A typical header looks like:

```html
<table width="100%" style="background:{{primaryColor}};padding:20px;">
  <tr>
    <td>
      <img src="{{logoUrl}}" alt="{{companyName}}" height="48" />
    </td>
  </tr>
</table>
```

When this renders for a tenant with `primaryColor = #c41e3a`, the banner is crimson; for `primaryColor = #1f6f54`, it's deep green. The same template HTML, different brand expression.

### 8.3 Template Types and Routing

The platform ships with default template types that cover the most common transactional emails: appointment confirmation, appointment reminder, job completion, invoice ready, and password reset. Tenants override any of these by creating a row in `tenantEmailTemplates` with the matching `templateType`. If no row exists, the platform falls back to its default template — so untouched tenants still send styled emails.

## 9. Practical Use Cases and Operational Playbooks

### 9.1 Onboarding a New Franchise

The typical onboarding for a franchise tenant takes about two hours of focused work, distributed across the franchise owner, the implementation consultant, and the franchise's IT contact for DNS.

1. The implementation consultant provisions a tenant record in `franchises` and creates the initial `tenantBranding` row with the franchise's `companyName`. Defaults fill in for everything else.
2. The franchise owner logs into the Branding Editor and uploads four logo assets (main, light, dark, favicon). The consultant walks them through the contrast preview.
3. The franchise owner sets the three brand colors. The consultant suggests starting from the franchise's existing visual identity (logo colors, signage, brochures).
4. The franchise owner selects a body and heading font. The live preview block helps narrow down quickly.
5. The franchise owner drafts five custom pages: home, about, terms, privacy, contact. The implementation consultant provides a starter template for the legal pages, customized with the franchise's LLC name and jurisdiction.
6. The consultant configures feature toggles per the franchise's price tier — enabling or disabling AI Chatbot, Predictive Maintenance, Parts Marketplace, Video Estimates, Barcode Scanner, and Customer Portal as appropriate.
7. The IT contact adds the DNS CNAME at the registrar. The consultant updates the `customDomain` column.
8. Within 30–60 minutes the franchise is live on its own domain, with its own logo, colors, fonts, custom pages, and only the modules included in its plan.

### 9.2 Seasonal Promotion Page

A tenant wants to add a Ramadan promotion page that runs for six weeks. The marketing manager:

1. Opens the Custom Pages tab in the Branding Editor.
2. Clicks "New Page" and enters slug `ramadan-2026`.
3. Drafts the content in the editor, leaves `isPublished` false.
4. Sets the SEO title and description for search engines.
5. Reviews the rendered output in a preview tab.
6. Flips `isPublished` to true. The page goes live at `/page/ramadan-2026`.
7. Six weeks later, flips `isPublished` back to false. The page becomes unreachable to the public while the row remains in the database for next year.

### 9.3 Branded Invoice and Email Audit

A new tenant wants to verify that their invoices and emails actually render in their brand colors before going live with customers. The QA workflow:

1. The tenant creates a test customer and a test job card.
2. The system generates a draft invoice. The tenant opens the PDF: logo present, company name in primary color, QR code present.
3. The tenant marks the test job card complete. The platform sends a "Job complete" email to the test customer (an email address the tenant controls).
4. The tenant inspects the received email: header banner in `primaryColor`, logo present, footer correct.
5. The tenant fixes any branding issues (missing logo, wrong color hex) by returning to the Branding Editor.
6. The tenant repeats until the artifact matches their brand standards.

### 9.4 Toggling a Feature Mid-Subscription

A tenant on a starter plan upgrades to enable the AI Chatbot mid-month. The consultant:

1. Updates the tenant's subscription plan in the billing system.
2. POSTs to `/api/features` with `{ featureKey: "aiChatbot", enabled: true }`.
3. The next time the tenant's staff loads the navigation, the AI Chatbot entry appears in the sidebar.
4. Customer-facing portal users see the chatbot bubble in the lower-right corner.
5. No deployment, no restart, no migration.

### 9.5 Multi-Tenant Data Isolation Diagram

```
                Tenant A: alpha.com              Tenant B: beta.com
                       |                                  |
                       v                                  v
              Server hostname middleware                 (same)
                       |                                  |
       req.tenantId = "alpha-uuid"      req.tenantId = "beta-uuid"
                       |                                  |
                       v                                  v
        +-------------------------+    +-------------------------+
        | Database queries auto-  |    | Database queries auto-  |
        | scoped by tenantId      |    | scoped by tenantId      |
        +-------------------------+    +-------------------------+
                       |                                  |
                       v                                  v
        +-------------------------+    +-------------------------+
        | loadTenantTheme(A)      |    | loadTenantTheme(B)      |
        | sets alpha branding     |    | sets beta branding      |
        +-------------------------+    +-------------------------+
                       |                                  |
                       v                                  v
              User sees Alpha UI            User sees Beta UI
```

## 10. Cross-References and Sources

### Cross-References

- For deployment of custom domains (DNS A and TXT records on Replit) see `23_operations_runbooks.md` (Deployment Guide section).
- For the customer-facing portals that white-labeling theme — `/portal/dashboard`, `/client`, `/customer-app`, `/track/:token` — see `21_customer_experience_features.md`.
- For ZATCA-compliant invoice rendering specifics (TLV QR code, VAT 15%) see `09_saudi_localization_and_compliance.md`.
- For the per-screen documentation of the Custom Reports screen and Branding Editor screen, see `04_UI_Screens/` and the Page Reference.
- For the parent reporting subsystem (which shares the v1.0 planning milestone) see `18_reporting_and_bi.md`.

### Additional content - 2026-06-23

The watcher routed 1 source file(s) into this topic on 2026-06-23 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/feature_pack_15_brand_expansion_layer_franchise_branding_and_white_labeling_v2.md` - **# ✅ Module 1: Franchise Management System**. **Feature Pack 15 – Brand Expansion Layer: Franchise, Branding, and White-Labeling** --- Allows master garages or enterprise operators to manage multiple branches or franchisees with regional control and oversight. - Franchise Dashboard (KPIs per location) - Branch Setup Wizard - Role Delegation & A...

## Sources

- `_ORGANIZED/product_features/reporting_and_whitelabel.md` (Part 2 — White-Label Customization System)
- `_ORGANIZED/user_guides/portal_users_guide.md` (Custom Domains & White-Label section)
- `_ORGANIZED/operations/deployment_guide.md` (Custom Domain Setup section)

### Audiences

- Franchise owners and partners deploying branded SalisAuto instances
- Implementation consultants configuring tenant branding and feature mix
- Frontend engineers extending the theme loader and Branding Editor UI
- DevOps engineers configuring CNAME-based custom domains
- Product managers designing tenant tiers and feature packaging


## Additional content - 2026-09-11

The watcher routed 1 source file into this topic on 2026-09-11. The substantive new material relative to the existing document is summarized below.

### Multi-tenant inventory API data-isolation fix

Source: `_ORGANIZED/overview/title_give_the_inventory_quantity_api_a_proper_multi_tenant_filter_so_each_garag.md`

A critical data-isolation gap was identified in the spare-parts inventory API, highlighting a systemic risk in multi-tenant deployments where API endpoints may inadvertently expose cross-tenant data.

#### Problem Description

The `/api/spare-part-inventories` endpoint had been relaxed to allow queries without a `garage_id` parameter. This accommodation was originally intended for store keepers who had no garage assignment in the system. However, it created an unintended side effect: any store keeper without a `garageId` in their user profile could see aggregate stock levels across ALL garages in the system -- a direct violation of multi-tenant data isolation.

#### Root Cause Analysis

The issue traces to two components:

1. **Seed data gap:** The `storekeeper@salisauto.com` seed user was created without a valid `garageId`, meaning development and testing environments could not catch the scoping failure during normal QA flows.
2. **Endpoint logic gap:** The GET handler at `server/routes.ts` (around line 1868) fell through to an unscoped query when no `garage_id` query parameter was provided, rather than defaulting to the authenticated user's assigned garage from the session.

#### Required Remediation

| Component | File | Change Required |
|-----------|------|----------------|
| Seed data | `server/seedUsers.ts` or `server/seed-comprehensive.ts` | Assign valid `garageId` to `storekeeper@salisauto.com` |
| API route | `server/routes.ts` (line ~1868) | Use session `garageId` as default when no `garage_id` query param |
| Storage layer | `server/storage.ts` (line ~2425) | `getSparePartInventories` must enforce garage scoping |
| Regression test | Existing dependent pages | Verify normal operation after fix |

#### Implications for Multi-Tenant Architecture

This issue reinforces several multi-tenancy design principles that apply across the entire SalisAuto API surface:

- **Default-deny scoping:** Every data-access endpoint must enforce tenant/garage scoping by default. The absence of a filter parameter should trigger session-based scoping, not unscoped access.
- **Seed data completeness:** All seed users must have complete tenant assignments to ensure development environments accurately reflect production multi-tenant behavior.
- **API audit pattern:** Similar relaxed-filter patterns should be audited across other inventory, job card, and financial endpoints to prevent analogous cross-tenant data leaks.
- **Session-first architecture:** The authenticated session's `garageId` should be the primary scoping mechanism, with explicit query parameters serving as overrides only for users with cross-garage privileges (e.g., franchise administrators).

This fix is a targeted remediation, but the underlying pattern -- ensuring every endpoint respects tenant boundaries by default -- is a foundational requirement for the white-label and franchise deployment models documented earlier in this topic.
