/**
 * CallCenter — GENERATED from project/CallCenter.dc.html by tools/dc2tsx.mjs.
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


type Props = { [key: string]: any } & ScreenRuntime;

class CallCenter extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null,presence:null,disp:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const userName=this.props.userName||"Fatima Al-Zahrani";
const pres=this.state.presence??"oncall";
const pStyle=a=>"flex:1;height:26px;border:none;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-size:10px;font-weight:600;"+(a?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-muted);border:1px solid var(--border-default)");
const presence=[["avail","Available"],["oncall","On Call"],["break","Break"]].map(p=>({label:t(p[1]),click:()=>this.setState({presence:p[0]}),style:pStyle(pres===p[0])}));
const slaOk=pill("rgba(10,94,215,.1)","#0A5ED7"),slaWarn=pill("rgba(249,115,22,.12)","#F97316");
const prU=pill("rgba(249,115,22,.14)","#F97316"),prN=pill("rgba(100,116,139,.1)","#64748B"),prV=pill("rgba(10,94,215,.1)","#0A5ED7");
const chP=ic("rgba(10,94,215,.09)","#0A5ED7"),chW=ic("rgba(11,179,255,.09)","#0BB3FF");
const queue=[
 {name:"Layla Al-Sulaiman",reason:t("Asking about repair status"),wait:"0:42",slaStyle:slaOk,priority:t("VIP"),prStyle:prV,chIcon:"Phone",chStyle:chP},
 {name:"Mohammed Hassan",reason:t("Wants to reschedule appointment"),wait:"1:58",slaStyle:slaOk,priority:t("Normal"),prStyle:prN,chIcon:"Phone",chStyle:chP},
 {name:"Gulf Transport Co.",reason:t("Fleet — 3 vehicles overdue service"),wait:"3:24",slaStyle:slaWarn,priority:t("Urgent"),prStyle:prU,chIcon:"Phone",chStyle:chP},
 {name:"Sara Al-Mutairi",reason:t("Invoice query"),wait:"4:11",slaStyle:slaWarn,priority:t("Normal"),prStyle:prN,chIcon:"MessageCircle",chStyle:chW}
];
const cBtn=(danger)=>"flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 0;border-radius:10px;cursor:pointer;border:1px solid rgba(255,255,255,.25);background:"+(danger?"var(--salis-orange)":"rgba(255,255,255,.15)")+";color:#fff";
const controls=[["MicOff","Mute",false],["Pause","Hold",false],["ArrowRightLeft","Transfer",false],["Users","Conference",false],["PhoneOff","End",true]].map(c=>({icon:c[0],label:t(c[1]),style:cBtn(c[2])}));
const pickD=this.state.disp??"status";
const dStyle=a=>"height:30px;padding:0 12px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(a?"background:rgba(10,94,215,.1);color:var(--salis-blue);border:1.5px solid var(--salis-blue)":"background:var(--surface-inset);color:var(--text-body);border:1px solid var(--border-default)");
const dispositions=[["status","Status Enquiry"],["book","Appointment Booked"],["quote","Quote Requested"],["complaint","Complaint"],["invoice","Invoice Query"],["other","Other"]].map(x=>({label:t(x[1]),click:()=>this.setState({disp:x[0]}),style:dStyle(pickD===x[0])}));
const ctx=[
 {label:t("Customer Since"),value:"Mar 2023 · "+t("Loyal"),icon:"UserCheck",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7")},
 {label:t("Vehicles"),value:"Toyota Camry, Nissan Patrol",icon:"Car",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF")},
 {label:t("Lifetime Value"),value:"SAR 48,200",icon:"Banknote",iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B")},
 {label:t("Satisfaction"),value:"4.8 / 5 · 6 "+t("reviews"),icon:"Star",iconStyle:ic("rgba(249,115,22,.09)","#F97316")}
];
const stA=pill("rgba(10,94,215,.1)","#0A5ED7"),stO=pill("rgba(249,115,22,.1)","#F97316");
const openItems=[
 {id:"JC-A3F8B2C1",what:t("Toyota Camry — maintenance, in QC"),status:t("In Progress"),stStyle:stA},
 {id:"INV-2026-0142",what:t("SAR 1,840 — awaiting payment"),status:t("Pending"),stStyle:stO},
 {id:"APT-0318",what:t("Oil change — Jul 25, 10:00"),status:t("Confirmed"),stStyle:stA}
];
const dIn=ic("rgba(10,94,215,.09)","#0A5ED7"),dOut=ic("rgba(11,179,255,.09)","#0BB3FF");
const recent=[
 {reason:t("Repair status update"),when:"Jul 22",agent:"Fatima",dur:"3:12",dirIcon:"PhoneIncoming",dirStyle:dIn},
 {reason:t("Estimate approval call"),when:"Jul 21",agent:"Omar",dur:"5:48",dirIcon:"PhoneOutgoing",dirStyle:dOut},
 {reason:t("Appointment confirmation"),when:"Jul 18",agent:"Fatima",dur:"1:34",dirIcon:"PhoneOutgoing",dirStyle:dOut}
];
const kpis=[
 {icon:"PhoneCall",label:t("Calls Today"),value:"34",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7"),sub:"28 "+t("inbound")+" · 6 "+t("outbound"),subColor:"var(--text-muted)"},
 {icon:"Timer",label:t("Avg Handle Time"),value:"4:12",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF"),sub:"-0:18 "+t("vs Last Period"),subColor:"var(--salis-blue)"},
 {icon:"Gauge",label:t("Service Level"),value:"92%",iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B"),sub:t("answered within 30s"),subColor:"var(--text-muted)"},
 {icon:"PhoneMissed",label:t("Abandoned"),value:"3.1%",iconStyle:ic("rgba(249,115,22,.09)","#F97316"),sub:t("target under 5%"),subColor:"var(--text-muted)"}
];
const extra={kpis,queue,controls,dispositions,ctx,openItems,recent,queueDepth:String(queue.length),
 t:{brandRole:t("Call Center"),userRole:t("Call Agent"),logout:t("Logout"),search:rtl?"البحث في المكالمات والعملاء...":"Search calls, customers...",nav_console:t("Agent Console"),nav_logs:t("Call Logs"),nav_queues:t("Queues & Routing"),nav_ivr:t("IVR Builder"),nav_agents:t("Agents"),nav_scripts:t("Call Scripts"),nav_quality:t("Quality Monitoring"),nav_reports:t("Call Reports"),
 title:t("Agent Console"),subtitle:t("Live queue, active call and customer context"),inQueue:t("in queue"),liveQueue:t("Live Queue"),answer:t("Answer"),
 duration:t("Duration"),disposition:t("Call Disposition"),notesPh:t("What did the customer need, and what did you do?"),bookAppt:t("Book Appointment"),newJob:t("New Job Card"),saveWrap:t("Save & Wrap Up"),
 customerCtx:t("Customer Context"),openItems:t("Open Items"),recentCalls:t("Recent Calls")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",userName,userInitial:userName.trim()[0]||"F",presence,
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Call Center - Agent Console" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "252px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "16px 14px", display: "flex", alignItems: "center", gap: "9px", borderBottom: "1px solid var(--border-default)" }}>
            <div style={{ width: "32px", height: "32px", borderRadius: "9px", background: "var(--salis-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
              <Icon name="PhoneCall" size="16" style={{ color: "#fff" }} />
            </div>
            <div style={{ minWidth: "0" }}>
              <p style={{ margin: "0", fontSize: "13px", fontWeight: "800", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                SALIS AUTO
              </p>
              <p style={{ margin: "0", fontSize: "10px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".06em", color: "var(--salis-blue)" }}>
                {V.t?.brandRole}
              </p>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", display: "flex", flexDirection: "column", gap: "3px", overflowY: "auto", overflowX: "hidden" }}>
            <a href={"/call-center"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
              <Icon name="Headphones" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_console}
              </span>
            </a>
            <a href={"/call-center/logs"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="List" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_logs}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="GitBranch" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_queues}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Workflow" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_ivr}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Users" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_agents}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="FileText" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_scripts}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="BadgeCheck" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_quality}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="BarChart3" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_reports}
              </span>
            </a>
          </nav>
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ padding: "10px", borderRadius: "9px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "9px", marginBottom: "9px" }}>
                <span style={{ width: "30px", height: "30px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700", flexShrink: "0" }}>
                  {V.userInitial}
                </span>
                <div style={{ flex: "1", minWidth: "0" }}>
                  <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {V.userName}
                  </p>
                  <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                    {V.t?.userRole}
                  </p>
                </div>
              </div>
              <div style={{ display: "flex", gap: "4px" }}>
                {list(V.presence).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button onClick={p?.click} style={css(p?.style)}>
                      {p?.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 9px", border: "none", background: "none", borderRadius: "7px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 9px", borderRadius: "7px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="15" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <Icon name="Search" size="14" style={{ position: "absolute", insetInlineStart: "11px", color: "var(--text-muted)" }} />
              <input placeholder={V.t?.search} style={{ width: "250px", height: "34px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", paddingInlineStart: "31px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
            </span>
            <div style={{ flex: "1" }} />
            <div style={{ display: "flex", alignItems: "center", gap: "7px", padding: "5px 11px", borderRadius: "9999px", background: "rgba(249,115,22,.08)", border: "1px solid rgba(249,115,22,.22)" }}>
              <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--salis-orange)", animation: "ring 1.4s ease-in-out infinite" }} />
              <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--salis-orange)" }}>
                {V.queueDepth}
                {" "}
                {V.t?.inQueue}
              </span>
            </div>
            <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "22px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "15px", filter: "blur(12px)", opacity: ".28" }} />
                    <div style={{ position: "relative", padding: "11px", borderRadius: "15px", background: "var(--salis-gradient)", boxShadow: "0 16px 22px -6px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="Headphones" size="25" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "27px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.title}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                      {V.t?.subtitle}
                    </p>
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.kpis).map((k: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "17px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={css(k?.iconStyle)}>
                          <Icon name={k?.icon} size="16" />
                        </span>
                        <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {k?.label}
                        </span>
                      </div>
                      <h4 dir="ltr" style={{ margin: "9px 0 0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                        {k?.value}
                      </h4>
                      <p style={css(`margin:4px 0 0;font-size:11px;color:${k?.subColor ?? ""}`)}>
                        {k?.sub}
                      </p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "290px 1fr 320px", gap: "20px", alignItems: "start" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                  <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "8px" }}>
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.liveQueue}
                    </h3>
                    <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 8px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316" }}>
                      {V.queueDepth}
                    </span>
                  </div>
                  {list(V.queue).map((q: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={{ padding: "13px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "7px", transition: "background .15s" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                          <span style={css(q?.chStyle)}>
                            <Icon name={q?.chIcon} size="12" />
                          </span>
                          <span style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {q?.name}
                          </span>
                          <span style={css(q?.slaStyle)}>
                            {q?.wait}
                          </span>
                        </div>
                        <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {q?.reason}
                        </p>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <span style={css(q?.prStyle)}>
                            {q?.priority}
                          </span>
                          <span style={{ flex: "1" }} />
                          <button style={{ height: "26px", padding: "0 11px", border: "none", borderRadius: "6px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600" }}>
                            {V.t?.answer}
                          </button>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--salis-gradient)", borderRadius: "16px", padding: "20px", color: "#fff", boxShadow: "0 12px 28px rgba(10,94,215,.28)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
                      <span style={{ width: "46px", height: "46px", borderRadius: "50%", background: "rgba(255,255,255,.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "17px", fontWeight: "800", flexShrink: "0" }}>
                        A
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ margin: "0", fontSize: "17px", fontWeight: "800" }}>
                          Ahmed Al-Rashid
                        </p>
                        <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", opacity: ".85", fontFamily: "var(--font-mono)" }}>
                          +966 55 210 4471
                        </p>
                      </div>
                      <div style={{ textAlign: "end" }}>
                        <p style={{ margin: "0", fontSize: "11px", opacity: ".8" }}>
                          {V.t?.duration}
                        </p>
                        <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "20px", fontWeight: "800", fontFamily: "var(--font-mono)" }}>
                          04:32
                        </p>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      {list(V.controls).map((c: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <button style={css(c?.style)}>
                            <Icon name={c?.icon} size="15" />
                            <span style={{ fontSize: "11px", fontWeight: "600" }}>
                              {c?.label}
                            </span>
                          </button>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 14px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.disposition}
                    </h3>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "7px", marginBottom: "14px" }}>
                      {list(V.dispositions).map((dp: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <button onClick={dp?.click} style={css(dp?.style)}>
                            {dp?.label}
                          </button>
                        </React.Fragment>
                      ))}
                    </div>
                    <textarea rows="3" placeholder={V.t?.notesPh} style={{ width: "100%", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "11px 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", resize: "vertical", fontFamily: "var(--font-ui)", boxSizing: "border-box" }} />
                    <div style={{ display: "flex", gap: "9px", marginTop: "13px" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "38px", padding: "0 15px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", color: "var(--salis-blue)" }}>
                        <Icon name="CalendarPlus" size="15" />
                        {V.t?.bookAppt}
                      </button>
                      <button style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "38px", padding: "0 15px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", color: "var(--salis-blue)" }}>
                        <Icon name="ClipboardPlus" size="15" />
                        {V.t?.newJob}
                      </button>
                      <span style={{ flex: "1" }} />
                      <button style={{ height: "38px", padding: "0 17px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                        {V.t?.saveWrap}
                      </button>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 13px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.customerCtx}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      {list(V.ctx).map((c: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                            <span style={css(c?.iconStyle)}>
                              <Icon name={c?.icon} size="13" />
                            </span>
                            <div style={{ flex: "1", minWidth: "0" }}>
                              <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                                {c?.label}
                              </p>
                              <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {c?.value}
                              </p>
                            </div>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 13px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.openItems}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "9px" }}>
                      {list(V.openItems).map((o: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={{ padding: "11px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "7px", marginBottom: "4px" }}>
                              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "11px", fontWeight: "600", color: "var(--salis-blue)" }}>
                                {o?.id}
                              </span>
                              <span style={{ flex: "1" }} />
                              <span style={css(o?.stStyle)}>
                                {o?.status}
                              </span>
                            </div>
                            <p style={{ margin: "0", fontSize: "12px", color: "var(--text-body)" }}>
                              {o?.what}
                            </p>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 13px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.recentCalls}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      {list(V.recent).map((r: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                            <span style={css(r?.dirStyle)}>
                              <Icon name={r?.dirIcon} size="12" />
                            </span>
                            <div style={{ flex: "1", minWidth: "0" }}>
                              <p style={{ margin: "0", fontSize: "12px", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {r?.reason}
                              </p>
                              <p style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                                {r?.when}
                                {" · "}
                                {r?.agent}
                              </p>
                            </div>
                            <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                              {r?.dur}
                            </span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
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

export default withScreenRuntime(CallCenter);
