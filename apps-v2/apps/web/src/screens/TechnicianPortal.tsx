/**
 * TechnicianPortal — GENERATED from project/TechnicianPortal.dc.html by tools/dc2tsx.mjs.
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

class TechnicianPortal extends DCLogic<Props, any> {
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
    const checklistItems=[
      {label:t("Diagnostics")+" — "+t("Complete"),done:true},{label:t("Oil Change"),done:true},
      {label:t("Brake Pads (Front)")+" — "+t("Replace"),done:false},{label:t("Multi-Point Inspection"),done:false}
    ].map(ci=>({...ci,
      cbStyle:"width:18px;height:18px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;"+(ci.done?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
      textStyle:ci.done?"color:var(--text-muted);text-decoration:line-through":"color:var(--text-body)"}));
    const queueJobs=[
      {icon:"Cog",customer:"Mohammed Hassan",vehicle:"Lexus ES 350",service:t("Diagnostics"),time:"1:00 PM",duration:"1h",iconBg:"background:rgba(11,179,255,.1);color:#0BB3FF"},
      {icon:"CircleDot",customer:"Fahad Al-Qahtani",vehicle:"Kia Sportage",service:t("Tire Service"),time:"3:30 PM",duration:"45m",iconBg:"background:rgba(100,116,139,.08);color:#64748B"}
    ];
    const bottomNav=[
      {icon:"Home",label:t("Home"),style:"color:var(--salis-blue)"},
      {icon:"Wrench",label:t("Jobs"),style:"color:var(--text-muted)"},
      {icon:"Clock",label:t("Time"),style:"color:var(--text-muted)"},
      {icon:"Package",label:t("Parts"),style:"color:var(--text-muted)"},
      {icon:"User",label:t("Profile"),style:"color:var(--text-muted)"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      checklistItems,queueJobs,bottomNav,
      t:{welcome:rtl?"مرحباً، يوسف":"Welcome, Yousef",role:rtl?"فني — محرك وتشخيص":"Technician — Engine & Diagnostics",onShift:rtl?"في الوردية":"On Shift",
        assigned:rtl?"معينة":"Assigned",inProgress:t("In Progress"),completed:t("Completed"),logged:rtl?"مسجلة":"Logged",
        currentJob:rtl?"المهمة الحالية":"Current Job",customer:t("Customer"),vehicle:t("Vehicle"),progress:rtl?"التقدم":"Progress",
        addPhoto:rtl?"صورة":"Photo",markComplete:t("Mark Complete"),upNext:rtl?"التالي في القائمة":"Up Next",
        partsRequest:t("Parts Request"),pendingParts:rtl?"طلبات قطع معلقة":"Pending parts requests"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Technician-Portal" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", background: "var(--salis-gradient)", color: "#fff", display: "flex", flexDirection: "column", gap: "12px", borderRadius: "0 0 20px 20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ width: "42px", height: "42px", borderRadius: "50%", background: "rgba(255,255,255,.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", fontWeight: "800", backdropFilter: "blur(8px)" }}>
              Y
            </span>
            <div style={{ flex: "1" }}>
              <p style={{ margin: "0", fontSize: "15px", fontWeight: "700" }}>
                {V.t?.welcome}
              </p>
              <p style={{ margin: "1px 0 0", fontSize: "12px", opacity: ".8" }}>
                {V.t?.role}
              </p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "2px", padding: "4px 10px", borderRadius: "9999px", background: "rgba(255,255,255,.15)", backdropFilter: "blur(8px)", animation: "pulse 2s ease-in-out infinite" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#FFFFFF" }} />
              <span style={{ fontSize: "11px", fontWeight: "600" }}>
                {V.t?.onShift}
              </span>
            </div>
            <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "rgba(255,255,255,.15)", cursor: "pointer", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <div style={{ flex: "1", background: "rgba(255,255,255,.12)", backdropFilter: "blur(8px)", borderRadius: "10px", padding: "10px", textAlign: "center" }}>
              <p style={{ margin: "0", fontSize: "20px", fontWeight: "900" }}>
                3
              </p>
              <p style={{ margin: "0", fontSize: "10px", opacity: ".8" }}>
                {V.t?.assigned}
              </p>
            </div>
            <div style={{ flex: "1", background: "rgba(255,255,255,.12)", backdropFilter: "blur(8px)", borderRadius: "10px", padding: "10px", textAlign: "center" }}>
              <p style={{ margin: "0", fontSize: "20px", fontWeight: "900" }}>
                1
              </p>
              <p style={{ margin: "0", fontSize: "10px", opacity: ".8" }}>
                {V.t?.inProgress}
              </p>
            </div>
            <div style={{ flex: "1", background: "rgba(255,255,255,.12)", backdropFilter: "blur(8px)", borderRadius: "10px", padding: "10px", textAlign: "center" }}>
              <p style={{ margin: "0", fontSize: "20px", fontWeight: "900" }}>
                5
              </p>
              <p style={{ margin: "0", fontSize: "10px", opacity: ".8" }}>
                {V.t?.completed}
              </p>
            </div>
            <div style={{ flex: "1", background: "rgba(255,255,255,.12)", backdropFilter: "blur(8px)", borderRadius: "10px", padding: "10px", textAlign: "center" }}>
              <p style={{ margin: "0", fontSize: "20px", fontWeight: "900" }}>
                6.5h
              </p>
              <p style={{ margin: "0", fontSize: "10px", opacity: ".8" }}>
                {V.t?.logged}
              </p>
            </div>
          </div>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--surface-card)", border: "1.5px solid var(--salis-blue)", borderRadius: "14px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px", boxShadow: "0 4px 16px rgba(10,94,215,.1)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ padding: "6px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                <Icon name="Wrench" size="14" />
              </span>
              <div style={{ flex: "1" }}>
                <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.currentJob}
                </p>
                <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                  JC-A3F8B2C1 · 10:00 AM
                </p>
              </div>
              <span style={{ padding: "3px 10px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontSize: "10px", fontWeight: "600" }}>
                {V.t?.inProgress}
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.customer}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                  Ahmed Al-Rashid
                </p>
              </div>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.vehicle}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                  Toyota Camry 2022
                </p>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                <span style={{ color: "var(--text-muted)" }}>
                  {V.t?.progress}
                </span>
                <span style={{ fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--salis-blue)" }}>
                  65%
                </span>
              </div>
              <div style={{ height: "6px", borderRadius: "3px", background: "var(--surface-inset)" }}>
                <div style={{ height: "100%", width: "65%", borderRadius: "3px", background: "var(--salis-gradient)" }} />
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {list(V.checklistItems).map((ci: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 0" }}>
                    <span style={css(ci?.cbStyle)}>
                      {ci?.done ? (
                        <>
                          <Icon name="Check" size="10" strokeWidth={"3"} />
                        </>
                      ) : null}
                    </span>
                    <span style={css(`font-size:12px;${ci?.textStyle ?? ""}`)}>
                      {ci?.label}
                    </span>
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button style={{ flex: "1", height: "44px", border: "1.5px solid var(--border-strong)", borderRadius: "8px", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                <Icon name="Camera" size="15" />
                {V.t?.addPhoto}
              </button>
              <button style={{ flex: "1", height: "44px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                <Icon name="CheckCircle" size="15" />
                {V.t?.markComplete}
              </button>
            </div>
          </div>
          <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.upNext}
          </h3>
          {list(V.queueJobs).map((qj: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={css(`padding:6px;border-radius:8px;display:flex;flex-shrink:0;${qj?.iconBg ?? ""}`)}>
                  <Icon name={qj?.icon} size="14" />
                </span>
                <div style={{ flex: "1", minWidth: "0" }}>
                  <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {qj?.customer}
                  </p>
                  <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                    {qj?.vehicle}
                    {" · "}
                    {qj?.service}
                  </p>
                </div>
                <div style={{ textAlign: "end" }}>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "11px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {qj?.time}
                  </span>
                  <p style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                    {qj?.duration}
                  </p>
                </div>
              </div>
            </React.Fragment>
          ))}
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ padding: "8px", borderRadius: "10px", background: "rgba(249,115,22,.1)", color: "#F97316", display: "flex" }}>
              <Icon name="Package" size="16" />
            </span>
            <div style={{ flex: "1" }}>
              <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                {V.t?.partsRequest}
              </p>
              <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                {V.t?.pendingParts}
              </p>
            </div>
            <span style={{ padding: "3px 10px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316", fontSize: "10px", fontWeight: "600" }}>
              2
            </span>
          </div>
        </div>
        <div style={{ display: "flex", borderTop: "1px solid var(--border-default)", background: "var(--surface-sidebar)", padding: "8px 0", flexShrink: "0" }}>
          {list(V.bottomNav).map((bn: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={css(`flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;${bn?.style ?? ""}`)}>
                <Icon name={bn?.icon} size="18" />
                <span style={{ fontSize: "11px", fontWeight: "600" }}>
                  {bn?.label}
                </span>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(TechnicianPortal);
