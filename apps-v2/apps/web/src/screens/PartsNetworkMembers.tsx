/**
 * PartsNetworkMembers — GENERATED from project/PartsNetwork.Members.dc.html by tools/dc2tsx.mjs.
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

class PartsNetworkMembers extends DCLogic<Props, any> {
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
 {value:"62",label:t("Suppliers"),style:tile("rgba(10,94,215,.05)","rgba(10,94,215,.22)"),color:"#0A5ED7",labelColor:"var(--text-body)"},
 {value:"38",label:t("Dealers"),style:tile("rgba(11,31,59,.05)","rgba(11,31,59,.2)"),color:"#0B1F3B",labelColor:"var(--text-body)"},
 {value:"31",label:t("Stores"),style:tile("rgba(11,179,255,.06)","rgba(11,179,255,.25)"),color:"#0BB3FF",labelColor:"var(--text-body)"},
 {value:"25",label:t("Garages"),style:tile("rgba(249,115,22,.05)","rgba(249,115,22,.22)"),color:"#F97316",labelColor:"var(--text-body)"}
];
const selects=[t("All Types"),t("All Regions")];
const tSup=pill("rgba(10,94,215,.12)","#0A5ED7"),tDeal=pill("rgba(11,31,59,.12)","#0B1F3B"),tStore=pill("rgba(11,179,255,.12)","#0BB3FF"),tGar=pill("rgba(249,115,22,.12)","#F97316");
const typeMap={supplier:[tSup,"Package",t("Supplier")],dealer:[tDeal,"Building2",t("Dealer")],store:[tStore,"Store",t("Store")],garage:[tGar,"Wrench",t("Garage")]};
const raw=[
 ["Al-Faisal Auto Parts","قطع غيار الفيصل","AL","supplier","Riyadh","4.8","156","95%",["Toyota","Honda","Nissan"],"+966 50 123 4567"],
 ["Saudi Parts Company","شركة القطع السعودية","SA","dealer","Jeddah","4.5","89","88%",["Mercedes-Benz","BMW","Audi"],"+966 55 987 6543"],
 ["Eastern Auto Warehouse","مستودع الشرقية للسيارات","EA","store","Dammam","4.2","45","82%",["Hyundai","Kia","Chevrolet"],"+966 53 456 7890"],
 ["Premium Auto Services","خدمات بريميوم للسيارات","PR","garage","Riyadh","4.6","78","",["Toyota","Lexus"],"+966 56 789 0123"]
];
const members=raw.map(m=>({name:m[0],nameAr:m[1],initials:m[2],type:typeMap[m[3]][2],typeStyle:typeMap[m[3]][0],typeIcon:typeMap[m[3]][1],
 city:t(m[4]),rating:m[5],quotes:m[6],hasResponse:!!m[7],response:m[7],brands:m[8],phone:m[9]}));
const extra={tiles,selects,members,
 t:{brandName:t("Parts Network"),brandAr:t("Parts Network AR"),backToDash:t("Back to Dashboard"),quickStats:t("Quick Stats"),
 nav_hub:t("Dashboard"),nav_send:t("Send Request"),nav_mine:t("My Requests"),nav_incoming:t("Incoming Requests"),nav_quotes:t("Quotations"),nav_orders:t("Orders"),nav_members:t("Network Members"),
 title:t("Network Members"),subtitle:t("Suppliers, Dealers & Partners"),searchPh:t("Search by company name or contact..."),
 quotesWord:t("quotes"),responseWord:t("response"),viewProfile:t("View Profile"),contact:t("Contact")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ArrowRight":"ArrowLeft",quickStats,
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Parts Network - Network Members" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: "16px" }}>
                {list(V.members).map((m: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg)"))} style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "16px", padding: "18px", boxShadow: "var(--shadow-sm)", transition: "all .15s ease" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "11px", marginBottom: "13px" }}>
                        <span style={{ width: "42px", height: "42px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "800", flexShrink: "0" }}>
                          {m?.initials}
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <p style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {m?.name}
                            </p>
                            <Icon name="BadgeCheck" size="14" style={{ color: "var(--salis-blue)", flexShrink: "0" }} />
                          </div>
                          <p dir="rtl" style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {m?.nameAr}
                          </p>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "9px", marginBottom: "12px", flexWrap: "wrap" }}>
                        <span style={css(m?.typeStyle)}>
                          <Icon name={m?.typeIcon} size="11" />
                          {m?.type}
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px", color: "var(--text-muted)" }}>
                          <Icon name="MapPin" size="12" />
                          {m?.city}
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "12px", flexWrap: "wrap" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                          <Icon name="Star" size="13" style={{ color: "var(--salis-orange)" }} />
                          {m?.rating}
                        </span>
                        <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                          {m?.quotes}
                          {" "}
                          {V.t?.quotesWord}
                        </span>
                        {m?.hasResponse ? (
                          <>
                            <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                              {m?.response}
                              {" "}
                              {V.t?.responseWord}
                            </span>
                          </>
                        ) : null}
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "13px" }}>
                        {list(m?.brands).map((b: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <span style={{ padding: "2px 9px", borderRadius: "7px", fontSize: "11px", fontWeight: "500", background: "var(--surface-inset)", border: "1px solid var(--border-default)", color: "var(--text-body)" }}>
                              {b}
                            </span>
                          </React.Fragment>
                        ))}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "14px" }}>
                        <Icon name="Phone" size="12" style={{ color: "var(--text-muted)" }} />
                        <span dir="ltr" style={{ fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--text-body)" }}>
                          {m?.phone}
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button style={{ flex: "1", height: "38px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                          {V.t?.viewProfile}
                        </button>
                        <button style={{ flex: "1", height: "38px", borderRadius: "9px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600" }}>
                          {V.t?.contact}
                        </button>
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

export default withScreenRuntime(PartsNetworkMembers);
