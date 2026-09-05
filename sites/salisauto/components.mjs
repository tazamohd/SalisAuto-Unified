// Shared markup pieces for the SALIS AUTO site: the bilingual span pair, double bezels,
// the accessible tab set, and the small repeating lists. No page content lives here.

/** Both languages, always. The stylesheet shows one and hides the other. */
export const t = (en, ar) => `<span lang="en">${en}</span><span lang="ar">${ar}</span>`;

/** A status chip. kind: live | in | plan | cfg. */
export const st = (kind, en, ar) => `<span class="st ${kind}">${t(en, ar)}</span>`;

/** The double bezel: an outer shell holding a concentric surface. */
export const bez = (inner, cls = '') => `<div class="bezel${cls ? ' ' + cls : ''}">${inner}</div>`;
/** The same shell around a padded content surface. */
export const core = (inner, cls = '') => `<div class="bezel${cls ? ' ' + cls : ''}"><div class="core">${inner}</div></div>`;

let tabSeq = 0;

/**
 * An accessible tab set. items: [{ label: [en, ar], panel: html }].
 * The first panel renders without JavaScript; the rest are hidden only once the script runs,
 * so the page is complete for a reader who never gets the script.
 */
export function tabs(items, label) {
  const id = `tabs-${++tabSeq}`;
  const list = items.map((it, i) =>
    `<button class="tab" role="tab" type="button" id="${id}-t${i}" aria-selected="${i === 0 ? 'true' : 'false'}" aria-controls="${id}-p${i}" tabindex="${i === 0 ? '0' : '-1'}">${t(it.label[0], it.label[1])}</button>`).join('');
  const panels = items.map((it, i) =>
    `<div class="tabpanel" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}" tabindex="0"${i ? ' data-tab-hidden' : ''}>${it.panel}</div>`).join('');
  return `<div class="tabs" data-tabs><div class="tablist" role="tablist" aria-label="${label}">${list}<span class="ind" aria-hidden="true"></span></div>${panels}</div>`;
}

/** A plain list of claims, one dot each. items: [[en, ar]]. */
export const facts = (items) => `<ul class="facts">${items.map(([en, ar]) => `<li>${t(en, ar)}</li>`).join('')}</ul>`;

/** What ships, with the status stated on every line. items: [[kind, sen, sar, en, ar]]. */
export const ships = (items) => `<ul class="ships">${items.map(([k, sen, sar, en, ar]) =>
  `<li>${st(k, sen, sar)}<span>${t(en, ar)}</span></li>`).join('')}</ul>`;

/** Audience columns. items: [[role, roleAr, text, textAr]]. */
export const roles = (items) => `<div class="roles">${items.map(([r, ra, d, da]) =>
  `<div><b>${t(r, ra)}</b><p>${t(d, da)}</p></div>`).join('')}</div>`;

/** Audience columns carrying a status chip. items: [[role, roleAr, kind, sen, sar, text, textAr]]. */
export const rg = (items) => `<div class="rg">${items.map(([r, ra, k, sen, sar, d, da]) =>
  `<div class="rgi"><b>${t(r, ra)}</b>${st(k, sen, sar)}<p>${t(d, da)}</p></div>`).join('')}</div>`;

/** Disclosures. items: [[qEn, qAr, aEn, aAr]]. The first is open. */
export const faq = (items) => `<div class="faq">${items.map(([q, qa, a, aa], i) =>
  `<details class="bezel"${i === 0 ? ' open' : ''}><summary>${t(q, qa)}<i aria-hidden="true"></i></summary><div class="ans"><p>${t(a, aa)}</p></div></details>`).join('')}</div>`;

/** Three bezel links out to the pages a claim continues on. items: [[href, kind, sen, sar, en, ar, den, dar]]. */
export const connect = (items) => `<div class="connect">${items.map(([href, k, sen, sar, en, ar, den, dar]) =>
  `<a class="bezel" href="${href}"><div class="core">${st(k, sen, sar)}<b>${t(en, ar)}</b><p>${t(den, dar)}</p></div></a>`).join('')}</div>`;

/** The roadmap rail: a status on every line and no dates. items: [[href|null, en, ar, kind, sen, sar, den, dar]]. */
export const road = (items) => `<ul class="road">${items.map(([href, en, ar, k, sen, sar, den, dar]) =>
  `<li>${href ? `<a href="${href}">${t(en, ar)}</a>` : `<b>${t(en, ar)}</b>`}${st(k, sen, sar)}<p>${t(den, dar)}</p></li>`).join('')}</ul>`;

/** A deck of tilted cards on the navy band. items: [[kEn, kAr, hEn, hAr, pEn, pAr]]. */
export const deck = (items) => `<div class="deck">${items.map(([k, ka, h, ha, p, pa]) =>
  `<div class="dk bezel"><div class="core"><span class="k">${t(k, ka)}</span><h3>${t(h, ha)}</h3><p>${t(p, pa)}</p></div></div>`).join('')}</div>`;

/** A section heading block. */
export const head2 = (id, eyebrow, eyebrowAr, h, ha, p, pa) =>
  `<div class="sec-head"><div class="eyebrow">${t(eyebrow, eyebrowAr)}</div><h2 id="${id}">${t(h, ha)}</h2>${p ? `<p>${t(p, pa)}</p>` : ''}</div>`;
