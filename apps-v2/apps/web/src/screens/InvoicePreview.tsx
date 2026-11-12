/**
 * InvoicePreview — GENERATED from project/InvoicePreview.dc.html by tools/dc2tsx.mjs.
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

class InvoicePreview extends DCLogic<Props, any> {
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
      {desc:t("Oil Filter (Toyota)"),qty:"1",rate:"SAR 45",amount:"SAR 45"},
      {desc:t("Brake Pads (Front)"),qty:"1",rate:"SAR 310",amount:"SAR 310"},
      {desc:t("Air Filter (Universal)"),qty:"1",rate:"SAR 95",amount:"SAR 95"},
      {desc:t("Diagnostics")+" — 1.5h",qty:"1",rate:"SAR 150/hr",amount:"SAR 225"},
      {desc:t("Brake Repair")+" — 2h",qty:"1",rate:"SAR 180/hr",amount:"SAR 360"},
      {desc:t("Multi-Point Inspection"),qty:"1",rate:"SAR 170",amount:"SAR 170"},
      {desc:t("Oil Change")+" — "+t("Full Service"),qty:"1",rate:"SAR 140",amount:"SAR 140"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,lineItems,
      t:{back:t("Back to Job Cards"),resend:rtl?"إعادة إرسال":"Resend",taxInvoice:t("Tax Invoice"),
        from:rtl?"من":"From",to:rtl?"إلى":"Bill To",description:t("Description"),qty:rtl?"الكمية":"Qty",rate:rtl?"السعر":"Rate",amount:rtl?"المبلغ":"Amount",
        subtotal:t("Subtotal"),vat:t("VAT (15%)"),total:t("Grand Total"),
        zatca:t("ZATCA Compliance"),zatcaCompliant:rtl?"متوافقة مع هيئة الزكاة":"ZATCA e-invoice compliant",paid:t("Paid")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Invoice-Preview" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <div style={{ flex: "1" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  Khalid Al-Amri
                </p>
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
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)" }}>
            <button onClick={V.toggleLang} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px" }}>
            <a href={"/invoices"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
              <Icon name={V.backChev} size="14" />
              {V.t?.back}
            </a>
            <div style={{ flex: "1" }} />
            <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 12px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "4px" }}>
              <Icon name="Download" size="13" />
              PDF
            </button>
            <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 12px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "4px" }}>
              <Icon name="Send" size="13" />
              {V.t?.resend}
            </button>
            <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto", display: "flex", justifyContent: "center", padding: "24px" }}>
            <div style={{ width: "100%", maxWidth: "680px", background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", boxShadow: "var(--shadow-lg)", padding: "40px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <img src={"/assets/salis-logo.png"} alt="" style={{ width: "48px", height: "auto" }} />
                  <div>
                    <h2 style={{ margin: "0", fontSize: "18px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      SALIS AUTO
                    </h2>
                    <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                      Al-Amri Auto Center
                    </p>
                  </div>
                </div>
                <div style={{ textAlign: "end" }}>
                  <h1 style={{ margin: "0", fontSize: "28px", fontFamily: "var(--font-display)", fontWeight: "900", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                    {V.t?.taxInvoice}
                  </h1>
                  <p dir="ltr" style={{ margin: "4px 0 0", fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                    <span dir="ltr">
                      INV-2026-0143
                    </span>
                  </p>
                  <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    Jul 22, 2026
                  </p>
                </div>
              </div>
              <div style={{ height: "2px", background: "var(--salis-gradient)", borderRadius: "1px" }} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div>
                  <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)" }}>
                    {V.t?.from}
                  </p>
                  <p style={{ margin: "6px 0 0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                    Al-Amri Auto Center
                  </p>
                  <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    Riyadh, Saudi Arabia
                  </p>
                  <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    VAT: 300456789012345
                  </p>
                </div>
                <div>
                  <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)" }}>
                    {V.t?.to}
                  </p>
                  <p style={{ margin: "6px 0 0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                    Ahmed Al-Rashid
                  </p>
                  <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    +966 55 210 4471
                  </p>
                  <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                    VAT: 310456789012345
                  </p>
                </div>
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "2px solid var(--border-default)" }}>
                    <th style={{ padding: "10px 0", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)" }}>
                      {V.t?.description}
                    </th>
                    <th style={{ padding: "10px 0", textAlign: "center", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", width: "60px" }}>
                      {V.t?.qty}
                    </th>
                    <th style={{ padding: "10px 0", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", width: "90px" }}>
                      {V.t?.rate}
                    </th>
                    <th style={{ padding: "10px 0", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", width: "90px" }}>
                      {V.t?.amount}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list(V.lineItems).map((li: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <tr style={{ borderBottom: "1px solid var(--border-default)" }}>
                        <td style={{ padding: "10px 0", fontSize: "13px", color: "var(--text-body)" }}>
                          {li?.desc}
                        </td>
                        <td style={{ padding: "10px 0", textAlign: "center", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-body)" }}>
                          {li?.qty}
                        </td>
                        <td dir="ltr" style={{ padding: "10px 0", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-body)" }}>
                          {li?.rate}
                        </td>
                        <td dir="ltr" style={{ padding: "10px 0", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {li?.amount}
                        </td>
                      </tr>
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <div style={{ width: "240px", display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                    <span style={{ color: "var(--text-muted)" }}>
                      {V.t?.subtotal}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-body)" }}>
                      SAR 1,345.00
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                    <span style={{ color: "var(--text-muted)" }}>
                      {V.t?.vat}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-body)" }}>
                      SAR 201.75
                    </span>
                  </div>
                  <div style={{ height: "2px", background: "var(--salis-gradient)", borderRadius: "1px" }} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "800" }}>
                    <span style={{ color: "var(--text-heading)" }}>
                      {V.t?.total}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", color: "var(--text-heading)" }}>
                      SAR 1,546.75
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", padding: "16px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                <div style={{ width: "64px", height: "64px", borderRadius: "8px", background: "var(--surface-card)", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                  <svg viewBox="0 0 40 40" style={{ width: "44px", height: "44px" }}>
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
                    {V.t?.zatcaCompliant}
                  </p>
                </div>
                <span style={{ padding: "4px 12px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontSize: "11px", fontWeight: "600" }}>
                  {V.t?.paid}
                </span>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(InvoicePreview);
