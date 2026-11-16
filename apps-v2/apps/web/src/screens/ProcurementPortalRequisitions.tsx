/**
 * ProcurementPortalRequisitions — GENERATED from project/ProcurementPortal.Requisitions.dc.html by tools/dc2tsx.mjs.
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

class ProcurementPortalRequisitions extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null,filter:null,sel:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const userName=this.props.userName||"Nasser Al-Dosari";
const filter=this.state.filter??"pending";
const sel=this.state.sel??{};
const tabStyle=a=>"height:34px;padding:0 14px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const prU=pill("rgba(249,115,22,.14)","#F97316"),prH=pill("rgba(249,115,22,.1)","#F97316"),prM=pill("rgba(11,179,255,.1)","#0BB3FF"),prL=pill("rgba(100,116,139,.1)","#64748B");
const prMap={urgent:prU,high:prH,medium:prM,low:prL};
const stMap={pending:pill("rgba(249,115,22,.1)","#F97316"),approved:pill("rgba(10,94,215,.1)","#0A5ED7"),rejected:pill("rgba(100,116,139,.1)","#64748B"),converted:pill("rgba(11,31,59,.1)","#0B1F3B")};
const stLabel={pending:t("Pending"),approved:t("Approved"),rejected:t("Rejected"),converted:t("PO Raised")};
const raw=[
 ["pending","REQ-0518","urgent",t("Brake Pads (Front) ×40 — stock below reorder"),t("Riyadh Main")+" · "+t("Inventory"),t("2 hours ago"),"SAR 12,400"],
 ["pending","REQ-0517","high",t("Diagnostic scanner — workshop equipment"),t("Jeddah Branch")+" · "+t("Workshop"),t("5 hours ago"),"SAR 28,000"],
 ["pending","REQ-0515","medium",t("Oil Filter (Toyota) ×120 — routine restock"),t("Riyadh North")+" · "+t("Inventory"),t("Yesterday"),"SAR 5,400"],
 ["pending","REQ-0512","low",t("Office supplies — quarterly order"),t("Head Office")+" · "+t("Administration"),"2 "+t("days"),"SAR 1,850"],
 ["approved","REQ-0509","high",t("Battery 12V ×24"),t("Jeddah Branch")+" · "+t("Inventory"),"Jul 21","SAR 9,120"],
 ["converted","REQ-0504","medium",t("Spark Plug Set ×80, Coolant 4L ×40"),t("Riyadh Main")+" · "+t("Inventory"),"Jul 18","SAR 14,360"],
 ["rejected","REQ-0498","low",t("Branded uniforms — 30 sets"),t("Head Office")+" · "+t("Administration"),"Jul 15","SAR 7,200"]
];
const counts={all:raw.length,pending:0,approved:0,converted:0,rejected:0};raw.forEach(r=>counts[r[0]]++);
const tabs=[["pending","Pending"],["approved","Approved"],["converted","PO Raised"],["rejected","Rejected"],["all","All"]].map(f=>({label:t(f[1]),count:String(counts[f[0]]),click:()=>this.setState({filter:f[0],sel:{}}),style:tabStyle(filter===f[0])}));
const hStyle=(end)=>"height:43px;padding:0 20px;text-align:"+(end?"end":"start")+";font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border-default)";
const cols=[t("Req #"),t("Request"),t("Priority"),t("Raised"),t("Amount"),t("Status")].map((c,i)=>({label:c,style:hStyle(i===4)}));
const visible=raw.filter(r=>filter==="all"||r[0]===filter);
const rows=visible.map(r=>{const on=!!sel[r[1]];return{id:r[1],what:r[3],from:r[4],raised:r[5],amount:r[6],
 priority:t(r[2].charAt(0).toUpperCase()+r[2].slice(1)),prStyle:prMap[r[2]],status:stLabel[r[0]],stStyle:stMap[r[0]],
 checked:on,rowBg:on?"rgba(10,94,215,.04)":"transparent",toggle:()=>this.setState(s=>({sel:{...s.sel,[r[1]]:!s.sel[r[1]]}}))};});
const selCount=rows.filter(r=>r.checked).length;
const extra={tabs,cols,rows,hasSelection:selCount>0,selCount:String(selCount),
 allChecked:selCount>0&&selCount===rows.length,
 toggleAll:()=>{const all=selCount===rows.length;const next={};if(!all)visible.forEach(r=>next[r[1]]=true);this.setState({sel:next});},
 isEmpty:rows.length===0,notEmpty:rows.length>0,
 t:{brandRole:t("Procurement"),userRole:t("Procurement Agent")+" · "+t("Head Office"),logout:t("Logout"),search:rtl?"البحث في طلبات الشراء والموردين...":"Search requisitions, suppliers...",
 nav_dash:t("Dashboard"),nav_requisitions:t("Requisitions"),nav_rfq:t("RFQs"),nav_compare:t("Quote Comparison"),nav_pos:t("Purchase Orders"),nav_suppliers:t("Suppliers"),nav_contracts:t("Contracts"),nav_spend:t("Spend Analytics"),title:t("Requisitions"),subtitle:t("Requests raised by branches awaiting procurement action"),
 export:t("Export"),newReq:t("New Requisition"),selected:t("selected"),approveSel:t("Approve"),reject:t("Reject"),
 emptyTitle:t("Nothing to review"),emptyBody:t("No requisitions in this state. New requests from branches will appear here."),
 showing:t("Showing")+" 1–"+rows.length+" "+t("of")+" "+visible.length}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",userName,userInitial:userName.trim()[0]||"S",
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Procurement Portal - Requisitions" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <a href={"/procurement-portal"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="LayoutDashboard" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_dash}
              </span>
            </a>
            <a href={"/procurement-portal/requisitions"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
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
                      <Icon name="ClipboardList" size="25" />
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
                    <Icon name="Download" size="15" />
                    {V.t?.export}
                  </button>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Plus" size="15" />
                    {V.t?.newReq}
                  </button>
                </div>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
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
                <span style={{ flex: "1" }} />
                {V.hasSelection ? (
                  <>
                    <div style={{ display: "flex", alignItems: "center", gap: "9px", padding: "5px 6px 5px 13px", borderRadius: "9px", background: "rgba(10,94,215,.05)", border: "1px solid rgba(10,94,215,.22)" }}>
                      <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                        {V.selCount}
                        {" "}
                        {V.t?.selected}
                      </span>
                      <button style={{ height: "29px", padding: "0 11px", border: "1px solid var(--border-default)", borderRadius: "7px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                        {V.t?.reject}
                      </button>
                      <button style={{ height: "29px", padding: "0 12px", border: "none", borderRadius: "7px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600" }}>
                        {V.t?.approveSel}
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                {" "}
                <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-ui)", fontSize: "14px", color: "var(--text-primary)" }}>
                  <thead>
                    <tr>
                      <th style={{ width: "44px", height: "43px", padding: "0 0 0 20px", borderBottom: "1px solid var(--border-default)" }}>
                        <input type="checkbox" checked={V.allChecked ?? false} onChange={V.toggleAll} style={{ accentColor: "#0A5ED7", width: "15px", height: "15px", cursor: "pointer" }} />
                      </th>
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
                        <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={css(`transition:background .15s;background:${r?.rowBg ?? ""}`)}>
                          <td style={{ padding: "0 0 0 20px", borderBottom: "1px solid var(--border-default)" }}>
                            <input type="checkbox" checked={r?.checked ?? false} onChange={r?.toggle} style={{ accentColor: "#0A5ED7", width: "15px", height: "15px", cursor: "pointer" }} />
                          </td>
                          <td dir="ltr" style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)", fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                            {r?.id}
                          </td>
                          <td style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)" }}>
                            <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                              {r?.what}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {r?.from}
                            </p>
                          </td>
                          <td style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)" }}>
                            <span style={css(r?.prStyle)}>
                              {r?.priority}
                            </span>
                          </td>
                          <td style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)", color: "var(--text-muted)", fontSize: "13px" }}>
                            {r?.raised}
                          </td>
                          <td dir="ltr" style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600" }}>
                            {r?.amount}
                          </td>
                          <td style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)" }}>
                            <span style={css(r?.stStyle)}>
                              {r?.status}
                            </span>
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
                {" "}
                {V.isEmpty ? (
                  <>
                    <div style={{ padding: "52px 32px", display: "flex", flexDirection: "column", alignItems: "center", gap: "13px", textAlign: "center" }}>
                      <span style={{ width: "60px", height: "60px", borderRadius: "50%", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Icon name="CheckCircle" size="26" />
                      </span>
                      <div>
                        <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {V.t?.emptyTitle}
                        </h3>
                        <p style={{ margin: "5px auto 0", fontSize: "13px", color: "var(--text-muted)", maxWidth: "290px", lineHeight: "1.6" }}>
                          {V.t?.emptyBody}
                        </p>
                      </div>
                    </div>
                  </>
                ) : null}
                {" "}
                {V.notEmpty ? (
                  <>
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
                  </>
                ) : null}
                {" "}
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(ProcurementPortalRequisitions);
