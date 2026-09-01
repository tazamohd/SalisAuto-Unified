/**
 * ProcurementPortal — GENERATED from project/ProcurementPortal.dc.html by tools/dc2tsx.mjs.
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

class ProcurementPortal extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "ar",
    "userName": ""
  };
state={dark:null,lang:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const userName=this.props.userName||"Nasser Al-Dosari";
const prU=pill("rgba(249,115,22,.14)","#F97316"),prH=pill("rgba(249,115,22,.1)","#F97316"),prM=pill("rgba(11,179,255,.1)","#0BB3FF"),prL=pill("rgba(100,116,139,.1)","#64748B");
const queue=[
 {id:"REQ-0518",what:t("Brake Pads (Front) ×40 — stock below reorder"),from:t("Riyadh Main")+" · "+t("Inventory"),age:t("2 hours ago"),amount:"SAR 12,400",priority:t("Urgent"),prStyle:prU,icon:"AlertTriangle",iconStyle:ic("rgba(249,115,22,.09)","#F97316")},
 {id:"REQ-0517",what:t("Diagnostic scanner — workshop equipment"),from:t("Jeddah Branch")+" · "+t("Workshop"),age:t("5 hours ago"),amount:"SAR 28,000",priority:t("High"),prStyle:prH,icon:"Wrench",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7")},
 {id:"REQ-0515",what:t("Oil Filter (Toyota) ×120 — routine restock"),from:t("Riyadh North")+" · "+t("Inventory"),age:t("Yesterday"),amount:"SAR 5,400",priority:t("Medium"),prStyle:prM,icon:"Package",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF")},
 {id:"REQ-0512",what:t("Office supplies — quarterly order"),from:t("Head Office")+" · "+t("Administration"),age:"2 "+t("days"),amount:"SAR 1,850",priority:t("Low"),prStyle:prL,icon:"Boxes",iconStyle:ic("rgba(100,116,139,.09)","#64748B")}
];
const hS=(a)=>"height:38px;padding:0 12px;text-align:"+a+";font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border-default)";
const cmpCols=[[t("Supplier"),"start"],[t("Unit Price"),"end"],[t("Total"),"end"],[t("Lead Time"),"center"],[t("Rating"),"center"]].map(c=>({label:c[0],style:hS(c[1])}));
const best=pill("rgba(10,94,215,.12)","#0A5ED7");
const quotes=[
 {supplier:"AutoParts KSA",initial:"A",unit:"SAR 148",total:"SAR 3,700",lead:"2 "+t("days"),rating:"4.8",isBest:true,bestStyle:best,rowBg:"rgba(10,94,215,.03)",priceColor:"var(--salis-blue)"},
 {supplier:"Gulf Spare Trading",initial:"G",unit:"SAR 142",total:"SAR 3,550",lead:"6 "+t("days"),rating:"4.1",isBest:false,bestStyle:best,rowBg:"transparent",priceColor:"var(--text-heading)"},
 {supplier:"Najd Auto Supply",initial:"N",unit:"SAR 161",total:"SAR 4,025",lead:"1 "+t("day"),rating:"4.6",isBest:false,bestStyle:best,rowBg:"transparent",priceColor:"var(--text-heading)"}
];
const spend=[
 {label:t("Spare Parts"),amount:"SAR 186K",pct:"100",color:"var(--salis-gradient-r)"},
 {label:t("Consumables"),amount:"SAR 74K",pct:"40",color:"#0BB3FF"},
 {label:t("Equipment"),amount:"SAR 52K",pct:"28",color:"#F97316"},
 {label:t("Services"),amount:"SAR 31K",pct:"17",color:"#0B1F3B"},
 {label:t("Office & Admin"),amount:"SAR 12K",pct:"6",color:"#64748B"}
];
const tG=pill("rgba(10,94,215,.1)","#0A5ED7"),tS=pill("rgba(100,116,139,.1)","#64748B");
const suppliers=[
 {name:"AutoParts KSA",initial:"A",orders:"48",onTime:"96%",tier:t("Gold"),tierStyle:tG},
 {name:"Gulf Spare Trading",initial:"G",orders:"31",onTime:"89%",tier:t("Silver"),tierStyle:tS},
 {name:"Najd Auto Supply",initial:"N",orders:"24",onTime:"94%",tier:t("Gold"),tierStyle:tG},
 {name:"Eastern Parts Co.",initial:"E",orders:"12",onTime:"81%",tier:t("Silver"),tierStyle:tS}
];
const kpis=[
 {icon:"ClipboardList",label:t("Pending Approvals"),value:"4",iconStyle:ic("rgba(249,115,22,.09)","#F97316"),hasSub:true,sub:t("1 urgent"),subColor:"#F97316"},
 {icon:"MessageSquareQuote",label:t("Open RFQs"),value:"7",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF"),hasSub:true,sub:t("3 closing this week"),subColor:"var(--text-muted)"},
 {icon:"Banknote",label:t("MTD Spend"),value:"SAR 355K",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7"),hasSub:true,sub:"68% "+t("of budget"),subColor:"var(--text-muted)"},
 {icon:"PiggyBank",label:t("Savings Achieved"),value:"SAR 42K",iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B"),hasSub:true,sub:t("vs list price, YTD"),subColor:"var(--salis-blue)"}
];
const extra={kpis,queue,cmpCols,quotes,spend,suppliers,
 t:{brandRole:t("Procurement"),userRole:t("Procurement Agent")+" · "+t("Head Office"),logout:t("Logout"),search:rtl?"البحث في طلبات الشراء والموردين...":"Search requisitions, suppliers...",
 nav_dash:t("Dashboard"),nav_requisitions:t("Requisitions"),nav_rfq:t("RFQs"),nav_compare:t("Quote Comparison"),nav_pos:t("Purchase Orders"),nav_suppliers:t("Suppliers"),nav_contracts:t("Contracts"),nav_spend:t("Spend Analytics"),title:t("Procurement Dashboard"),subtitle:t("Requisitions, quotes and supplier spend"),
 newRfq:t("New RFQ"),raisePo:t("Raise PO"),approvalQueue:t("Approval Queue"),pending:t("pending"),viewAll:t("View All"),approve:t("Approve"),reject:t("Reject"),
 quoteCompare:t("Quote Comparison"),timingBelt:t("Timing Belt Kit — Toyota Camry ×25"),recommended:t("Best value"),requestRevision:t("Request Revision"),awardPo:t("Award & Raise PO"),
 spendByCat:t("Spend by Category"),budgetUsed:t("Budget used"),topSuppliers:t("Top Suppliers"),orders:t("orders"),onTime:t("on-time")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",userName,userInitial:userName.trim()[0]||"S",
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Procurement Portal" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "252px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "16px 14px", display: "flex", alignItems: "center", gap: "9px", borderBottom: "1px solid var(--border-default)" }}>
            <div style={{ width: "32px", height: "32px", borderRadius: "9px", background: "var(--salis-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
              <Icon name="ShoppingCart" size="16" style={{ color: "#fff" }} />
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
            <a href={"/procurement-portal"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
              <Icon name="LayoutDashboard" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_dash}
              </span>
            </a>
            <a href={"/procurement-portal/requisitions"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="ClipboardList" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_requisitions}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="MessageSquareQuote" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_rfq}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="GitCompareArrows" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_compare}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="FileText" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_pos}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Building2" size="15" />
              <span>
                {V.t?.nav_suppliers}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="FileSignature" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_contracts}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="TrendingUp" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_spend}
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
                <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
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
            <button style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
              <Icon name="Bell" size="16" />
              <span style={{ position: "absolute", top: "5px", insetInlineEnd: "6px", width: "7px", height: "7px", borderRadius: "50%", background: "var(--salis-orange)", border: "2px solid var(--surface-sidebar)" }} />
            </button>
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
                      <Icon name="LayoutDashboard" size="25" />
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
                <div style={{ display: "flex", gap: "9px" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "36px", padding: "0 14px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", color: "var(--salis-blue)" }}>
                    <Icon name="MessageSquareQuote" size="15" />
                    {V.t?.newRfq}
                  </button>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Plus" size="15" />
                    {V.t?.raisePo}
                  </button>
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
                      {k?.hasSub ? (
                        <>
                          <p style={css(`margin:4px 0 0;font-size:11px;color:${k?.subColor ?? ""}`)}>
                            {k?.sub}
                          </p>
                        </>
                      ) : null}
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: "22px", alignItems: "start" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                    <div style={{ padding: "15px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                      <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.approvalQueue}
                      </h3>
                      <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316" }}>
                        {"4 "}
                        {V.t?.pending}
                      </span>
                      <span style={{ flex: "1" }} />
                      <a href={"/procurement-portal/requisitions"} style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-blue)" }}>
                        {V.t?.viewAll}
                        {" →"}
                      </a>
                    </div>
                    {list(V.queue).map((q: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "13px", transition: "background .15s" }}>
                          <span style={css(q?.iconStyle)}>
                            <Icon name={q?.icon} size="15" />
                          </span>
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                                {q?.id}
                              </span>
                              <span style={css(q?.prStyle)}>
                                {q?.priority}
                              </span>
                            </div>
                            <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--text-body)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {q?.what}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {q?.from}
                              {" · "}
                              {q?.age}
                            </p>
                          </div>
                          <div style={{ textAlign: "end", flexShrink: "0" }}>
                            <p dir="ltr" style={{ margin: "0", fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                              {q?.amount}
                            </p>
                            <div style={{ display: "flex", gap: "5px", marginTop: "6px", justifyContent: "flex-end" }}>
                              <button style={{ height: "27px", padding: "0 10px", border: "1px solid var(--border-default)", borderRadius: "6px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500" }}>
                                {V.t?.reject}
                              </button>
                              <button style={{ height: "27px", padding: "0 11px", border: "none", borderRadius: "6px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600" }}>
                                {V.t?.approve}
                              </button>
                            </div>
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
                      <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.quoteCompare}
                      </h3>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        {"RFQ-0231 · "}
                        {V.t?.timingBelt}
                      </span>
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-ui)", fontSize: "13px", color: "var(--text-primary)" }}>
                      <thead>
                        <tr>
                          {list(V.cmpCols).map((c: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <th style={css(c?.style)}>
                                {c?.label}
                              </th>
                            </React.Fragment>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {list(V.quotes).map((q: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <tr style={css(`background:${q?.rowBg ?? ""}`)}>
                              <td style={{ padding: "11px 12px", borderBottom: "1px solid var(--border-default)" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                  <span style={{ width: "24px", height: "24px", borderRadius: "7px", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                                    {q?.initial}
                                  </span>
                                  <div>
                                    <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                                      {q?.supplier}
                                    </p>
                                    {q?.isBest ? (
                                      <>
                                        <span style={css(q?.bestStyle)}>
                                          {V.t?.recommended}
                                        </span>
                                      </>
                                    ) : null}
                                  </div>
                                </div>
                              </td>
                              <td dir="ltr" style={css(`padding:11px 12px;border-bottom:1px solid var(--border-default);text-align:end;font-family:var(--font-mono);font-weight:600;color:${q?.priceColor ?? ""}`)}>
                                {q?.unit}
                              </td>
                              <td dir="ltr" style={{ padding: "11px 12px", borderBottom: "1px solid var(--border-default)", textAlign: "end", fontFamily: "var(--font-mono)", fontWeight: "700" }}>
                                {q?.total}
                              </td>
                              <td style={{ padding: "11px 12px", borderBottom: "1px solid var(--border-default)", textAlign: "center", fontSize: "12px" }}>
                                {q?.lead}
                              </td>
                              <td style={{ padding: "11px 12px", borderBottom: "1px solid var(--border-default)", textAlign: "center" }}>
                                <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                                  {q?.rating}
                                </span>
                              </td>
                            </tr>
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                    <div style={{ display: "flex", gap: "9px", marginTop: "15px" }}>
                      <button style={{ height: "36px", padding: "0 15px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                        {V.t?.requestRevision}
                      </button>
                      <span style={{ flex: "1" }} />
                      <button style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "36px", padding: "0 15px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600" }}>
                        <Icon name="Check" size="14" />
                        {V.t?.awardPo}
                      </button>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 15px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.spendByCat}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {list(V.spend).map((s: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                              <span style={{ color: "var(--text-body)" }}>
                                {s?.label}
                              </span>
                              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-muted)" }}>
                                {s?.amount}
                              </span>
                            </div>
                            <div style={{ height: "6px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                              <div style={css(`height:100%;width:${s?.pct ?? ""}%;background:${s?.color ?? ""};border-radius:9999px`)} />
                            </div>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                    <div style={{ marginTop: "16px", paddingTop: "14px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                        {V.t?.budgetUsed}
                      </span>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--salis-blue)" }}>
                        68%
                      </span>
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 15px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.topSuppliers}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
                      {list(V.suppliers).map((s: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <span style={{ width: "30px", height: "30px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "700", flexShrink: "0" }}>
                              {s?.initial}
                            </span>
                            <div style={{ flex: "1", minWidth: "0" }}>
                              <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {s?.name}
                              </p>
                              <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                                {s?.orders}
                                {" "}
                                {V.t?.orders}
                                {" · "}
                                {s?.onTime}
                                {" "}
                                {V.t?.onTime}
                              </p>
                            </div>
                            <span style={css(s?.tierStyle)}>
                              {s?.tier}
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

export default withScreenRuntime(ProcurementPortal);
