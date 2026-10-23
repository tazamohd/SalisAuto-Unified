// SALIS AUTO site generator. `node build.mjs` writes every page.
// The copy lives in page-home.mjs, page-product.mjs and page-info.mjs; the shared pieces are in
// components.mjs, blocks.mjs and mocks.mjs; the addresses and the page list are in config.mjs.
// This file is the chrome: head, header, footer, and the write steps. Pages differ only in <main>.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, APP, DEMO, SIGNIN, FAMILY, MAIL, PAGES,
  PRODUCT_KEYS, START_KEYS, COMPANY_KEYS, PRODUCT_MENU, START_MENU, COMPANY_MENU } from './config.mjs';
import { t } from './components.mjs';
import { traceSymbol } from './blocks.mjs';
import { home } from './page-home.mjs';
import { lifecycle, features, zatca, parts, fleet, customer, portals, security } from './page-product.mjs';
import { pricing, about, contact, founding, notFound } from './page-info.mjs';
import { rolesPage, onboarding, support, roadmap, faqPage, partners, press } from './page-more.mjs';
import { store } from './page-store.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));

/** Relative prefix back to the site root for a page path such as resources/media/x.html. */
const baseOf = (path) => '../'.repeat((path.match(/\//g) || []).length);
let B = '';

const logo = () => `<img class="full" src="${B}assets/logo-full-colour.svg" alt="" width="500" height="500"><img class="rev" src="${B}assets/logo-reversed-white.svg" alt="" width="500" height="500"><span dir="ltr" translate="no">SALIS AUTO</span>`;

/** One top-level nav item that opens a menu. The label itself points at the menu's first entry. */
function dropdown(page, en, ar, menu, keys) {
  const on = (k) => (page.key === k ? ' aria-current="page"' : '');
  return `<li class="has-menu">
          <a href="${B}${menu[0][0]}"${keys.includes(page.key) ? ' aria-current="true"' : ''}>${t(en, ar)}</a>
          <ul class="menu">
            ${menu.map(([h, k, len, lar, sen, sar]) => `<li><a href="${B}${h}"${on(k)}><b>${t(len, lar)}</b><span>${t(sen, sar)}</span></a></li>`).join('\n            ')}
          </ul>
        </li>`;
}

function header(page) {
  B = baseOf(page.path);
  const on = (k) => (page.key === k ? ' aria-current="page"' : '');
  return `
<a class="skip" href="#main">${t('Skip to content', 'انتقل إلى المحتوى')}</a>
<header id="site-header">
  <div class="wrap">
    <a class="logo" href="${B}index.html" aria-label="SALIS AUTO home">${logo()}</a>
    <nav aria-label="Main">
      <ul>
        ${dropdown(page, 'Product', 'المنتج', PRODUCT_MENU, PRODUCT_KEYS)}
        <li><a href="${B}pricing.html"${on('pricing')}>${t('Pricing', 'الأسعار')}</a></li>
        <li><a href="${B}store.html"${on('store')}>${t('Store', 'المتجر')}</a></li>
        ${dropdown(page, 'Getting started', 'البدء', START_MENU, START_KEYS)}
        ${dropdown(page, 'Company', 'الشركة', COMPANY_MENU, COMPANY_KEYS)}
      </ul>
    </nav>
    <div class="hdr-actions">
      <button class="lang" type="button" id="langToggle" aria-label="Switch language"><span lang="en">العربية</span><span lang="ar" dir="ltr">English</span></button>
      <a class="signin" href="${SIGNIN}">${t('Sign in', 'تسجيل الدخول')}</a>
      <a class="btn small" href="${DEMO}">${t('Book a demo', 'احجز عرضاً')}</a>
      <button class="burger" type="button" id="menuToggle" aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu"><span></span><span></span><span></span></button>
    </div>
  </div>
  <div id="mobile-menu" class="mobile" hidden>
    <span class="grp">${t('Product', 'المنتج')}</span>
    ${PRODUCT_MENU.map(([h, , en, ar]) => `<a href="${B}${h}">${t(en, ar)}</a>`).join('\n    ')}
    <a href="${B}pricing.html">${t('Pricing', 'الأسعار')}</a>
    <a href="${B}store.html">${t('Store', 'المتجر')}</a>
    <span class="grp">${t('Getting started', 'البدء')}</span>
    ${START_MENU.map(([h, , en, ar]) => `<a href="${B}${h}">${t(en, ar)}</a>`).join('\n    ')}
    <span class="grp">${t('Company', 'الشركة')}</span>
    ${COMPANY_MENU.map(([h, , en, ar]) => `<a href="${B}${h}">${t(en, ar)}</a>`).join('\n    ')}
    <a href="${SIGNIN}">${t('Sign in', 'تسجيل الدخول')}</a>
    <a href="${DEMO}">${t('Book a demo', 'احجز عرضاً')}</a>
  </div>
</header>`;
}

function footer(page) {
  B = baseOf(page.path);
  return `
<footer>
  <div class="wrap">
    <div>
      <a class="logo" href="${B}index.html">${logo()}</a>
      <p class="tag">${t('Workshop management, Saudi standard. SALIS Garage, one of four SALISCO product lines. Riyadh.', 'إدارة ورش السيارات بمعيار سعودي. SALIS Garage، واحد من أربعة خطوط منتجات ساليسكو. الرياض.')}</p>
      <p class="fine">${t('Pre-launch. The product is built and tested, and not yet in production with customers.', 'قبل الإطلاق. المنتج مبني ومُختبَر، ولم يُشغَّل بعد لدى العملاء.')} <a href="${B}roadmap.html">${t('Where it stands', 'أين يقف')}</a></p>
      <p class="fine"><a href="${APP}/privacy-policy">${t('Privacy', 'الخصوصية')}</a> · <a href="${APP}/terms-conditions">${t('Terms', 'الشروط')}</a> · <a href="${APP}/cookie-policy">${t('Cookies', 'ملفات الارتباط')}</a></p>
    </div>
    <div>
      <span class="k">${t('Product', 'المنتج')}</span>
      <ul>
        ${PRODUCT_MENU.map(([h, , en, ar]) => `<li><a href="${B}${h}">${t(en, ar)}</a></li>`).join('\n        ')}
        <li><a href="${B}pricing.html">${t('Pricing', 'الأسعار')}</a></li>
        <li><a href="${B}store.html">${t('Store', 'المتجر')}</a></li>
      </ul>
    </div>
    <div>
      <span class="k">${t('Getting started', 'البدء')}</span>
      <ul>
        ${START_MENU.map(([h, , en, ar]) => `<li><a href="${B}${h}">${t(en, ar)}</a></li>`).join('\n        ')}
      </ul>
      <span class="k" style="margin-top:24px">${t('Company', 'الشركة')}</span>
      <ul>
        ${COMPANY_MENU.map(([h, , en, ar]) => `<li><a href="${B}${h}">${t(en, ar)}</a></li>`).join('\n        ')}
      </ul>
    </div>
    <div>
      <span class="k">${t('The SALIS family', 'عائلة SALIS')}</span>
      <ul>
        <li><a href="${FAMILY}/products/garage.html" dir="ltr">SALIS Garage</a> <em>${t('this product', 'هذا المنتج')}</em></li>
        <li><a href="${FAMILY}/products/spare-parts.html" dir="ltr">SALIS Spare Parts</a> <em>${t('inside', 'داخله')}</em></li>
        <li><a href="${FAMILY}/products/fleet.html" dir="ltr">SALIS Fleet</a> <em>${t('inside', 'داخله')}</em></li>
        <li><a href="${FAMILY}/products/insurance.html" dir="ltr">SALIS Insurance</a> <em>${t('planned', 'مخطط')}</em></li>
        <li><a href="${FAMILY}" dir="ltr">salisco.com</a></li>
      </ul>
      <span class="k" style="margin-top:24px">${t('Contact', 'تواصل')}</span>
      <ul>
        <li><a href="mailto:${MAIL}" dir="ltr">${MAIL}</a></li>
        <li><a href="${DEMO}">${t('Book a demo', 'احجز عرضاً')}</a></li>
        <li><a href="${SIGNIN}">${t('Sign in', 'تسجيل الدخول')}</a></li>
        <li><a href="https://www.linkedin.com/company/salisauto" dir="ltr">linkedin.com/company/salisauto</a></li>
        <li><a href="https://x.com/SalisAuto" dir="ltr">@SalisAuto</a> · <a href="https://www.instagram.com/salisauto" dir="ltr">@salisauto</a></li>
        <li><a href="https://www.youtube.com/@salisauto" dir="ltr">youtube.com/@salisauto</a></li>
      </ul>
    </div>
  </div>
</footer>`;
}

function head(page) {
  B = baseOf(page.path);
  const url = SITE + '/' + (page.path === 'index.html' ? '' : page.path);
  const jsonld = page.key === 'home' ? `
<script type="application/ld+json">
[{"@context":"https://schema.org","@type":"Organization","name":"SALIS AUTO","url":"${SITE}","email":"${MAIL}","logo":"${SITE}/assets/logo-full-colour.svg",
  "address":{"@type":"PostalAddress","addressLocality":"Riyadh","addressCountry":"SA"},"parentOrganization":{"@type":"Organization","name":"SALISCO","url":"${FAMILY}"},
  "sameAs":["https://www.linkedin.com/company/salisauto","https://x.com/SalisAuto","https://www.instagram.com/salisauto","https://www.youtube.com/@salisauto"]},
 {"@context":"https://schema.org","@type":"SoftwareApplication","name":"SALIS AUTO","applicationCategory":"BusinessApplication","operatingSystem":"Web","url":"${APP}",
  "inLanguage":["ar","en"],"description":"Workshop management platform for Saudi automotive workshops: ZATCA e-invoicing, Arabic and English, one audit trail. Pre-launch.",
  "offers":[{"@type":"Offer","name":"Starter","price":"999","priceCurrency":"SAR","billingIncrement":"P1M"},{"@type":"Offer","name":"Professional","price":"2499","priceCurrency":"SAR","billingIncrement":"P1M"}]}]
</script>` : '';
  return `<!doctype html>
<html lang="en" dir="ltr" data-title-en="${attr(page.title[0])}" data-title-ar="${attr(page.title[1])}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${page.title[0]}</title>
<meta name="description" content="${page.desc[0]}">
<meta name="description" lang="ar" content="${page.desc[1]}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${url}?lang=en">
<link rel="alternate" hreflang="ar" href="${url}?lang=ar">
<link rel="alternate" hreflang="x-default" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="SALIS AUTO">
<meta property="og:title" content="${page.title[0]}">
<meta property="og:description" content="${page.desc[0]}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="en_SA">
<meta property="og:locale:alternate" content="ar_SA">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@SalisAuto">
<meta name="theme-color" content="#0B1F3B">
<link rel="icon" href="${B}assets/logo-reversed-white.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${B}assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=Inter:wght@400;500;600&family=Poppins:wght@500;600&family=JetBrains+Mono:wght@400;500&family=Noto+Sans+Arabic:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="${B}assets/site.css">
<script>document.documentElement.className+=' js';</script>${jsonld}
</head>`;
}

const BODIES = {
  home, lifecycle, features, zatca, parts, fleet, customer, portals, security, roles: rolesPage,
  onboarding, support, roadmap, faq: faqPage, partners, press, pricing, about, contact, founding, store,
};

/* ---------------------------------------------------------------- write */
/** Wrap a page body in the shared chrome. `page` needs path, key, title, desc. */
/* Page-specific values ride on <html data-*> so the one inline bootstrap
 * script is byte-identical on every page and a single CSP sha256 covers it. */
const attr = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function renderPage(page, body, { scenes = true } = {}) {
  const b = baseOf(page.path);
  return head(page) + '\n<body>' + traceSymbol + header(page) + `\n<main id="main">${body}\n</main>` + footer(page) +
    `\n<script src="${b}assets/site.js"></script>\n` + (scenes ? `<script src="${b}assets/scenes.js" defer></script>\n` : '') + `</body>\n</html>\n`;
}

export function writePages() {
  for (const page of PAGES) {
    const html = renderPage(page, BODIES[page.key]);
    const out = join(ROOT, page.path);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, html);
    console.log('wrote', page.path, html.length);
  }
}

export function writeNotFound() {
  const page = { path: '404.html', key: '404', title: ['Page not found', 'الصفحة غير موجودة'], desc: ['That page is not here.', 'هذه الصفحة ليست هنا.'] };
  writeFileSync(join(ROOT, '404.html'), renderPage(page, notFound(), { scenes: false }));
  console.log('wrote 404.html');
}

export function writeSitemap(extraPaths = []) {
  const today = '2026-09-05';
  const paths = [...PAGES.map((p) => p.path), ...extraPaths];
  writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${paths.map((p) => { const u = SITE + '/' + (p === 'index.html' ? '' : p); return `  <url><loc>${u}</loc><lastmod>${today}</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="${u}?lang=en"/>
    <xhtml:link rel="alternate" hreflang="ar" href="${u}?lang=ar"/>
  </url>`; }).join('\n')}
</urlset>
`);
  writeFileSync(join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log('sitemap, robots written', paths.length, 'urls');
}

export { PAGES, SITE, APP, DEMO, SIGNIN, t, ROOT };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writePages();
  writeNotFound();
  writeSitemap();
}
