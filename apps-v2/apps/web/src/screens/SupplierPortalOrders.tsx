/**
 * SupplierPortalOrders — GENERATED from project/SupplierPortal.Orders.dc.html by tools/dc2tsx.mjs.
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

class SupplierPortalOrders extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null,filter:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const userName=this.props.userName||"AutoParts KSA";
const filter=this.state.filter??"all";
const tabStyle=a=>"height:34px;padding:0 14px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const stMap={new:pill("rgba(249,115,22,.1)","#F97316"),ack:pill("rgba(11,179,255,.1)","#0BB3FF"),transit:pill("rgba(10,94,215,.1)","#0A5ED7"),delivered:pill("rgba(11,31,59,.1)","#0B1F3B")};
const stLabel={new:t("New"),ack:t("Acknowledged"),transit:t("In Transit"),delivered:t("Delivered")};
const raw=[
 ["new","PO-2026-0412",t("Brake Pads (Front), Brake Discs"),"2","Riyadh Main","Jul 28","SAR 18,400",false],
 ["ack","PO-2026-0409",t("Oil Filter (Toyota), Air Filter"),"2","Riyadh North","Jul 26","SAR 12,780",true],
 ["transit","PO-2026-0404",t("Battery 12V"),"1","Jeddah Branch","Jul 25","SAR 9,120",true],
 ["delivered","PO-2026-0398",t("Spark Plug Set, Coolant 4L"),"2","Riyadh Main","Jul 22","SAR 14,360",false],
 ["delivered","PO-2026-0391",t("Wiper Blades"),"1","Dammam Branch","Jul 18","SAR 6,500",false],
 ["delivered","PO-2026-0384",t("Transmission Fluid, Coolant 4L"),"2","Riyadh North","Jul 14","SAR 8,940",false],
 ["delivered","PO-2026-0377",t("Brake Pads (Rear)"),"1","Jeddah Branch","Jul 09","SAR 11,200",false]
];
const counts={all:raw.length,new:0,ack:0,transit:0,delivered:0};raw.forEach(r=>counts[r[0]]++);
const tabs=[["all","All"],["new","New"],["ack","Acknowledged"],["transit","In Transit"],["delivered","Delivered"]].map(f=>({label:t(f[1]),count:String(counts[f[0]]),click:()=>this.setState({filter:f[0]}),style:tabStyle(filter===f[0])}));
const hStyle=(end)=>"height:43px;padding:0 20px;text-align:"+(end?"end":"start")+";font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border-default)";
const cols=[t("Order #"),t("Items"),t("Branch"),t("Due"),t("Total"),t("Status")].map((c,i)=>({label:c,style:hStyle(i===4)}));
const rows=raw.filter(r=>filter==="all"||r[0]===filter).map(r=>({id:r[1],items:r[2],lines:r[3],branch:r[4],due:r[5],total:r[6],status:stLabel[r[0]],stStyle:stMap[r[0]],dueColor:r[7]?"#F97316":"var(--text-body)"}));
const kpis=[];
const extra={tabs,cols,rows,kpis,
 t:{brandRole:t("Supplier"),userRole:t("Approved Supplier")+" · SUP-0114",logout:t("Logout"),search:rtl?"البحث في الأوامر وقطع الغيار...":"Search orders, parts...",
 nav_dash:t("Dashboard"),nav_pos:t("Purchase Orders"),nav_rfq:t("Quote Requests"),nav_catalog:t("My Catalog"),nav_deliveries:t("Deliveries"),nav_invoices:t("Invoices"),nav_performance:t("Performance"),nav_settings:t("Company Profile"),title:t("Purchase Orders"),subtitle:t("Orders issued to you by SALIS AUTO branches"),export:t("Export"),lineItems:t("line items"),showing:t("Showing")+" 1–"+rows.length+" "+t("of")+" "+raw.length}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",userName,userInitial:userName.trim()[0]||"S",
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Supplier Portal - Orders" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <a href={"/supplier-portal"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="LayoutDashboard" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_dash}
              </span>
            </a>
            <a href={"/supplier-portal/orders"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
              <Icon name="FileText" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_pos}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="MessageSquareQuote" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_rfq}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Package" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_catalog}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Truck" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_deliveries}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Receipt" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_invoices}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="TrendingUp" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_performance}
              </span>
            </a>
            <a href={"#"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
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
                      <Icon name="FileText" size="25" />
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
                          <td dir="ltr" style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)", fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                            {r?.id}
                          </td>
                          <td style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)" }}>
                            <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                              {r?.items}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {r?.lines}
                              {" "}
                              {V.t?.lineItems}
                            </p>
                          </td>
                          <td style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)", color: "var(--text-muted)", fontSize: "13px" }}>
                            {r?.branch}
                          </td>
                          <td style={css(`padding:13px 20px;border-bottom:1px solid var(--border-default);font-size:13px;color:${r?.dueColor ?? ""}`)}>
                            {r?.due}
                          </td>
                          <td dir="ltr" style={{ padding: "13px 20px", borderBottom: "1px solid var(--border-default)", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600" }}>
                            {r?.total}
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

export default withScreenRuntime(SupplierPortalOrders);
