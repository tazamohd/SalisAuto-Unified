/**
 * PromptLibrary — GENERATED from project/PromptLibrary.dc.html by tools/dc2tsx.mjs.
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

class PromptLibrary extends DCLogic<Props, any> {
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
    const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="prompt-library";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:500;background:"+bg+";color:"+fg;
    const prompts=[
      {name:t("Monthly Revenue Summary"),category:t("Finance"),catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),preview:"Generate a comprehensive revenue breakdown by service type, branch, and customer segment for the current month.",uses:"124 uses",favIcon:"Star",favColor:"#F97316"},
      {name:t("Inventory Reorder Check"),category:t("Inventory"),catStyle:pill("rgba(249,115,22,.1)","#F97316"),preview:"List all parts below reorder level with supplier info and estimated delivery times.",uses:"89 uses",favIcon:"Star",favColor:"#F97316"},
      {name:t("Customer Follow-up Draft"),category:t("CRM"),catStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),preview:"Draft a follow-up email for customers who haven't visited in 60+ days.",uses:"67 uses",favIcon:"Star",favColor:"var(--text-faint)"},
      {name:t("Technician Schedule Optimizer"),category:t("Operations"),catStyle:pill("rgba(11,31,59,.1)","#0B1F3B"),preview:"Analyze current job assignments and suggest optimal technician allocation.",uses:"52 uses",favIcon:"Star",favColor:"var(--text-faint)"},
      {name:t("Tax Filing Checklist"),category:t("Accounting"),catStyle:pill("rgba(100,116,139,.1)","#64748B"),preview:"Generate a ZATCA VAT filing checklist with all required documents and calculations.",uses:"41 uses",favIcon:"Star",favColor:"#F97316"},
      {name:t("Job Card Summary"),category:t("Workshop"),catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),preview:"Summarize all active job cards with status, assigned technician, and ETA.",uses:"156 uses",favIcon:"Star",favColor:"#F97316"},
      {name:t("Performance Review"),category:t("HR"),catStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),preview:"Generate a performance review summary for a technician based on their metrics.",uses:"38 uses",favIcon:"Star",favColor:"var(--text-faint)"},
      {name:t("Fleet Report"),category:t("Fleet"),catStyle:pill("rgba(249,115,22,.1)","#F97316"),preview:"Create a detailed fleet maintenance report for a specific account.",uses:"45 uses",favIcon:"Star",favColor:"var(--text-faint)"},
      {name:t("Appointment Optimizer"),category:t("Scheduling"),catStyle:pill("rgba(11,31,59,.1)","#0B1F3B"),preview:"Analyze appointment patterns and suggest optimal time slots for next week.",uses:"33 uses",favIcon:"Star",favColor:"var(--text-faint)"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,prompts,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Prompt Library"),subtitle:t("AI Platform"),search:t("Search prompts..."),addPrompt:t("Add Prompt")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Prompt Library" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                {V.userInitial}
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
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
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                      <span>
                        {g?.label}
                      </span>
                      <span style={{ flex: "1" }} />
                      <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                    </button>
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
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="BookMarked" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.title}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                      {V.t?.subtitle}
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "10px" }}>
                  <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                    <Icon name="Search" size="15" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)" }} />
                    <input placeholder={V.t?.search} style={{ width: "220px", height: "36px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", paddingInlineStart: "32px", fontSize: "13px", color: "var(--text-primary)", outline: "none" }} />
                  </span>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Plus" size="16" />
                    {V.t?.addPrompt}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px" }}>
                {list(V.prompts).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg)"))} style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", cursor: "pointer", transition: "all .2s ease", display: "flex", flexDirection: "column", gap: "10px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={css(p?.catStyle)}>
                          {p?.category}
                        </span>
                        <span style={{ flex: "1" }} />
                        <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={css(`width:24px;height:24px;border:none;border-radius:6px;background:none;cursor:pointer;color:${p?.favColor ?? ""};display:flex;align-items:center;justify-content:center`)}>
                          <Icon name={p?.favIcon} size="14" />
                        </button>
                      </div>
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {p?.name}
                      </h3>
                      <p style={{ margin: "0", fontSize: "12px", color: "var(--text-muted)", display: "-webkit-box", WebkitLineClamp: "2", WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                        {p?.preview}
                      </p>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "11px", color: "var(--text-faint)" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                          <Icon name="Zap" size="10" />
                          {p?.uses}
                        </span>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(PromptLibrary);
