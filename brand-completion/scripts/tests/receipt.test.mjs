// Receipt arithmetic test: receipt.js (the code that runs in the browser) against the Python
// reference (lib.brand.totals) for every generated variant, plus rounding edge cases.
//   node scripts/tests/receipt.test.mjs
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import assert from "assert/strict";
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const R = require(path.join(ROOT, "editable/receipt/receipt.js"));
const ref = JSON.parse(fs.readFileSync(path.join(ROOT, "qa/receipt-reference-totals.json"), "utf8"));
let n = 0;
for (const [name, exp] of Object.entries(ref)) {
  const html = fs.readFileSync(path.join(ROOT, `editable/receipt/receipt-80mm_${name}.html`), "utf8");
  const data = JSON.parse(html.match(/<script type="application\/json" id="receipt-data">([\s\S]*?)<\/script>/)[1]);
  const t = R.compute(data);
  for (const [k, kk] of [["subtotal", "subtotal"], ["discount", "doc_discount"], ["taxable", "taxable"], ["vat", "vat"], ["total", "total"]]) {
    assert.equal(t[k], exp[kk], `${name}: ${k} ${t[k]} != ${exp[kk]}`); n++;
  }
}
// edge cases
assert.equal(R.halalas("38.75"), 3875); assert.equal(R.halalas("0.1"), 10); assert.equal(R.halalas("1.005"), 101); n += 3;
assert.equal(R.sar(123456789), "1,234,567.89"); assert.equal(R.sar(-150), "-1.50"); n += 2;
// VAT rounding half-up once at document level: 0.10 + 0.10 + 0.13 = 0.33 → VAT 4.95 halalas → 5
const t = R.compute({ items: [{ qty: 1, unit_price: "0.10" }, { qty: 1, unit_price: "0.10" }, { qty: 1, unit_price: "0.13" }], discount: "0", vat_rate: "0.15" });
assert.equal(t.vat, 5); assert.equal(t.total, 38); n += 2;
// 0.1 + 0.2 must not drift (floating point)
assert.equal(R.compute({ items: [{ qty: 1, unit_price: "0.1" }, { qty: 1, unit_price: "0.2" }], discount: "0", vat_rate: "0" }).total, 30); n++;
console.log(`receipt.test: ${n} assertions passed`);
