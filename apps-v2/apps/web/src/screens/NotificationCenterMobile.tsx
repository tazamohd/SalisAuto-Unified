/**
 * NotificationCenterMobile — GENERATED from project/NotificationCenter.Mobile.dc.html by tools/dc2tsx.mjs.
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

class NotificationCenterMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},filter:"all",readSet:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const f=this.state.filter;
    const filterTabs=[["all",t("All Notifications")],["unread",t("Unread")],["alerts",t("Alerts")]].map(([id,label])=>({label,select:()=>this.setState({filter:id}),
      style:f===id?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);color:var(--text-body)"}));
    const pill=(bg,fg)=>"font-size:9px;font-weight:600;padding:2px 6px;border-radius:9999px;background:"+bg+";color:"+fg;
    const R=this.state.readSet;
    const allNotifs=[
      {id:1,icon:"Wrench",title:t("New Job Card Created"),body:"JC-E5D7A3B5 — Sara Al-Mutairi · Ford Explorer",time:t("just now"),cat:"jobs",catLabel:t("Job Cards"),iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)",catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),unread:true},
      {id:2,icon:"Calendar",title:t("Appointment Confirmed"),body:"Ahmed Al-Rashid — "+t("Maintenance")+" · Jul 23",time:"5 "+t("minutes ago"),cat:"appointments",catLabel:t("Appointments"),iconBg:"background:rgba(11,179,255,.1);color:#0BB3FF",catStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),unread:true},
      {id:3,icon:"AlertTriangle",title:t("Invoice Overdue"),body:"INV-2026-0141 — Fatima Al-Zahrani · SAR 4,250",time:"2 "+t("hours ago"),cat:"alerts",catLabel:t("Alerts"),iconBg:"background:rgba(249,115,22,.1);color:#F97316",catStyle:pill("rgba(249,115,22,.1)","#F97316"),unread:true},
      {id:4,icon:"Package",title:t("Low Stock Alert"),body:t("Brake Pads (Front)")+" — 18/25",time:"3 "+t("hours ago"),cat:"alerts",catLabel:t("Alerts"),iconBg:"background:rgba(249,115,22,.1);color:#F97316",catStyle:pill("rgba(249,115,22,.1)","#F97316"),unread:true},
      {id:5,icon:"CreditCard",title:t("Payment Received"),body:"INV-2026-0140 — Omar Al-Ghamdi · SAR 620",time:t("yesterday"),cat:"finance",catLabel:t("Finance"),iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)",catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),unread:false},
      {id:6,icon:"FileCheck",title:t("Estimate Approved"),body:"EST-0230 — Mohammed Hassan · SAR 3,600",time:t("yesterday"),cat:"jobs",catLabel:t("Job Cards"),iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)",catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),unread:false},
      {id:7,icon:"ShieldCheck",title:t("QC Passed"),body:"JC-C2A9F4E3 — Omar Al-Ghamdi",time:"2 "+t("days ago"),cat:"jobs",catLabel:t("Job Cards"),iconBg:"background:rgba(10,94,215,.1);color:var(--salis-blue)",catStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),unread:false},
      {id:8,icon:"Car",title:t("Vehicle Ready"),body:"JC-A3F8B2C1 — Ahmed Al-Rashid",time:"2 "+t("days ago"),cat:"jobs",catLabel:t("Job Cards"),iconBg:"background:rgba(11,179,255,.1);color:#0BB3FF",catStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),unread:false}
    ];
    let filtered=allNotifs;
    if(f==="unread")filtered=allNotifs.filter(n=>n.unread&&!R[n.id]);
    if(f==="alerts")filtered=allNotifs.filter(n=>n.cat==="alerts");
    const notifications=filtered.map(n=>{const isUnread=n.unread&&!R[n.id];return{...n,unread:isUnread,bgStyle:isUnread?"background:rgba(10,94,215,.03)":"",category:n.catLabel,
      markRead:()=>this.setState(s=>({readSet:{...s.readSet,[n.id]:true}}))};});
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      filterTabs,notifications,
      markAllRead:()=>{const rs={};allNotifs.forEach(n=>rs[n.id]=true);this.setState({readSet:rs});},
      t:{notifCenter:t("Notification Center"),markAll:t("Mark All Read")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Notifications-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/dashboard"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.notifCenter}
            </h1>
          </div>
          <button onClick={V.markAllRead} style={{ height: "30px", padding: "0 10px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "11px", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "4px" }}>
            <Icon name="CheckCheck" size="12" />
            {V.t?.markAll}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", gap: "6px", overflowX: "auto", background: "var(--surface-card)" }}>
          {list(V.filterTabs).map((ft: any, $index: number) => (
            <React.Fragment key={$index}>
              <button onClick={ft?.select} style={css(`height:32px;padding:0 14px;border-radius:8px;border:none;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:600;white-space:nowrap;flex-shrink:0;${ft?.style ?? ""}`)}>
                {ft?.label}
              </button>
            </React.Fragment>
          ))}
        </div>
        <div style={{ flex: "1", overflowY: "auto", display: "flex", flexDirection: "column", gap: "0", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          {list(V.notifications).map((n: any, $index: number) => (
            <React.Fragment key={$index}>
              <div onClick={n?.markRead} style={css(`display:flex;gap:12px;padding:14px 16px;border-bottom:1px solid var(--border-default);cursor:pointer;${n?.bgStyle ?? ""}`)}>
                <span style={css(`padding:8px;border-radius:10px;display:flex;flex-shrink:0;${n?.iconBg ?? ""}`)}>
                  <Icon name={n?.icon} size="16" />
                </span>
                <div style={{ flex: "1", minWidth: "0" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)", flex: "1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {n?.title}
                    </p>
                    {n?.unread ? (
                      <>
                        <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--salis-blue)", flexShrink: "0" }} />
                      </>
                    ) : null}
                  </div>
                  <p style={{ margin: "3px 0 0", fontSize: "12px", color: "var(--text-body)", lineHeight: "1.4", display: "-webkit-box", WebkitLineClamp: "2", WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {n?.body}
                  </p>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "5px" }}>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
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
      </>
    );
  }
}

export default withScreenRuntime(NotificationCenterMobile);
