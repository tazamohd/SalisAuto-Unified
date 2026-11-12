/**
 * BIDashboard — GENERATED from project/BIDashboard.dc.html by tools/dc2tsx.mjs.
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

class BIDashboard extends DCLogic<Props, any> {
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
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="bi-dashboard";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";
    const widgets=[
      {title:t("Revenue Trend"),icon:"TrendingUp",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7"),span:"span 2",isChart:true,isBars:false,isMetric:false,color:"#0A5ED7",gradId:"rg1",linePath:"M10,80 C50,70 90,55 130,50 C170,45 210,48 250,35 C270,28 290,22 290,22",areaPath:"M10,80 C50,70 90,55 130,50 C170,45 210,48 250,35 C270,28 290,22 290,22 L290,110 L10,110 Z"},
      {title:t("Avg Job Value"),icon:"DollarSign",iconStyle:ic("rgba(249,115,22,.1)","#F97316"),span:"span 1",isChart:false,isBars:false,isMetric:true,value:"SAR 3,750",trend:"+8.4%",trendColor:"#0A5ED7",trendIcon:"ArrowUpRight"},
      {title:t("Jobs by Day"),icon:"BarChart3",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF"),span:"span 1",isChart:false,isBars:true,isMetric:false,bars:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((d,i)=>({label:d,h:Math.round(30+Math.random()*60),color:i<5?"#0A5ED7":"#0BB3FF"}))},
      {title:t("Customer Growth"),icon:"Users",iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B"),span:"span 1",isChart:true,isBars:false,isMetric:false,color:"#0BB3FF",gradId:"rg2",linePath:"M10,90 C50,85 90,75 130,68 C170,60 210,55 250,42 C270,36 290,30 290,30",areaPath:"M10,90 C50,85 90,75 130,68 C170,60 210,55 250,42 C270,36 290,30 290,30 L290,110 L10,110 Z"},
      {title:t("Parts Utilization"),icon:"Package",iconStyle:ic("rgba(249,115,22,.1)","#F97316"),span:"span 1",isChart:false,isBars:false,isMetric:true,value:"86%",trend:"+2.1%",trendColor:"#0A5ED7",trendIcon:"ArrowUpRight"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,widgets,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("BI Dashboard"),subtitle:t("Reports & Analytics"),addWidget:t("Add Widget"),lastRefresh:"2 min ago"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="BI Dashboard" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "32px", padding: "0 12px", border: "none", borderRadius: "8px", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-blue)" }}>
              <Icon name="Plus" size="14" />
              {V.t?.addWidget}
            </button>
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
                      <Icon name="LayoutDashboard" size="28" />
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
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 12px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-body)" }}>
                    <Icon name="RefreshCw" size="14" />
                    {V.t?.lastRefresh}
                  </span>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "20px" }}>
                {list(V.widgets).map((w: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(`background:var(--surface-card);border-radius:16px;padding:20px;border:1px solid var(--border-default);box-shadow:var(--shadow-sm);grid-column:${w?.span ?? ""}`)}>
                      {" "}
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                        <span style={css(w?.iconStyle)}>
                          <Icon name={w?.icon} size="16" />
                        </span>
                        <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)", flex: "1" }}>
                          {w?.title}
                        </h3>
                        <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ width: "24px", height: "24px", border: "none", borderRadius: "6px", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <Icon name="MoreHorizontal" size="14" />
                        </button>
                      </div>
                      {" "}
                      {w?.isChart ? (
                        <>
                          <svg viewBox="0 0 300 120" style={{ width: "100%", height: "auto", display: "block" }}>
                            <defs>
                              <lineargradient id={w?.gradId} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={w?.color} stopOpacity="0.3" />
                                <stop offset="100%" stopColor={w?.color} stopOpacity="0" />
                              </lineargradient>
                            </defs>
                            <path d={w?.areaPath} fill={`url(#${w?.gradId ?? ""})`} />
                            <path d={w?.linePath} fill="none" stroke={w?.color} strokeWidth="2" strokeLinecap="round" />
                          </svg>
                        </>
                      ) : null}
                      {" "}
                      {w?.isBars ? (
                        <>
                          <div style={{ display: "flex", alignItems: "flex-end", gap: "8px", height: "100px", paddingTop: "8px" }}>
                            {list(w?.bars).map((bar: any, $index: number) => (
                              <React.Fragment key={$index}>
                                <div style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
                                  <div style={css(`width:100%;height:${bar?.h ?? ""}px;background:${bar?.color ?? ""};border-radius:4px 4px 0 0`)} />
                                  <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                                    {bar?.label}
                                  </span>
                                </div>
                              </React.Fragment>
                            ))}
                          </div>
                        </>
                      ) : null}
                      {" "}
                      {w?.isMetric ? (
                        <>
                          <h2 dir="ltr" style={{ margin: "0", fontSize: "32px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                            {w?.value}
                          </h2>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "6px" }}>
                            <span style={css(`display:inline-flex;align-items:center;gap:2px;font-size:12px;font-weight:600;color:${w?.trendColor ?? ""}`)}>
                              <Icon name={w?.trendIcon} size="13" />
                              {w?.trend}
                            </span>
                          </div>
                        </>
                      ) : null}
                      {" "}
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

export default withScreenRuntime(BIDashboard);
