/**
 * UICharts — GENERATED from project/UI.Charts.dc.html by tools/dc2tsx.mjs.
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

class UICharts extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const bars=[["Mon",48,"#0A5ED7"],["Tue",72,"#0A5ED7"],["Wed",96,"#0A5ED7"],["Thu",84,"#0A5ED7"],["Fri",120,"#0A5ED7"],["Sat",62,"#0BB3FF"],["Sun",30,"#0BB3FF"]].map(b=>({label:b[0],h:String(b[1]),v:String(Math.round(b[1]/3)),color:b[2]}));
const C=2*Math.PI*52;const segs=[["Maintenance",35,"#0A5ED7"],["Repair",28,"#0BB3FF"],["Diagnostics",18,"#F97316"],["Other",19,"#0B1F3B"]];
let acc=0;const donut=segs.map(s=>{const len=C*s[1]/100;const seg={label:s[0],pct:String(s[1]),color:s[2],dash:len.toFixed(1)+" "+(C-len).toFixed(1),offset:(-acc).toFixed(1)};acc+=len;return seg;});
const progress=[["Revenue Target","SAR 1.28M / 1.5M",85,"#0A5ED7"],["Jobs Target","342 / 400",85,"#0BB3FF"],["Bay Utilization","86%",86,"#F97316"],["NPS Score","72 / 80",90,"#0B1F3B"]].map(p=>({label:p[0],display:p[1],pct:String(p[2]),color:p[3]}));
const extra={bars,donut,progress,t:{title:"Charts",area:"Revenue Trend",bar:"Jobs by Day",donut:"Service Mix",progress:"Targets"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Charts" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "20px" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "22px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 18px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.area}
              </h3>
              <svg viewBox="0 0 520 200" style={{ width: "100%", height: "auto", display: "block" }}>
                <defs>
                  <lineargradient id="cA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0A5ED7" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#0A5ED7" stopOpacity="0" />
                  </lineargradient>
                </defs>
                <path d="M20,158 C80,146 140,122 200,112 C260,102 320,90 380,68 C430,50 480,36 500,30 L500,172 L20,172 Z" fill="url(#cA)" />
                <path d="M20,158 C80,146 140,122 200,112 C260,102 320,90 380,68 C430,50 480,36 500,30" fill="none" stroke="#0A5ED7" strokeWidth="2.5" strokeLinecap="round" />
                <text x="20" y="190" fontSize="10" fill="#64748B" fontFamily="Inter,sans-serif">
                  Jan
                </text>
                <text x="200" y="190" fontSize="10" fill="#64748B" fontFamily="Inter,sans-serif">
                  Mar
                </text>
                <text x="380" y="190" fontSize="10" fill="#64748B" fontFamily="Inter,sans-serif">
                  May
                </text>
                <text x="486" y="190" fontSize="10" fill="#64748B" fontFamily="Inter,sans-serif">
                  Jul
                </text>
              </svg>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "22px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 18px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.bar}
              </h3>
              <div style={{ display: "flex", alignItems: "flex-end", gap: "12px", height: "160px" }}>
                {list(V.bars).map((b: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)" }}>
                        {b?.v}
                      </span>
                      <div style={css(`width:100%;height:${b?.h ?? ""}px;background:${b?.color ?? ""};border-radius:6px 6px 0 0`)} />
                      <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                        {b?.label}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "22px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 18px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.donut}
              </h3>
              <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
                <svg viewBox="0 0 140 140" style={{ width: "150px", height: "150px", flexShrink: "0" }}>
                  {list(V.donut).map((d: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <circle cx="70" cy="70" r="52" fill="none" stroke={d?.color} strokeWidth="20" strokeDasharray={d?.dash} strokeDashoffset={d?.offset} transform="rotate(-90 70 70)" />
                    </React.Fragment>
                  ))}
                  <text x="70" y="66" fontSize="20" fontWeight="800" fill="var(--text-heading)" textAnchor="middle" fontFamily="Montserrat,Inter,sans-serif">
                    342
                  </text>
                  <text x="70" y="84" fontSize="10" fill="#64748B" textAnchor="middle" fontFamily="Inter,sans-serif">
                    jobs
                  </text>
                </svg>
                <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "10px" }}>
                  {list(V.donut).map((d: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={css(`width:9px;height:9px;border-radius:3px;background:${d?.color ?? ""};flex-shrink:0`)} />
                        <span style={{ flex: "1", fontSize: "12px", color: "var(--text-body)" }}>
                          {d?.label}
                        </span>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-muted)" }}>
                          {d?.pct}
                          {"%"}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "22px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 18px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.progress}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {list(V.progress).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "5px" }}>
                        <span style={{ color: "var(--text-body)" }}>
                          {p?.label}
                        </span>
                        <span style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-muted)" }}>
                          {p?.display}
                        </span>
                      </div>
                      <div style={{ height: "8px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                        <div style={css(`height:100%;width:${p?.pct ?? ""}%;background:${p?.color ?? ""};border-radius:9999px`)} />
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

export default withScreenRuntime(UICharts);
