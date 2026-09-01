/**
 * UIMapView — GENERATED from project/UI.MapView.dc.html by tools/dc2tsx.mjs.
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

class UIMapView extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const pins=[
 {x:"180",y:"150",labelY:"128",color:"#0A5ED7",label:"Riyadh Main"},
 {x:"470",y:"215",labelY:"193",color:"#0BB3FF",label:"Riyadh North"},
 {x:"300",y:"350",labelY:"328",color:"#0A5ED7",label:"Jeddah"},
 {x:"620",y:"390",labelY:"368",color:"#F97316",label:"Dammam"},
 {x:"560",y:"110",labelY:"88",color:"#F97316",label:"Van #3"}
];
const legend=[{label:"Active branch",color:"#0A5ED7"},{label:"Secondary",color:"#0BB3FF"},{label:"Mobile unit / setup",color:"#F97316"}];
const locations=[
 {name:"Riyadh Main",detail:"Al-Olaya · 6 bays · 12 staff",dist:"0 km",color:"#0A5ED7"},
 {name:"Riyadh North",detail:"Al-Nakheel · 4 bays · 8 staff",dist:"14 km",color:"#0BB3FF"},
 {name:"Jeddah Branch",detail:"Al-Safa · 5 bays · 10 staff",dist:"842 km",color:"#0A5ED7"},
 {name:"Dammam Branch",detail:"Al-Faisaliah · 3 bays · setup",dist:"398 km",color:"#F97316"},
 {name:"Mobile Van #3",detail:"En route — Tariq Al-Dosari",dist:"6 km",color:"#F97316"}
];
const extra={pins,legend,locations,t:{title:"Map View",locations:"Locations"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Map View" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
        <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "20px", animation: "fadeUp .3s ease" }}>
          <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
            {V.t?.title}
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "20px", alignItems: "start" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden", position: "relative", height: "520px" }}>
              <svg viewBox="0 0 800 520" style={{ width: "100%", height: "100%", display: "block" }}>
                <rect width="800" height="520" fill="var(--surface-inset)" />
                <g stroke="var(--border-default)" strokeWidth="1" opacity="0.9">
                  <path d="M0,120 H800" />
                  <path d="M0,260 H800" />
                  <path d="M0,400 H800" />
                  <path d="M160,0 V520" />
                  <path d="M400,0 V520" />
                  <path d="M640,0 V520" />
                </g>
                <g stroke="#0A5ED7" strokeWidth="5" opacity="0.16" strokeLinecap="round">
                  <path d="M0,260 H800" />
                  <path d="M400,0 V520" />
                </g>
                {list(V.pins).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <g>
                      <circle cx={p?.x} cy={p?.y} r="22" fill={p?.color} opacity="0.14" />
                      <circle cx={p?.x} cy={p?.y} r="9" fill={p?.color} stroke="#fff" strokeWidth="2.5" />
                      <text x={p?.x} y={p?.labelY} fontSize="11" fontWeight="600" fill="var(--text-heading)" textAnchor="middle" fontFamily="Inter,sans-serif">
                        {p?.label}
                      </text>
                    </g>
                  </React.Fragment>
                ))}
              </svg>
              <div style={{ position: "absolute", top: "14px", insetInlineEnd: "14px", display: "flex", flexDirection: "column", gap: "6px" }}>
                <button style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)", boxShadow: "var(--shadow-sm)" }}>
                  <Icon name="Plus" size="14" />
                </button>
                <button style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)", boxShadow: "var(--shadow-sm)" }}>
                  <Icon name="Minus" size="14" />
                </button>
                <button style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)", boxShadow: "var(--shadow-sm)" }}>
                  <Icon name="Locate" size="14" />
                </button>
              </div>
              <div style={{ position: "absolute", bottom: "14px", insetInlineStart: "14px", padding: "10px 14px", borderRadius: "10px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow)", display: "flex", gap: "14px" }}>
                {list(V.legend).map((lg: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={css(`width:9px;height:9px;border-radius:50%;background:${lg?.color ?? ""}`)} />
                      <span style={{ fontSize: "11px", color: "var(--text-body)" }}>
                        {lg?.label}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.locations}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {list(V.locations).map((l: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3)"))} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", cursor: "pointer", transition: "all .15s" }}>
                        <span style={css(`width:9px;height:9px;border-radius:50%;background:${l?.color ?? ""};flex-shrink:0`)} />
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                            {l?.name}
                          </p>
                          <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {l?.detail}
                          </p>
                        </div>
                        <span style={{ fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--text-muted)", flexShrink: "0" }}>
                          {l?.dist}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIMapView);
