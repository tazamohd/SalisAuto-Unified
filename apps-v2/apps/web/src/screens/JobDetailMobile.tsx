/**
 * JobDetailMobile — GENERATED from project/JobDetail.Mobile.dc.html by tools/dc2tsx.mjs.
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

class JobDetailMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,data:null};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;
    const t=s=>rtl&&D?(D.AR[s]||s):s;
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:4px 12px;font-size:12px;font-weight:600;background:"+bg+";color:"+fg+";text-transform:capitalize";
    const j=(D?D.JOBS:[])[3]||{id:"D8C1B6F4",cust:"Mohammed Hassan",veh:"Lexus ES 350 2020",st:"in_progress"};
    const stB=D?D.ST_BADGE:{},st=stB[j.st]||["rgba(10,94,215,.1)","#0A5ED7"];
    const dotDone="width:24px;height:24px;border-radius:50%;background:var(--salis-gradient);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0";
    const dotPend="width:24px;height:24px;border-radius:50%;background:var(--surface-inset);border:1.5px solid var(--border-strong);color:var(--text-muted);display:flex;align-items:center;justify-content:center;flex-shrink:0";
    const steps=[["CheckCircle","Vehicle Checked In","Jul 18, 9:02 AM",true],["SearchCheck","Diagnostics Started","Jul 18, 9:40 AM",true],["Package","Parts Ordered","Jul 18, 11:15 AM",true],["Wrench","Repair In Progress","Jul 19, 8:30 AM",true],["ShieldCheck","Quality Check","Pending",false],["Car","Ready for Delivery","Pending",false]];
    const timeline=steps.map((s,i)=>({icon:s[0],label:t(s[1]),time:s[3]?s[2]:t(s[2]),hasLine:i<steps.length-1,dotStyle:s[3]?dotDone:dotPend}));
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",backChev:rtl?"ArrowRight":"ArrowLeft",
      themeIcon:dark?"Sun":"Moon",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      job:{id:j.id,cust:j.cust,veh:j.veh,st:t(j.st.replace(/_/g," ")),stStyle:pill(st[0],st[1])},
      tech:{name:"Yousef Al-Otaibi",initial:"Y"},
      parts:[{name:t("Oil Filter"),price:"SAR 85"},{name:t("Brake Pads"),price:"SAR 310"},{name:t("Air Filter"),price:"SAR 95"}],
      timeline,
      t:{timeline:t("Timeline"),assignedTech:t("Assigned Technician"),partsUsed:t("Parts Used"),laborCost:t("Labor Cost"),partsCost:t("Parts Cost"),totalCost:t("Total Cost"),print:t("Print Job Card")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Job-Detail-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
          <a href={"/job-cards"} aria-label="Back" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", color: "var(--text-primary)", flexShrink: "0" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <p dir="ltr" style={{ margin: "0", flex: "1", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)", fontFamily: "var(--font-mono)" }}>
            {V.job?.id}
          </p>
          <button onClick={V.toggleTheme} aria-label="Toggle theme" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "16px", animation: "fadeUp .3s ease" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
              <div>
                <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                  {V.job?.cust}
                </p>
                <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                  {V.job?.veh}
                </p>
              </div>
              <span style={css(V.job?.stStyle)}>
                {V.job?.st}
              </span>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 14px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.timeline}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                {list(V.timeline).map((s: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", gap: "12px" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <span style={css(s?.dotStyle)}>
                          <Icon name={s?.icon} size="12" />
                        </span>
                        {s?.hasLine ? (
                          <>
                            <span style={{ width: "2px", flex: "1", minHeight: "18px", background: "var(--border-default)" }} />
                          </>
                        ) : null}
                      </div>
                      <div style={{ paddingBottom: "16px" }}>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {s?.label}
                        </p>
                        <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {s?.time}
                        </p>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 10px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.assignedTech}
              </h3>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700" }}>
                  {V.tech?.initial}
                </span>
                <span style={{ fontSize: "13px", color: "var(--text-body)" }}>
                  {V.tech?.name}
                </span>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 10px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.partsUsed}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {list(V.parts).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                      <span style={{ color: "var(--text-body)" }}>
                        {p?.name}
                      </span>
                      <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                        {p?.price}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "8px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-muted)" }}>
                <span>
                  {V.t?.laborCost}
                </span>
                <span>
                  SAR 350
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-muted)" }}>
                <span>
                  {V.t?.partsCost}
                </span>
                <span>
                  SAR 490
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)", paddingTop: "8px", borderTop: "1px solid var(--border-default)" }}>
                <span>
                  {V.t?.totalCost}
                </span>
                <span>
                  SAR 840
                </span>
              </div>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "46px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Printer" size="16" />
              {V.t?.print}
            </button>
          </div>
        </main>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(JobDetailMobile);
