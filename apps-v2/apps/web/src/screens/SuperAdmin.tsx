/**
 * SuperAdmin — GENERATED from project/SuperAdmin.dc.html by tools/dc2tsx.mjs.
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

class SuperAdmin extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:600;background:"+bg+";color:"+fg;
    const adminNav=[
      {icon:"LayoutDashboard",label:t("Dashboard"),style:"background:rgba(10,94,215,.15);color:#0BB3FF",badge:false},
      {icon:"Building2",label:t("Organizations"),style:"color:rgba(255,255,255,.6)",badge:false},
      {icon:"Users",label:t("Users"),style:"color:rgba(255,255,255,.6)",badge:false},
      {icon:"CreditCard",label:t("Subscriptions"),style:"color:rgba(255,255,255,.6)",badge:false},
      {icon:"Activity",label:t("System Health"),style:"color:rgba(255,255,255,.6)",badge:false},
      {icon:"AlertTriangle",label:t("Alerts"),style:"color:rgba(255,255,255,.6)",badge:true,badgeVal:"3"},
      {icon:"Settings",label:t("Settings"),style:"color:rgba(255,255,255,.6)",badge:false}
    ];
    const platformKPIs=[
      {icon:"Building2",label:t("Organizations"),value:"47",change:"↑ 4 "+t("This Month"),changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:8px;border-radius:8px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Users",label:rtl?"إجمالي المستخدمين":"Total Users",value:"1,248",change:"↑ 89 "+t("This Month"),changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:8px;border-radius:8px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"},
      {icon:"Wrench",label:rtl?"أعمال نشطة":"Active Jobs",value:"342",change:"↑ 12.4%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:8px;border-radius:8px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"DollarSign",label:t("MRR"),value:"SAR 186K",change:"↑ 8.2%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:8px;border-radius:8px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"}
    ];
    const orgs=[
      {name:"SALIS AUTO Holding",initial:"S",workspaces:"3 "+t("Workspaces"),users:"24 "+t("Users"),plan:"Enterprise",planStyle:pill("var(--salis-gradient)","#fff"),status:t("Active"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {name:"Al-Amri Auto Group",initial:"A",workspaces:"2 "+t("Workspaces"),users:"11 "+t("Users"),plan:"Pro",planStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),status:t("Active"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {name:"Najd Motors Est.",initial:"N",workspaces:"1 "+t("Workspace"),users:"6 "+t("Users"),plan:"Starter",planStyle:pill("rgba(100,116,139,.1)","#64748B"),status:t("Active"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {name:"Gulf Fleet Services",initial:"G",workspaces:"4 "+t("Workspaces"),users:"38 "+t("Users"),plan:"Enterprise",planStyle:pill("var(--salis-gradient)","#fff"),status:rtl?"تجديد":"Renewal",statusStyle:pill("rgba(249,115,22,.1)","#F97316")}
    ];
    const healthMetrics=[
      {label:"API Uptime",pct:99.9,value:"99.9%",barStyle:"background:var(--salis-gradient)"},
      {label:"Response Time",pct:85,value:"142ms",barStyle:"background:var(--salis-gradient)"},
      {label:"CPU Usage",pct:34,value:"34%",barStyle:"background:#0BB3FF"},
      {label:"Storage",pct:62,value:"62%",barStyle:"background:#0BB3FF"}
    ];
    const planStats=[
      {label:"Starter",count:"18",bg:"background:var(--surface-inset)"},
      {label:"Pro",count:"21",bg:"background:rgba(10,94,215,.06)"},
      {label:"Enterprise",count:"8",bg:"background:rgba(10,94,215,.1)"}
    ];
    const activityLog=[
      {icon:"Building2",text:rtl?"تم إنشاء مؤسسة جديدة: Gulf Fleet Services":"New org created: Gulf Fleet Services",time:"2h",iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)"},
      {icon:"CreditCard",text:rtl?"ترقية اشتراك: Al-Amri Auto → Pro":"Subscription upgrade: Al-Amri Auto → Pro",time:"5h",iconBg:"background:rgba(11,179,255,.1);color:#0BB3FF"},
      {icon:"AlertTriangle",text:rtl?"تنبيه: استخدام مرتفع للتخزين — Najd Motors":"Alert: High storage usage — Najd Motors",time:"1d",iconBg:"background:rgba(249,115,22,.1);color:#F97316"},
      {icon:"Users",text:rtl?"38 مستخدم جديد هذا الأسبوع":"38 new users this week",time:"2d",iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      adminNav,platformKPIs,orgs,healthMetrics,planStats,activityLog,
      t:{superAdmin:rtl?"إدارة المنصة":"PLATFORM ADMIN",platformOverview:rtl?"نظرة عامة على المنصة":"Platform Overview",
        organizations:t("Organizations"),add:t("Add"),systemHealth:rtl?"صحة النظام":"System Health",allOperational:rtl?"جميع الأنظمة تعمل":"All Operational",
        subscriptions:rtl?"الاشتراكات":"Subscriptions",mrr:rtl?"الإيراد الشهري المتكرر":"Monthly Recurring Revenue",recentActivity:rtl?"النشاط الأخير":"Recent Activity"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Super-Admin" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "260px", flexShrink: "0", background: "#0B1F3B", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "16px", display: "flex", alignItems: "center", gap: "10px" }}>
            <img src={"/assets/salis-logo.png"} alt="" style={{ width: "32px", height: "auto" }} />
            <div>
              <h1 style={{ margin: "0", fontSize: "14px", fontFamily: "var(--font-display)", fontWeight: "900", color: "#fff" }}>
                SALIS AUTO
              </h1>
              <p style={{ margin: "0", fontSize: "9px", color: "rgba(255,255,255,.4)", textTransform: "uppercase", letterSpacing: ".1em" }}>
                {V.t?.superAdmin}
              </p>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "8px 12px", display: "flex", flexDirection: "column", gap: "2px" }}>
            {list(V.adminNav).map((an: any, $index: number) => (
              <React.Fragment key={$index}>
                <a href={"#"} className={cx(undefined, pseudo("hover", "background:rgba(255,255,255,.08)"))} style={css(`display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;transition:all .15s ease;${an?.style ?? ""}`)}>
                  <Icon name={an?.icon} size="16" />
                  <span>
                    {an?.label}
                  </span>
                  {an?.badge ? (
                    <>
                      <span style={{ marginInlineStart: "auto", padding: "2px 7px", borderRadius: "9999px", background: "var(--salis-orange)", color: "#fff", fontSize: "10px", fontWeight: "700" }}>
                        {an?.badgeVal}
                      </span>
                    </>
                  ) : null}
                </a>
              </React.Fragment>
            ))}
          </nav>
          <div style={{ padding: "12px 16px", borderTop: "1px solid rgba(255,255,255,.08)", display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700" }}>
              S
            </span>
            <div>
              <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", color: "#fff" }}>
                Super Admin
              </p>
              <p style={{ margin: "0", fontSize: "9px", color: "rgba(255,255,255,.4)" }}>
                admin@salisauto.com
              </p>
            </div>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <h2 style={{ margin: "0", fontSize: "16px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.platformOverview}
            </h2>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleLang} style={{ height: "30px", padding: "0 10px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "11px", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "4px" }}>
              <Icon name="Globe" size="12" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.platformKPIs).map((k: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                          {k?.label}
                        </span>
                        <span style={css(k?.iconStyle)}>
                          <Icon name={k?.icon} size="16" />
                        </span>
                      </div>
                      <h3 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                        {k?.value}
                      </h3>
                      <span style={css(k?.changeStyle)}>
                        {k?.change}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
                  <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="Building2" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.organizations}
                      </h3>
                    </div>
                    <button style={{ height: "28px", padding: "0 10px", borderRadius: "6px", border: "1px solid var(--salis-blue)", background: "none", color: "var(--salis-blue)", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "3px" }}>
                      <Icon name="Plus" size="11" />
                      {V.t?.add}
                    </button>
                  </div>
                  {list(V.orgs).map((org: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.02)"))} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 20px", borderBottom: "1px solid var(--border-default)" }}>
                        <span style={{ width: "32px", height: "32px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700", flexShrink: "0" }}>
                          {org?.initial}
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {org?.name}
                          </p>
                          <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {org?.workspaces}
                            {" · "}
                            {org?.users}
                          </p>
                        </div>
                        <span style={css(org?.planStyle)}>
                          {org?.plan}
                        </span>
                        <span style={css(org?.statusStyle)}>
                          {org?.status}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="Activity" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.systemHealth}
                      </h3>
                      <span style={{ flex: "1" }} />
                      <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", fontWeight: "600", color: "var(--salis-blue)" }}>
                        <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--salis-blue)" }} />
                        {V.t?.allOperational}
                      </span>
                    </div>
                    {list(V.healthMetrics).map((hm: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <span style={{ fontSize: "12px", color: "var(--text-body)", flex: "1" }}>
                            {hm?.label}
                          </span>
                          <div style={{ width: "100px", height: "4px", borderRadius: "2px", background: "var(--surface-inset)" }}>
                            <div style={css(`height:100%;border-radius:2px;${hm?.barStyle ?? ""};width:${hm?.pct ?? ""}%`)} />
                          </div>
                          <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "11px", fontWeight: "600", color: "var(--text-heading)", width: "40px", textAlign: "end" }}>
                            {hm?.value}
                          </span>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="CreditCard" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.subscriptions}
                      </h3>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "10px" }}>
                      {list(V.planStats).map((ps: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={css(`padding:12px;border-radius:10px;text-align:center;${ps?.bg ?? ""}`)}>
                            <p style={{ margin: "0", fontSize: "20px", fontWeight: "900", color: "var(--text-heading)" }}>
                              {ps?.count}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {ps?.label}
                            </p>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                      <span style={{ color: "var(--text-muted)" }}>
                        {V.t?.mrr}
                      </span>
                      <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "800", color: "var(--text-heading)" }}>
                        SAR 186,400
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Icon name="Activity" size="16" style={{ color: "var(--salis-blue)" }} />
                  <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.recentActivity}
                  </h3>
                </div>
                {list(V.activityLog).map((al: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                      <span style={css(`padding:6px;border-radius:8px;display:flex;flex-shrink:0;${al?.iconBg ?? ""}`)}>
                        <Icon name={al?.icon} size="14" />
                      </span>
                      <div style={{ flex: "1" }}>
                        <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                          {al?.text}
                        </p>
                      </div>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {al?.time}
                      </span>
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

export default withScreenRuntime(SuperAdmin);
