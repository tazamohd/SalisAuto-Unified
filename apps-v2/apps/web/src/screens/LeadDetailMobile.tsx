/**
 * LeadDetailMobile — GENERATED from project/LeadDetail.Mobile.dc.html by tools/dc2tsx.mjs.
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

class LeadDetailMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en"
  };

  state={dark:null,lang:null,data:null};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
    const timeline=[
      {title:t("Proposal Sent"),date:"Jul 18, 2026",desc:"Sent service agreement proposal",color:"#0A5ED7"},
      {title:t("Meeting"),date:"Jul 15, 2026",desc:"On-site visit at headquarters",color:"#0BB3FF"},
      {title:t("Phone Call"),date:"Jul 12, 2026",desc:"Initial discovery call",color:"#0BB3FF"},
      {title:t("Lead Created"),date:"Jul 10, 2026",desc:"Referred by Ahmed Al-Rashid",color:"#64748B"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      timeline,
      t:{title:t("Lead Details"),qualified:t("Qualified"),edit:t("Edit"),convert:t("Convert"),contact:t("Contact"),email:t("Email"),phone:t("Phone"),location:t("Location"),deal:t("Deal Information"),value:t("Deal Value"),prob:t("Probability"),close:t("Expected Close"),score:t("Lead Score"),activity:t("Activity"),notes:t("Notes"),addNote:t("Add a note...")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="LeadDetail-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
          <a href={"/lead-pipeline"} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", color: "var(--text-primary)", flexShrink: "0" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <p style={{ margin: "0", flex: "1", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.title}
          </p>
          <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "16px", animation: "fadeUp .3s ease" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ width: "48px", height: "48px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", fontWeight: "700", flexShrink: "0", boxShadow: "0 8px 16px rgba(10,94,215,.25)" }}>
                H
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <h1 style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                  Huda Al-Rashid
                </h1>
                <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                  Riyadh Motors Group
                </p>
              </div>
              <span style={{ display: "inline-flex", alignItems: "center", borderRadius: "9999px", padding: "3px 10px", fontSize: "12px", fontWeight: "600", background: "rgba(11,179,255,.1)", color: "#0BB3FF" }}>
                {V.t?.qualified}
              </span>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button style={{ flex: "1", height: "40px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                <Icon name="Edit" size="14" />
                {V.t?.edit}
              </button>
              <button style={{ flex: "1", height: "40px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                <Icon name="ArrowRight" size="14" />
                {V.t?.convert}
              </button>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.contact}
              </h3>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                  <Icon name="Mail" size="14" />
                </span>
                <div>
                  <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                    {V.t?.email}
                  </p>
                  <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                    huda@riyadhmotors.sa
                  </p>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                  <Icon name="Phone" size="14" />
                </span>
                <div>
                  <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                    {V.t?.phone}
                  </p>
                  <p dir="ltr" style={{ margin: "0", fontSize: "13px", fontFamily: "var(--font-mono)", color: "var(--text-body)" }}>
                    +966 50 445 7821
                  </p>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                  <Icon name="MapPin" size="14" />
                </span>
                <div>
                  <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                    {V.t?.location}
                  </p>
                  <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                    Riyadh, Saudi Arabia
                  </p>
                </div>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "10px" }}>
              <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.deal}
              </h3>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                  {V.t?.value}
                </span>
                <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                  SAR 120,000
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                  {V.t?.prob}
                </span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--salis-blue)" }}>
                  75%
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                  {V.t?.close}
                </span>
                <span style={{ fontSize: "13px", color: "var(--text-body)" }}>
                  Sep 1, 2026
                </span>
              </div>
              <div>
                <p style={{ margin: "0 0 4px", fontSize: "13px", color: "var(--text-muted)" }}>
                  {V.t?.score}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <div style={{ flex: "1", height: "6px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                    <div style={{ height: "100%", width: "91%", background: "var(--salis-gradient-r)", borderRadius: "9999px" }} />
                  </div>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--salis-blue)" }}>
                    91
                  </span>
                </div>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.activity}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0", paddingInlineStart: "16px", borderInlineStart: "2px solid var(--border-default)" }}>
                {list(V.timeline).map((ev: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ position: "relative", padding: "0 0 16px 16px" }}>
                      <span style={css(`position:absolute;inset-inline-start:-6px;top:2px;width:10px;height:10px;border-radius:50%;background:${ev?.color ?? ""};border:2px solid var(--surface-card)`)} />
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {ev?.title}
                      </p>
                      <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                        {ev?.desc}
                      </p>
                      <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-faint)" }}>
                        {ev?.date}
                      </p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 10px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.notes}
              </h3>
              <div style={{ background: "var(--surface-inset)", borderRadius: "10px", padding: "10px", border: "1px solid var(--border-default)", marginBottom: "10px" }}>
                <p style={{ margin: "0", fontSize: "12px", color: "var(--text-body)" }}>
                  Interested in comprehensive fleet maintenance package. Has 45+ vehicles across 3 locations.
                </p>
                <p style={{ margin: "4px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                  Khalid Al-Amri · Jul 18, 2026
                </p>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <input placeholder={V.t?.addNote} style={{ flex: "1", height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                <button style={{ height: "40px", width: "40px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                  <Icon name="Send" size="16" />
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(LeadDetailMobile);
