/**
 * Minimal PDF writer.
 *
 * Receipts and invoices need a real, printable document. Rather than take a
 * heavyweight rendering dependency for a handful of text-only documents, this
 * emits a valid PDF 1.4 with the standard Helvetica fonts — the one case where
 * hand-writing the format is reasonable, because a text-only page uses a tiny,
 * stable subset of the spec.
 *
 * Anything richer (logos, Arabic shaping, invoice QR images) needs a real
 * engine: Arabic in particular requires font embedding and bidi shaping, which
 * this deliberately does not attempt — see `arabicNote` below.
 */

export interface PdfLine {
  text: string;
  size?: number;
  bold?: boolean;
  /** Extra vertical space before this line, in points. */
  gap?: number;
  align?: "left" | "right";
}

const PAGE_WIDTH = 595; // A4 at 72dpi
const PAGE_HEIGHT = 842;
const MARGIN = 56;

/** PDF text strings escape backslash and both parentheses. */
function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/**
 * WinAnsi covers Latin-1 only. Non-representable characters (Arabic, °, ·)
 * would otherwise emit as garbage, so they are transliterated or dropped —
 * visibly, rather than silently corrupting the document.
 */
function toWinAnsi(s: string): string {
  return s
    .replace(/·/g, "-")
    .replace(/—/g, "-")
    .replace(/–/g, "-")
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function approxWidth(text: string, size: number): number {
  // Helvetica averages ~0.5em per character; good enough for right alignment
  // of short reference lines, which is all this is used for.
  return text.length * size * 0.5;
}

export function renderPdf(title: string, lines: PdfLine[]): Buffer {
  const ops: string[] = ["BT"];
  let y = PAGE_HEIGHT - MARGIN;
  let currentFont = "";

  const emit = (line: PdfLine) => {
    const size = line.size ?? 10;
    const font = line.bold ? "/F2" : "/F1";
    y -= (line.gap ?? 0) + size + 4;
    const text = toWinAnsi(line.text);
    const x =
      line.align === "right" ? PAGE_WIDTH - MARGIN - approxWidth(text, size) : MARGIN;
    if (font + size !== currentFont) {
      ops.push(`${font} ${size} Tf`);
      currentFont = font + size;
    }
    ops.push(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm`);
    ops.push(`(${escapeText(text)}) Tj`);
  };

  emit({ text: title, size: 18, bold: true });
  for (const line of lines) emit(line);
  ops.push("ET");

  const content = ops.join("\n");
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      `/Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefStart = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}

/** Documented limitation, surfaced to callers that ask for an Arabic document. */
export const arabicNote =
  "Arabic text requires an embedded font with bidi shaping; this generator emits Latin-1 only.";
