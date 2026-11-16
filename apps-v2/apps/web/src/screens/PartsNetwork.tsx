/**
 * PartsNetwork — GENERATED from project/PartsNetwork.dc.html by tools/dc2tsx.mjs.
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

class PartsNetwork extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;gap:4px;border-radius:9999px;padding:2px 9px;font-size:11px;font-weight:600;background:"+bg+";color:"+fg;
const quickStats=[{value:"12",label:t("Open Requests")},{value:"8",label:t("New Quotes")}];
const stOpen=pill("rgba(10,94,215,.1)","#0A5ED7"),stRev=pill("rgba(249,115,22,.12)","#F97316"),stOrd=pill("rgba(11,31,59,.12)","#0B1F3B"),stSub=pill("rgba(11,179,255,.12)","#0BB3FF"),stSel=pill("rgba(10,94,215,.14)","#0A5ED7");
const card="background:var(--surface-card);border-radius:13px;padding:15px;border:1px solid var(--border-default);box-shadow:var(--shadow-sm)";
const cardHi="background:var(--salis-gradient);border-radius:13px;padding:15px;border:none;box-shadow:0 8px 20px rgba(10,94,215,.28)";
const kpis=[
 {icon:"Send",label:t("Open Requests"),value:"12",cardStyle:card,iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7"),valueColor:"var(--text-heading)",labelColor:"var(--text-muted)"},
 {icon:"Inbox",label:t("Pending Quotes"),value:"8",cardStyle:card,iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF"),valueColor:"var(--text-heading)",labelColor:"var(--text-muted)"},
 {icon:"MessageSquare",label:t("Unread Messages"),value:"5",cardStyle:card,iconStyle:ic("rgba(249,115,22,.09)","#F97316"),valueColor:"var(--text-heading)",labelColor:"var(--text-muted)"},
 {icon:"ShoppingCart",label:t("Active Orders"),value:"3",cardStyle:card,iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B"),valueColor:"var(--text-heading)",labelColor:"var(--text-muted)"},
 {icon:"Building2",label:t("Network Members"),value:"156",cardStyle:card,iconStyle:ic("rgba(100,116,139,.09)","#64748B"),valueColor:"var(--text-heading)",labelColor:"var(--text-muted)"},
 {icon:"Banknote",label:t("SAR Saved"),value:"12,450",cardStyle:cardHi,iconStyle:"padding:8px;border-radius:10px;background:rgba(255,255,255,.2);color:#fff;display:flex",valueColor:"#fff",labelColor:"rgba(255,255,255,.85)"}
];
const actions=[
 {title:t("Request Quotation"),desc:t("Send a new part price request to suppliers"),cta:t("Send Request"),href:"/parts-network/send-request",icon:"Send",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7")},
 {title:t("View Incoming Requests"),desc:t("Respond to quotation requests from garages"),cta:t("View Requests"),href:"/parts-network/incoming",icon:"Inbox",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF")}
];
const recentReqs=[
 {part:t("Brake Pads Set"),id:"RFQ-2025-001",make:"Toyota",status:t("Open"),stStyle:stOpen,quotes:"4"},
 {part:t("Oil Filter"),id:"RFQ-2025-002",make:"Honda",status:t("Reviewing"),stStyle:stRev,quotes:"6"},
 {part:t("Alternator"),id:"RFQ-2025-003",make:"Nissan",status:t("Ordered"),stStyle:stOrd,quotes:"3"}
];
const recentQuotes=[
 {part:t("Brake Pads Set"),supplier:"Al-Faisal Auto Parts",price:"250.00 SAR",status:t("Submitted"),stStyle:stSub},
 {part:t("Oil Filter"),supplier:"Saudi Parts Co",price:"45.00 SAR",status:t("Selected"),stStyle:stSel}
];
const perf=[{value:"94%",label:t("Response Rate")},{value:"2.4h",label:t("Avg. Response")},{value:"18%",label:t("Cost Savings")}];
const extra={kpis,actions,recentReqs,recentQuotes,perf,
 t:{brandName:t("Parts Network"),brandAr:t("Parts Network AR"),backToDash:t("Back to Dashboard"),quickStats:t("Quick Stats"),nav_hub:t("Dashboard"),nav_send:t("Send Request"),nav_mine:t("My Requests"),nav_incoming:t("Incoming Requests"),nav_quotes:t("Quotations"),nav_orders:t("Orders"),nav_members:t("Network Members"),title:t("Parts Network Dashboard"),subtitle:t("B2B Marketplace for Automotive Parts"),
 recentReq:t("Recent Requests"),recentReqSub:t("Your latest quotation requests"),recentQuotes:t("Recent Quotations"),recentQuotesSub:t("Latest price offers received"),
 viewAll:t("View All"),quotesWord:t("quotes"),perfTitle:t("Network Performance"),perfSub:t("Your parts network is performing well this month")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ArrowRight":"ArrowLeft",quickStats,
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Parts Network - Dashboard" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "250px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <a href={"/dashboard"} className={cx(undefined, pseudo("hover", "color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "14px 14px 12px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="15" />
            {V.t?.backToDash}
          </a>
          <div style={{ padding: "0 14px 14px", display: "flex", alignItems: "center", gap: "9px", borderBottom: "1px solid var(--border-default)" }}>
            <div style={{ width: "34px", height: "34px", borderRadius: "10px", background: "var(--salis-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
              <Icon name="Package" size="17" style={{ color: "#fff" }} />
            </div>
            <div style={{ minWidth: "0" }}>
              <p style={{ margin: "0", fontSize: "14px", fontWeight: "800", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                {V.t?.brandName}
              </p>
              <p style={{ margin: "0", fontSize: "10px", fontWeight: "600", color: "var(--salis-blue)" }}>
                {"B2B · "}
                {V.t?.brandAr}
              </p>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", display: "flex", flexDirection: "column", gap: "3px", overflowY: "auto", overflowX: "hidden" }}>
            <a href={"/parts-network"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
              <Icon name="LayoutDashboard" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_hub}
              </span>
            </a>
            <a href={"/parts-network/send-request"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Send" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_send}
              </span>
            </a>
            <a href={"/parts-network/requests"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Inbox" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_mine}
              </span>
            </a>
            <a href={"/parts-network/incoming"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="ArrowDownLeft" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_incoming}
              </span>
            </a>
            <a href={"/parts-network/quotations"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="BarChart3" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_quotes}
              </span>
            </a>
            <a href={"/parts-network/orders"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="ShoppingCart" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_orders}
              </span>
            </a>
            <a href={"/parts-network/members"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
              <Icon name="Building2" size="15" style={{ flexShrink: "0" }} />
              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {V.t?.nav_members}
              </span>
            </a>
          </nav>
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "9px" }}>
            <p style={{ margin: "0", fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: ".07em", color: "var(--text-muted)" }}>
              {V.t?.quickStats}
            </p>
            <div style={{ display: "flex", gap: "8px" }}>
              {list(V.quickStats).map((q: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ flex: "1", padding: "10px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", textAlign: "center" }}>
                    <p style={{ margin: "0", fontSize: "19px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {q?.value}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "10px", color: "var(--text-muted)", lineHeight: "1.3" }}>
                      {q?.label}
                    </p>
                  </div>
                </React.Fragment>
              ))}
            </div>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 9px", border: "none", background: "none", borderRadius: "7px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "54px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <span style={{ fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
              {V.t?.title}
            </span>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "20px", animation: "fadeUp .3s ease" }}>
              <div>
                <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                  {V.t?.title}
                </h1>
                <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                  {V.t?.subtitle}
                </p>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: "14px" }}>
                {list(V.kpis).map((k: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(k?.cardStyle)}>
                      <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                        <span style={css(k?.iconStyle)}>
                          <Icon name={k?.icon} size="15" />
                        </span>
                        <div style={{ minWidth: "0" }}>
                          <p dir="ltr" style={css(`margin:0;font-size:21px;font-family:var(--font-display);font-weight:900;color:${k?.valueColor ?? ""}`)}>
                            {k?.value}
                          </p>
                          <p style={css(`margin:1px 0 0;font-size:11px;color:${k?.labelColor ?? ""};line-height:1.3`)}>
                            {k?.label}
                          </p>
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "18px" }}>
                {list(V.actions).map((a: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", alignItems: "center", gap: "16px" }}>
                      <span style={css(a?.iconStyle)}>
                        <Icon name={a?.icon} size="20" />
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {a?.title}
                        </h3>
                        <p style={{ margin: "4px 0 0", fontSize: "12px", color: "var(--text-muted)", lineHeight: "1.5" }}>
                          {a?.desc}
                        </p>
                      </div>
                      <a href={a?.href} style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "40px", padding: "0 17px", borderRadius: "9px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)", flexShrink: "0" }}>
                        {a?.cta}
                        <Icon name="ArrowUpRight" size="15" />
                      </a>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "18px", alignItems: "start" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", marginBottom: "15px" }}>
                    <div style={{ flex: "1" }}>
                      <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.recentReq}
                      </h3>
                      <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                        {V.t?.recentReqSub}
                      </p>
                    </div>
                    <a href={"/parts-network/requests"} style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-blue)", flexShrink: "0" }}>
                      {V.t?.viewAll}
                      <Icon name="ArrowRight" size="13" />
                    </a>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {list(V.recentReqs).map((r: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "11px", padding: "12px", borderRadius: "11px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                          <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex", flexShrink: "0" }}>
                            <Icon name="Package" size="14" />
                          </span>
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {r?.part}
                            </p>
                            <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                              {r?.id}
                              {" · "}
                              {r?.make}
                            </p>
                          </div>
                          <div style={{ textAlign: "end", flexShrink: "0" }}>
                            <span style={css(r?.stStyle)}>
                              {r?.status}
                            </span>
                            <p style={{ margin: "5px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {r?.quotes}
                              {" "}
                              {V.t?.quotesWord}
                            </p>
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", marginBottom: "15px" }}>
                    <div style={{ flex: "1" }}>
                      <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.recentQuotes}
                      </h3>
                      <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                        {V.t?.recentQuotesSub}
                      </p>
                    </div>
                    <a href={"/parts-network/quotations"} style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-blue)", flexShrink: "0" }}>
                      {V.t?.viewAll}
                      <Icon name="ArrowRight" size="13" />
                    </a>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {list(V.recentQuotes).map((q: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "11px", padding: "12px", borderRadius: "11px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                          <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex", flexShrink: "0" }}>
                            <Icon name="CheckCircle" size="14" />
                          </span>
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {q?.part}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {q?.supplier}
                            </p>
                          </div>
                          <div style={{ textAlign: "end", flexShrink: "0" }}>
                            <p dir="ltr" style={{ margin: "0", fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                              {q?.price}
                            </p>
                            <span style={css(q?.stStyle)}>
                              {q?.status}
                            </span>
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ background: "var(--salis-gradient)", borderRadius: "16px", padding: "22px", color: "#fff", boxShadow: "0 12px 28px rgba(10,94,215,.28)", display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap" }}>
                <span style={{ width: "46px", height: "46px", borderRadius: "12px", background: "rgba(255,255,255,.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                  <Icon name="TrendingUp" size="22" />
                </span>
                <div style={{ flex: "1", minWidth: "200px" }}>
                  <h3 style={{ margin: "0", fontSize: "18px", fontWeight: "800" }}>
                    {V.t?.perfTitle}
                  </h3>
                  <p style={{ margin: "3px 0 0", fontSize: "13px", opacity: ".88" }}>
                    {V.t?.perfSub}
                  </p>
                </div>
                <div style={{ display: "flex", gap: "34px" }}>
                  {list(V.perf).map((p: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ textAlign: "center" }}>
                        <p dir="ltr" style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900" }}>
                          {p?.value}
                        </p>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", opacity: ".85" }}>
                          {p?.label}
                        </p>
                      </div>
                    </React.Fragment>
                  ))}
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

export default withScreenRuntime(PartsNetwork);
