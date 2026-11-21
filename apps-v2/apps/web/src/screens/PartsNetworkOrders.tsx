/**
 * PartsNetworkOrders — GENERATED from project/PartsNetwork.Orders.dc.html by tools/dc2tsx.mjs.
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

class PartsNetworkOrders extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;gap:4px;border-radius:9999px;padding:2px 9px;font-size:11px;font-weight:600;background:"+bg+";color:"+fg;
const quickStats=[{value:"12",label:t("Open Requests")},{value:"8",label:t("New Quotes")}];
const prU=pill("rgba(249,115,22,.14)","#F97316");
const tile=(bg,bd)=>"background:"+bg+";border:1px solid "+bd+";border-radius:14px;padding:17px;text-align:center";
const tiles=[
 {value:"1",label:t("In Transit"),style:tile("rgba(11,179,255,.06)","rgba(11,179,255,.25)"),color:"#0BB3FF",labelColor:"var(--text-body)"},
 {value:"1",label:t("Processing"),style:tile("rgba(249,115,22,.05)","rgba(249,115,22,.22)"),color:"#F97316",labelColor:"var(--text-body)"},
 {value:"1",label:t("Delivered"),style:tile("rgba(10,94,215,.05)","rgba(10,94,215,.22)"),color:"#0A5ED7",labelColor:"var(--text-body)"},
 {value:"1,650 SAR",label:t("Total Value"),style:"background:var(--salis-gradient);border:none;border-radius:14px;padding:17px;text-align:center;box-shadow:0 8px 20px rgba(10,94,215,.28)",color:"#fff",labelColor:"rgba(255,255,255,.85)"}
];
const selects=[t("All Status")];
const stShip=pill("rgba(11,179,255,.12)","#0BB3FF"),stDel=pill("rgba(10,94,215,.12)","#0A5ED7"),stProc=pill("rgba(249,115,22,.12)","#F97316");
const raw=[
 ["Front Brake Pads Set","shipped",stShip,"ORD-2025-001 · 04465-33450","Al-Faisal Auto Parts","Riyadh","Delivery","Truck",t("Expected:")+" Jan 18","Track: SA123456789",true,"525.00 SAR","2 × 250.00","paid",true,false,"Truck","rgba(11,179,255,.09)","#0BB3FF"],
 ["Oil Filter","delivered",stDel,"ORD-2025-002 · 15400-RTA-003","Parts Hub KSA","Dammam","Pickup","Store",t("Delivered:")+" Jan 14","",false,"225.00 SAR","5 × 45.00","paid",true,true,"CheckCircle","rgba(10,94,215,.09)","#0A5ED7"],
 ["Alternator Assembly","processing",stProc,"ORD-2025-003 · 23100-28041","Saudi Parts Company","Jeddah","Delivery","Truck","",false,"","900.00 SAR","1 × 850.00","pending",false,false,"Package","rgba(249,115,22,.09)","#F97316"]
];
const orders=raw.map(o=>({part:t(o[0]),status:t(o[1]),stStyle:o[2],meta:o[3],seller:o[4],city:t(o[5]),
 mode:t(o[6]),modeIcon:o[7],eta:o[8],track:o[9],hasTrack:o[10],total:o[11],breakdown:o[12],
 payment:t(o[13]),payColor:o[14]?"var(--salis-blue)":"var(--salis-orange)",canReview:o[15],
 icon:o[16],iconStyle:ic(o[17],o[18])}));
const extra={tiles,selects,orders,
 t:{brandName:t("Parts Network"),brandAr:t("Parts Network AR"),backToDash:t("Back to Dashboard"),quickStats:t("Quick Stats"),
 nav_hub:t("Dashboard"),nav_send:t("Send Request"),nav_mine:t("My Requests"),nav_incoming:t("Incoming Requests"),nav_quotes:t("Quotations"),nav_orders:t("Orders"),nav_members:t("Network Members"),
 title:t("My Orders"),subtitle:t("Track your parts orders"),searchPh:t("Search by order number, part, or seller..."),
 payment:t("Payment:"),viewDetails:t("View Details"),leaveReview:t("Leave Review")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ArrowRight":"ArrowLeft",quickStats,
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Parts Network - Orders" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <a href={"/parts-network/orders"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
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
                <span style={{ position: "relative", display: "flex", alignItems: "center", flex: "1", minWidth: "230px" }}>
                  <Icon name="Search" size="15" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)" }} />
                  <input placeholder={V.t?.searchPh} style={{ width: "100%", height: "44px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 13px", paddingInlineStart: "34px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                </span>
                {list(V.selects).map((sl: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                      <select style={{ height: "44px", minWidth: "150px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 34px 0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", appearance: "none", cursor: "pointer" }}>
                        <option>
                          {sl}
                        </option>
                      </select>
                      <Icon name="ChevronDown" size="15" style={{ position: "absolute", insetInlineEnd: "12px", color: "var(--text-muted)", pointerEvents: "none" }} />
                    </span>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "14px" }}>
                {list(V.tiles).map((ti: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(ti?.style)}>
                      <p dir="ltr" style={css(`margin:0;font-size:26px;font-family:var(--font-display);font-weight:900;color:${ti?.color ?? ""}`)}>
                        {ti?.value}
                      </p>
                      <p style={css(`margin:3px 0 0;font-size:12px;font-weight:500;color:${ti?.labelColor ?? ""}`)}>
                        {ti?.label}
                      </p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {list(V.orders).map((o: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg)"))} style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "16px", padding: "18px", boxShadow: "var(--shadow-sm)", display: "flex", alignItems: "flex-start", gap: "15px", flexWrap: "wrap", transition: "all .15s ease" }}>
                      <span style={css(o?.iconStyle)}>
                        <Icon name={o?.icon} size="17" />
                      </span>
                      <div style={{ flex: "1", minWidth: "220px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "9px", flexWrap: "wrap", marginBottom: "5px" }}>
                          <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                            {o?.part}
                          </h3>
                          <span style={css(o?.stStyle)}>
                            {o?.status}
                          </span>
                        </div>
                        <p dir="ltr" style={{ margin: "0", fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                          {o?.meta}
                        </p>
                        <div style={{ display: "flex", alignItems: "center", gap: "14px", marginTop: "7px", flexWrap: "wrap" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "var(--text-body)" }}>
                            <Icon name="Building2" size="12" style={{ color: "var(--text-muted)" }} />
                            {o?.seller}
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "var(--text-muted)" }}>
                            <Icon name="MapPin" size="12" />
                            {o?.city}
                          </span>
                        </div>
                      </div>
                      <div style={{ minWidth: "160px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "5px" }}>
                          <Icon name={o?.modeIcon} size="13" style={{ color: "var(--salis-blue)" }} />
                          <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {o?.mode}
                          </span>
                        </div>
                        <p style={{ margin: "0", fontSize: "12px", color: "var(--salis-blue)", fontWeight: "500" }}>
                          {o?.eta}
                        </p>
                        {o?.hasTrack ? (
                          <>
                            <a style={{ display: "inline-flex", alignItems: "center", gap: "4px", marginTop: "4px", fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--salis-blue)", cursor: "pointer" }}>
                              {o?.track}
                              <Icon name="ExternalLink" size="11" />
                            </a>
                          </>
                        ) : null}
                      </div>
                      <div style={{ textAlign: "end", minWidth: "120px" }}>
                        <p dir="ltr" style={{ margin: "0", fontSize: "19px", fontFamily: "var(--font-mono)", fontWeight: "800", color: "var(--text-heading)" }}>
                          {o?.total}
                        </p>
                        <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                          {o?.breakdown}
                        </p>
                        <p style={css(`margin:5px 0 0;font-size:12px;font-weight:600;color:${o?.payColor ?? ""}`)}>
                          {V.t?.payment}
                          {" "}
                          {o?.payment}
                        </p>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", flexShrink: "0", minWidth: "140px" }}>
                        <button style={{ height: "38px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                          {V.t?.viewDetails}
                        </button>
                        {o?.canReview ? (
                          <>
                            <button style={{ height: "38px", borderRadius: "9px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600" }}>
                              {V.t?.leaveReview}
                            </button>
                          </>
                        ) : null}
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

export default withScreenRuntime(PartsNetworkOrders);
