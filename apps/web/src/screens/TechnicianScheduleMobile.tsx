/**
 * TechnicianScheduleMobile — GENERATED from project/TechnicianSchedule.Mobile.dc.html by tools/dc2tsx.mjs.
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

class TechnicianScheduleMobile extends DCLogic<Props, any> {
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
    const technicians=[
      {name:"Yousef Al-Otaibi",initial:"Y",specialty:t("Engine & Diagnostics"),utilization:85,jobs:[
        {time:"8:30",customer:"Ahmed Al-Rashid",service:t("Maintenance")+" — Toyota Camry",style:"background:rgba(10,94,215,.1);color:var(--salis-blue)"},
        {time:"10:00",customer:"Mohammed Hassan",service:t("Diagnostics")+" — Lexus ES 350",style:"background:rgba(11,179,255,.1);color:#0BB3FF"},
        {time:"2:00",customer:"Sara Al-Mutairi",service:t("Inspection")+" — Ford Explorer",style:"background:rgba(10,94,215,.1);color:var(--salis-blue)"}]},
      {name:"Bandar Al-Qahtani",initial:"B",specialty:t("Body & Paint"),utilization:60,jobs:[
        {time:"9:00",customer:"Fatima Al-Zahrani",service:t("Body & Paint")+" — Nissan Patrol",style:"background:rgba(249,115,22,.1);color:#F97316"},
        {time:"1:30",customer:"Omar Al-Ghamdi",service:t("Paint Condition")+" — Hyundai",style:"background:rgba(249,115,22,.1);color:#F97316"}]},
      {name:"Faisal Al-Harbi",initial:"F",specialty:t("Electrical"),utilization:45,jobs:[
        {time:"9:30",customer:"Layla Al-Sulaiman",service:t("Battery")+" — GMC Yukon",style:"background:rgba(11,179,255,.1);color:#0BB3FF"}]},
      {name:"Nasser Al-Dosari",initial:"N",specialty:t("Tires & Wheels"),utilization:30,jobs:[
        {time:"11:00",customer:"Fahad Al-Qahtani",service:t("Tire Service")+" — Kia Sportage",style:"background:rgba(100,116,139,.1);color:#64748B"}]}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      technicians,t:{techSchedule:t("Technician Schedule"),todayDate:rtl?"الثلاثاء، 22 يوليو":"Tue, Jul 22"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="TechSchedule-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/technicians"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.techSchedule}
            </h1>
            <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              {V.t?.todayDate}
            </p>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
          <button style={{ width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(10,94,215,.3)" }}>
            <Icon name="Plus" size="18" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          {list(V.technicians).map((tech: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", flexShrink: "0" }}>
                    {tech?.initial}
                  </span>
                  <div style={{ flex: "1" }}>
                    <p style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {tech?.name}
                    </p>
                    <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      {tech?.specialty}
                    </p>
                  </div>
                  <div style={{ textAlign: "end" }}>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "15px", fontWeight: "900", color: "var(--salis-blue)" }}>
                      {tech?.utilization}
                      {"%"}
                    </span>
                  </div>
                </div>
                <div style={{ height: "4px", borderRadius: "2px", background: "var(--surface-inset)" }}>
                  <div style={css(`height:100%;border-radius:2px;background:var(--salis-gradient);width:${tech?.utilization ?? ""}%`)} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {list(tech?.jobs).map((j: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={css(`display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;${j?.style ?? ""}`)}>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "10px", fontWeight: "600", flexShrink: "0" }}>
                          {j?.time}
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {j?.customer}
                          </p>
                          <p style={{ margin: "1px 0 0", fontSize: "10px", opacity: ".8" }}>
                            {j?.service}
                          </p>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(TechnicianScheduleMobile);
