/* SALIS AUTO 80 mm receipt — rendering and arithmetic.
 *
 * Data comes from <script type="application/json" id="receipt-data"> in receipt.html.
 * All money is computed in integer halalas (1 SAR = 100 halalas):
 *   line net  = qty × unit
 *   subtotal  = Σ line net
 *   taxable   = subtotal − discount
 *   VAT       = round_half_up(taxable × rate)        (once, at document level)
 *   total     = taxable + VAT
 * This is a print layout, NOT an e-invoicing system: it creates no ZATCA QR or XML.
 */
(function (root) {
  function halalas(v) {
    // exact decimal → integer halalas without floating-point error
    var s = String(v).trim(), neg = s.charAt(0) === "-";
    if (neg) s = s.slice(1);
    var parts = s.split("."), whole = parseInt(parts[0] || "0", 10), frac = (parts[1] || "") + "000";
    var h = whole * 100 + parseInt(frac.slice(0, 2), 10) + (parseInt(frac.charAt(2), 10) >= 5 ? 1 : 0);
    return neg ? -h : h;
  }
  function roundHalfUp(n) { return n >= 0 ? Math.floor(n + 0.5) : -Math.floor(-n + 0.5); }
  function sar(h) {
    var neg = h < 0; h = Math.abs(h);
    var w = String(Math.floor(h / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + w + "." + String(h % 100).padStart(2, "0");
  }
  function compute(data) {
    var rows = data.items.map(function (it) {
      var net = halalas(it.unit_price) * parseInt(it.qty, 10);
      return { item: it, net: net };
    });
    var subtotal = rows.reduce(function (a, r) { return a + r.net; }, 0);
    var discount = halalas(data.discount || "0");
    var taxable = subtotal - discount;
    // rate as a decimal string like "0.15" → basis points to keep integer maths
    var bp = Math.round(parseFloat(data.vat_rate) * 10000);
    var vat = roundHalfUp((taxable * bp) / 10000);
    return { rows: rows, subtotal: subtotal, discount: discount, taxable: taxable, vat: vat, total: taxable + vat };
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function render(doc) {
    var data = JSON.parse(doc.getElementById("receipt-data").textContent);
    var t = compute(data);
    var tbody = doc.getElementById("items");
    tbody.innerHTML = t.rows.map(function (r) {
      return '<tr><td class="desc"><div class="en">' + esc(r.item.desc_en) + '</div><div class="ar" dir="rtl" lang="ar">' + esc(r.item.desc_ar) +
        '</div><div class="calc"><bdi>' + esc(r.item.qty) + " × " + esc(r.item.unit_price) + '</bdi></div></td><td class="num"><bdi>' + sar(r.net) + "</bdi></td></tr>";
    }).join("");
    var set = function (id, v) { var el = doc.getElementById(id); if (el) el.textContent = v; };
    set("subtotal", sar(t.subtotal)); set("discount", t.discount ? "-" + sar(t.discount) : "0.00");
    set("taxable", sar(t.taxable)); set("vat", sar(t.vat)); set("total", sar(t.total));
    var fields = doc.querySelectorAll("[data-field]");
    for (var i = 0; i < fields.length; i++) {
      var k = fields[i].getAttribute("data-field");
      if (k in data) fields[i].textContent = data[k];
    }
    doc.documentElement.style.setProperty("--print-width", (data.print_width_mm || 72) + "mm");
    return t;
  }
  var api = { halalas: halalas, sar: sar, compute: compute, render: render };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SalisReceipt = api;
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", function () { render(document); });
})(this);
