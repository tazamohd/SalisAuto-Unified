/**
 * Money and ZATCA helpers.
 *
 * handoff/README.md §7: line items store net; the invoice computes VAT and
 * gross. All amounts are integer halalas — never floats, so totals cannot drift
 * by a halala over a long line-item list.
 */
import { createHash } from "node:crypto";

export const VAT_RATE_BP = 1500; // 15% in basis points

export interface Lineish {
  qty: number;
  unitNet: bigint | number;
}

export function lineNet(line: Lineish): bigint {
  return BigInt(line.qty) * BigInt(line.unitNet);
}

export function totals(lines: Lineish[]): { net: bigint; vat: bigint; gross: bigint } {
  const net = lines.reduce((sum, l) => sum + lineNet(l), 0n);
  // Round half-up on the invoice total, not per line — matches ZATCA guidance
  // and avoids the cent-drift you get from rounding every line.
  const vat = (net * BigInt(VAT_RATE_BP) + 5000n) / 10000n;
  return { net, vat, gross: net + vat };
}

/* ------------------------------------------------------------------ *
 * ZATCA phase-2 QR (TLV, base64)
 * ------------------------------------------------------------------ */

function tlv(tag: number, value: string): Buffer {
  const bytes = Buffer.from(value, "utf8");
  return Buffer.concat([Buffer.from([tag, bytes.length]), bytes]);
}

/**
 * Builds the five mandatory TLV tags for the invoice QR: seller name, seller
 * VAT number, timestamp, invoice total (incl. VAT) and VAT total.
 *
 * Note this is the QR payload only. Full phase-2 clearance additionally
 * requires the signed XML invoice and a cryptographic stamp from ZATCA's
 * onboarding flow, which needs real credentials — see README §10.
 */
export function zatcaQr(input: {
  sellerName: string;
  sellerVat: string;
  issuedAt: Date;
  grossHalalas: bigint;
  vatHalalas: bigint;
}): string {
  const sar = (h: bigint) => (Number(h) / 100).toFixed(2);
  return Buffer.concat([
    tlv(1, input.sellerName),
    tlv(2, input.sellerVat),
    tlv(3, input.issuedAt.toISOString()),
    tlv(4, sar(input.grossHalalas)),
    tlv(5, sar(input.vatHalalas)),
  ]).toString("base64");
}

/**
 * Invoice hash chain: each cleared invoice carries the hash of the previous
 * one, so a deletion or reorder is detectable.
 */
export function invoiceHash(input: {
  previousHash: string | null;
  reference: string;
  issuedAt: Date;
  grossHalalas: bigint;
}): string {
  return createHash("sha256")
    .update(
      [
        input.previousHash ?? "0".repeat(64),
        input.reference,
        input.issuedAt.toISOString(),
        input.grossHalalas.toString(),
      ].join("|")
    )
    .digest("hex");
}

/** JSON cannot carry BigInt; serialise money as a string at the boundary. */
export function serialiseMoney<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v))
  ) as T;
}
