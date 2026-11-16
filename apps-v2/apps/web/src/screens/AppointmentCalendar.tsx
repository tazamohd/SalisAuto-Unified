/**
 * AppointmentCalendar — GENERATED from project/AppointmentCalendar.dc.html by tools/dc2tsx.mjs.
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

class AppointmentCalendar extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},view:"week",dayOffset:0};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;"+(active?"background:var(--salis-gradient);color:#fff":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Appointments"))};});
    const v=this.state.view;
    const viewTabs=["Day","Week","Month"].map(vv=>({label:t(vv),select:()=>this.setState({view:vv.toLowerCase()}),
      style:v===vv.toLowerCase()?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-body)"}));
    const dayNames=rtl?["أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"]:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
    const baseDate=new Date(2026,6,20+this.state.dayOffset);
    const startOfWeek=new Date(baseDate);startOfWeek.setDate(baseDate.getDate()-baseDate.getDay());
    const weekDays=Array.from({length:7},(_,i)=>{const d=new Date(startOfWeek);d.setDate(startOfWeek.getDate()+i);const isToday=d.getDate()===22&&d.getMonth()===6;
      return{dayName:dayNames[i],dayNum:String(d.getDate()),
        headerBg:isToday?"background:rgba(10,94,215,.06)":"",numColor:isToday?"color:var(--salis-blue)":"color:var(--text-heading)"};});
    const months=rtl?["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"]:["January","February","March","April","May","June","July","August","September","October","November","December"];
    const dateLabel=months[startOfWeek.getMonth()]+" "+startOfWeek.getDate()+"–"+(startOfWeek.getDate()+6)+", "+startOfWeek.getFullYear();
    const appts={
      "2-9":["Ahmed Al-Rashid",t("Maintenance"),"background:rgba(10,94,215,.15);color:var(--salis-blue);border-left:3px solid var(--salis-blue)"],
      "3-10":["Fatima Al-Zahrani",t("Inspection"),"background:rgba(11,179,255,.15);color:#0BB3FF;border-left:3px solid #0BB3FF"],
      "1-13":["Fahad Al-Qahtani",t("Tire Service"),"background:rgba(100,116,139,.12);color:#64748B;border-left:3px solid #64748B"],
      "4-15":["Noura Al-Harbi",t("Repair"),"background:rgba(249,115,22,.12);color:#F97316;border-left:3px solid #F97316"],
      "2-11":["Omar Al-Ghamdi",t("Diagnostics"),"background:rgba(10,94,215,.15);color:var(--salis-blue);border-left:3px solid var(--salis-blue)"],
      "5-9":["Mohammed Hassan",t("Oil Change"),"background:rgba(11,179,255,.15);color:#0BB3FF;border-left:3px solid #0BB3FF"],
      "0-14":["Sara Al-Mutairi",t("AC Service"),"background:rgba(10,94,215,.15);color:var(--salis-blue);border-left:3px solid var(--salis-blue)"]
    };
    const hours=["8:00 AM","9:00 AM","10:00 AM","11:00 AM","12:00 PM","1:00 PM","2:00 PM","3:00 PM","4:00 PM","5:00 PM"];
    const timeSlots=hours.map((time,hi)=>{const cells=Array.from({length:7},(_,di)=>{const key=di+"-"+(hi+8);const a=appts[key];
      return{hasAppt:!!a,apptName:a?a[0]:"",apptSvc:a?a[1]:"",apptStyle:a?a[2]:"",bg:di===2&&hi+8===22?"background:rgba(10,94,215,.03)":""};});
      return{time,cells};});
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      prevChev:rtl?"ChevronRight":"ChevronLeft",nextChev:rtl?"ChevronLeft":"ChevronRight",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,viewTabs,weekDays,timeSlots,dateLabel,isWeek:true,
      prevDay:()=>this.setState(s=>({dayOffset:s.dayOffset-7})),
      nextDay:()=>this.setState(s=>({dayOffset:s.dayOffset+7})),
      goToday:()=>this.setState({dayOffset:0}),
      t:{admin:t("ADMIN"),logout:t("Logout"),calendar:t("Calendar"),appointmentsTitle:t("Appointments"),
        today:t("Today"),newAppointment:t("New Appointment")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Appointment-Calendar" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "20px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="Calendar" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.calendar}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      {V.t?.appointmentsTitle}
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <div style={{ display: "flex", borderRadius: "8px", border: "1px solid var(--border-default)", overflow: "hidden" }}>
                  {list(V.viewTabs).map((vt: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <button onClick={vt?.select} style={css(`height:36px;padding:0 16px;border:none;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:600;${vt?.style ?? ""}`)}>
                        {vt?.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button onClick={V.prevDay} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon name={V.prevChev} size="16" />
                  </button>
                  <span style={{ fontFamily: "var(--font-display)", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)", minWidth: "160px", textAlign: "center" }}>
                    {V.dateLabel}
                  </span>
                  <button onClick={V.nextDay} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon name={V.nextChev} size="16" />
                  </button>
                  <button onClick={V.goToday} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 12px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-body)" }}>
                    {V.t?.today}
                  </button>
                </div>
                <button style={{ height: "40px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="Plus" size="16" />
                  {V.t?.newAppointment}
                </button>
              </div>
              {V.isWeek ? (
                <>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "60px repeat(7,1fr)", borderBottom: "1px solid var(--border-default)" }}>
                      <div style={{ padding: "12px 8px" }} />
                      {list(V.weekDays).map((wd: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={css(`padding:12px 8px;text-align:center;border-inline-start:1px solid var(--border-default);${wd?.headerBg ?? ""}`)}>
                            <p style={{ margin: "0", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)" }}>
                              {wd?.dayName}
                            </p>
                            <p style={css(`margin:2px 0 0;font-size:18px;font-weight:700;${wd?.numColor ?? ""}`)}>
                              {wd?.dayNum}
                            </p>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "60px repeat(7,1fr)", maxHeight: "520px", overflowY: "auto" }}>
                      {list(V.timeSlots).map((ts: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div dir="ltr" style={{ padding: "8px 4px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", height: "52px", display: "flex", alignItems: "flex-start", justifyContent: "flex-end" }}>
                            {ts?.time}
                          </div>
                          {list(ts?.cells).map((cell: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <div style={css(`border-inline-start:1px solid var(--border-default);border-bottom:1px solid var(--border-default);height:52px;padding:2px;position:relative;${cell?.bg ?? ""}`)}>
                                {cell?.hasAppt ? (
                                  <>
                                    <div style={css(`position:absolute;inset:2px;border-radius:6px;padding:4px 6px;display:flex;flex-direction:column;gap:1px;${cell?.apptStyle ?? ""}`)}>
                                      <span style={{ fontSize: "10px", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                        {cell?.apptName}
                                      </span>
                                      <span style={{ fontSize: "9px", opacity: ".8" }}>
                                        {cell?.apptSvc}
                                      </span>
                                    </div>
                                  </>
                                ) : null}
                              </div>
                            </React.Fragment>
                          ))}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(AppointmentCalendar);
