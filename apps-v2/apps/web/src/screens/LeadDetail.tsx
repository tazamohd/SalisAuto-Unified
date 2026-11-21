/**
 * LeadDetail — GENERATED from project/LeadDetail.dc.html by tools/dc2tsx.mjs.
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


type Props = { theme?: any; lang?: any; userName?: any; [key: string]: any } & ScreenRuntime;

class LeadDetail extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,open:null,data:null};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;
    const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="lead-pipeline";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const timeline=[
      {title:t("Proposal Sent"),date:"Jul 18, 2026",desc:"Sent comprehensive service agreement proposal via email",color:"#0A5ED7"},
      {title:t("Meeting"),date:"Jul 15, 2026",desc:"On-site visit at Riyadh Motors Group headquarters",color:"#0BB3FF"},
      {title:t("Phone Call"),date:"Jul 12, 2026",desc:"Initial discovery call — discussed fleet size and requirements",color:"#0BB3FF"},
      {title:t("Lead Created"),date:"Jul 10, 2026",desc:"Referred by Ahmed Al-Rashid (existing customer)",color:"#64748B"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,timeline,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),backToLeads:t("Lead Pipeline"),qualified:t("Qualified"),edit:t("Edit"),convertOpp:t("Convert to Opportunity"),contactInfo:t("Contact Information"),email:t("Email"),phone:t("Phone"),location:t("Location"),source:t("Lead Source"),dealInfo:t("Deal Information"),dealValue:t("Deal Value"),probability:t("Probability"),expectedClose:t("Expected Close"),lastContact:t("Last Contact"),leadScore:t("Lead Score"),activityTimeline:t("Activity Timeline"),notes:t("Notes"),addNote:t("Add a note..."),send:t("Send")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Lead Detail" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                {V.userInitial}
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {V.userName}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "rgba(10,94,215,.12)", color: "var(--salis-blue)" }}>
                    {V.t?.admin}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                    PRO
                  </span>
                </div>
              </div>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", overflowY: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {list(V.navGroups).map((g: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div>
                    {" "}
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                      <span>
                        {g?.label}
                      </span>
                      <span style={{ flex: "1" }} />
                      <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                    </button>
                    {" "}
                    {g?.open ? (
                      <>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "2px" }}>
                          {list(g?.items).map((it: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <a href={it?.href} style={css(it?.style)}>
                                <Icon name={it?.icon} size="14" />
                                <span>
                                  {it?.label}
                                </span>
                              </a>
                            </React.Fragment>
                          ))}
                        </div>
                      </>
                    ) : null}
                    {" "}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </nav>
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="16" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <a href={"/lead-pipeline"} className={cx(undefined, pseudo("hover", "text-decoration:underline"))} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", color: "var(--salis-blue)" }}>
              <Icon name={V.backChev} size="14" />
              {V.t?.backToLeads}
            </a>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} aria-label="Toggle theme" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "960px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                <span style={{ width: "56px", height: "56px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "22px", fontWeight: "700", flexShrink: "0", boxShadow: "0 8px 20px rgba(10,94,215,.25)" }}>
                  H
                </span>
                <div style={{ flex: "1", minWidth: "0" }}>
                  <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    Huda Al-Rashid
                  </h1>
                  <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                    Riyadh Motors Group
                  </p>
                </div>
                <span style={{ display: "inline-flex", alignItems: "center", borderRadius: "9999px", padding: "4px 14px", fontSize: "13px", fontWeight: "600", background: "rgba(11,179,255,.1)", color: "#0BB3FF" }}>
                  {V.t?.qualified}
                </span>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 14px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", color: "var(--salis-blue)" }}>
                    <Icon name="Edit" size="14" />
                    {V.t?.edit}
                  </button>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="ArrowRight" size="14" />
                    {V.t?.convertOpp}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 16px", fontSize: "17px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.contactInfo}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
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
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                        <Icon name="Globe" size="14" />
                      </span>
                      <div>
                        <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.source}
                        </p>
                        <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                          Referral
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 16px", fontSize: "17px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.dealInfo}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                        {V.t?.dealValue}
                      </span>
                      <span dir="ltr" style={{ fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-mono)", color: "var(--text-heading)" }}>
                        SAR 120,000
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                        {V.t?.probability}
                      </span>
                      <span style={{ fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-mono)", color: "var(--salis-blue)" }}>
                        75%
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                        {V.t?.expectedClose}
                      </span>
                      <span style={{ fontSize: "14px", color: "var(--text-body)" }}>
                        Sep 1, 2026
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                        {V.t?.lastContact}
                      </span>
                      <span style={{ fontSize: "14px", color: "var(--text-body)" }}>
                        Jul 18, 2026
                      </span>
                    </div>
                    <div>
                      <p style={{ margin: "0 0 4px", fontSize: "13px", color: "var(--text-muted)" }}>
                        {V.t?.leadScore}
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
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ margin: "0 0 16px", fontSize: "17px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.activityTimeline}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "0", paddingInlineStart: "20px", borderInlineStart: "2px solid var(--border-default)" }}>
                  {list(V.timeline).map((ev: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ position: "relative", padding: "0 0 20px 20px" }}>
                        <span style={css(`position:absolute;inset-inline-start:-7px;top:2px;width:12px;height:12px;border-radius:50%;background:${ev?.color ?? ""};border:2px solid var(--surface-card)`)} />
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                          <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {ev?.title}
                          </span>
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                            {ev?.date}
                          </span>
                        </div>
                        <p style={{ margin: "0", fontSize: "13px", color: "var(--text-muted)" }}>
                          {ev?.desc}
                        </p>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ margin: "0 0 16px", fontSize: "17px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.notes}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div style={{ background: "var(--surface-inset)", borderRadius: "10px", padding: "12px", border: "1px solid var(--border-default)" }}>
                    <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                      Interested in comprehensive fleet maintenance package. Has 45+ vehicles across 3 locations. Decision maker confirmed. Budget approved for Q3.
                    </p>
                    <p style={{ margin: "6px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      Khalid Al-Amri · Jul 18, 2026
                    </p>
                  </div>
                  <div style={{ background: "var(--surface-inset)", borderRadius: "10px", padding: "12px", border: "1px solid var(--border-default)" }}>
                    <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                      Initial meeting went well. They need customized reporting. Pricing discussion scheduled for next week.
                    </p>
                    <p style={{ margin: "6px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      Khalid Al-Amri · Jul 12, 2026
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
                  <input placeholder={V.t?.addNote} style={{ flex: "1", height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none" }} />
                  <button style={{ height: "40px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px" }}>
                    <Icon name="Send" size="14" style={{ verticalAlign: "-2px", marginInlineEnd: "4px" }} />
                    {V.t?.send}
                  </button>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(LeadDetail);
