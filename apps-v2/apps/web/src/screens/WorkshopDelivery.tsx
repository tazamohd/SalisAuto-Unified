/**
 * WorkshopDelivery — GENERATED from project/WorkshopDelivery.dc.html by tools/dc2tsx.mjs.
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

class WorkshopDelivery extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},checked:{"Customer Notified":true,"Keys Returned":true,"Documents Ready":false,"Invoice Attached":false,"Vehicle Cleaned":false,"Final Walk-Around":false}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;color:var(--text-body)"});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href))};});
    const currentIdx=5;
    const steps=["Check-In","Inspection","Estimate","Repair","Quality Check","Delivery"].map((label,i)=>{const current=i===currentIdx;const done=i<currentIdx;const future=i>currentIdx;return{label:t(label),num:String(i+1),current,future,done,hasLine:i<5,
      dotStyle:"width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;"+(current?"background:var(--salis-gradient);color:#fff;box-shadow:0 2px 8px rgba(10,94,215,.3)":done?"background:var(--salis-blue);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:var(--text-muted)"),
      labelColor:current?"color:var(--salis-blue)":done?"color:var(--text-heading)":"color:var(--text-muted)",lineColor:done?"background:var(--salis-blue)":"background:var(--border-default)"};});
    const C=this.state.checked;
    const dlItems=[["Bell","Customer Notified"],["Key","Keys Returned"],["FileText","Documents Ready"],["Receipt","Invoice Attached"],["Sparkles","Vehicle Cleaned"],["Eye","Final Walk-Around"]];
    const deliveryItems=dlItems.map(([icon,label])=>{const on=C[label];return{icon,label:t(label==="Vehicle Cleaned"?t("Cleaned"):label==="Final Walk-Around"?t("Quality Check"):label),checked:on,
      toggle:()=>this.setState(s=>({checked:{...s.checked,[label]:!on}})),
      cbStyle:"width:20px;height:20px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;border:none;"+(on?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent")};});
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,steps,deliveryItems,completeDelivery:()=>this.navigate("/workshop-signature"),
      t:{admin:t("ADMIN"),logout:t("Logout"),back:t("Back to Job Cards"),vehicleDelivery:t("Vehicle Delivery"),deliveryChecklist:t("Delivery Checklist"),
        invoiceSummary:rtl?"ملخص الفاتورة":"Invoice Summary",parts:t("Parts"),labor:t("Labor"),vat:t("VAT (15%)"),grandTotal:t("Grand Total"),
        finalOdometer:t("Final Odometer"),checkInOdo:rtl?"عند الاستلام":"At Check-In",deliveryOdo:rtl?"عند التسليم":"At Delivery",
        printDeliveryNote:t("Print Delivery Note"),completeDelivery:t("Complete Delivery")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Workshop-Delivery" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1100px" }}>
              <div>
                <a href={"/workshop-qc"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.back}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="CarFront" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.vehicleDelivery}
                    </h1>
                    <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      JC-A3F8B2C1 · Ahmed Al-Rashid
                    </p>
                  </div>
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px 24px", display: "flex", alignItems: "center", gap: "0", overflowX: "auto" }}>
                {list(V.steps).map((s: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0", flex: "1", minWidth: "0" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" }}>
                        <span style={css(s?.dotStyle)}>
                          {s?.done ? (
                            <>
                              <Icon name="Check" size="12" strokeWidth={"3"} />
                            </>
                          ) : null}
                          {s?.current ? (
                            <>
                              <span style={{ fontSize: "11px", fontWeight: "700" }}>
                                {s?.num}
                              </span>
                            </>
                          ) : null}
                          {s?.future ? (
                            <>
                              <span style={{ fontSize: "11px", fontWeight: "600" }}>
                                {s?.num}
                              </span>
                            </>
                          ) : null}
                        </span>
                        <span style={css(`font-family:var(--font-action);font-size:12px;font-weight:600;${s?.labelColor ?? ""}`)}>
                          {s?.label}
                        </span>
                      </div>
                      {s?.hasLine ? (
                        <>
                          <div style={css(`flex:1;height:2px;margin:0 10px;border-radius:1px;${s?.lineColor ?? ""}`)} />
                        </>
                      ) : null}
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="ListChecks" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.deliveryChecklist}
                    </h3>
                  </div>
                  {list(V.deliveryItems).map((d: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 0", borderBottom: "1px solid var(--border-default)" }}>
                        <button onClick={d?.toggle} style={css(d?.cbStyle)}>
                          {d?.checked ? (
                            <>
                              <Icon name="Check" size="12" strokeWidth={"3"} />
                            </>
                          ) : null}
                        </button>
                        <Icon name={d?.icon} size="15" style={{ color: "var(--text-muted)" }} />
                        <span style={{ flex: "1", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                          {d?.label}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="Receipt" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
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
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "800", color: "var(--text-heading)" }}>
                      <span>
                        {V.t?.grandTotal}
                      </span>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                        SAR 1,546.75
                      </span>
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="Gauge" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.finalOdometer}
                      </h3>
                    </div>
                    <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                      <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.checkInOdo}
                        </span>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                          42,180 km
                        </span>
                      </div>
                      <Icon name="ArrowRight" size="16" style={{ color: "var(--text-muted)" }} />
                      <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.deliveryOdo}
                        </span>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "16px", fontWeight: "700", color: "var(--salis-blue)" }}>
                          42,195 km
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "48px", padding: "0 20px", border: "1.5px solid var(--border-strong)", borderRadius: "8px", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Icon name="Printer" size="16" />
                  {V.t?.printDeliveryNote}
                </button>
                <button onClick={V.completeDelivery} style={{ height: "48px", padding: "0 24px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Icon name="CheckCircle" size="16" />
                  {V.t?.completeDelivery}
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkshopDelivery);
