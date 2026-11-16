/**
 * UIListView — GENERATED from project/UI.ListView.dc.html by tools/dc2tsx.mjs.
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

class UIListView extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const stA=pill("rgba(10,94,215,.1)","#0A5ED7");const stW=pill("rgba(249,115,22,.1)","#F97316");const stN=pill("rgba(100,116,139,.1)","#64748B");
const items=[
 {title:"JC-A3F8B2C1 — Toyota Camry 2022",meta:"Yousef Al-Otaibi · Maintenance · Bay 3",value:"SAR 1,840",status:"In Progress",stStyle:stA,icon:"ClipboardList",iconStyle:ic("rgba(10,94,215,.08)","#0A5ED7")},
 {title:"JC-B7D1E4A9 — Nissan Patrol 2021",meta:"Bandar Al-Qahtani · AC Service · Bay 1",value:"SAR 940",status:"QC",stStyle:stA,icon:"ClipboardList",iconStyle:ic("rgba(11,179,255,.08)","#0BB3FF")},
 {title:"JC-C2F9A013 — Lexus ES 350",meta:"Faisal Al-Harbi · Diagnostics · Bay 5",value:"SAR 620",status:"Waiting Parts",stStyle:stW,icon:"ClipboardList",iconStyle:ic("rgba(249,115,22,.08)","#F97316")},
 {title:"JC-D5A8C731 — Hyundai Sonata 2023",meta:"Nasser Al-Dosari · Brakes · Bay 2",value:"SAR 1,310",status:"In Progress",stStyle:stA,icon:"ClipboardList",iconStyle:ic("rgba(10,94,215,.08)","#0A5ED7")},
 {title:"JC-E1B4F620 — Ford Explorer 2022",meta:"Yousef Al-Otaibi · Transmission · Bay 4",value:"SAR 4,180",status:"In Progress",stStyle:stA,icon:"ClipboardList",iconStyle:ic("rgba(10,94,215,.08)","#0A5ED7")},
 {title:"JC-F8C2D145 — Kia Sportage 2021",meta:"Nasser Al-Dosari · Tires · Bay 6",value:"SAR 780",status:"Ready",stStyle:stA,icon:"ClipboardList",iconStyle:ic("rgba(11,179,255,.08)","#0BB3FF")},
 {title:"JC-G4E7B802 — Honda Accord 2022",meta:"Majed Al-Shehri · Full Service · Bay 1",value:"SAR 2,240",status:"Delivered",stStyle:stN,icon:"ClipboardList",iconStyle:ic("rgba(100,116,139,.08)","#64748B")}
];
const extra={items,t:{title:"List View",showing:"Showing 1–7 of 42"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="List View" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ maxWidth: "820px", background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
            {list(V.items).map((i: any, $index: number) => (
              <React.Fragment key={$index}>
                <div className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={{ display: "flex", alignItems: "center", gap: "14px", padding: "14px 20px", borderBottom: "1px solid var(--border-default)", cursor: "pointer", transition: "background .15s" }}>
                  <span style={css(i?.iconStyle)}>
                    <Icon name={i?.icon} size="16" />
                  </span>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <p style={{ margin: "0", fontSize: "14px", fontWeight: "500", color: "var(--text-heading)" }}>
                        {i?.title}
                      </p>
                      <span style={css(i?.stStyle)}>
                        {i?.status}
                      </span>
                    </div>
                    <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                      {i?.meta}
                    </p>
                  </div>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)", flexShrink: "0" }}>
                    {i?.value}
                  </span>
                  <Icon name="ChevronRight" size="15" style={{ color: "var(--text-muted)", flexShrink: "0" }} />
                </div>
              </React.Fragment>
            ))}
            <div style={{ padding: "12px 20px", display: "flex", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                {V.t?.showing}
              </span>
              <span style={{ flex: "1" }} />
              <div style={{ display: "flex", gap: "6px" }}>
                <button style={{ width: "30px", height: "30px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)" }}>
                  <Icon name="ChevronLeft" size="13" />
                </button>
                <button style={{ width: "30px", height: "30px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)" }}>
                  <Icon name="ChevronRight" size="13" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIListView);
