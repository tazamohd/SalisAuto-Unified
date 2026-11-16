/**
 * Translation and locale formatting.
 *
 * The design ships ~2,100 Arabic keys in `AR` (handoff/I18N.md). Keys are the
 * English source strings, so `t()` falls back to the key itself in English —
 * exactly how every `.dc.html` screen behaves.
 */
import { AR_SOURCE } from "./data/gms.js";
import type { Lang } from "./types.js";

/**
 * The design's `AR` literal repeats 107 keys; JS last-wins means the earlier
 * entry is dead. For 23 of them the two spellings differ, and three of those
 * kept the wrong sense. Corrected here rather than in the generated file so the
 * port stays a faithful copy and the change is reviewable.
 *
 * Run `node tools/port-gms-data.mjs` to re-print the full conflict list.
 */
export const AR_OVERRIDES: Record<string, string> = {
  // Estimate/approval CTA. "انخفاض" is *a decrease* (the financial sense);
  // the button means reject.
  Decline: "رفض",
  // Automation-rule trigger clause ("When <event>"), not "the time".
  When: "عندما",
  // Used as a range boundary (start/end), not the verb "to end".
  End: "النهاية",
};

export const AR: Record<string, string> = { ...AR_SOURCE, ...AR_OVERRIDES };

/**
 * Known-ambiguous keys: the flat dictionary maps one English string to one
 * Arabic string, but these carry two distinct senses in the UI and need
 * context-qualified keys (e.g. `Condition.part` vs `Condition.rule`) before
 * they can be correct everywhere.
 */
export const AR_AMBIGUOUS = ["Condition", "Available", "Ordered", "Received", "Agent"];

export type Translator = (s: string) => string;

export function translator(lang: Lang): Translator {
  if (lang !== "ar") return (s) => s;
  return (s) => AR[s] ?? s;
}

export function dirFor(lang: Lang): "rtl" | "ltr" {
  return lang === "ar" ? "rtl" : "ltr";
}

/** Keys used by a screen that have no Arabic entry — the I18N.md audit, as a function. */
export function missingKeys(keys: string[]): string[] {
  return keys.filter((k) => !(k in AR));
}

/**
 * Currency. handoff/README.md §7: SAR everywhere, comma thousands, 2 decimals.
 * Amounts are stored as integer halalas in the DB and formatted at the boundary.
 */
export function formatSar(halalas: number, opts: { decimals?: boolean } = {}): string {
  const decimals = opts.decimals ?? true;
  const value = halalas / 100;
  return (
    "SAR " +
    value.toLocaleString("en-US", {
      minimumFractionDigits: decimals ? 2 : 0,
      maximumFractionDigits: decimals ? 2 : 0,
    })
  );
}

export function sarToHalalas(sar: number): number {
  return Math.round(sar * 100);
}

/** 15% Saudi VAT. Line items store net; totals compute vat + gross. */
export const VAT_RATE = 0.15;

export function vatOf(netHalalas: number): number {
  return Math.round(netHalalas * VAT_RATE);
}

export function grossOf(netHalalas: number): number {
  return netHalalas + vatOf(netHalalas);
}

/** `+966` display formatting; the DB stores digits with no spaces. */
export function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const local = digits.startsWith("966") ? digits.slice(3) : digits.replace(/^0/, "");
  if (local.length !== 9) return raw;
  return `+966 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("966")) return "+" + digits;
  return "+966" + digits.replace(/^0/, "");
}

/**
 * Dates render Gregorian by default; users with `hijri: true` get both
 * (handoff/README.md §7).
 */
export function formatDate(iso: string | Date, lang: Lang, hijri = false): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return String(iso);
  const locale = lang === "ar" ? "ar-SA" : "en-GB";
  const greg = d.toLocaleDateString(locale === "ar-SA" ? "ar-SA-u-ca-gregory" : locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  if (!hijri) return greg;
  const h = d.toLocaleDateString(`${lang === "ar" ? "ar-SA" : "en-US"}-u-ca-islamic`, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return `${greg} · ${h}`;
}

/**
 * handoff/README.md §11 and the chat transcripts' recurring bidi bug: Latin
 * identifiers inside Arabic text (part numbers, plates, invoice IDs) must be
 * pinned LTR or the digits and separators reorder.
 */
export function ltrPin(value: string): { dir: "ltr"; style: { unicodeBidi: "isolate" } } {
  void value;
  return { dir: "ltr", style: { unicodeBidi: "isolate" } };
}
