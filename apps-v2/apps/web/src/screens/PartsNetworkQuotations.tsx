/**
 * PartsNetworkQuotations — GENERATED from project/PartsNetwork.Quotations.dc.html by tools/dc2tsx.mjs.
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

class PartsNetworkQuotations extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null,sort:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;gap:4px;border-radius:9999px;padding:2px 9px;font-size:11px;font-weight:600;background:"+bg+";color:"+fg;
const quickStats=[{value:"12",label:t("Open Requests")},{value:"8",label:t("New Quotes")}];
const sort=this.state.sort??"date";
const sStyle=a=>"display:inline-flex;align-items:center;gap:7px;height:42px;padding:0 16px;border-radius:10px;cursor:pointer;font-family:var(--font-action);font-size:13px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const sorts=[["price","Price","ArrowUpDown"],["rating","Rating","Star"],["date","Date","Clock"]].map(s=>({label:t(s[1]),icon:s[2],click:()=>this.setState({sort:s[0]}),style:sStyle(sort===s[0])}));
const stSub=pill("rgba(11,179,255,.12)","#0BB3FF"),stSel=pill("rgba(10,94,215,.14)","#0A5ED7");
const cardBase="background:var(--surface-card);border-radius:14px;padding:17px;box-shadow:var(--shadow-sm);border:1px solid var(--border-default)";
const cardSel="background:var(--surface-card);border-radius:14px;padding:17px;box-shadow:var(--shadow-sm);border:1.5px solid var(--salis-blue)";
const btnSel="flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:38px;border-radius:9px;border:none;background:var(--salis-gradient);color:#fff;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:600";
const btnDone="flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:38px;border-radius:9px;border:1.5px solid var(--salis-blue);background:rgba(10,94,215,.06);color:var(--salis-blue);cursor:default;font-family:var(--font-action);font-size:12px;font-weight:600";
const vPlain="font-weight:600;color:var(--text-heading)";
const vChip="display:inline-flex;align-items:center;border-radius:6px;padding:1px 8px;font-size:11px;font-weight:600;background:var(--surface-inset);border:1px solid var(--border-default);color:var(--text-body)";
const sp=(label,value,style,extra)=>({label:t(label),value,valStyle:style,hasExtra:!!extra,extra:extra||""});
const q=(supplier,city,rating,unit,total,brand,cond,avail,delivery,deliveryExtra,warranty,selected,received)=>({
 supplier,city:t(city),rating,unit,total,received,
 status:selected?t("Selected"):t("Submitted"),stStyle:selected?stSel:stSub,stIcon:selected?"CheckCircle":"Clock",
 cardStyle:selected?cardSel:cardBase,
 selectStyle:selected?btnDone:btnSel,selectLabel:selected?t("Selected"):t("Select"),
 specs:[sp("Brand",brand,vPlain),sp("Condition",t(cond),vChip),sp("Available",avail+" "+t("units"),vPlain),sp("Delivery",delivery,vPlain,deliveryExtra),sp("Warranty",t(warranty),vPlain)]});
const groups=[
 {part:t("Front Brake Pads Set"),id:"RFQ-2025-001",count:"2",quotes:[
  q("Saudi Auto Spares","Jeddah","4.5","180.00 SAR","360.00 SAR","Bosch","new","25","3 "+t("days"),"+50.00","6 Months",false,"Jan 15, 12:30"),
  q("Al-Faisal Auto Parts","Riyadh","4.8","250.00 SAR","500.00 SAR","Toyota Genuine","new","10","2 "+t("days"),"+25.00","1 Year",false,"Jan 15, 11:00")]},
 {part:t("Oil Filter"),id:"RFQ-2025-002",count:"1",quotes:[
  q("Parts Hub KSA","Dammam","4.2","45.00 SAR","225.00 SAR","Honda Genuine","new","50","1 "+t("day"),"","6 Months",true,"Jan 14, 16:20")]}
];
const extra={sorts,groups,
 t:{brandName:t("Parts Network"),brandAr:t("Parts Network AR"),backToDash:t("Back to Dashboard"),quickStats:t("Quick Stats"),nav_hub:t("Dashboard"),nav_send:t("Send Request"),nav_mine:t("My Requests"),nav_incoming:t("Incoming Requests"),nav_quotes:t("Quotations"),nav_orders:t("Orders"),nav_members:t("Network Members"),title:t("Quotations Received"),subtitle:t("Compare and select the best offers"),searchPh:t("Search quotations..."),
 quotesWord:t("quotes"),unitPrice:t("Unit Price"),total:t("Total"),negotiate:t("Negotiate"),received:t("Received")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ArrowRight":"ArrowLeft",quickStats,
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Parts Network - Quotations" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <a href={"/parts-network/quotations"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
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
                {list(V.sorts).map((s: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button onClick={s?.click} style={css(s?.style)}>
                      <Icon name={s?.icon} size="14" />
                      {s?.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
              {list(V.groups).map((g: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "13px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                        <Icon name="Package" size="15" />
                      </span>
                      <div>
                        <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {g?.part}
                        </h3>
                        <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                          {g?.id}
                          {" · "}
                          {g?.count}
                          {" "}
                          {V.t?.quotesWord}
                        </p>
                      </div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(310px,1fr))", gap: "14px" }}>
                      {list(g?.quotes).map((q: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={css(q?.cardStyle)}>
                            <div style={{ display: "flex", alignItems: "flex-start", gap: "9px", marginBottom: "13px" }}>
                              <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", flexShrink: "0" }}>
                                <Icon name="Building2" size="14" />
                              </span>
                              <div style={{ flex: "1", minWidth: "0" }}>
                                <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                                  {q?.supplier}
                                </p>
                                <div style={{ display: "flex", alignItems: "center", gap: "9px", marginTop: "3px" }}>
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "11px", color: "var(--text-muted)" }}>
                                    <Icon name="MapPin" size="11" />
                                    {q?.city}
                                  </span>
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "11px", fontWeight: "600", color: "var(--salis-orange)" }}>
                                    <Icon name="Star" size="11" />
                                    {q?.rating}
                                  </span>
                                </div>
                              </div>
                              <span style={css(q?.stStyle)}>
                                <Icon name={q?.stIcon} size="10" />
                                {q?.status}
                              </span>
                            </div>
                            <div style={{ display: "flex", gap: "12px", padding: "12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", marginBottom: "13px" }}>
                              <div style={{ flex: "1" }}>
                                <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                                  {V.t?.unitPrice}
                                </p>
                                <p dir="ltr" style={{ margin: "3px 0 0", fontSize: "16px", fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--text-heading)" }}>
                                  {q?.unit}
                                </p>
                              </div>
                              <div style={{ textAlign: "end" }}>
                                <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                                  {V.t?.total}
                                </p>
                                <p dir="ltr" style={{ margin: "3px 0 0", fontSize: "16px", fontFamily: "var(--font-mono)", fontWeight: "800", color: "var(--salis-blue)" }}>
                                  {q?.total}
                                </p>
                              </div>
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "14px" }}>
                              {list(q?.specs).map((sp: any, $index: number) => (
                                <React.Fragment key={$index}>
                                  <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                                    <span style={{ flex: "1", color: "var(--text-muted)" }}>
                                      {sp?.label}
                                    </span>
                                    <span style={css(sp?.valStyle)}>
                                      {sp?.value}
                                    </span>
                                    {sp?.hasExtra ? (
                                      <>
                                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "11px", fontWeight: "600", color: "var(--salis-orange)" }}>
                                          {sp?.extra}
                                        </span>
                                      </>
                                    ) : null}
                                  </div>
                                </React.Fragment>
                              ))}
                            </div>
                            <div style={{ display: "flex", gap: "8px" }}>
                              <button style={css(q?.selectStyle)}>
                                <Icon name="CheckCircle" size="14" />
                                {q?.selectLabel}
                              </button>
                              <button style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "38px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                                {V.t?.negotiate}
                              </button>
                            </div>
                            <p style={{ margin: "11px 0 0", fontSize: "11px", color: "var(--text-faint)", textAlign: "center" }}>
                              {V.t?.received}
                              {" "}
                              {q?.received}
                            </p>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(PartsNetworkQuotations);
