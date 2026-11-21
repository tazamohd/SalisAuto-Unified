/**
 * TechnicianSchedule — GENERATED from project/TechnicianSchedule.dc.html by tools/dc2tsx.mjs.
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

class TechnicianSchedule extends DCLogic<Props, any> {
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
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Technicians"))};});
    const technicians=[
      {name:"Yousef Al-Otaibi",initial:"Y",specialty:t("Engine & Diagnostics"),utilization:85,jobs:[
        {time:"8:30",customer:"Ahmed Al-Rashid",service:t("Maintenance")+" — Toyota Camry",style:"background:rgba(10,94,215,.1);color:var(--salis-blue)"},
        {time:"10:00",customer:"Mohammed Hassan",service:t("Diagnostics")+" — Lexus ES 350",style:"background:rgba(11,179,255,.1);color:#0BB3FF"},
        {time:"2:00",customer:"Sara Al-Mutairi",service:t("Inspection")+" — Ford Explorer",style:"background:rgba(10,94,215,.1);color:var(--salis-blue)"}]},
      {name:"Bandar Al-Qahtani",initial:"B",specialty:t("Body & Paint"),utilization:60,jobs:[
        {time:"9:00",customer:"Fatima Al-Zahrani",service:t("Body & Paint")+" — Nissan Patrol",style:"background:rgba(249,115,22,.1);color:#F97316"},
        {time:"1:30",customer:"Omar Al-Ghamdi",service:t("Paint Condition")+" — Hyundai Sonata",style:"background:rgba(249,115,22,.1);color:#F97316"}]},
      {name:"Faisal Al-Harbi",initial:"F",specialty:t("Electrical"),utilization:45,jobs:[
        {time:"9:30",customer:"Layla Al-Sulaiman",service:t("Battery")+" — GMC Yukon",style:"background:rgba(11,179,255,.1);color:#0BB3FF"},
        {time:"3:00",customer:"Noura Al-Harbi",service:t("Headlights")+" — Honda Accord",style:"background:rgba(11,179,255,.1);color:#0BB3FF"}]},
      {name:"Nasser Al-Dosari",initial:"N",specialty:t("Tires & Wheels"),utilization:30,jobs:[
        {time:"11:00",customer:"Fahad Al-Qahtani",service:t("Tire Service")+" — Kia Sportage",style:"background:rgba(100,116,139,.1);color:#64748B"}]}
    ];
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,technicians,
      t:{admin:t("ADMIN"),logout:t("Logout"),techSchedule:t("Technician Schedule"),todayDate:rtl?"الثلاثاء، 22 يوليو 2026":"Tuesday, Jul 22, 2026",
        assignJob:t("Assign Job"),utilization:t("Utilization")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Technician-Schedule" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="CalendarClock" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.techSchedule}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      {V.t?.todayDate}
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <button style={{ height: "40px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="Plus" size="16" />
                  {V.t?.assignJob}
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "20px" }}>
                {list(V.technicians).map((tech: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <span style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: "700", flexShrink: "0" }}>
                          {tech?.initial}
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                            {tech?.name}
                          </p>
                          <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {tech?.specialty}
                          </p>
                        </div>
                        <div style={{ textAlign: "end" }}>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: "16px", fontWeight: "900", color: "var(--salis-blue)" }}>
                            {tech?.utilization}
                            {"%"}
                          </span>
                          <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                            {V.t?.utilization}
                          </p>
                        </div>
                      </div>
                      <div style={{ height: "6px", borderRadius: "3px", background: "var(--surface-inset)" }}>
                        <div style={css(`height:100%;border-radius:3px;background:var(--salis-gradient);width:${tech?.utilization ?? ""}%;transition:width .3s ease`)} />
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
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
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(TechnicianSchedule);
