/**
 * Templates — GENERATED from project/Templates.dc.html by tools/dc2tsx.mjs.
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

class Templates extends DCLogic<Props, any> {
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
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="templates-admin";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
    const templates=[
      {name:t("Tax Invoice"),type:t("Invoice"),typeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),desc:t("ZATCA-compliant tax invoice template"),icon:"Receipt",previewBg:"linear-gradient(135deg,rgba(10,94,215,.08),rgba(11,179,255,.08))",previewFg:"#0A5ED7",lastEdit:"Jul 20, 2026"},
      {name:t("Service Estimate"),type:t("Estimate"),typeStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),desc:t("Detailed service cost estimate for customers"),icon:"FileText",previewBg:"linear-gradient(135deg,rgba(11,179,255,.08),rgba(10,94,215,.08))",previewFg:"#0BB3FF",lastEdit:"Jul 18, 2026"},
      {name:t("Job Card Print"),type:t("Job Card"),typeStyle:pill("rgba(249,115,22,.1)","#F97316"),desc:t("Workshop job card for printing"),icon:"ClipboardList",previewBg:"linear-gradient(135deg,rgba(249,115,22,.08),rgba(10,94,215,.05))",previewFg:"#F97316",lastEdit:"Jul 15, 2026"},
      {name:t("Welcome Email"),type:t("Email"),typeStyle:pill("rgba(11,31,59,.1)","#0B1F3B"),desc:t("New customer welcome email"),icon:"Mail",previewBg:"linear-gradient(135deg,rgba(11,31,59,.08),rgba(10,94,215,.05))",previewFg:"#0B1F3B",lastEdit:"Jul 12, 2026"},
      {name:t("Appointment Reminder"),type:t("SMS"),typeStyle:pill("rgba(100,116,139,.1)","#64748B"),desc:t("SMS template for appointment reminders"),icon:"MessageSquare",previewBg:"linear-gradient(135deg,rgba(100,116,139,.08),rgba(10,94,215,.05))",previewFg:"#64748B",lastEdit:"Jul 10, 2026"},
      {name:t("Delivery Receipt"),type:t("Receipt"),typeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),desc:t("Vehicle delivery acknowledgment receipt"),icon:"Car",previewBg:"linear-gradient(135deg,rgba(10,94,215,.08),rgba(11,179,255,.05))",previewFg:"#0A5ED7",lastEdit:"Jul 8, 2026"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,templates,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Templates"),subtitle:t("Administration"),createTpl:t("Create Template")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Templates" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
                      <Icon name="FileCode" size="28" />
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
                <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                  <Icon name="Plus" size="16" />
                  {V.t?.createTpl}
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "20px" }}>
                {list(V.templates).map((tpl: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", overflow: "hidden", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", cursor: "pointer", transition: "all .2s ease" }}>
                      <div style={css(`height:120px;background:${tpl?.previewBg ?? ""};display:flex;align-items:center;justify-content:center`)}>
                        <Icon name={tpl?.icon} size="40" style={css(`color:${tpl?.previewFg ?? ""};opacity:.4`)} />
                      </div>
                      <div style={{ padding: "16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                          <span style={css(tpl?.typeStyle)}>
                            {tpl?.type}
                          </span>
                        </div>
                        <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {tpl?.name}
                        </h3>
                        <p style={{ margin: "4px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                          {tpl?.desc}
                        </p>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "12px" }}>
                          <span style={{ fontSize: "11px", color: "var(--text-faint)" }}>
                            {tpl?.lastEdit}
                          </span>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.12)"))} style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "rgba(10,94,215,.06)", color: "var(--salis-blue)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                              <Icon name="Edit" size="13" />
                            </button>
                            <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.12)"))} style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "rgba(10,94,215,.06)", color: "var(--salis-blue)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                              <Icon name="Copy" size="13" />
                            </button>
                          </div>
                        </div>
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

export default withScreenRuntime(Templates);
