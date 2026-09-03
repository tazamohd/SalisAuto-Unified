/**
 * DashboardMobile — GENERATED from project/Dashboard.Mobile.dc.html by tools/dc2tsx.mjs.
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

class DashboardMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "ar",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,open:null,data:null,drawerOpen:false};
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
          return {label:t(it.l),icon:g.icon,href:(D&&D.MOBILE_HREF&&D.MOBILE_HREF[it.r])||it.href||"#",
            style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;transition:all .2s ease;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")};
        })};
    });
    const svcB=D?D.SVC_BADGE:{},stB=D?D.ST_BADGE:{},prB=D?D.PR_BADGE:{};
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg+";text-transform:capitalize;white-space:nowrap";
    const jobs=(D?D.JOBS:[]).slice(0,5).map(j=>{
      const s=svcB[j.svc]||["rgba(100,116,139,.1)","#64748B"],st=stB[j.st]||s,pr=prB[j.pr]||["#64748B"];
      return {id:j.id,cust:j.cust,veh:j.veh,
        svc:t(j.svc.replace(/_/g," ")),svcStyle:pill(s[0],s[1]),
        st:t(j.st.replace(/_/g," ")),stStyle:pill(st[0],st[1]),
        pr:t(j.pr),prStyle:pill(pr[0],"#fff")+";font-weight:600"};
    });
    const cap=g=>"padding:10px;border-radius:10px;background:"+g+";color:#fff;display:flex;box-shadow:var(--shadow-lg)";
    const pipeline=[["Clock","Check-In",5,"linear-gradient(135deg,#F97316,#FB923C)"],["Wrench","In Repair",9,"linear-gradient(135deg,#0A5ED7,#0BB3FF)"],["AlertCircle","QC",6,"linear-gradient(135deg,#0BB3FF,#06B6D4)"],["CheckCircle","Done",6,"linear-gradient(135deg,#0A5ED7,#0BB3FF)"],["Car","Delivered",4,"linear-gradient(135deg,#0B1F3B,#1e3a5f)"],["Activity","Total",27,"linear-gradient(135deg,#64748B,#94A3B8)"]].map(p=>({icon:p[0],label:t(p[1]),count:String(p[2]),capStyle:cap(p[3])}));
    const legend=[["Completed",6,"#0A5ED7"],["In Progress",9,"#0BB3FF"],["Pending",5,"#F97316"],["Delivered",4,"#0B1F3B"],["Cancelled",3,"#64748B"]].map(l=>({label:t(l[0]),count:String(l[1]),swStyle:"width:10px;height:10px;border-radius:3px;flex-shrink:0;background:"+l[2]}));
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",
      drawerOpen:this.state.drawerOpen,openDrawer:()=>this.setState({drawerOpen:true}),closeDrawer:()=>this.setState({drawerOpen:false}),
      navGroups,jobs,pipeline,legend,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),dashboard:t("Dashboard"),welcome:t("Welcome back,"),newJobCard:t("New Job Card"),addVehicle:t("Add Vehicle"),totalRevenue:t("Total Revenue"),activeJobs:t("Active Jobs"),customers:t("Customers"),inventory:t("Inventory"),pending5:t("5 pending"),stock:t("142/165 in stock"),pipeline:t("Job Pipeline"),revenueTrend:t("Revenue Trend"),jobStatus:t("Job Status"),jobs:t("jobs"),latestJobCards:t("Latest Job Cards"),viewAll:t("View All")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Dashboard-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
          <button onClick={V.openDrawer} aria-label="Open menu" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
            <Icon name="Menu" size="20" />
          </button>
          <span style={{ width: "26px", height: "26px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
            {V.userInitial}
          </span>
          <p style={{ margin: "0", flex: "1", fontSize: "13px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {V.userName}
          </p>
          <button onClick={V.toggleTheme} aria-label="Toggle theme" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
          <button aria-label="Notifications" style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name="Bell" size="16" />
            <span style={{ position: "absolute", top: "6px", insetInlineEnd: "7px", width: "7px", height: "7px", borderRadius: "50%", background: "var(--salis-orange)", border: "2px solid var(--surface-sidebar)" }} />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto", position: "relative" }}>
          <div style={{ position: "absolute", inset: "0", overflow: "hidden", pointerEvents: "none", zIndex: "0" }}>
            <div style={{ position: "absolute", top: "0", right: "0", width: "300px", height: "300px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.06),transparent 70%)", filter: "blur(48px)" }} />
          </div>
          <div style={{ position: "relative", zIndex: "1", padding: "16px", display: "flex", flexDirection: "column", gap: "20px", animation: "fadeUp .3s ease" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ padding: "10px", borderRadius: "12px", background: "var(--salis-gradient)", boxShadow: "0 12px 20px -6px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                <Icon name="Sparkles" size="22" />
              </div>
              <div style={{ minWidth: "0" }}>
                <h1 style={{ margin: "0", fontSize: "24px", lineHeight: "1.15", fontFamily: "var(--font-display)", fontWeight: "900", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                  {V.t?.dashboard}
                </h1>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "300", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {V.t?.welcome}
                  {" "}
                  <span style={{ fontWeight: "600", color: "var(--text-heading)" }}>
                    {V.userName}
                  </span>
                </p>
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "40px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "12px", color: "var(--salis-blue)" }}>
                <Icon name="FileText" size="15" />
                {V.t?.newJobCard}
              </button>
              <button style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "40px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                <Icon name="Car" size="15" />
                {V.t?.addVehicle}
              </button>
            </div>
            <div className={"hscroll"} style={{ display: "flex", gap: "12px", overflowX: "auto", margin: "0 -16px", padding: "0 16px 4px", scrollSnapType: "x mandatory" }}>
              <div style={{ scrollSnapAlign: "start", flex: "0 0 78%", background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: "0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ padding: "7px", borderRadius: "10px", background: "rgba(10,94,215,.1)", color: "#0A5ED7", display: "flex" }}>
                        <Icon name="DollarSign" size="17" />
                      </span>
                      <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                        {V.t?.totalRevenue}
                      </span>
                    </div>
                    <h3 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      $128,450
                    </h3>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "2px", fontSize: "12px", fontWeight: "600", color: "#0A5ED7", width: "fit-content" }}>
                      <Icon name="ArrowUpRight" size="13" />
                      +12%
                    </span>
                  </div>
                  <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: "linear-gradient(135deg,#0A5ED7,#0BB3FF)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", color: "#fff" }}>
                    <Icon name="TrendingUp" size="22" />
                  </div>
                </div>
              </div>
              <div style={{ scrollSnapAlign: "start", flex: "0 0 78%", background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: "0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ padding: "7px", borderRadius: "10px", background: "rgba(11,179,255,.1)", color: "#0BB3FF", display: "flex" }}>
                        <Icon name="Wrench" size="17" />
                      </span>
                      <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                        {V.t?.activeJobs}
                      </span>
                    </div>
                    <h3 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      14
                    </h3>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <span style={{ borderRadius: "9999px", padding: "2px 8px", fontSize: "11px", fontWeight: "500", background: "rgba(249,115,22,.1)", color: "#F97316" }}>
                        {V.t?.pending5}
                      </span>
                    </div>
                  </div>
                  <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: "linear-gradient(135deg,#0BB3FF,#06B6D4)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", color: "#fff" }}>
                    <Icon name="Gauge" size="22" />
                  </div>
                </div>
              </div>
              <div style={{ scrollSnapAlign: "start", flex: "0 0 78%", background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: "0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ padding: "7px", borderRadius: "10px", background: "rgba(11,31,59,.1)", color: "#0B1F3B", display: "flex" }}>
                        <Icon name="Users" size="17" />
                      </span>
                      <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                        {V.t?.customers}
                      </span>
                    </div>
                    <h3 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      248
                    </h3>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "2px", fontSize: "12px", fontWeight: "600", color: "#0A5ED7", width: "fit-content" }}>
                      <Icon name="ArrowUpRight" size="13" />
                      +8%
                    </span>
                  </div>
                  <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: "linear-gradient(135deg,#0B1F3B,#1e3a5f)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", color: "#fff" }}>
                    <Icon name="Target" size="22" />
                  </div>
                </div>
              </div>
              <div style={{ scrollSnapAlign: "start", flex: "0 0 78%", background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: "0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ padding: "7px", borderRadius: "10px", background: "rgba(249,115,22,.1)", color: "#F97316", display: "flex" }}>
                        <Icon name="Package" size="17" />
                      </span>
                      <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                        {V.t?.inventory}
                      </span>
                    </div>
                    <h3 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      86%
                    </h3>
                    <span style={{ fontSize: "12px", color: "#F97316" }}>
                      {V.t?.stock}
                    </span>
                  </div>
                  <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: "rgba(249,115,22,.12)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", color: "#F97316" }}>
                    <Icon name="ShieldCheck" size="20" />
                  </div>
                </div>
              </div>
            </div>
            <div>
              <h3 style={{ margin: "0 0 10px", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)", textTransform: "uppercase", letterSpacing: ".03em" }}>
                {V.t?.pipeline}
              </h3>
              <div className={"hscroll"} style={{ display: "flex", gap: "10px", overflowX: "auto", margin: "0 -16px", padding: "0 16px 4px" }}>
                {list(V.pipeline).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ flex: "0 0 100px", background: "var(--surface-card)", borderRadius: "14px", padding: "12px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                      <span style={css(p?.capStyle)}>
                        <Icon name={p?.icon} size="17" />
                      </span>
                      <div style={{ textAlign: "center" }}>
                        <h4 style={{ margin: "0", fontSize: "19px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                          {p?.count}
                        </h4>
                        <p style={{ margin: "2px 0 0", fontSize: "10px", fontWeight: "500", color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                          {p?.label}
                        </p>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="TrendingUp" size="17" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.revenueTrend}
                </h3>
              </div>
              <svg viewBox="0 0 320 160" style={{ width: "100%", height: "auto", display: "block" }}>
                <defs>
                  <lineargradient id="revGradM" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0A5ED7" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#0A5ED7" stopOpacity="0" />
                  </lineargradient>
                </defs>
                <path d="M10,74 C30,68 50,58 70,58 C90,58 110,65 130,65 C150,65 170,50 190,42 C210,34 230,32 250,28 C270,25 290,17 310,13 L310,135 L10,135 Z" fill="url(#revGradM)" />
                <path d="M10,74 C30,68 50,58 70,58 C90,58 110,65 130,65 C150,65 170,50 190,42 C210,34 230,32 250,28 C270,25 290,17 310,13" fill="none" stroke="#0A5ED7" strokeWidth="2.5" />
              </svg>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
                <span style={{ padding: "7px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex" }}>
                  <Icon name="BarChart3" size="17" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.jobStatus}
                </h3>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap", justifyContent: "center" }}>
                <div style={{ width: "140px", height: "140px", borderRadius: "50%", background: "conic-gradient(#0A5ED7 0% 22.22%,#0BB3FF 22.22% 55.56%,#F97316 55.56% 74.07%,#0B1F3B 74.07% 88.89%,#64748B 88.89% 100%)", position: "relative", flexShrink: "0" }}>
                  <div style={{ position: "absolute", inset: "28px", borderRadius: "50%", background: "var(--surface-card)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ fontFamily: "var(--font-display)", fontWeight: "900", fontSize: "22px", color: "var(--text-heading)" }}>
                      27
                    </span>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                      {V.t?.jobs}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {list(V.legend).map((l: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                        <span style={css(l?.swStyle)} />
                        <span style={{ color: "var(--text-body)", minWidth: "80px" }}>
                          {l?.label}
                        </span>
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                          {l?.count}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.latestJobCards}
                </h3>
                <button style={{ border: "none", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-blue)", display: "flex", alignItems: "center", gap: "4px" }}>
                  {V.t?.viewAll}
                  <Icon name="ArrowUpRight" size="13" />
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.jobs).map((j: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {j?.id}
                        </span>
                        <span style={css(j?.stStyle)}>
                          {j?.st}
                        </span>
                      </div>
                      <div style={{ fontSize: "13px", color: "var(--text-body)" }}>
                        {j?.cust}
                        {" · "}
                        {j?.veh}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={css(j?.svcStyle)}>
                          {j?.svc}
                        </span>
                        <span style={css(j?.prStyle)}>
                          {j?.pr}
                        </span>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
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
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {V.userName}
                    </p>
                    <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                      PRO
                    </span>
                  </div>
                </div>
                <button onClick={V.closeDrawer} aria-label="Close menu" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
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

export default withScreenRuntime(DashboardMobile);
