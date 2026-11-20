/**
 * LeadPipelineMobile — GENERATED from project/LeadPipeline.Mobile.dc.html by tools/dc2tsx.mjs.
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

class LeadPipelineMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,open:null,data:null,drawer:false};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const MH=D?D.MOBILE_HREF:{};const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="lead-pipeline";return{label:t(it.l),icon:g.icon,href:MH[it.r]||it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const leads=D?D.LEADS:[];
    const stages=[{key:"new",label:t("New Leads"),color:"#F97316"},{key:"qualified",label:t("Qualified"),color:"#0BB3FF"},{key:"proposal",label:t("Proposal"),color:"#0A5ED7"},{key:"negotiation",label:t("Negotiation"),color:"#0B1F3B"},{key:"won",label:t("Won"),color:"#0A5ED7"},{key:"lost",label:t("Lost"),color:"#64748B"}];
    const columns=stages.map(s=>{const items=leads.filter(l=>l.stage===s.key);return{label:s.label,count:String(items.length),dotStyle:"width:8px;height:8px;border-radius:50%;background:"+s.color+";flex-shrink:0",leads:items.map(l=>({open:()=>this.navigate("/lead-detail"),name:l.name,company:l.company,value:l.value,date:l.date,initial:l.name[0]}))};}).filter(c=>c.leads.length>0);
    const totalValue=leads.reduce((s,l)=>s+parseInt(l.value.replace(/[^0-9]/g,"")),0);
    const stats=[{label:t("Leads"),value:String(leads.length)},{label:t("Pipeline Value"),value:"SAR "+Math.round(totalValue/1000)+"K"},{label:t("Active Deals"),value:String(leads.filter(l=>!["won","lost"].includes(l.stage)).length)},{label:t("Won"),value:String(leads.filter(l=>l.stage==="won").length)}];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",drawerOpen:this.state.drawer,
      openDrawer:()=>this.setState({drawer:true}),closeDrawer:()=>this.setState({drawer:false}),
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,columns,stats,
      t:{title:t("Lead Pipeline"),logout:t("Logout"),addLead:t("Add Lead")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="LeadPipeline-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
          <button onClick={V.openDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
            <Icon name="Menu" size="20" />
          </button>
          <p style={{ margin: "0", flex: "1", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.title}
          </p>
          <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease" }}>
            <div className={"hscroll"} style={{ display: "flex", gap: "10px", overflowX: "auto", margin: "0 -16px", padding: "0 16px 4px" }}>
              {list(V.stats).map((s: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ flex: "0 0 140px", background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                      {s?.label}
                    </span>
                    <h4 style={{ margin: "4px 0 0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {s?.value}
                    </h4>
                  </div>
                </React.Fragment>
              ))}
            </div>
            <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "44px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Plus" size="16" />
              {V.t?.addLead}
            </button>
            <div className={"hscroll"} style={{ display: "flex", gap: "12px", overflowX: "auto", margin: "0 -16px", padding: "0 16px 8px", scrollSnapType: "x mandatory", minHeight: "400px", alignItems: "flex-start" }}>
              {list(V.columns).map((col: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ scrollSnapAlign: "start", flex: "0 0 85%", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 12px", background: "var(--surface-card)", borderRadius: "12px", border: "1px solid var(--border-default)" }}>
                      <span style={css(col?.dotStyle)} />
                      <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {col?.label}
                      </span>
                      <span style={{ marginInlineStart: "auto", fontSize: "11px", fontWeight: "600", padding: "2px 8px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                        {col?.count}
                      </span>
                    </div>
                    {list(col?.leads).map((lead: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div onClick={lead?.open} style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "14px", border: "1px solid var(--border-default)", cursor: "pointer" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                            <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                              {lead?.initial}
                            </span>
                            <div style={{ flex: "1", minWidth: "0" }}>
                              <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                                {lead?.name}
                              </p>
                              <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                                {lead?.company}
                              </p>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                              {lead?.value}
                            </span>
                            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                              {lead?.date}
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
        </main>
        {V.drawerOpen ? (
          <>
            <div onClick={V.closeDrawer} style={{ position: "fixed", inset: "0", background: "rgba(0,0,0,.45)", zIndex: "20" }} />
            <aside style={{ position: "fixed", top: "0", bottom: "0", insetInlineStart: "0", width: "78%", maxWidth: "300px", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", zIndex: "21", boxShadow: "var(--shadow-lg)" }}>
              <div style={{ padding: "14px 12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "1", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                    {V.userInitial}
                  </span>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                      {V.userName}
                    </p>
                    <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                      PRO
                    </span>
                  </div>
                </div>
                <button onClick={V.closeDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
                  <Icon name="X" size="18" />
                </button>
              </div>
              <nav style={{ flex: "1", padding: "8px 12px", overflowY: "auto" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  {list(V.navGroups).map((g: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div>
                        {" "}
                        <button onClick={g?.toggle} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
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
                <button onClick={V.toggleLang} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                  <Icon name="Globe" size="14" />
                  <span>
                    {V.langLabel}
                  </span>
                </button>
                <a href={"/login"} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)" }}>
                  <Icon name="LogOut" size="16" />
                  <span>
                    {V.t?.logout}
                  </span>
                </a>
              </div>
            </aside>
          </>
        ) : null}
      </div>
      </>
    );
  }
}

export default withScreenRuntime(LeadPipelineMobile);
