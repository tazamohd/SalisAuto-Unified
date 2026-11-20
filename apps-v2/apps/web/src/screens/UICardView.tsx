/**
 * UICardView — GENERATED from project/UI.CardView.dc.html by tools/dc2tsx.mjs.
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

class UICardView extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const stA=pill("rgba(10,94,215,.1)","#0A5ED7");const stW=pill("rgba(249,115,22,.1)","#F97316");const stB=pill("rgba(11,179,255,.1)","#0BB3FF");const stN=pill("rgba(100,116,139,.1)","#64748B");
const tints=[["rgba(10,94,215,.08)","#0A5ED7"],["rgba(11,179,255,.08)","#0BB3FF"],["rgba(249,115,22,.08)","#F97316"],["rgba(11,31,59,.08)","#0B1F3B"]];
const raw=[
 ["Toyota Camry 2022","RUH 4821 · Maintenance","Yousef Al-Otaibi","SAR 1,840","In Progress",stA,"Car",0],
 ["Nissan Patrol 2021","RUH 9955 · AC Service","Bandar Al-Qahtani","SAR 940","QC",stB,"Car",1],
 ["Lexus ES 350","RUH 2214 · Diagnostics","Faisal Al-Harbi","SAR 620","Waiting Parts",stW,"Car",2],
 ["Hyundai Sonata 2023","RUH 3357 · Brakes","Nasser Al-Dosari","SAR 1,310","In Progress",stA,"Car",0],
 ["Ford Explorer 2022","RUH 7702 · Transmission","Yousef Al-Otaibi","SAR 4,180","In Progress",stA,"Car",3],
 ["Kia Sportage 2021","RUH 5518 · Tires","Nasser Al-Dosari","SAR 780","Ready",stB,"Car",1],
 ["Honda Accord 2022","RUH 8840 · Full Service","Majed Al-Shehri","SAR 2,240","Delivered",stN,"Car",2],
 ["GMC Yukon 2023","RUH 1163 · Inspection","Faisal Al-Harbi","SAR 460","Ready",stB,"Car",3]
];
const cards=raw.map(c=>({title:c[0],subtitle:c[1],assignee:c[2],initial:c[2][0],value:c[3],status:c[4],stStyle:c[5],icon:c[6],iconStyle:ic(tints[c[7]][0],tints[c[7]][1])}));
const extra={cards,t:{title:"Card View"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Card View" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "20px" }}>
            {list(V.cards).map((c: any, $index: number) => (
              <React.Fragment key={$index}>
                <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg);transform:translateY(-2px)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", cursor: "pointer", transition: "all .2s ease", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={css(c?.iconStyle)}>
                      <Icon name={c?.icon} size="16" />
                    </span>
                    <span style={{ flex: "1" }} />
                    <span style={css(c?.stStyle)}>
                      {c?.status}
                    </span>
                  </div>
                  <div>
                    <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {c?.title}
                    </h3>
                    <p style={{ margin: "3px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                      {c?.subtitle}
                    </p>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", paddingTop: "10px", borderTop: "1px solid var(--border-default)" }}>
                    <span style={{ width: "24px", height: "24px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9px", fontWeight: "700", flexShrink: "0" }}>
                      {c?.initial}
                    </span>
                    <span style={{ flex: "1", fontSize: "11px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {c?.assignee}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                      {c?.value}
                    </span>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UICardView);
