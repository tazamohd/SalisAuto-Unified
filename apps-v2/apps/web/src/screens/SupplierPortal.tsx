/**
 * SupplierPortal — GENERATED from project/SupplierPortal.dc.html by tools/dc2tsx.mjs.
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

class SupplierPortal extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const userName=this.props.userName||"AutoParts KSA";
const stNew=pill("rgba(249,115,22,.1)","#F97316"),stAck=pill("rgba(11,179,255,.1)","#0BB3FF"),stShip=pill("rgba(10,94,215,.1)","#0A5ED7"),stDone=pill("rgba(11,31,59,.1)","#0B1F3B");
const orders=[
 {id:"PO-2026-0412",items:t("Brake Pads (Front) ×40, Brake Discs ×20",),branch:"Riyadh Main",due:"Jul 28",total:"SAR 18,400",status:t("New"),stStyle:stNew,needsAction:true,actionLabel:t("Acknowledge"),icon:"FileText",iconStyle:ic("rgba(249,115,22,.09)","#F97316")},
 {id:"PO-2026-0409",items:t("Oil Filter (Toyota) ×120, Air Filter ×60"),branch:"Riyadh North",due:"Jul 26",total:"SAR 12,780",status:t("Acknowledged"),stStyle:stAck,needsAction:true,actionLabel:t("Ship"),icon:"PackageCheck",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF")},
 {id:"PO-2026-0404",items:t("Battery 12V ×24"),branch:"Jeddah Branch",due:"Jul 25",total:"SAR 9,120",status:t("In Transit"),stStyle:stShip,needsAction:false,actionLabel:"",icon:"Truck",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7")},
 {id:"PO-2026-0398",items:t("Spark Plug Set ×80, Coolant 4L ×40"),branch:"Riyadh Main",due:"Jul 22",total:"SAR 14,360",status:t("Delivered"),stStyle:stDone,needsAction:false,actionLabel:"",icon:"CheckCircle",iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B")},
 {id:"PO-2026-0391",items:t("Wiper Blades ×100"),branch:"Dammam Branch",due:"Jul 18",total:"SAR 6,500",status:t("Delivered"),stStyle:stDone,needsAction:false,actionLabel:"",icon:"CheckCircle",iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B")}
];
const rfqs=[
 {id:"RFQ-0231",part:t("Timing Belt Kit — Toyota Camry"),qty:"25",branch:"Riyadh Main",due:t("Due in 4h"),dueColor:"#F97316"},
 {id:"RFQ-0228",part:t("Alternator — Nissan Patrol"),qty:"8",branch:"Jeddah Branch",due:t("Due tomorrow"),dueColor:"var(--text-muted)"},
 {id:"RFQ-0224",part:t("Suspension Bushing Set"),qty:"40",branch:"Riyadh North",due:t("Due in 2 days"),dueColor:"var(--text-muted)"}
];
const score=[
 {label:t("On-Time Delivery"),display:"96.4%",pct:"96",color:"var(--salis-blue)",bar:"var(--salis-gradient-r)"},
 {label:t("Order Accuracy"),display:"99.1%",pct:"99",color:"var(--salis-blue)",bar:"var(--salis-gradient-r)"},
 {label:t("Quote Response Time"),display:"4.2h",pct:"82",color:"var(--salis-blue)",bar:"#0BB3FF"},
 {label:t("Return Rate"),display:"1.8%",pct:"18",color:"#F97316",bar:"#F97316"}
];
const kpis=[
 {icon:"FileText",label:t("Open Orders"),value:"3",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7"),hasSub:true,sub:"2 "+t("need action"),subColor:"#F97316"},
 {icon:"MessageSquareQuote",label:t("Pending Quotes"),value:"3",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF"),hasSub:true,sub:t("1 closing today"),subColor:"#F97316"},
 {icon:"Banknote",label:t("Outstanding"),value:"SAR 40.3K",iconStyle:ic("rgba(249,115,22,.09)","#F97316"),hasSub:true,sub:t("2 invoices awaiting payment"),subColor:"var(--text-muted)"},
 {icon:"TrendingUp",label:t("MTD Revenue"),value:"SAR 61.2K",iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B"),hasSub:true,sub:"+14% "+t("vs Last Period"),subColor:"var(--salis-blue)"}
];
const extra={kpis,orders,rfqs,score,actionCount:"2",
 t:{brandRole:t("Supplier"),userRole:t("Approved Supplier")+" · SUP-0114",logout:t("Logout"),search:rtl?"البحث في الأوامر وقطع الغيار...":"Search orders, parts...",
 nav_dash:t("Dashboard"),nav_pos:t("Purchase Orders"),nav_rfq:t("Quote Requests"),nav_catalog:t("My Catalog"),nav_deliveries:t("Deliveries"),nav_invoices:t("Invoices"),nav_performance:t("Performance"),nav_settings:t("Company Profile"),title:t("Supplier Dashboard"),subtitle:t("AutoParts KSA")+" · "+t("Approved Supplier"),
 updateStock:t("Update Stock"),submitQuote:t("Submit Quote"),openPOs:t("Purchase Orders"),needAction:t("need action"),viewAll:t("View All"),due:t("Due"),
 rfqs:t("Quote Requests"),qty:t("Qty"),quote:t("Submit Quote"),scorecard:t("Supplier Scorecard"),tier:t("Gold Tier Supplier"),tierNote:t("Priority routing on new orders")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",userName,userInitial:userName.trim()[0]||"S",
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Supplier Portal" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "252px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "16px 14px", display: "flex", alignItems: "center", gap: "9px", borderBottom: "1px solid var(--border-default)" }}>
            <div style={{ width: "32px", height: "32px", borderRadius: "9px", background: "var(--salis-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
              <Icon name="Truck" size="16" style={{ color: "#fff" }} />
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
            <a href={"/supplier-portal"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
              <Icon name="LayoutDashboard" size="15" />
              <span>
                {V.t?.nav_dash}
              </span>
            </a>
            <a href={"/supplier-portal/orders"} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="FileText" size="15" />
              <span>
                {V.t?.nav_pos}
              </span>
            </a>
            <a href={"#"} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="MessageSquareQuote" size="15" />
              <span>
                {V.t?.nav_rfq}
              </span>
            </a>
            <a href={"#"} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Package" size="15" />
              <span>
                {V.t?.nav_catalog}
              </span>
            </a>
            <a href={"#"} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Truck" size="15" />
              <span>
                {V.t?.nav_deliveries}
              </span>
            </a>
            <a href={"#"} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Receipt" size="15" />
              <span>
                {V.t?.nav_invoices}
              </span>
            </a>
            <a href={"#"} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="TrendingUp" size="15" />
              <span>
                {V.t?.nav_performance}
              </span>
            </a>
            <a href={"#"} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Building2" size="15" />
              <span>
                {V.t?.nav_settings}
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
                  <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "36px", padding: "0 14px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", color: "var(--salis-blue)" }}>
                    <Icon name="Upload" size="15" />
                    {V.t?.updateStock}
                  </button>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Send" size="15" />
                    {V.t?.submitQuote}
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
              <div style={{ display: "grid", gridTemplateColumns: "1.35fr 1fr", gap: "22px", alignItems: "start" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                  <div style={{ padding: "15px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                    <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.openPOs}
                    </h3>
                    <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316" }}>
                      {V.actionCount}
                      {" "}
                      {V.t?.needAction}
                    </span>
                    <span style={{ flex: "1" }} />
                    <a href={"/supplier-portal/orders"} style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-blue)" }}>
                      {V.t?.viewAll}
                      {" →"}
                    </a>
                  </div>
                  {list(V.orders).map((o: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "13px", transition: "background .15s" }}>
                        <span style={css(o?.iconStyle)}>
                          <Icon name={o?.icon} size="15" />
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                              {o?.id}
                            </span>
                            <span style={css(o?.stStyle)}>
                              {o?.status}
                            </span>
                          </div>
                          <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--text-body)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {o?.items}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {o?.branch}
                            {" · "}
                            {V.t?.due}
                            {" "}
                            {o?.due}
                          </p>
                        </div>
                        <div style={{ textAlign: "end", flexShrink: "0" }}>
                          <p dir="ltr" style={{ margin: "0", fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                            {o?.total}
                          </p>
                          {o?.needsAction ? (
                            <>
                              <button style={{ marginTop: "6px", height: "28px", padding: "0 11px", border: "none", borderRadius: "7px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600" }}>
                                {o?.actionLabel}
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 15px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.rfqs}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
                      {list(V.rfqs).map((r: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={{ padding: "12px", borderRadius: "11px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
                              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                                {r?.id}
                              </span>
                              <span style={{ flex: "1" }} />
                              <span style={css(`font-size:11px;font-weight:600;color:${r?.dueColor ?? ""}`)}>
                                {r?.due}
                              </span>
                            </div>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                              {r?.part}
                            </p>
                            <p style={{ margin: "2px 0 9px", fontSize: "11px", color: "var(--text-muted)" }}>
                              {V.t?.qty}
                              {" "}
                              {r?.qty}
                              {" · "}
                              {r?.branch}
                            </p>
                            <button style={{ width: "100%", height: "32px", border: "1.5px solid var(--salis-blue)", borderRadius: "7px", background: "none", color: "var(--salis-blue)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                              {V.t?.quote}
                            </button>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 15px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.scorecard}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "13px" }}>
                      {list(V.score).map((s: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                              <span style={{ color: "var(--text-body)" }}>
                                {s?.label}
                              </span>
                              <span style={css(`font-family:var(--font-mono);font-weight:600;color:${s?.color ?? ""}`)}>
                                {s?.display}
                              </span>
                            </div>
                            <div style={{ height: "6px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                              <div style={css(`height:100%;width:${s?.pct ?? ""}%;background:${s?.bar ?? ""};border-radius:9999px`)} />
                            </div>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                    <div style={{ marginTop: "15px", paddingTop: "14px", borderTop: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "9px" }}>
                      <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                        <Icon name="Award" size="15" />
                      </span>
                      <div>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {V.t?.tier}
                        </p>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.tierNote}
                        </p>
                      </div>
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

export default withScreenRuntime(SupplierPortal);
