/**
 * NotificationCenter — GENERATED from project/NotificationCenter.dc.html by tools/dc2tsx.mjs.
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

class NotificationCenter extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},filter:"all",readSet:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;color:var(--text-body)"});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href))};});
    const f=this.state.filter;
    const filterTabs=[["all",t("All Notifications")],["unread",t("Unread")],["alerts",t("Alerts")]].map(([id,label])=>({label,select:()=>this.setState({filter:id}),
      style:f===id?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-body)"}));
    const pill=(bg,fg)=>"font-size:10px;font-weight:600;padding:2px 8px;border-radius:9999px;background:"+bg+";color:"+fg;
    const R=this.state.readSet;
    const allNotifs=[
      {id:1,icon:"Wrench",title:t("New Job Card Created"),body:"JC-E5D7A3B5 — Sara Al-Mutairi · Ford Explorer 2022",time:t("just now"),cat:"jobs",catLabel:t("Job Cards"),iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)",catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),unread:true},
      {id:2,icon:"Calendar",title:t("Appointment Confirmed"),body:"Ahmed Al-Rashid — "+t("Maintenance")+" · Jul 23, 9:00 AM",time:"5 "+t("minutes ago"),cat:"appointments",catLabel:t("Appointments"),iconBg:"background:rgba(11,179,255,.1);color:#0BB3FF",catStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),unread:true},
      {id:3,icon:"AlertTriangle",title:t("Invoice Overdue"),body:"INV-2026-0141 — Fatima Al-Zahrani · SAR 4,250",time:"2 "+t("hours ago"),cat:"alerts",catLabel:t("Alerts"),iconBg:"background:rgba(249,115,22,.1);color:#F97316",catStyle:pill("rgba(249,115,22,.1)","#F97316"),unread:true},
      {id:4,icon:"Package",title:t("Low Stock Alert"),body:t("Brake Pads (Front)")+" — 18/25 "+t("In Stock"),time:"3 "+t("hours ago"),cat:"alerts",catLabel:t("Alerts"),iconBg:"background:rgba(249,115,22,.1);color:#F97316",catStyle:pill("rgba(249,115,22,.1)","#F97316"),unread:true},
      {id:5,icon:"CreditCard",title:t("Payment Received"),body:"INV-2026-0140 — Omar Al-Ghamdi · SAR 620",time:t("yesterday"),cat:"finance",catLabel:t("Finance"),iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)",catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),unread:false},
      {id:6,icon:"FileCheck",title:t("Estimate Approved"),body:"EST-0230 — Mohammed Hassan · SAR 3,600",time:t("yesterday"),cat:"jobs",catLabel:t("Job Cards"),iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)",catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),unread:false},
      {id:7,icon:"ShieldCheck",title:t("QC Passed"),body:"JC-C2A9F4E3 — Omar Al-Ghamdi · Hyundai Sonata 2023",time:"2 "+t("days ago"),cat:"jobs",catLabel:t("Job Cards"),iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)",catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),unread:false},
      {id:8,icon:"Car",title:t("Vehicle Ready"),body:"JC-A3F8B2C1 — Ahmed Al-Rashid · Toyota Camry 2022",time:"2 "+t("days ago"),cat:"jobs",catLabel:t("Job Cards"),iconBg:"background:rgba(11,179,255,.1);color:#0BB3FF",catStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),unread:false}
    ];
    let filtered=allNotifs;
    if(f==="unread")filtered=allNotifs.filter(n=>n.unread&&!R[n.id]);
    if(f==="alerts")filtered=allNotifs.filter(n=>n.cat==="alerts");
    const notifications=filtered.map(n=>{const isUnread=n.unread&&!R[n.id];return{...n,unread:isUnread,
      bgStyle:isUnread?"background:rgba(10,94,215,.03)":"",category:n.catLabel,
      markRead:()=>this.setState(s=>({readSet:{...s.readSet,[n.id]:true}}))};});
    const unreadCount=allNotifs.filter(n=>n.unread&&!R[n.id]).length;
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,filterTabs,notifications,unreadCount:String(unreadCount),
      markAllRead:()=>{const rs={};allNotifs.forEach(n=>rs[n.id]=true);this.setState({readSet:rs});},
      t:{admin:t("ADMIN"),logout:t("Logout"),notifCenter:t("Notification Center"),unread:t("Unread"),markAllRead:t("Mark All Read")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Notification-Center" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  Khalid Al-Amri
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "20px", animation: "fadeUp .3s ease", maxWidth: "800px", margin: "0 auto" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="Bell" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.notifCenter}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      {V.unreadCount}
                      {" "}
                      {V.t?.unread}
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <div style={{ display: "flex", borderRadius: "8px", border: "1px solid var(--border-default)", overflow: "hidden" }}>
                  {list(V.filterTabs).map((ft: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <button onClick={ft?.select} style={css(`height:34px;padding:0 14px;border:none;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:600;${ft?.style ?? ""}`)}>
                        {ft?.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
                <button onClick={V.markAllRead} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "34px", padding: "0 14px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="CheckCheck" size="14" />
                  {V.t?.markAllRead}
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                {list(V.notifications).map((n: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div onClick={n?.markRead} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={css(`display:flex;gap:14px;padding:16px;border-bottom:1px solid var(--border-default);cursor:pointer;transition:background .15s ease;${n?.bgStyle ?? ""}`)}>
                      <span style={css(`padding:10px;border-radius:12px;display:flex;flex-shrink:0;${n?.iconBg ?? ""}`)}>
                        <Icon name={n?.icon} size="18" />
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {n?.title}
                          </p>
                          {n?.unread ? (
                            <>
                              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--salis-blue)", flexShrink: "0" }} />
                            </>
                          ) : null}
                        </div>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--text-body)", lineHeight: "1.4" }}>
                          {n?.body}
                        </p>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px" }}>
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                            {n?.time}
                          </span>
                          <span style={css(n?.catStyle)}>
                            {n?.category}
                          </span>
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

export default withScreenRuntime(NotificationCenter);
