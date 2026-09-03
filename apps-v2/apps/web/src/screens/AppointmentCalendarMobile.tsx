/**
 * AppointmentCalendarMobile — GENERATED from project/AppointmentCalendar.Mobile.dc.html by tools/dc2tsx.mjs.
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

class AppointmentCalendarMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},weekOffset:0,selectedDay:2};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const dayNames=rtl?["أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"]:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
    const baseDate=new Date(2026,6,20+this.state.weekOffset*7);
    const startOfWeek=new Date(baseDate);startOfWeek.setDate(baseDate.getDate()-baseDate.getDay());
    const sel=this.state.selectedDay;
    const apptDays={2:true,3:true,5:true};
    const weekDays=Array.from({length:7},(_,i)=>{const d=new Date(startOfWeek);d.setDate(startOfWeek.getDate()+i);const on=i===sel;const hasAppts=!!apptDays[i];
      return{dayName:dayNames[i],dayNum:String(d.getDate()),hasDot:hasAppts&&!on,select:()=>this.setState({selectedDay:i}),
        style:on?"background:var(--salis-gradient);box-shadow:0 2px 8px rgba(10,94,215,.3)":"background:var(--surface-inset)",
        dayColor:on?"color:#fff":"color:var(--text-muted)",numStyle:on?"color:#fff":"color:var(--text-heading)"};});
    const months=rtl?["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"]:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const selDate=new Date(startOfWeek);selDate.setDate(startOfWeek.getDate()+sel);
    const dateLabel=months[selDate.getMonth()]+" "+selDate.getDate()+", "+selDate.getFullYear();
    const dayAppts={
      2:[{time:"9:00 AM",name:"Ahmed Al-Rashid",vehicle:"Toyota Camry 2022",service:t("Maintenance"),duration:"1h",style:"background:rgba(10,94,215,.12);color:var(--salis-blue);border-inline-start:3px solid var(--salis-blue)"},
         {time:"11:00 AM",name:"Omar Al-Ghamdi",vehicle:"Hyundai Sonata 2023",service:t("Diagnostics"),duration:"30m",style:"background:rgba(11,179,255,.12);color:#0BB3FF;border-inline-start:3px solid #0BB3FF"}],
      3:[{time:"10:30 AM",name:"Fatima Al-Zahrani",vehicle:"Nissan Patrol 2021",service:t("Inspection"),duration:"1h",style:"background:rgba(11,179,255,.12);color:#0BB3FF;border-inline-start:3px solid #0BB3FF"}],
      5:[{time:"9:00 AM",name:"Mohammed Hassan",vehicle:"Lexus ES 350 2020",service:t("Oil Change"),duration:"45m",style:"background:rgba(10,94,215,.12);color:var(--salis-blue);border-inline-start:3px solid var(--salis-blue)"},
         {time:"1:00 PM",name:"Fahad Al-Qahtani",vehicle:"Kia Sportage 2021",service:t("Tire Service"),duration:"1h",style:"background:rgba(100,116,139,.1);color:#64748B;border-inline-start:3px solid #64748B"},
         {time:"3:30 PM",name:"Noura Al-Harbi",vehicle:"Honda Accord 2022",service:t("Repair"),duration:"2h",style:"background:rgba(249,115,22,.1);color:#F97316;border-inline-start:3px solid #F97316"}]
    };
    const hours=["8:00 AM","9:00 AM","10:00 AM","11:00 AM","12:00 PM","1:00 PM","2:00 PM","3:00 PM","4:00 PM","5:00 PM"];
    const selAppts=dayAppts[sel]||[];
    const apptByTime={};selAppts.forEach(a=>apptByTime[a.time]=a);
    const daySlots=hours.map(time=>{const a=apptByTime[time];return a?{time,hasAppt:true,empty:false,name:a.name,vehicle:a.vehicle,service:a.service,duration:a.duration,apptStyle:a.style}:{time,hasAppt:false,empty:true};});
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",
      prevChev:rtl?"ChevronRight":"ChevronLeft",nextChev:rtl?"ChevronLeft":"ChevronRight",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      weekDays,daySlots,dateLabel,
      prevWeek:()=>this.setState(s=>({weekOffset:s.weekOffset-1})),
      nextWeek:()=>this.setState(s=>({weekOffset:s.weekOffset+1})),
      t:{calendar:t("Calendar"),available:t("Available"),today:t("Today")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Calendar-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/appointments"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.calendar}
            </h1>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
          <button style={{ width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(10,94,215,.3)" }}>
            <Icon name="Plus" size="18" />
          </button>
        </div>
        <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-card)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
            <button onClick={V.prevWeek} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name={V.prevChev} size="14" />
            </button>
            <span style={{ fontFamily: "var(--font-display)", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
              {V.dateLabel}
            </span>
            <button onClick={V.nextWeek} style={{ width: "28px", height: "28px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name={V.nextChev} size="14" />
            </button>
          </div>
          <div style={{ display: "flex", gap: "4px" }}>
            {list(V.weekDays).map((wd: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={wd?.select} style={css(`flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 0;border-radius:10px;border:none;cursor:pointer;${wd?.style ?? ""}`)}>
                  <span style={css(`font-family:var(--font-action);font-size:10px;font-weight:500;${wd?.dayColor ?? ""}`)}>
                    {wd?.dayName}
                  </span>
                  <span style={css(`font-size:15px;font-weight:700;${wd?.numStyle ?? ""}`)}>
                    {wd?.dayNum}
                  </span>
                  {wd?.hasDot ? (
                    <>
                      <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "var(--salis-blue)" }} />
                    </>
                  ) : null}
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          {list(V.daySlots).map((slot: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
                <span dir="ltr" style={{ width: "50px", flexShrink: "0", fontFamily: "var(--font-mono)", fontSize: "11px", fontWeight: "600", color: "var(--text-muted)", paddingTop: "10px" }}>
                  {slot?.time}
                </span>
                {slot?.hasAppt ? (
                  <>
                    <div style={css(`flex:1;border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:4px;${slot?.apptStyle ?? ""}`)}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: "13px", fontWeight: "600" }}>
                          {slot?.name}
                        </span>
                        <span style={{ fontSize: "10px", fontWeight: "500", opacity: ".8" }}>
                          {slot?.duration}
                        </span>
                      </div>
                      <span style={{ fontSize: "12px", opacity: ".8" }}>
                        {slot?.vehicle}
                        {" · "}
                        {slot?.service}
                      </span>
                    </div>
                  </>
                ) : null}
                {slot?.empty ? (
                  <>
                    <div style={{ flex: "1", height: "44px", borderRadius: "8px", border: "1px dashed var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-faint)", fontSize: "11px" }}>
                      {V.t?.available}
                    </div>
                  </>
                ) : null}
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(AppointmentCalendarMobile);
