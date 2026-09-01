/**
 * UIActivityFeed — GENERATED from project/UI.ActivityFeed.dc.html by tools/dc2tsx.mjs.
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

class UIActivityFeed extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const activities=[
  {user:"Khalid Al-Amri",action:"created job card",detail:"JC-A3F8B2C1 for Toyota Camry 2022",time:"2 min ago",icon:"Plus",dotBg:"#0A5ED7",dotFg:"#fff"},
  {user:"Yousef Al-Otaibi",action:"updated status to",detail:"In Progress — Engine diagnostics started",time:"15 min ago",icon:"Wrench",dotBg:"#0BB3FF",dotFg:"#fff"},
  {user:"System",action:"sent notification",detail:"Low stock alert: Brake Pads (18 remaining)",time:"1 hour ago",icon:"AlertTriangle",dotBg:"#F97316",dotFg:"#fff"},
  {user:"Ahmed Al-Rashid",action:"approved estimate",detail:"EST-0231 — SAR 1,250 for maintenance",time:"2 hours ago",icon:"Check",dotBg:"#0A5ED7",dotFg:"#fff"},
  {user:"Fatima Al-Zahrani",action:"scheduled appointment",detail:"Layla Al-Sulaiman — Jul 25, 10:00 AM",time:"3 hours ago",icon:"Calendar",dotBg:"#0BB3FF",dotFg:"#fff"},
  {user:"System",action:"generated invoice",detail:"INV-2026-0142 — SAR 1,840",time:"4 hours ago",icon:"FileText",dotBg:"#64748B",dotFg:"#fff"},
  {user:"Omar Al-Ghamdi",action:"added vehicle",detail:"Hyundai Sonata 2023 — RUH 3357",time:"Yesterday",icon:"Car",dotBg:"#0B1F3B",dotFg:"#fff"}
];const extra={activities,t:{title:"Activity Feed"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Activity Feed" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ maxWidth: "640px", display: "flex", flexDirection: "column", gap: "16px" }}>
            <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0", paddingInlineStart: "20px", borderInlineStart: "2px solid var(--border-default)" }}>
              {list(V.activities).map((a: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ position: "relative", padding: "0 0 20px 20px" }}>
                    <span style={css(`position:absolute;inset-inline-start:-9px;top:2px;width:16px;height:16px;border-radius:50%;background:${a?.dotBg ?? ""};border:2px solid var(--surface-card,var(--bg-page));display:flex;align-items:center;justify-content:center`)}>
                      <Icon name={a?.icon} size="8" style={css(`color:${a?.dotFg ?? ""}`)} />
                    </span>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px 14px", border: "1px solid var(--border-default)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                        <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {a?.user}
                        </span>
                        <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                          {a?.action}
                        </span>
                      </div>
                      <p style={{ margin: "0", fontSize: "12px", color: "var(--text-body)" }}>
                        {a?.detail}
                      </p>
                      <span style={{ display: "block", marginTop: "4px", fontSize: "10px", color: "var(--text-faint)" }}>
                        {a?.time}
                      </span>
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIActivityFeed);
