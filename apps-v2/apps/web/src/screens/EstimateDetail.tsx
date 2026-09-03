/**
 * EstimateDetail — GENERATED from project/EstimateDetail.dc.html by tools/dc2tsx.mjs.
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

class EstimateDetail extends DCLogic<Props, any> {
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
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Estimates"))};});
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:600;background:"+bg+";color:"+fg;
    const recServices=[
      {icon:"Disc",title:t("Brake Pads (Front)")+" — "+t("Replace"),reason:rtl?"تآكل بنسبة 85٪ — يوصى بالاستبدال الفوري":"85% worn — immediate replacement recommended",cost:"SAR 535",urgency:rtl?"عاجل":"Urgent",urgencyStyle:pill("rgba(249,115,22,.1)","#F97316"),iconBg:"background:rgba(249,115,22,.08);color:#F97316",bg:"background:rgba(249,115,22,.02)"},
      {icon:"Cog",title:t("Oil Change")+" — "+t("Full Service"),reason:rtl?"تجاوز 10,000 كم من آخر تغيير":"10,000 km since last change",cost:"SAR 590",urgency:rtl?"مطلوب":"Required",urgencyStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",bg:""},
      {icon:"Zap",title:t("Air Filter (Universal)")+" — "+t("Replace"),reason:rtl?"متسخ — يؤثر على الأداء":"Dirty — affecting performance",cost:"SAR 95",urgency:rtl?"موصى":"Suggested",urgencyStyle:pill("rgba(100,116,139,.1)","#64748B"),iconBg:"background:rgba(100,116,139,.06);color:#64748B",bg:""}
    ];
    const findings=[
      {label:t("Oil Level"),result:t("Fail"),resultStyle:pill("rgba(249,115,22,.1)","#F97316"),dotStyle:"width:8px;height:8px;border-radius:50%;background:#F97316;flex-shrink:0"},
      {label:t("Brake Pads"),result:t("Fail"),resultStyle:pill("rgba(249,115,22,.1)","#F97316"),dotStyle:"width:8px;height:8px;border-radius:50%;background:#F97316;flex-shrink:0"},
      {label:t("Coolant"),result:t("Pass"),resultStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),dotStyle:"width:8px;height:8px;border-radius:50%;background:var(--salis-blue);flex-shrink:0"},
      {label:t("Battery"),result:t("Pass"),resultStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),dotStyle:"width:8px;height:8px;border-radius:50%;background:var(--salis-blue);flex-shrink:0"},
      {label:t("Tire Tread"),result:t("Pass"),resultStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),dotStyle:"width:8px;height:8px;border-radius:50%;background:var(--salis-blue);flex-shrink:0"},
      {label:t("Headlights"),result:t("Pass"),resultStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),dotStyle:"width:8px;height:8px;border-radius:50%;background:var(--salis-blue);flex-shrink:0"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,recServices,findings,
      t:{back:t("Back to Job Cards"),awaitingApproval:rtl?"بانتظار الموافقة":"Awaiting Approval",sendCustomer:rtl?"إرسال للعميل":"Send to Customer",
        recommended:rtl?"الخدمات الموصى بها":"Recommended Services",inspectionFindings:rtl?"نتائج الفحص":"Inspection Findings",
        costBreakdown:rtl?"تفصيل التكلفة":"Cost Breakdown",parts:t("Parts"),labor:t("Labor"),subtotal:t("Subtotal"),vat:t("VAT (15%)"),total:t("Grand Total"),
        decline:rtl?"رفض":"Decline",approve:t("Approve")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Estimate-Detail" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1100px" }}>
              <div>
                <a href={"/estimates"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.back}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="FileCheck" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 dir="ltr" style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      EST-0232
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      Ahmed Al-Rashid · Toyota Camry 2022
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 14px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600" }}>
                  <Icon name="Clock" size="14" />
                  {V.t?.awaitingApproval}
                </span>
                <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue)"))} style={{ height: "36px", padding: "0 14px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="Send" size="14" />
                  {V.t?.sendCustomer}
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="Wrench" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.recommended}
                      </h3>
                    </div>
                    {list(V.recServices).map((rs: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={css(`display:flex;align-items:flex-start;gap:12px;padding:12px;border-radius:10px;border:1px solid var(--border-default);${rs?.bg ?? ""}`)}>
                          <span style={css(`padding:6px;border-radius:8px;display:flex;flex-shrink:0;${rs?.iconBg ?? ""}`)}>
                            <Icon name={rs?.icon} size="14" />
                          </span>
                          <div style={{ flex: "1" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                              {rs?.title}
                            </p>
                            <p style={{ margin: "3px 0 0", fontSize: "12px", color: "var(--text-muted)", lineHeight: "1.4" }}>
                              {rs?.reason}
                            </p>
                          </div>
                          <div style={{ textAlign: "end", flexShrink: "0" }}>
                            <span style={css(rs?.urgencyStyle)}>
                              {rs?.urgency}
                            </span>
                            <p dir="ltr" style={{ margin: "4px 0 0", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                              {rs?.cost}
                            </p>
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="SearchCheck" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.inspectionFindings}
                      </h3>
                    </div>
                    {list(V.findings).map((f: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                          <span style={css(f?.dotStyle)} />
                          <span style={{ flex: "1", fontSize: "13px", color: "var(--text-body)" }}>
                            {f?.label}
                          </span>
                          <span style={css(f?.resultStyle)}>
                            {f?.result}
                          </span>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "10px", position: "sticky", top: "24px" }}>
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.costBreakdown}
                    </h3>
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
                    <div style={{ height: "1px", background: "var(--border-default)" }} />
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
                    <div style={{ height: "1px", background: "var(--border-default)" }} />
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "800", color: "var(--text-heading)" }}>
                      <span>
                        {V.t?.total}
                      </span>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                        SAR 1,546.75
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                      <button style={{ flex: "1", height: "42px", border: "1.5px solid var(--salis-orange)", borderRadius: "8px", background: "none", color: "var(--salis-orange)", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px", cursor: "pointer" }}>
                        {V.t?.decline}
                      </button>
                      <button style={{ flex: "1", height: "42px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                        {V.t?.approve}
                      </button>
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

export default withScreenRuntime(EstimateDetail);
