/**
 * Dashboard — GENERATED from project/Dashboard.dc.html by tools/dc2tsx.mjs.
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

class Dashboard extends DCLogic<Props, any> {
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
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];
    const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{
      const isOpen=open.includes(g.label);
      return {label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),
        toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),
        items:g.items.map(it=>{
          const on=it.r==="dashboard";
          return {label:t(it.l),icon:g.icon,href:it.href||"#",
            style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;transition:all .2s ease;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")};
        })};
    });
    const svcB=D?D.SVC_BADGE:{},stB=D?D.ST_BADGE:{},prB=D?D.PR_BADGE:{};
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:12px;font-weight:500;background:"+bg+";color:"+fg+";text-transform:capitalize;white-space:nowrap";
    const jobs=(D?D.JOBS:[]).map(j=>{
      const s=svcB[j.svc]||["rgba(100,116,139,.1)","#64748B"],st=stB[j.st]||s,pr=prB[j.pr]||["#64748B"];
      return {id:j.id,cust:j.cust,veh:j.veh,
        svc:t(j.svc.replace(/_/g," ")),svcStyle:pill(s[0],s[1]),
        st:t(j.st.replace(/_/g," ")),stStyle:pill(st[0],st[1]),
        pr:t(j.pr),prStyle:pill(pr[0],"#fff")+";font-weight:600"};
    });
    const cap=g=>"padding:12px;border-radius:12px;background:"+g+";color:#fff;display:flex;box-shadow:var(--shadow-lg)";
    const pipeline=[["Clock","Check-In",5,"linear-gradient(135deg,#F97316,#FB923C)"],["Wrench","In Repair",9,"linear-gradient(135deg,#0A5ED7,#0BB3FF)"],["AlertCircle","QC",6,"linear-gradient(135deg,#0BB3FF,#06B6D4)"],["CheckCircle","Done",6,"linear-gradient(135deg,#0A5ED7,#0BB3FF)"],["Car","Delivered",4,"linear-gradient(135deg,#0B1F3B,#1e3a5f)"],["Activity","Total",27,"linear-gradient(135deg,#64748B,#94A3B8)"]].map(p=>({icon:p[0],label:t(p[1]),count:String(p[2]),capStyle:cap(p[3])}));
    const legend=[["Completed",6,"#0A5ED7"],["In Progress",9,"#0BB3FF"],["Pending",5,"#F97316"],["Delivered",4,"#0B1F3B"],["Cancelled",3,"#64748B"]].map(l=>({label:t(l[0]),count:String(l[1]),swStyle:"width:10px;height:10px;border-radius:3px;flex-shrink:0;background:"+l[2]}));
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",
      navGroups,jobs,pipeline,legend,
      prevChev:rtl?"ChevronRight":"ChevronLeft",nextChev:rtl?"ChevronLeft":"ChevronRight",
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),searchPh:t("Search customers, vehicles, parts..."),quickActions:t("Quick Actions"),dashboard:t("Dashboard"),welcome:t("Welcome back,"),newJobCard:t("New Job Card"),addVehicle:t("Add Vehicle"),totalRevenue:t("Total Revenue"),activeJobs:t("Active Jobs"),customers:t("Customers"),inventory:t("Inventory"),pending5:t("5 pending"),active9:t("9 active"),stock:t("142/165 in stock"),revenueTrend:t("Revenue Trend"),jobStatus:t("Job Status"),jobs:t("jobs"),latestJobCards:t("Latest Job Cards"),viewAll:t("View All"),thJob:t("Job Card"),thCustomer:t("Customer"),thVehicle:t("Vehicle"),thService:t("Service"),thPriority:t("Priority"),thStatus:t("Status"),showing:t("Showing 1–5 of 27")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Dashboard" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", letterSpacing: ".03em", background: "rgba(10,94,215,.12)", color: "var(--salis-blue)" }}>
                    {V.t?.admin}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", letterSpacing: ".03em", background: "var(--salis-gradient)", color: "#fff" }}>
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
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)", transition: "background .15s ease" }}>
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
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)", transition: "all .15s ease" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", transition: "all .2s ease", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="16" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
            <div style={{ flex: "1" }} />
            <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <Icon name="Search" size="16" style={{ position: "absolute", insetInlineStart: "10px", color: "var(--text-muted)", zIndex: "1", pointerEvents: "none" }} />
              <input placeholder={V.t?.searchPh} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ height: "36px", width: "260px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", paddingInlineStart: "32px", fontFamily: "var(--font-ui)", fontSize: "13px", color: "var(--text-primary)", outline: "none", transition: "all .2s ease" }} />
            </span>
            <button className={cx(undefined, pseudo("hover", "background:var(--salis-gradient);color:#fff;border-color:transparent"))} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 12px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-primary)", transition: "all .2s ease", whiteSpace: "nowrap", flexShrink: "0" }}>
              <Icon name="Zap" size="14" />
              <span>
                {V.t?.quickActions}
              </span>
              <kbd style={{ padding: "2px 4px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", borderRadius: "4px", fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)" }}>
                ⌘K
              </kbd>
            </button>
            <button onClick={V.toggleTheme} aria-label="Toggle theme" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", transition: "all .15s ease" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
            <button aria-label="Notifications" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", transition: "all .15s ease" }}>
              <Icon name="Bell" size="16" />
              <span style={{ position: "absolute", top: "5px", insetInlineEnd: "6px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--salis-orange)", border: "2px solid var(--surface-sidebar)" }} />
            </button>
            <button aria-label="Chat" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", transition: "all .15s ease" }}>
              <Icon name="MessageSquare" size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto", position: "relative" }}>
            <div style={{ position: "absolute", inset: "0", overflow: "hidden", pointerEvents: "none", zIndex: "0" }}>
              <div style={{ position: "absolute", top: "0", right: "0", width: "600px", height: "600px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.05),transparent 70%)", filter: "blur(64px)" }} />
              <div style={{ position: "absolute", bottom: "0", left: "0", width: "400px", height: "400px", borderRadius: "50%", background: "radial-gradient(circle,rgba(11,179,255,.05),transparent 70%)", filter: "blur(64px)" }} />
            </div>
            <div style={{ position: "relative", zIndex: "1", padding: "24px", display: "flex", flexDirection: "column", gap: "32px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "24px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="Sparkles" size="32" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "48px", lineHeight: "1.1", fontFamily: "var(--font-display)", fontWeight: "900", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                      {V.t?.dashboard}
                    </h1>
                    <p style={{ margin: "0", fontWeight: "300", color: "var(--text-muted)" }}>
                      {V.t?.welcome}
                      {" "}
                      <span style={{ fontWeight: "600", color: "var(--text-heading)" }}>
                        {V.userName}
                      </span>
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                  <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", color: "var(--salis-blue)", transition: "all .2s ease" }}>
                    <Icon name="FileText" size="16" />
                    {V.t?.newJobCard}
                  </button>
                  <button className={cx(undefined, pseudo("hover", "background:var(--salis-gradient-hover);transform:translateY(-1px)"))} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)", transition: "all .2s ease" }}>
                    <Icon name="Car" size="16" />
                    {V.t?.addVehicle}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "24px" }}>
                <div className={cx(undefined, pseudo("hover", "box-shadow:var(--shadow-lg);border-color:rgba(10,94,215,.3)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", transition: "all .2s ease" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: "0" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ padding: "8px", borderRadius: "12px", background: "rgba(10,94,215,.1)", color: "#0A5ED7", display: "flex" }}>
                          <Icon name="DollarSign" size="20" />
                        </span>
                        <span style={{ fontSize: "14px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.totalRevenue}
                        </span>
                      </div>
                      <div>
                        <h3 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                          $128,450
                        </h3>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px", flexWrap: "wrap" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "2px", fontSize: "12px", fontWeight: "600", color: "#0A5ED7" }}>
                            <Icon name="ArrowUpRight" size="14" />
                            +12%
                          </span>
                          <svg width="80" height="32" viewBox="0 0 80 32">
                            <polyline fill="none" stroke="#0A5ED7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points="0,26 13,22 26,24 40,16 53,18 66,8 80,4" />
                          </svg>
                        </div>
                      </div>
                    </div>
                    <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "linear-gradient(135deg,#0A5ED7,#0BB3FF)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", boxShadow: "0 10px 15px -3px rgba(10,94,215,.2)", color: "#fff" }}>
                      <Icon name="TrendingUp" size="28" />
                    </div>
                  </div>
                  <div style={{ marginTop: "16px", height: "4px", background: "rgba(10,94,215,.1)", borderRadius: "9999px", overflow: "hidden" }}>
                    <div style={{ height: "100%", width: "75%", background: "var(--salis-gradient-r)", borderRadius: "9999px" }} />
                  </div>
                </div>
                <div className={cx(undefined, pseudo("hover", "box-shadow:var(--shadow-lg);border-color:rgba(10,94,215,.3)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", transition: "all .2s ease" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: "0" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ padding: "8px", borderRadius: "12px", background: "rgba(11,179,255,.1)", color: "#0BB3FF", display: "flex" }}>
                          <Icon name="Wrench" size="20" />
                        </span>
                        <span style={{ fontSize: "14px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.activeJobs}
                        </span>
                      </div>
                      <div>
                        <h3 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                          14
                        </h3>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px", flexWrap: "wrap" }}>
                          <span style={{ borderRadius: "9999px", padding: "2px 10px", fontSize: "12px", fontWeight: "500", background: "rgba(249,115,22,.1)", color: "#F97316", border: "1px solid rgba(249,115,22,.3)" }}>
                            {V.t?.pending5}
                          </span>
                          <span style={{ borderRadius: "9999px", padding: "2px 10px", fontSize: "12px", fontWeight: "500", background: "rgba(11,179,255,.1)", color: "#0BB3FF", border: "1px solid rgba(11,179,255,.3)" }}>
                            {V.t?.active9}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "linear-gradient(135deg,#0BB3FF,#06B6D4)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", boxShadow: "0 10px 15px -3px rgba(11,179,255,.2)", color: "#fff" }}>
                      <Icon name="Gauge" size="28" />
                    </div>
                  </div>
                </div>
                <div className={cx(undefined, pseudo("hover", "box-shadow:var(--shadow-lg);border-color:rgba(10,94,215,.3)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", transition: "all .2s ease" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: "0" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ padding: "8px", borderRadius: "12px", background: "rgba(11,31,59,.1)", color: "#0B1F3B", display: "flex" }}>
                          <Icon name="Users" size="20" />
                        </span>
                        <span style={{ fontSize: "14px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.customers}
                        </span>
                      </div>
                      <div>
                        <h3 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                          248
                        </h3>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px", flexWrap: "wrap" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "2px", fontSize: "12px", fontWeight: "600", color: "#0A5ED7" }}>
                            <Icon name="ArrowUpRight" size="14" />
                            +8%
                          </span>
                          <svg width="80" height="32" viewBox="0 0 80 32">
                            <polyline fill="none" stroke="#0B1F3B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points="0,24 13,20 26,22 40,14 53,16 66,10 80,6" />
                          </svg>
                        </div>
                      </div>
                    </div>
                    <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "linear-gradient(135deg,#0B1F3B,#1e3a5f)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", boxShadow: "0 10px 15px -3px rgba(11,31,59,.2)", color: "#fff" }}>
                      <Icon name="Target" size="28" />
                    </div>
                  </div>
                </div>
                <div className={cx(undefined, pseudo("hover", "box-shadow:var(--shadow-lg);border-color:rgba(10,94,215,.3)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", transition: "all .2s ease" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: "0" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ padding: "8px", borderRadius: "12px", background: "rgba(249,115,22,.1)", color: "#F97316", display: "flex" }}>
                          <Icon name="Package" size="20" />
                        </span>
                        <span style={{ fontSize: "14px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.inventory}
                        </span>
                      </div>
                      <div>
                        <h3 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                          86%
                        </h3>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "12px", color: "#F97316" }}>
                            {V.t?.stock}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div style={{ position: "relative", width: "56px", height: "56px", flexShrink: "0" }}>
                      {" "}
                      <svg width="56" height="56" style={{ transform: "rotate(-90deg)" }}>
                        <circle cx="28" cy="28" r="24" stroke="rgba(249,115,22,.2)" strokeWidth="6" fill="none" />
                        <circle cx="28" cy="28" r="24" stroke="#F97316" strokeWidth="6" fill="none" strokeDasharray="129 150" strokeLinecap="round" />
                      </svg>
                      {" "}
                      <span style={{ position: "absolute", inset: "0", display: "flex", alignItems: "center", justifyContent: "center", color: "#F97316" }}>
                        <Icon name="ShieldCheck" size="20" />
                      </span>
                      {" "}
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: "16px" }}>
                {list(V.pipeline).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "transform:translateY(-4px);box-shadow:var(--shadow-lg);border-color:rgba(10,94,215,.3)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", transition: "all .3s ease" }}>
                      <span style={css(p?.capStyle)}>
                        <Icon name={p?.icon} size="20" />
                      </span>
                      <div style={{ textAlign: "center" }}>
                        <h4 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                          {p?.count}
                        </h4>
                        <p style={{ margin: "4px 0 0", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {p?.label}
                        </p>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
                    <span style={{ padding: "8px", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", display: "flex", boxShadow: "0 10px 15px -3px rgba(10,94,215,.25)" }}>
                      <Icon name="TrendingUp" size="20" />
                    </span>
                    <h3 style={{ margin: "0", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.revenueTrend}
                    </h3>
                  </div>
                  <svg viewBox="0 0 600 260" style={{ width: "100%", height: "auto", display: "block" }}>
                    <defs>
                      <lineargradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0A5ED7" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#0A5ED7" stopOpacity="0" />
                      </lineargradient>
                    </defs>
                    <path d="M20,121 C57,112 95,94 132,94 C169,94 207,106 244,106 C281,106 319,81 356,69 C393,57 431,55 468,49 C505,43 543,29 580,22 L580,220 L20,220 Z" fill="url(#revGrad)" />
                    <path d="M20,121 C57,112 95,94 132,94 C169,94 207,106 244,106 C281,106 319,81 356,69 C393,57 431,55 468,49 C505,43 543,29 580,22" fill="none" stroke="#0A5ED7" strokeWidth="2.5" />
                    <text x="20" y="244" fontSize="11" fill="#64748B" textAnchor="middle" fontFamily="Inter,sans-serif">
                      Jan
                    </text>
                    <text x="132" y="244" fontSize="11" fill="#64748B" textAnchor="middle" fontFamily="Inter,sans-serif">
                      Feb
                    </text>
                    <text x="244" y="244" fontSize="11" fill="#64748B" textAnchor="middle" fontFamily="Inter,sans-serif">
                      Mar
                    </text>
                    <text x="356" y="244" fontSize="11" fill="#64748B" textAnchor="middle" fontFamily="Inter,sans-serif">
                      Apr
                    </text>
                    <text x="468" y="244" fontSize="11" fill="#64748B" textAnchor="middle" fontFamily="Inter,sans-serif">
                      May
                    </text>
                    <text x="580" y="244" fontSize="11" fill="#64748B" textAnchor="middle" fontFamily="Inter,sans-serif">
                      Jun
                    </text>
                  </svg>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
                    <span style={{ padding: "8px", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", display: "flex", boxShadow: "0 10px 15px -3px rgba(10,94,215,.25)" }}>
                      <Icon name="BarChart3" size="20" />
                    </span>
                    <h3 style={{ margin: "0", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.jobStatus}
                    </h3>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "24px", flexWrap: "wrap" }}>
                    <div style={{ width: "180px", height: "180px", borderRadius: "50%", background: "conic-gradient(#0A5ED7 0% 22.22%,#0BB3FF 22.22% 55.56%,#F97316 55.56% 74.07%,#0B1F3B 74.07% 88.89%,#64748B 88.89% 100%)", position: "relative", flexShrink: "0" }}>
                      <div style={{ position: "absolute", inset: "36px", borderRadius: "50%", background: "var(--surface-card)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontFamily: "var(--font-display)", fontWeight: "900", fontSize: "28px", color: "var(--text-heading)" }}>
                          27
                        </span>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.jobs}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {list(V.legend).map((l: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px" }}>
                            <span style={css(l?.swStyle)} />
                            <span style={{ color: "var(--text-body)", minWidth: "90px" }}>
                              {l?.label}
                            </span>
                            <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-muted)" }}>
                              {l?.count}
                            </span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 24px 12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <span style={{ padding: "8px", borderRadius: "12px", background: "var(--salis-gradient)", color: "#fff", display: "flex", boxShadow: "0 10px 15px -3px rgba(10,94,215,.25)" }}>
                      <Icon name="ClipboardList" size="20" />
                    </span>
                    <h3 style={{ margin: "0", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.latestJobCards}
                    </h3>
                  </div>
                  <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "32px", padding: "0 12px", border: "none", borderRadius: "8px", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", color: "var(--salis-blue)", transition: "all .15s ease" }}>
                    {V.t?.viewAll}
                    <Icon name="ArrowUpRight" size="14" />
                  </button>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-ui)", fontSize: "14px", color: "var(--text-primary)" }}>
                  <thead>
                    <tr>
                      <th style={{ height: "44px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", whiteSpace: "nowrap" }}>
                        {V.t?.thJob}
                      </th>
                      <th style={{ height: "44px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", whiteSpace: "nowrap" }}>
                        {V.t?.thCustomer}
                      </th>
                      <th style={{ height: "44px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", whiteSpace: "nowrap" }}>
                        {V.t?.thVehicle}
                      </th>
                      <th style={{ height: "44px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", whiteSpace: "nowrap" }}>
                        {V.t?.thService}
                      </th>
                      <th style={{ height: "44px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", whiteSpace: "nowrap" }}>
                        {V.t?.thPriority}
                      </th>
                      <th style={{ height: "44px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)", whiteSpace: "nowrap" }}>
                        {V.t?.thStatus}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list(V.jobs).map((j: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.04)"))} style={{ transition: "background .15s ease" }}>
                          <td dir="ltr" style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)", verticalAlign: "middle", fontFamily: "var(--font-mono)", fontSize: "13px" }}>
                            {j?.id}
                          </td>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)", verticalAlign: "middle" }}>
                            {j?.cust}
                          </td>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)", verticalAlign: "middle" }}>
                            {j?.veh}
                          </td>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)", verticalAlign: "middle" }}>
                            <span style={css(j?.svcStyle)}>
                              {j?.svc}
                            </span>
                          </td>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)", verticalAlign: "middle" }}>
                            <span style={css(j?.prStyle)}>
                              {j?.pr}
                            </span>
                          </td>
                          <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)", verticalAlign: "middle" }}>
                            <span style={css(j?.stStyle)}>
                              {j?.st}
                            </span>
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
                <div style={{ padding: "16px 24px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                    {V.t?.showing}
                  </span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button aria-label="Previous page" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-faint)" }}>
                      <Icon name={V.prevChev} size="14" />
                    </button>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}>
                      1
                    </button>
                    <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-body)", fontSize: "13px" }}>
                      2
                    </button>
                    <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-body)", fontSize: "13px" }}>
                      3
                    </button>
                    <button aria-label="Next page" className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-body)" }}>
                      <Icon name={V.nextChev} size="14" />
                    </button>
                  </div>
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

export default withScreenRuntime(Dashboard);
