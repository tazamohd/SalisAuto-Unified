/**
 * WorkshopDeliveryMobile — GENERATED from project/WorkshopDelivery.Mobile.dc.html by tools/dc2tsx.mjs.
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

class WorkshopDeliveryMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},checked:{"Customer Notified":true,"Keys Returned":true,"Documents Ready":false,"Invoice Attached":false,"Vehicle Cleaned":false,"Final Walk-Around":false}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const C=this.state.checked;
    const dlItems=[["Bell","Customer Notified"],["Key","Keys Returned"],["FileText","Documents Ready"],["Receipt","Invoice Attached"],["Sparkles","Vehicle Cleaned"],["Eye","Final Walk-Around"]];
    const deliveryItems=dlItems.map(([icon,label])=>{const on=C[label];return{icon,label:t(label==="Vehicle Cleaned"?"Cleaned":label==="Final Walk-Around"?"Quality Check":label),checked:on,
      toggle:()=>this.setState(s=>({checked:{...s.checked,[label]:!on}})),
      cbStyle:"width:20px;height:20px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;border:none;"+(on?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent")};});
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      deliveryItems,complete:()=>this.navigate("/workshop-signature"),
      t:{vehicleDelivery:t("Vehicle Delivery"),deliveryChecklist:t("Delivery Checklist"),invoiceSummary:rtl?"ملخص الفاتورة":"Invoice Summary",
        parts:t("Parts"),labor:t("Labor"),vat:t("VAT (15%)"),total:t("Grand Total"),
        checkInOdo:rtl?"عند الاستلام":"At Check-In",deliveryOdo:rtl?"عند التسليم":"At Delivery",
        print:t("Print Delivery Note"),completeDelivery:t("Complete Delivery")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Delivery-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/workshop-qc"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.vehicleDelivery}
            </h1>
            <p dir="ltr" style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              JC-A3F8B2C1
            </p>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="ListChecks" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.deliveryChecklist}
              </h3>
            </div>
            {list(V.deliveryItems).map((d: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <button onClick={d?.toggle} style={css(d?.cbStyle)}>
                    {d?.checked ? (
                      <>
                        <Icon name="Check" size="12" strokeWidth={"3"} />
                      </>
                    ) : null}
                  </button>
                  <Icon name={d?.icon} size="14" style={{ color: "var(--text-muted)" }} />
                  <span style={{ flex: "1", fontSize: "13px", color: "var(--text-body)" }}>
                    {d?.label}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
              <Icon name="Receipt" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.invoiceSummary}
              </h3>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
              <span>
                {V.t?.parts}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 590
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-body)" }}>
              <span>
                {V.t?.labor}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 755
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
            <div style={{ height: "1px", background: "var(--border-default)" }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "17px", fontWeight: "800", color: "var(--text-heading)" }}>
              <span>
                {V.t?.total}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                SAR 1,546.75
              </span>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ flex: "1", textAlign: "center" }}>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.checkInOdo}
              </span>
              <p dir="ltr" style={{ margin: "4px 0 0", fontFamily: "var(--font-mono)", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                42,180 km
              </p>
            </div>
            <Icon name="ArrowRight" size="16" style={{ color: "var(--text-muted)", flexShrink: "0" }} />
            <div style={{ flex: "1", textAlign: "center" }}>
              <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                {V.t?.deliveryOdo}
              </span>
              <p dir="ltr" style={{ margin: "4px 0 0", fontFamily: "var(--font-mono)", fontSize: "16px", fontWeight: "700", color: "var(--salis-blue)" }}>
                42,195 km
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button style={{ flex: "1", height: "50px", border: "1.5px solid var(--border-strong)", borderRadius: "8px", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="Printer" size="15" />
              {V.t?.print}
            </button>
            <button onClick={V.complete} style={{ flex: "1", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="CheckCircle" size="15" />
              {V.t?.completeDelivery}
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkshopDeliveryMobile);
