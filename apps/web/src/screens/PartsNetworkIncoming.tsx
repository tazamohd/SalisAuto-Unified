/**
 * PartsNetworkIncoming — GENERATED from project/PartsNetwork.Incoming.dc.html by tools/dc2tsx.mjs.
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

class PartsNetworkIncoming extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;gap:4px;border-radius:9999px;padding:2px 9px;font-size:11px;font-weight:600;background:"+bg+";color:"+fg;
const quickStats=[{value:"12",label:t("Open Requests")},{value:"8",label:t("New Quotes")}];
const prU=pill("rgba(249,115,22,.14)","#F97316"),prN=pill("rgba(11,179,255,.12)","#0BB3FF"),prL=pill("rgba(100,116,139,.1)","#64748B");
const respPill=pill("rgba(10,94,215,.12)","#0A5ED7");
const tile=(bg,bd)=>"background:"+bg+";border:1px solid "+bd+";border-radius:14px;padding:18px;text-align:center";
const tiles=[
 {value:"1",label:t("Urgent Pending"),style:tile("rgba(249,115,22,.06)","rgba(249,115,22,.25)"),color:"#F97316",labelColor:"var(--text-body)"},
 {value:"2",label:t("Awaiting Response"),style:tile("rgba(10,94,215,.05)","rgba(10,94,215,.22)"),color:"#0A5ED7",labelColor:"var(--text-body)"},
 {value:"1",label:t("Responded"),style:tile("rgba(11,179,255,.06)","rgba(11,179,255,.25)"),color:"#0BB3FF",labelColor:"var(--text-body)"}
];
const filters=[{label:t("All")},{label:t("All Requests")}];
const cardU="background:rgba(249,115,22,.04);border:1.5px solid rgba(249,115,22,.28);border-radius:16px;padding:18px;box-shadow:var(--shadow-sm)";
const cardN="background:var(--surface-card);border:1px solid var(--border-default);border-radius:16px;padding:18px;box-shadow:var(--shadow-sm)";
const btnPri="display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 16px;border:none;border-radius:9px;background:var(--salis-gradient);color:#fff;cursor:pointer;font-family:var(--font-action);font-size:13px;font-weight:600;box-shadow:0 4px 12px rgba(10,94,215,.25)";
const btnSec="display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 16px;border:1px solid var(--border-strong);border-radius:9px;background:var(--surface-inset);color:var(--text-body);cursor:pointer;font-family:var(--font-action);font-size:13px;font-weight:500";
const requests=[
 {part:t("Front Brake Pads Set"),priority:t("urgent"),prStyle:prU,isUrgent:true,responded:false,respStyle:respPill,
  meta:"RFQ-2025-010 · Part: 04465-33450 · Brand: Toyota",vehicle:"Toyota Camry 2022",mode:t("Delivery Only"),modeIcon:"Truck",
  garage:"Al-Madinah Auto Workshop",city:t("Riyadh"),age:t("12 months ago"),qty:"4",expires:"Jan 17, 08:00",
  cardStyle:cardU,iconStyle:ic("rgba(249,115,22,.1)","#F97316"),btnStyle:btnPri,btnLabel:t("Send Quote")},
 {part:t("Alternator 12V"),priority:t("normal"),prStyle:prN,isUrgent:false,responded:true,respStyle:respPill,
  meta:"RFQ-2025-011 · Brand: Honda",vehicle:"Honda Civic 2021",mode:t("Delivery or Pickup"),modeIcon:"ArrowLeftRight",
  garage:"Quick Fix Garage",city:t("Jeddah"),age:t("12 months ago"),qty:"2",expires:"Jan 21, 15:30",
  cardStyle:cardN,iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7"),btnStyle:btnSec,btnLabel:t("Update Quote")},
 {part:t("Oil Filter Premium"),priority:t("low"),prStyle:prL,isUrgent:false,responded:false,respStyle:respPill,
  meta:"RFQ-2025-012 · Part: 15400-RTA-003",vehicle:"Honda Accord 2020",mode:t("Pickup Only"),modeIcon:"Store",
  garage:"Premium Auto Services",city:t("Dammam"),age:t("12 months ago"),qty:"10",expires:"Jan 27, 10:00",
  cardStyle:cardN,iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF"),btnStyle:btnPri,btnLabel:t("Send Quote")}
];
const extra={tiles,filters,requests,
 t:{brandName:t("Parts Network"),brandAr:t("Parts Network AR"),backToDash:t("Back to Dashboard"),quickStats:t("Quick Stats"),nav_hub:t("Dashboard"),nav_send:t("Send Request"),nav_mine:t("My Requests"),nav_incoming:t("Incoming Requests"),nav_quotes:t("Quotations"),nav_orders:t("Orders"),nav_members:t("Network Members"),title:t("Incoming Quotation Requests"),subtitle:t("Quotation requests received from garages"),searchPh:t("Search by part, request ID, or garage name..."),
 responded:t("Responded"),qtyNeeded:t("Qty Needed"),expires:t("Expires:")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ArrowRight":"ArrowLeft",quickStats,
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Parts Network - Incoming Requests" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <a href={"/parts-network/incoming"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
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
                  <input placeholder={V.t?.searchPh} style={{ width: "100%", height: "42px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 13px", paddingInlineStart: "34px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                </span>
                {list(V.filters).map((f: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                      <select style={{ height: "42px", minWidth: "140px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 34px 0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", appearance: "none", cursor: "pointer" }}>
                        <option>
                          {f?.label}
                        </option>
                      </select>
                      <Icon name="ChevronDown" size="15" style={{ position: "absolute", insetInlineEnd: "12px", color: "var(--text-muted)", pointerEvents: "none" }} />
                    </span>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px" }}>
                {list(V.tiles).map((ti: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(ti?.style)}>
                      <p style={css(`margin:0;font-size:28px;font-family:var(--font-display);font-weight:900;color:${ti?.color ?? ""}`)}>
                        {ti?.value}
                      </p>
                      <p style={css(`margin:3px 0 0;font-size:13px;font-weight:500;color:${ti?.labelColor ?? ""}`)}>
                        {ti?.label}
                      </p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {list(V.requests).map((r: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(r?.cardStyle)}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "14px", flexWrap: "wrap" }}>
                        <span style={css(r?.iconStyle)}>
                          <Icon name="Package" size="17" />
                        </span>
                        <div style={{ flex: "1", minWidth: "220px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "5px" }}>
                            <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                              {r?.part}
                            </h3>
                            <span style={css(r?.prStyle)}>
                              {r?.isUrgent ? (
                                <>
                                  <Icon name="AlertTriangle" size="10" />
                                </>
                              ) : null}
                              {r?.priority}
                            </span>
                            {r?.responded ? (
                              <>
                                <span style={css(r?.respStyle)}>
                                  <Icon name="CheckCircle" size="10" />
                                  {V.t?.responded}
                                </span>
                              </>
                            ) : null}
                          </div>
                          <p dir="ltr" style={{ margin: "0", fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                            {r?.meta}
                          </p>
                          <div style={{ display: "flex", alignItems: "center", gap: "14px", marginTop: "7px", flexWrap: "wrap" }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "var(--text-body)" }}>
                              <Icon name="Car" size="13" style={{ color: "var(--text-muted)" }} />
                              {r?.vehicle}
                            </span>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "var(--text-body)" }}>
                              <Icon name={r?.modeIcon} size="13" style={{ color: "var(--text-muted)" }} />
                              {r?.mode}
                            </span>
                          </div>
                        </div>
                        <div style={{ minWidth: "170px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "5px" }}>
                            <Icon name="Building2" size="13" style={{ color: "var(--text-muted)" }} />
                            <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                              {r?.garage}
                            </span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                            <Icon name="MapPin" size="12" style={{ color: "var(--text-muted)" }} />
                            <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                              {r?.city}
                            </span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <Icon name="Clock" size="12" style={{ color: "var(--text-muted)" }} />
                            <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                              {r?.age}
                            </span>
                          </div>
                        </div>
                        <div style={{ textAlign: "center", flexShrink: "0" }}>
                          <p dir="ltr" style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                            {r?.qty}
                          </p>
                          <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {V.t?.qtyNeeded}
                          </p>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "7px", alignItems: "stretch", flexShrink: "0", minWidth: "150px" }}>
                          <button style={css(r?.btnStyle)}>
                            <Icon name="Send" size="14" />
                            {r?.btnLabel}
                          </button>
                          <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", color: "var(--salis-orange)", textAlign: "center" }}>
                            {V.t?.expires}
                            {" "}
                            {r?.expires}
                          </p>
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

export default withScreenRuntime(PartsNetworkIncoming);
