/**
 * InvoiceCreateMobile — GENERATED from project/InvoiceCreate.Mobile.dc.html by tools/dc2tsx.mjs.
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

class InvoiceCreateMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const lineItems=[
      {desc:t("Brake Pads (Front)"),detail:"1 × SAR 310",total:"SAR 310"},
      {desc:t("Oil Filter (Toyota)"),detail:"2 × SAR 45",total:"SAR 90"},
      {desc:t("Air Filter (Universal)"),detail:"1 × SAR 95",total:"SAR 95"},
      {desc:t("Diagnostics")+" — 1.5h",detail:"1 × SAR 225",total:"SAR 225"},
      {desc:t("Brake Repair")+" — 2h",detail:"1 × SAR 360",total:"SAR 360"},
      {desc:t("Multi-Point Inspection"),detail:"1 × SAR 170",total:"SAR 170"},
      {desc:t("Oil Change"),detail:"1 × SAR 590",total:"SAR 590"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      lineItems,
      t:{createInvoice:t("Create Invoice"),billTo:t("Bill To"),issueDate:t("Issue Date"),paymentTerms:t("Payment Terms"),net30:t("Net 30"),
        lineItems:t("Line Items"),add:t("Add"),subtotal:t("Subtotal"),vat:t("VAT (15%)"),total:t("Grand Total"),
        zatca:t("ZATCA Compliance"),zatcaReady:t("E-Invoice Ready"),saveDraft:t("Save Draft"),sendInvoice:t("Send Invoice")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="InvoiceCreate-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/invoices"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.createInvoice}
            </h1>
            <p dir="ltr" style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              <span dir="ltr">
                INV-2026-0143
              </span>
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px", padding: "4px 8px", borderRadius: "6px", background: "rgba(10,94,215,.08)" }}>
            <Icon name="ShieldCheck" size="12" style={{ color: "var(--salis-blue)" }} />
            <span style={{ fontSize: "10px", fontWeight: "600", color: "var(--salis-blue)" }}>
              ZATCA
            </span>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="User" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.billTo}
              </h3>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
                A
              </span>
              <div>
                <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                  Ahmed Al-Rashid
                </p>
                <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                  VAT: 310456789012345
                </p>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div style={{ padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.issueDate}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "12px", fontWeight: "500", color: "var(--text-body)" }}>
                  Jul 22, 2026
                </p>
              </div>
              <div style={{ padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.paymentTerms}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "12px", fontWeight: "500", color: "var(--text-body)" }}>
                  {V.t?.net30}
                </p>
              </div>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
            <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Icon name="List" size="14" style={{ color: "var(--salis-blue)" }} />
                <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.lineItems}
                </h3>
              </div>
              <button style={{ height: "28px", padding: "0 10px", borderRadius: "6px", border: "1px solid var(--salis-blue)", background: "none", color: "var(--salis-blue)", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "3px" }}>
                <Icon name="Plus" size="11" />
                {V.t?.add}
              </button>
            </div>
            {list(V.lineItems).map((li: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-default)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {li?.desc}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      {li?.detail}
                    </p>
                  </div>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)", flexShrink: "0", marginInlineStart: "10px" }}>
                    {li?.total}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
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
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "800", color: "var(--text-heading)" }}>
              <span>
                {V.t?.total}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                SAR 2,116.00
              </span>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "56px", height: "56px", borderRadius: "6px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
              <svg viewBox="0 0 40 40" style={{ width: "40px", height: "40px" }}>
                <rect x="2" y="2" width="10" height="10" rx="1" fill="var(--text-heading)" />
                <rect x="14" y="2" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                <rect x="28" y="2" width="10" height="10" rx="1" fill="var(--text-heading)" />
                <rect x="2" y="14" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                <rect x="20" y="14" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
                <rect x="2" y="28" width="10" height="10" rx="1" fill="var(--text-heading)" />
                <rect x="28" y="28" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
              </svg>
            </div>
            <div style={{ flex: "1" }}>
              <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                {V.t?.zatca}
              </p>
              <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                {V.t?.zatcaReady}
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button style={{ flex: "1", height: "50px", border: "1.5px solid var(--border-strong)", borderRadius: "8px", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="Save" size="15" />
              {V.t?.saveDraft}
            </button>
            <button style={{ flex: "1", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="Send" size="15" />
              {V.t?.sendInvoice}
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(InvoiceCreateMobile);
