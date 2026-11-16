/**
 * JobCardDetail — GENERATED from project/JobCardDetail.dc.html by tools/dc2tsx.mjs.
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

class JobCardDetail extends DCLogic<Props, any> {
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
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Job Cards"))};});
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:600;background:"+bg+";color:"+fg;
    const stepData=[["Check-In",true,false,false],["Inspection",true,false,false],["Estimate",true,false,false],["Repair",false,true,false],["Quality Check",false,false,true],["Delivery",false,false,true]];
    const steps=stepData.map(([label,done,current,future],i)=>({label:t(label),num:String(i+1),done,current,future,hasLine:i<5,
      dotStyle:"width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;"+(current?"background:var(--salis-gradient);color:#fff;box-shadow:0 2px 8px rgba(10,94,215,.3)":done?"background:var(--salis-blue);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:var(--text-muted)"),
      labelColor:current?"color:var(--salis-blue)":done?"color:var(--text-heading)":"color:var(--text-muted)",lineColor:done?"background:var(--salis-blue)":"background:var(--border-default)"}));
    const serviceItems=[
      {icon:"Cog",label:t("Oil Change"),detail:rtl?"صيانة دورية — 1h":"Scheduled maintenance — 1h",status:t("Completed"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)"},
      {icon:"Disc",label:t("Brake Pads (Front)")+" — "+t("Replace"),detail:rtl?"إصلاح — 1.5h":"Repair — 1.5h",status:t("In Progress"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),iconBg:"background:rgba(11,179,255,.08);color:#0BB3FF"},
      {icon:"SearchCheck",label:t("Multi-Point Inspection"),detail:rtl?"فحص شامل — 1h":"Full inspection — 1h",status:t("Pending"),statusStyle:pill("rgba(100,116,139,.1)","#64748B"),iconBg:"background:rgba(100,116,139,.06);color:#64748B"}
    ];
    const partItems=[
      {name:t("Oil Filter (Toyota)"),sku:"OF-TY-118",qty:"1",cost:"SAR 45"},
      {name:t("Brake Pads (Front)"),sku:"BP-FR-220",qty:"1",cost:"SAR 310"},
      {name:t("Air Filter (Universal)"),sku:"AF-UN-002",qty:"1",cost:"SAR 95"},
      {name:"5W-30 Engine Oil 4L",sku:"OL-5W30-4",qty:"1",cost:"SAR 140"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,steps,serviceItems,partItems,
      t:{back:t("Back to Job Cards"),createdDate:rtl?"تم الإنشاء: 22 يوليو 2026، 8:30 ص":"Created: Jul 22, 2026, 8:30 AM",inProgress:t("In Progress"),
        highPriority:rtl?"أولوية عالية":"High Priority",print:t("Print"),customerVehicle:rtl?"العميل والمركبة":"Customer & Vehicle",
        vehicle:t("Vehicle"),plate:rtl?"اللوحة":"Plate",odometer:t("Odometer Reading"),fuelLevel:t("Fuel Level"),
        assignment:rtl?"التعيين والجدول":"Assignment & Schedule",leadTechnician:rtl?"الفني الرئيسي":"Lead Technician",
        checkInTime:rtl?"وقت الاستلام":"Check-In Time",estCompletion:rtl?"الموعد المتوقع":"Est. Completion",
        serviceAdvisor:t("Service Advisor"),bay:rtl?"المنصة":"Bay",
        services:rtl?"الخدمات":"Services",parts:t("Parts"),
        partsTotal:t("Parts"),laborTotal:t("Labor"),vat:t("VAT (15%)"),total:t("Grand Total")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="JobCard-Detail" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
                    ADMIN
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
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)" }}>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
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
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div>
                <a href={"/job-cards"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.back}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="ClipboardList" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 dir="ltr" style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      JC-A3F8B2C1
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      {V.t?.createdDate}
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 14px", borderRadius: "9999px", background: "rgba(11,179,255,.1)", color: "#0BB3FF", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600" }}>
                  <Icon name="Clock" size="14" />
                  {V.t?.inProgress}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 14px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600" }}>
                  <Icon name="AlertTriangle" size="14" />
                  {V.t?.highPriority}
                </span>
                <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue)"))} style={{ height: "36px", padding: "0 14px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="Printer" size="14" />
                  {V.t?.print}
                </button>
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
                    <Icon name="User" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.customerVehicle}
                    </h3>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                    <span style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: "700", flexShrink: "0" }}>
                      A
                    </span>
                    <div>
                      <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        Ahmed Al-Rashid
                      </p>
                      <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                        +966 55 210 4471 · ahmed@email.com
                      </p>
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.vehicle}
                      </span>
                      <p style={{ margin: "3px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        Toyota Camry 2022
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.plate}
                      </span>
                      <p dir="ltr" style={{ margin: "3px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        RUH 4821
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.odometer}
                      </span>
                      <p dir="ltr" style={{ margin: "3px 0 0", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        42,180 km
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.fuelLevel}
                      </span>
                      <p style={{ margin: "3px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        3/4
                      </p>
                    </div>
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="Users" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.assignment}
                    </h3>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                    <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", flexShrink: "0" }}>
                      Y
                    </span>
                    <div style={{ flex: "1" }}>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        Yousef Al-Otaibi
                      </p>
                      <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.leadTechnician}
                      </p>
                    </div>
                    <span style={{ fontSize: "11px", color: "var(--salis-blue)", fontWeight: "600" }}>
                      ★ 4.9
                    </span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.checkInTime}
                      </span>
                      <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                        Jul 22, 8:30 AM
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.estCompletion}
                      </span>
                      <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--salis-blue)", fontWeight: "600" }}>
                        Jul 22, 5:00 PM
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.serviceAdvisor}
                      </span>
                      <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                        Khalid Al-Amri
                      </p>
                    </div>
                    <div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.bay}
                      </span>
                      <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                        Bay 3
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="Wrench" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.services}
                    </h3>
                  </div>
                  {list(V.serviceItems).map((si: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 0", borderBottom: "1px solid var(--border-default)" }}>
                        <span style={css(`padding:6px;border-radius:8px;display:flex;flex-shrink:0;${si?.iconBg ?? ""}`)}>
                          <Icon name={si?.icon} size="14" />
                        </span>
                        <div style={{ flex: "1" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                            {si?.label}
                          </p>
                          <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {si?.detail}
                          </p>
                        </div>
                        <span style={css(si?.statusStyle)}>
                          {si?.status}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="Package" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.parts}
                    </h3>
                  </div>
                  {list(V.partItems).map((pi: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                        <div style={{ flex: "1" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                            {pi?.name}
                          </p>
                          <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {pi?.sku}
                          </p>
                        </div>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-muted)" }}>
                          {"×"}
                          {pi?.qty}
                        </span>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {pi?.cost}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", width: "320px", display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--text-body)" }}>
                    <span>
                      {V.t?.partsTotal}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                      SAR 590
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--text-body)" }}>
                    <span>
                      {V.t?.laborTotal}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                      SAR 755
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
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "20px", fontWeight: "800", color: "var(--text-heading)" }}>
                    <span>
                      {V.t?.total}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                      SAR 1,546.75
                    </span>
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

export default withScreenRuntime(JobCardDetail);
