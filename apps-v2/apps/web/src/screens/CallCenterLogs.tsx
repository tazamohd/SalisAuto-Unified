/**
 * CallCenterLogs — GENERATED from project/CallCenter.Logs.dc.html by tools/dc2tsx.mjs.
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

class CallCenterLogs extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null,filter:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const userName=this.props.userName||"Fatima Al-Zahrani";
const filter=this.state.filter??"all";
const tabStyle=a=>"height:34px;padding:0 14px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const dIn=ic("rgba(10,94,215,.09)","#0A5ED7"),dOut=ic("rgba(11,179,255,.09)","#0BB3FF"),dMiss=ic("rgba(249,115,22,.09)","#F97316");
const stDone=pill("rgba(10,94,215,.1)","#0A5ED7"),stMiss=pill("rgba(249,115,22,.1)","#F97316"),stVm=pill("rgba(100,116,139,.1)","#64748B");
const raw=[
 ["in","Ahmed Al-Rashid","+966 55 210 4471",t("Status Enquiry"),"Fatima Al-Zahrani","Today 09:14","3:12","done"],
 ["out","Layla Al-Sulaiman","+966 50 118 7723",t("Estimate approval call"),"Omar Al-Ghamdi","Today 08:52","5:48","done"],
 ["in","Gulf Transport Co.","+966 13 445 9900",t("Fleet — 3 vehicles overdue service"),"Fatima Al-Zahrani","Today 08:31","7:04","done"],
 ["miss","Mohammed Hassan","+966 55 803 2214",t("No answer — callback queued"),"—","Today 08:12","0:00","missed"],
 ["in","Sara Al-Mutairi","+966 55 891 3344",t("Invoice Query"),"Omar Al-Ghamdi","Yesterday 16:40","2:26","done"],
 ["out","Noura Al-Saud","+966 56 220 7781",t("Complaint"),"Fatima Al-Zahrani","Yesterday 15:02","9:18","done"],
 ["in","Tariq Al-Dosari","+966 54 667 1200",t("Quote Requested"),"—","Yesterday 11:20","0:00","voicemail"],
 ["in","Reem Al-Sultan","+966 55 990 4412",t("Appointment Booked"),"Omar Al-Ghamdi","Yesterday 10:05","4:33","done"]
];
const counts={all:raw.length,in:0,out:0,miss:0,voicemail:0};
raw.forEach(r=>{counts[r[0]]++;if(r[7]==="voicemail")counts.voicemail++;});
const tabs=[["all","All"],["in","Inbound"],["out","Outbound"],["miss","Missed"],["voicemail","Voicemail"]].map(f=>({label:t(f[1]),count:String(counts[f[0]]||0),click:()=>this.setState({filter:f[0]}),style:tabStyle(filter===f[0])}));
const hStyle=(a)=>"height:43px;padding:0 20px;text-align:"+a+";font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border-default)";
const cols=[["","start"],[t("Customer"),"start"],[t("Disposition"),"start"],[t("Agent"),"start"],[t("When"),"start"],[t("Duration"),"end"],[t("Status"),"start"]].map(c=>({label:c[0],style:hStyle(c[1])}));
const dirMap={in:["PhoneIncoming",dIn],out:["PhoneOutgoing",dOut],miss:["PhoneMissed",dMiss]};
const stMap={done:[t("Completed"),stDone],missed:[t("Missed"),stMiss],voicemail:[t("Voicemail"),stVm]};
const visible=raw.filter(r=>filter==="all"||r[0]===filter||(filter==="voicemail"&&r[7]==="voicemail"));
const rows=visible.map(r=>({dirIcon:dirMap[r[0]][0],dirStyle:dirMap[r[0]][1],customer:r[1],phone:r[2],disposition:r[3],agent:r[4],when:r[5],dur:r[6],status:stMap[r[7]][0],stStyle:stMap[r[7]][1],hasRec:r[7]==="done"}));
const kpis=[
 {icon:"PhoneCall",label:t("Total Calls"),value:"186",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7")},
 {icon:"Timer",label:t("Avg Handle Time"),value:"4:12",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF")},
 {icon:"Gauge",label:t("Service Level"),value:"92%",iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B")},
 {icon:"PhoneMissed",label:t("Abandoned"),value:"3.1%",iconStyle:ic("rgba(249,115,22,.09)","#F97316")}
];
const extra={kpis,tabs,cols,rows,
 t:{brandRole:t("Call Center"),userRole:t("Call Agent"),logout:t("Logout"),search:rtl?"البحث في المكالمات والعملاء...":"Search calls, customers...",nav_console:t("Agent Console"),nav_logs:t("Call Logs"),nav_queues:t("Queues & Routing"),nav_ivr:t("IVR Builder"),nav_agents:t("Agents"),nav_scripts:t("Call Scripts"),nav_quality:t("Quality Monitoring"),nav_reports:t("Call Reports"),
 title:t("Call Logs"),subtitle:t("Every inbound and outbound call with disposition and recording"),export:t("Export"),
 showing:t("Showing")+" 1–"+rows.length+" "+t("of")+" 186"}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",userName,userInitial:userName.trim()[0]||"F",
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Call Center - Call Logs" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <a href={"/call-center"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Headphones" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_console}
              </span>
            </a>
            <a href={"/call-center/logs"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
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
            <div style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px", borderRadius: "9px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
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
                      <Icon name="List" size="25" />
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
                <button style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "36px", padding: "0 14px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", color: "var(--salis-blue)" }}>
                  <Icon name="Download" size="15" />
                  {V.t?.export}
                </button>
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
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {list(V.tabs).map((tb: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button onClick={tb?.click} style={css(tb?.style)}>
                      {tb?.label}
                      {" "}
                      <span style={{ fontFamily: "var(--font-mono)", opacity: ".75", marginInlineStart: "3px" }}>
                        {tb?.count}
                      </span>
                    </button>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-ui)", fontSize: "14px", color: "var(--text-primary)" }}>
                  <thead>
                    <tr>
                      {list(V.cols).map((c: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <th style={css(c?.style)}>
                            {c?.label}
                          </th>
                        </React.Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list(V.rows).map((r: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={{ transition: "background .15s", cursor: "pointer" }}>
                          <td style={{ padding: "12px 20px", borderBottom: "1px solid var(--border-default)" }}>
                            <span style={css(r?.dirStyle)}>
                              <Icon name={r?.dirIcon} size="13" />
                            </span>
                          </td>
                          <td style={{ padding: "12px 20px", borderBottom: "1px solid var(--border-default)" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                              {r?.customer}
                            </p>
                            <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                              {r?.phone}
                            </p>
                          </td>
                          <td style={{ padding: "12px 20px", borderBottom: "1px solid var(--border-default)", fontSize: "13px", color: "var(--text-body)" }}>
                            {r?.disposition}
                          </td>
                          <td style={{ padding: "12px 20px", borderBottom: "1px solid var(--border-default)", fontSize: "13px", color: "var(--text-muted)" }}>
                            {r?.agent}
                          </td>
                          <td style={{ padding: "12px 20px", borderBottom: "1px solid var(--border-default)", fontSize: "13px", color: "var(--text-muted)" }}>
                            {r?.when}
                          </td>
                          <td dir="ltr" style={{ padding: "12px 20px", borderBottom: "1px solid var(--border-default)", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600" }}>
                            {r?.dur}
                          </td>
                          <td style={{ padding: "12px 20px", borderBottom: "1px solid var(--border-default)" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                              <span style={css(r?.stStyle)}>
                                {r?.status}
                              </span>
                              {r?.hasRec ? (
                                <>
                                  <button style={{ width: "26px", height: "26px", border: "none", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                                    <Icon name="Play" size="12" />
                                  </button>
                                </>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
                <div style={{ padding: "13px 20px", display: "flex", alignItems: "center", borderTop: "1px solid var(--border-default)" }}>
                  <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    {V.t?.showing}
                  </span>
                  <span style={{ flex: "1" }} />
                  <div style={{ display: "flex", gap: "5px" }}>
                    <button style={{ width: "30px", height: "30px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)" }}>
                      <Icon name="ChevronLeft" size="13" />
                    </button>
                    <button style={{ width: "30px", height: "30px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-body)" }}>
                      <Icon name="ChevronRight" size="13" />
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

export default withScreenRuntime(CallCenterLogs);
