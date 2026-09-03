/**
 * InvoiceCreate — GENERATED from project/InvoiceCreate.dc.html by tools/dc2tsx.mjs.
 *
 * Do not edit. Change the design file and re-run `npm run screens:generate`.
 */
/* eslint-disable */
// @ts-nocheck — the logic block is carried across from the prototype's
// untyped JS (implicit any params, loosely-shaped state). ts-nocheck silences
// those *semantic* errors while still reporting *syntax* errors, which is what
// catches transpiler bugs. Hand-written app code under src/app is fully typed.
import React from "react";
import { DCLogic, Icon, css, cx, list, mergeStyle, pseudo, vals } from "@/dc/runtime";
import { withScreenRuntime, type ScreenRuntime } from "@/dc/withScreenRuntime";


type Props = { theme?: any; lang?: any; [key: string]: any } & ScreenRuntime;

class InvoiceCreate extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;"+(active?"background:var(--salis-gradient);color:#fff":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Invoices"))};});
    const lineItems=[
      {desc:t("Brake Pads (Front)")+" — "+t("Repair"),qty:"1",unit:"SAR 310",total:"SAR 310"},
      {desc:t("Oil Filter (Toyota)")+" — "+t("Maintenance"),qty:"2",unit:"SAR 45",total:"SAR 90"},
      {desc:t("Air Filter (Universal)"),qty:"1",unit:"SAR 95",total:"SAR 95"},
      {desc:t("Diagnostics")+" — 1.5h",qty:"1",unit:"SAR 225",total:"SAR 225"},
      {desc:t("Brake Repair")+" — 2h "+t("Labor"),qty:"1",unit:"SAR 360",total:"SAR 360"},
      {desc:t("Multi-Point Inspection"),qty:"1",unit:"SAR 170",total:"SAR 170"},
      {desc:t("Maintenance")+" — "+t("Oil Change"),qty:"1",unit:"SAR 590",total:"SAR 590"}
    ];
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,lineItems,
      t:{admin:t("ADMIN"),logout:t("Logout"),backToInvoices:t("Back to Job Cards"),createInvoice:t("Create Invoice"),zatcaReady:t("E-Invoice Ready"),
        billTo:t("Bill To"),customer:t("Customer"),vatReg:t("VAT Registration"),issueDate:t("Issue Date"),paymentTerms:t("Payment Terms"),net30:t("Net 30"),
        lineItems:t("Line Items"),addLine:t("Add Line Item"),description:t("Description"),qty:t("Quantity"),unitPrice:t("Unit Price"),total:t("Total"),
        notes:t("Notes"),notesPlaceholder:rtl?"ملاحظات إضافية...":"Additional notes...",
        invoiceSummary:rtl?"ملخص الفاتورة":"Invoice Summary",subtotal:t("Subtotal"),vat:t("VAT (15%)"),
        saveDraft:t("Save Draft"),sendInvoice:t("Send Invoice"),
        zatca:t("ZATCA Compliance"),seller:t("Seller"),taxInvoice:t("Tax Invoice")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Invoice-Create" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  Khalid Al-Amri
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "rgba(10,94,215,.12)", color: "var(--salis-blue)" }}>
                    {V.t?.admin}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                    PRO
                  </span>
                </div>
              </div>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", overflowY: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {list(V.navGroups).map((g: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div>
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                      <span>
                        {g?.label}
                      </span>
                      <span style={{ flex: "1" }} />
                      <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                    </button>
                    {g?.open ? (
                      <>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "2px" }}>
                          {list(g?.items).map((it: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <a href={it?.href} style={css(it?.style)}>
                                <Icon name={it?.icon} size="14" />
                                <span>
                                  {it?.label}
                                </span>
                              </a>
                            </React.Fragment>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </nav>
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="16" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div>
                <a href={"/invoices"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.backToInvoices}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="FilePlus" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.createInvoice}
                    </h1>
                    <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      <span dir="ltr">
                        INV-2026-0143
                      </span>
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "6px 12px", borderRadius: "8px", background: "rgba(10,94,215,.08)", border: "1px solid rgba(10,94,215,.2)" }}>
                  <Icon name="ShieldCheck" size="14" style={{ color: "var(--salis-blue)" }} />
                  <span style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                    {V.t?.zatcaReady}
                  </span>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="User" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.billTo}
                      </h3>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.customer}
                        </label>
                        <div style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", display: "flex", alignItems: "center", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                          Ahmed Al-Rashid
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.vatReg}
                        </label>
                        <div dir="ltr" style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", display: "flex", alignItems: "center", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-body)" }}>
                          <span dir="ltr">
                            310456789012345
                          </span>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.issueDate}
                        </label>
                        <div style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", display: "flex", alignItems: "center", fontSize: "13px", color: "var(--text-body)" }}>
                          Jul 22, 2026
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.paymentTerms}
                        </label>
                        <div style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
                          <span>
                            {V.t?.net30}
                          </span>
                          <Icon name="ChevronDown" size="14" style={{ color: "var(--text-muted)" }} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
                    <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <Icon name="List" size="16" style={{ color: "var(--salis-blue)" }} />
                        <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {V.t?.lineItems}
                        </h3>
                      </div>
                      <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ height: "30px", padding: "0 12px", borderRadius: "6px", border: "1px solid var(--salis-blue)", background: "none", color: "var(--salis-blue)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                        <Icon name="Plus" size="12" />
                        {V.t?.addLine}
                      </button>
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          <th style={{ padding: "10px 20px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                            {V.t?.description}
                          </th>
                          <th style={{ padding: "10px 12px", textAlign: "center", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", width: "70px" }}>
                            {V.t?.qty}
                          </th>
                          <th style={{ padding: "10px 12px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", width: "100px" }}>
                            {V.t?.unitPrice}
                          </th>
                          <th style={{ padding: "10px 20px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", width: "100px" }}>
                            {V.t?.total}
                          </th>
                          <th style={{ width: "40px", borderBottom: "1px solid var(--border-default)" }} />
                        </tr>
                      </thead>
                      <tbody>
                        {list(V.lineItems).map((li: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <tr style={{ borderBottom: "1px solid var(--border-default)" }}>
                              <td style={{ padding: "10px 20px", fontSize: "13px", color: "var(--text-body)" }}>
                                {li?.desc}
                              </td>
                              <td style={{ padding: "10px 12px", textAlign: "center", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-body)" }}>
                                {li?.qty}
                              </td>
                              <td dir="ltr" style={{ padding: "10px 12px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-body)" }}>
                                {li?.unit}
                              </td>
                              <td dir="ltr" style={{ padding: "10px 20px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                                {li?.total}
                              </td>
                              <td style={{ padding: "10px 8px", textAlign: "center" }}>
                                <button className={cx(undefined, pseudo("hover", "color:var(--salis-orange)"))} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", padding: "0" }}>
                                  <Icon name="Trash2" size="14" />
                                </button>
                              </td>
                            </tr>
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.notes}
                    </label>
                    <textarea rows="2" placeholder={V.t?.notesPlaceholder} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ width: "100%", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "10px 12px", fontFamily: "var(--font-ui)", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", resize: "none" }} />
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "10px", position: "sticky", top: "24px" }}>
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.invoiceSummary}
                    </h3>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--text-body)" }}>
                      <span>
                        {V.t?.subtotal}
                      </span>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                        SAR 1,840.00
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--text-body)" }}>
                      <span>
                        {V.t?.vat}
                      </span>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                        SAR 276.00
                      </span>
                    </div>
                    <div style={{ height: "1px", background: "var(--border-default)" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "20px", fontWeight: "800", color: "var(--text-heading)" }}>
                      <span>
                        {V.t?.total}
                      </span>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                        SAR 2,116.00
                      </span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                      <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ width: "100%", height: "44px", border: "1.5px solid var(--border-strong)", borderRadius: "8px", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        <Icon name="Save" size="14" />
                        {V.t?.saveDraft}
                      </button>
                      <button style={{ width: "100%", height: "44px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        <Icon name="Send" size="14" />
                        {V.t?.sendInvoice}
                      </button>
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                        <Icon name="ShieldCheck" size="16" />
                      </span>
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.zatca}
                      </h3>
                    </div>
                    <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
                      <div style={{ width: "80px", height: "80px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <svg viewBox="0 0 40 40" style={{ width: "56px", height: "56px" }}>
                          <rect x="2" y="2" width="10" height="10" rx="1" fill="var(--text-heading)" />
                          <rect x="14" y="2" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="20" y="2" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="28" y="2" width="10" height="10" rx="1" fill="var(--text-heading)" />
                          <rect x="2" y="14" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="8" y="14" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="20" y="14" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="28" y="14" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="2" y="20" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="14" y="20" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="20" y="20" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="34" y="20" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="2" y="28" width="10" height="10" rx="1" fill="var(--text-heading)" />
                          <rect x="14" y="28" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="28" y="28" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                          <rect x="34" y="34" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                        </svg>
                      </div>
                      <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                          <span style={{ color: "var(--text-muted)" }}>
                            {V.t?.seller}
                          </span>
                          <span style={{ color: "var(--text-body)" }}>
                            Al-Amri Auto Center
                          </span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                          <span style={{ color: "var(--text-muted)" }}>
                            {V.t?.vatReg}
                          </span>
                          <span dir="ltr" style={{ fontFamily: "var(--font-mono)", color: "var(--text-body)" }}>
                            <span dir="ltr">
                              300456789012345
                            </span>
                          </span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                          <span style={{ color: "var(--text-muted)" }}>
                            {V.t?.taxInvoice}
                          </span>
                          <span dir="ltr" style={{ fontFamily: "var(--font-mono)", color: "var(--text-body)" }}>
                            <span dir="ltr">
                              INV-2026-0143
                            </span>
                          </span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                          <span style={{ color: "var(--text-muted)" }}>
                            {V.t?.total}
                          </span>
                          <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-heading)" }}>
                            SAR 2,116.00
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(InvoiceCreate);
