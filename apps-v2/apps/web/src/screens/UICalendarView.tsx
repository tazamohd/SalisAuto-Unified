/**
 * UICalendarView — GENERATED from project/UI.CalendarView.dc.html by tools/dc2tsx.mjs.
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


type Props = { [key: string]: any } & ScreenRuntime;

class UICalendarView extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const dayHeaders=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const events={21:"Oil Change - Camry",22:"Brake Insp - Patrol",25:"AC Service - Sonata",28:"Tire Rotation"};
const evColors={21:["rgba(10,94,215,.1)","#0A5ED7"],22:["rgba(249,115,22,.1)","#F97316"],25:["rgba(11,179,255,.1)","#0BB3FF"],28:["rgba(11,31,59,.1)","#0B1F3B"]};
const calDays=[];for(let i=0;i<35;i++){const d=i-2;const num=d>=1&&d<=31?String(d):"";const isToday=d===22;const ev=events[d];const ec=evColors[d]||["",""];calDays.push({num,bg:isToday?"rgba(10,94,215,.04)":"transparent",weight:isToday?"700":"400",color:num?(isToday?"var(--salis-blue)":"var(--text-body)"):"transparent",hasEvent:!!ev,event:ev||"",eventBg:ec[0],eventFg:ec[1]});}
const extra={dayHeaders,calDays,t:{title:"Calendar View"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Calendar View" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "28px", height: "28px", objectFit: "contain" }} />
            <span style={{ fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
              SALIS AUTO
            </span>
          </div>
          <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            ·
          </span>
          <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-body)" }}>
            {V.t?.title}
          </span>
          <div style={{ flex: "1" }} />
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ padding: "24px", animation: "fadeUp .3s ease" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                {V.t?.title}
              </h2>
              <span style={{ flex: "1" }} />
              <div style={{ display: "flex", gap: "6px" }}>
                <button style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)" }}>
                  <Icon name="ChevronLeft" size="14" />
                </button>
                <span style={{ display: "flex", alignItems: "center", padding: "0 14px", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                  July 2026
                </span>
                <button style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)" }}>
                  <Icon name="ChevronRight" size="14" />
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)" }}>
                {list(V.dayHeaders).map((dh: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ padding: "12px", textAlign: "center", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                      {dh}
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)" }}>
                {list(V.calDays).map((d: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(`min-height:80px;padding:6px;border-bottom:1px solid var(--border-default);border-inline-end:1px solid var(--border-default);background:${d?.bg ?? ""}`)}>
                      {" "}
                      <span style={css(`font-size:12px;font-weight:${d?.weight ?? ""};color:${d?.color ?? ""}`)}>
                        {d?.num}
                      </span>
                      {" "}
                      {d?.hasEvent ? (
                        <>
                          <div style={css(`margin-top:4px;padding:3px 6px;border-radius:4px;background:${d?.eventBg ?? ""};font-size:10px;font-weight:500;color:${d?.eventFg ?? ""};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`)}>
                            {d?.event}
                          </div>
                        </>
                      ) : null}
                      {" "}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UICalendarView);
