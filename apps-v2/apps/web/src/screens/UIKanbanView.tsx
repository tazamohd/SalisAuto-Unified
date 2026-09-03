/**
 * UIKanbanView — GENERATED from project/UI.KanbanView.dc.html by tools/dc2tsx.mjs.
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

class UIKanbanView extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:600;background:"+bg+";color:"+fg;
const columns=[
  {label:"Check-In",color:"#F97316",count:"3",items:[{id:"JC-001",title:"Oil change + filter",priority:"Medium",prStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),assignee:"Y",vehicle:"Camry 2022"},{id:"JC-004",title:"AC not cooling",priority:"High",prStyle:pill("rgba(249,115,22,.1)","#F97316"),assignee:"B",vehicle:"Patrol 2021"}]},
  {label:"In Repair",color:"#0A5ED7",count:"4",items:[{id:"JC-002",title:"Engine diagnostics",priority:"Urgent",prStyle:pill("rgba(249,115,22,.15)","#F97316"),assignee:"Y",vehicle:"Lexus 350"},{id:"JC-005",title:"Brake replacement",priority:"High",prStyle:pill("rgba(249,115,22,.1)","#F97316"),assignee:"N",vehicle:"Sonata 2023"}]},
  {label:"QC",color:"#0BB3FF",count:"2",items:[{id:"JC-003",title:"Transmission service",priority:"Medium",prStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),assignee:"F",vehicle:"Explorer 2022"}]},
  {label:"Ready",color:"#0A5ED7",count:"1",items:[{id:"JC-006",title:"Tire rotation",priority:"Low",prStyle:pill("rgba(100,116,139,.1)","#64748B"),assignee:"N",vehicle:"Sportage 2021"}]},
  {label:"Delivered",color:"#0B1F3B",count:"2",items:[{id:"JC-007",title:"Full service",priority:"Medium",prStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),assignee:"Y",vehicle:"Accord 2022"}]}
];const extra={columns,t:{title:"Kanban View"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Kanban View" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            <div style={{ display: "flex", gap: "16px", overflowX: "auto", paddingBottom: "8px" }}>
              {list(V.columns).map((col: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ flex: "0 0 280px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 14px", background: "var(--surface-card)", borderRadius: "12px", border: "1px solid var(--border-default)" }}>
                      <span style={css(`width:8px;height:8px;border-radius:50%;background:${col?.color ?? ""}`)} />
                      <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {col?.label}
                      </span>
                      <span style={{ marginInlineStart: "auto", fontSize: "11px", fontWeight: "600", padding: "2px 8px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                        {col?.count}
                      </span>
                    </div>
                    {list(col?.items).map((item: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg)"))} style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "14px", border: "1px solid var(--border-default)", cursor: "grab", transition: "all .15s" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                            <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                              {item?.id}
                            </span>
                            <span style={css(item?.prStyle)}>
                              {item?.priority}
                            </span>
                          </div>
                          <p style={{ margin: "0 0 6px", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                            {item?.title}
                          </p>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ width: "22px", height: "22px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9px", fontWeight: "700" }}>
                              {item?.assignee}
                            </span>
                            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                              {item?.vehicle}
                            </span>
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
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

export default withScreenRuntime(UIKanbanView);
