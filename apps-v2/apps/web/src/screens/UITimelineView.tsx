/**
 * UITimelineView — GENERATED from project/UI.TimelineView.dc.html by tools/dc2tsx.mjs.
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

class UITimelineView extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const events=[
  {title:"Check-In",desc:"Vehicle received",date:"Jul 21, 9:15 AM",color:"#0A5ED7"},
  {title:"Inspection",desc:"Multi-point check",date:"Jul 21, 10:30 AM",color:"#0BB3FF"},
  {title:"Estimate",desc:"SAR 1,250 approved",date:"Jul 21, 2:00 PM",color:"#F97316"},
  {title:"Repair",desc:"In progress",date:"Jul 22, 8:00 AM",color:"#0A5ED7"},
  {title:"QC",desc:"Pending",date:"—",color:"#CBD5E1"},
  {title:"Delivery",desc:"Scheduled",date:"Jul 23, 4:00 PM",color:"#CBD5E1"}
];const extra={events,t:{title:"Timeline View"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Timeline View" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ maxWidth: "800px", display: "flex", flexDirection: "column", gap: "16px" }}>
            <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)" }}>
              <div style={{ display: "flex", gap: "0", overflowX: "auto", paddingBottom: "8px" }}>
                {list(V.events).map((ev: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ flex: "0 0 180px", display: "flex", flexDirection: "column", alignItems: "center", gap: "0" }}>
                      <div style={css(`width:16px;height:16px;border-radius:50%;background:${ev?.color ?? ""};border:3px solid var(--surface-card);position:relative;z-index:1`)} />
                      <div style={{ width: "2px", height: "20px", background: "var(--border-default)" }} />
                      <div style={{ background: "var(--surface-inset)", borderRadius: "10px", padding: "12px", border: "1px solid var(--border-default)", width: "160px", textAlign: "center" }}>
                        <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {ev?.title}
                        </p>
                        <p style={{ margin: "4px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {ev?.desc}
                        </p>
                        <p style={{ margin: "4px 0 0", fontSize: "10px", color: "var(--text-faint)" }}>
                          {ev?.date}
                        </p>
                      </div>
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

export default withScreenRuntime(UITimelineView);
