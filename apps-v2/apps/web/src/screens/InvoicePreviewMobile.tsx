/**
 * InvoicePreviewMobile — GENERATED from project/InvoicePreview.Mobile.dc.html by tools/dc2tsx.mjs.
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

class InvoicePreviewMobile extends DCLogic<Props, any> {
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
      {desc:t("Oil Filter (Toyota)"),detail:"1 × SAR 45",amount:"SAR 45"},
      {desc:t("Brake Pads (Front)"),detail:"1 × SAR 310",amount:"SAR 310"},
      {desc:t("Diagnostics"),detail:"1.5h × SAR 150/hr",amount:"SAR 225"},
      {desc:t("Brake Repair"),detail:"2h × SAR 180/hr",amount:"SAR 360"},
      {desc:t("Oil Change"),detail:"Full Service",amount:"SAR 140"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",backChev:rtl?"ChevronRight":"ChevronLeft",lineItems,
      t:{taxInvoice:t("Tax Invoice"),paid:t("Paid"),from:rtl?"من":"From",to:rtl?"إلى":"Bill To",
        subtotal:t("Subtotal"),vat:t("VAT (15%)"),total:t("Grand Total"),zatca:t("ZATCA Compliance"),compliant:rtl?"متوافقة":"ZATCA compliant"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Invoice-Preview-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/invoices"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.taxInvoice}
            </h1>
            <p dir="ltr" style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              <span dir="ltr">
                INV-2026-0143
              </span>
            </p>
          </div>
          <button style={{ height: "30px", padding: "0 10px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontSize: "11px", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "3px" }}>
            <Icon name="Download" size="12" />
            PDF
          </button>
          <span style={{ padding: "3px 8px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontSize: "10px", fontWeight: "600" }}>
            {V.t?.paid}
          </span>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <img src={"/assets/salis-logo.png"} alt="" style={{ width: "36px", height: "auto" }} />
            <div>
              <h2 style={{ margin: "0", fontSize: "15px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                SALIS AUTO
              </h2>
              <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                Al-Amri Auto Center · Jul 22, 2026
              </p>
            </div>
          </div>
          <div style={{ height: "2px", background: "var(--salis-gradient)", borderRadius: "1px" }} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <div>
              <p style={{ margin: "0", fontSize: "10px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)" }}>
                {V.t?.from}
              </p>
              <p style={{ margin: "4px 0 0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                Al-Amri Auto Center
              </p>
              <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                VAT: 300456789012345
              </p>
            </div>
            <div>
              <p style={{ margin: "0", fontSize: "10px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)" }}>
                {V.t?.to}
              </p>
              <p style={{ margin: "4px 0 0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                Ahmed Al-Rashid
              </p>
              <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                VAT: 310456789012345
              </p>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
            {list(V.lineItems).map((li: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--border-default)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <p style={{ margin: "0", fontSize: "12px", color: "var(--text-body)" }}>
                      {li?.desc}
                    </p>
                    <p style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                      {li?.detail}
                    </p>
                  </div>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {li?.amount}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
              <span>
                {V.t?.subtotal}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 1,345
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
              <span>
                {V.t?.vat}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 201.75
              </span>
            </div>
            <div style={{ height: "2px", background: "var(--salis-gradient)", borderRadius: "1px" }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "800", color: "var(--text-heading)" }}>
              <span>
                {V.t?.total}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                SAR 1,546.75
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
            <div style={{ width: "48px", height: "48px", borderRadius: "6px", background: "var(--surface-card)", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
              <svg viewBox="0 0 40 40" style={{ width: "36px" }}>
                <rect x="2" y="2" width="10" height="10" rx="1" fill="var(--text-heading)" />
                <rect x="28" y="2" width="10" height="10" rx="1" fill="var(--text-heading)" />
                <rect x="2" y="28" width="10" height="10" rx="1" fill="var(--text-heading)" />
                <rect x="14" y="14" width="4" height="4" rx="0.5" fill="var(--text-heading)" />
              </svg>
            </div>
            <div>
              <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", color: "var(--text-heading)" }}>
                {V.t?.zatca}
              </p>
              <p style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.compliant}
              </p>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(InvoicePreviewMobile);
