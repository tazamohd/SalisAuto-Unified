/**
 * WorkshopEstimateMobile — GENERATED from project/WorkshopEstimate.Mobile.dc.html by tools/dc2tsx.mjs.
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

class WorkshopEstimateMobile extends DCLogic<Props, any> {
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
    const partsRows=[{desc:t("Oil Filter (Toyota)"),qty:"1",unit:"SAR 45",total:"SAR 45"},{desc:t("Brake Pads (Front)"),qty:"1",unit:"SAR 310",total:"SAR 310"},{desc:t("Air Filter (Universal)"),qty:"1",unit:"SAR 95",total:"SAR 95"},{desc:t("Spark Plug Set"),qty:"1",unit:"SAR 140",total:"SAR 140"}];
    const laborRows=[{desc:t("Diagnostics"),hrs:"1.5",rate:"SAR 150/hr",total:"SAR 225"},{desc:t("Brakes & Suspension"),hrs:"2.0",rate:"SAR 180/hr",total:"SAR 360"},{desc:t("Multi-Point Inspection"),hrs:"1.0",rate:"SAR 170/hr",total:"SAR 170"}];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      partsRows,laborRows,approve:()=>this.navigate("/workshop-qc"),
      t:{costEstimate:t("Cost Estimate"),parts:t("Parts"),labor:t("Labor"),qty:t("Quantity"),subtotal:t("Subtotal"),vat:t("VAT (15%)"),grandTotal:t("Grand Total"),send:t("Send to Customer"),approve:t("Approve Estimate")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Estimate-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/workshop-inspection"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.costEstimate}
            </h1>
            <p dir="ltr" style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              EST-0232
            </p>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
            <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Package" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.parts}
              </h3>
            </div>
            {list(V.partsRows).map((r: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                      {r?.desc}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      {V.t?.qty}
                      {": "}
                      {r?.qty}
                      {" × "}
                      {r?.unit}
                    </p>
                  </div>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {r?.total}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
            <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Wrench" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.labor}
              </h3>
            </div>
            {list(V.laborRows).map((r: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                      {r?.desc}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      {r?.hrs}
                      {"h × "}
                      {r?.rate}
                    </p>
                  </div>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {r?.total}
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
                SAR 1,345
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--text-body)" }}>
              <span>
                {V.t?.vat}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 201.75
              </span>
            </div>
            <div style={{ height: "1px", background: "var(--border-default)" }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "800", color: "var(--text-heading)" }}>
              <span>
                {V.t?.grandTotal}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                SAR 1,546.75
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button style={{ flex: "1", height: "50px", border: "1.5px solid var(--border-strong)", borderRadius: "8px", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="Send" size="15" />
              {V.t?.send}
            </button>
            <button onClick={V.approve} style={{ flex: "1", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="Check" size="15" />
              {V.t?.approve}
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkshopEstimateMobile);
