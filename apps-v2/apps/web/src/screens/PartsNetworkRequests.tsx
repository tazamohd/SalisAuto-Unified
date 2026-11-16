/**
 * PartsNetworkRequests — GENERATED from project/PartsNetwork.Requests.dc.html by tools/dc2tsx.mjs.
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

class PartsNetworkRequests extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;gap:4px;border-radius:9999px;padding:2px 9px;font-size:11px;font-weight:600;background:"+bg+";color:"+fg;
const quickStats=[{value:"12",label:t("Open Requests")},{value:"8",label:t("New Quotes")}];
const prU=pill("rgba(249,115,22,.14)","#F97316"),prN=pill("rgba(11,179,255,.12)","#0BB3FF"),prL=pill("rgba(100,116,139,.1)","#64748B");
const stOpen=pill("rgba(10,94,215,.12)","#0A5ED7"),stRev=pill("rgba(249,115,22,.12)","#F97316"),stOrd=pill("rgba(11,31,59,.12)","#0B1F3B");
const prMap={urgent:prU,normal:prN,low:prL};
const stMap={open:[stOpen,"Clock",t("open")],reviewing:[stRev,"Eye",t("reviewing")],ordered:[stOrd,"CheckCircle",t("ordered")]};
const met=(q,v,qty)=>[
 {value:q,label:t("Quotes"),color:"var(--salis-blue)"},
 {value:v,label:t("Views"),color:"#0BB3FF"},
 {value:qty,label:t("Qty"),color:"var(--text-heading)"}];
const raw=[
 ["Front Brake Pads Set","urgent","RFQ-2025-001 · 04465-33450 · Toyota","Toyota Camry 2022","4","12","2","open","Jan 15, 2025",true,"3"],
 ["Oil Filter","normal","RFQ-2025-002 · Honda","Honda Accord 2021","6","18","5","reviewing",  "Jan 14, 2025",true,"2"],
 ["Alternator Assembly","low","RFQ-2025-003 · 23100-28041 · Nissan","Nissan Altima 2020","3","8","1","ordered","Jan 13, 2025",false,"0"]
];
const requests=raw.map(r=>({part:t(r[0]),priority:t(r[1]),prStyle:prMap[r[1]],meta:r[2],vehicle:r[3],
 metrics:met(r[4],r[5],r[6]),status:stMap[r[7]][2],stStyle:stMap[r[7]][0],stIcon:stMap[r[7]][1],date:r[8],
 unread:r[9],unreadCount:r[10]}));
const extra={requests,
 t:{brandName:t("Parts Network"),brandAr:t("Parts Network AR"),backToDash:t("Back to Dashboard"),quickStats:t("Quick Stats"),
 nav_hub:t("Dashboard"),nav_send:t("Send Request"),nav_mine:t("My Requests"),nav_incoming:t("Incoming Requests"),nav_quotes:t("Quotations"),nav_orders:t("Orders"),nav_members:t("Network Members"),
 title:t("My Quotation Requests"),subtitle:t("My quotation requests AR"),searchPh:t("Search by part name, number, or request ID..."),
 allStatus:t("All Status"),newReq:t("New Request"),view:t("View"),messages:t("Messages")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ArrowRight":"ArrowLeft",quickStats,
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Parts Network - My Requests" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <a href={"/parts-network"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", color: "var(--text-primary)" }}>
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
            <a href={"/parts-network/requests"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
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
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ position: "relative", display: "flex", alignItems: "center", flex: "1", minWidth: "240px" }}>
                  <Icon name="Search" size="15" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)" }} />
                  <input placeholder={V.t?.searchPh} style={{ width: "100%", height: "44px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 13px", paddingInlineStart: "34px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                </span>
                <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <Icon name="Filter" size="14" style={{ position: "absolute", insetInlineStart: "13px", color: "var(--text-muted)", pointerEvents: "none" }} />
                  <select style={{ height: "44px", minWidth: "150px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 34px 0 34px", fontSize: "13px", color: "var(--text-primary)", outline: "none", appearance: "none", cursor: "pointer" }}>
                    <option>
                      {V.t?.allStatus}
                    </option>
                  </select>
                  <Icon name="ChevronDown" size="15" style={{ position: "absolute", insetInlineEnd: "12px", color: "var(--text-muted)", pointerEvents: "none" }} />
                </span>
                <a href={"/parts-network/send-request"} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "44px", padding: "0 18px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                  <Icon name="Plus" size="16" />
                  {V.t?.newReq}
                </a>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {list(V.requests).map((r: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg)"))} style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "16px", padding: "18px", boxShadow: "var(--shadow-sm)", display: "flex", alignItems: "flex-start", gap: "16px", flexWrap: "wrap", transition: "all .15s ease" }}>
                      <span style={{ padding: "10px", borderRadius: "11px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex", flexShrink: "0" }}>
                        <Icon name="Package" size="18" />
                      </span>
                      <div style={{ flex: "1", minWidth: "230px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "9px", flexWrap: "wrap", marginBottom: "5px" }}>
                          <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                            {r?.part}
                          </h3>
                          <span style={css(r?.prStyle)}>
                            {r?.priority}
                          </span>
                        </div>
                        <p dir="ltr" style={{ margin: "0", fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                          {r?.meta}
                        </p>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "var(--text-body)" }}>
                          {r?.vehicle}
                        </p>
                      </div>
                      <div style={{ display: "flex", gap: "26px", flexShrink: "0" }}>
                        {list(r?.metrics).map((m: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <div style={{ textAlign: "center", minWidth: "44px" }}>
                              <p dir="ltr" style={css(`margin:0;font-size:22px;font-family:var(--font-display);font-weight:900;color:${m?.color ?? ""}`)}>
                                {m?.value}
                              </p>
                              <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                                {m?.label}
                              </p>
                            </div>
                          </React.Fragment>
                        ))}
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "9px", flexShrink: "0", minWidth: "190px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                          <span style={css(r?.stStyle)}>
                            <Icon name={r?.stIcon} size="10" />
                            {r?.status}
                          </span>
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                            {r?.date}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <a href={"/parts-network/quotations"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 15px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", color: "var(--text-body)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", textDecoration: "none" }}>
                            <Icon name="Eye" size="13" />
                            {V.t?.view}
                          </a>
                          <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 15px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", position: "relative" }}>
                            <Icon name="MessageSquare" size="13" />
                            {V.t?.messages}
                            {r?.unread ? (
                              <>
                                <span style={{ position: "absolute", top: "-3px", insetInlineEnd: "-3px", minWidth: "16px", height: "16px", padding: "0 4px", borderRadius: "9999px", background: "var(--salis-orange)", color: "#fff", fontSize: "9px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                  {r?.unreadCount}
                                </span>
                              </>
                            ) : null}
                          </button>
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

export default withScreenRuntime(PartsNetworkRequests);
