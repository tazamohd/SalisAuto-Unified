/**
 * PartsNetworkSendRequest — GENERATED from project/PartsNetwork.SendRequest.dc.html by tools/dc2tsx.mjs.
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

class PartsNetworkSendRequest extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null,mode:null,regions:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;gap:4px;border-radius:9999px;padding:2px 9px;font-size:11px;font-weight:600;background:"+bg+";color:"+fg;
const quickStats=[{value:"12",label:t("Open Requests")},{value:"8",label:t("New Quotes")}];
const mode=this.state.mode??"either";
const mStyle=a=>"flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:38px;border-radius:9px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(a?"background:rgba(10,94,215,.07);color:var(--salis-blue);border:1.5px solid var(--salis-blue)":"background:var(--surface-inset);color:var(--text-body);border:1px solid var(--border-default)");
const fulfilModes=[["delivery","Delivery Only","Truck"],["pickup","Pickup Only","Store"],["either","Delivery or Pickup","ArrowLeftRight"]].map(m=>({label:t(m[1]),icon:m[2],click:()=>this.setState({mode:m[0]}),style:mStyle(mode===m[0])}));
const rPick=this.state.regions??{Riyadh:true};
const rRaw=[["Riyadh","62"],["Jeddah","41"],["Dammam","28"],["Makkah","15"],["Madinah","10"]];
const regions=rRaw.map(r=>{const on=!!rPick[r[0]];return{label:t(r[0]),count:r[1],on,toggle:()=>{const cur=this.state.regions??{Riyadh:true};this.setState({regions:{...cur,[r[0]]:!cur[r[0]]}});}};});
const matchCount=String(rRaw.filter(r=>rPick[r[0]]).reduce((s,r)=>s+parseInt(r[1]),0));
const altBrands=["Bosch","Brembo"];
const extra={fulfilModes,regions,matchCount,altBrands,
 t:{brandName:t("Parts Network"),brandAr:t("Parts Network AR"),backToDash:t("Back to Dashboard"),quickStats:t("Quick Stats"),nav_hub:t("Dashboard"),nav_send:t("Send Request"),nav_mine:t("My Requests"),nav_incoming:t("Incoming Requests"),nav_quotes:t("Quotations"),nav_orders:t("Orders"),nav_members:t("Network Members"),title:t("Send Quotation Request"),subtitle:t("Request price quotes from suppliers"),
 partInfo:t("Part Information"),partInfoAr:t("Part Information AR"),partNumber:t("Part Number (OEM)"),quantity:t("Quantity"),partName:t("Part Name"),partNameAr:t("Part Name (Arabic)"),
 prefBrand:t("Preferred Brand"),selectBrand:t("Select brand"),altBrands:t("Alternative Brands Accepted"),add:t("Add"),
 vehInfo:t("Vehicle Information"),vehInfoAr:t("Vehicle Information AR"),make:t("Make"),model:t("Model"),year:t("Year"),vin:t("VIN (Optional)"),vinPh:t("Vehicle Identification Number"),vinHint:t("For exact part matching"),
 delivery:t("Delivery & Notes"),deliveryAr:t("Delivery & Notes AR"),fulfilment:t("Fulfilment"),neededBy:t("Needed By"),priority:t("Priority"),normal:t("Normal"),notes:t("Notes"),notesPh:t("Anything the supplier should know"),
 regions:t("Target Regions"),regionsAr:t("Target Regions AR"),sendBtn:t("Send Request"),sendNote:t("Your request will be sent to all matching suppliers in selected regions"),matching:t("matching suppliers")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ArrowRight":"ArrowLeft",quickStats,
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Parts Network - Send Request" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <a href={"/parts-network/send-request"} style={{ display: "flex", alignItems: "center", gap: "9px", padding: "9px 12px", borderRadius: "8px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", textDecoration: "none", background: "var(--salis-gradient-r)", color: "#fff", boxShadow: "var(--shadow)" }}>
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
              <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "20px", alignItems: "start" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "9px", marginBottom: "16px" }}>
                      <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "#0A5ED7", display: "flex" }}>
                        <Icon name="Package" size="15" />
                      </span>
                      <div>
                        <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {V.t?.partInfo}
                        </h3>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.partInfoAr}
                        </p>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 130px", gap: "12px" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.partNumber}
                          </label>
                          <input placeholder="e.g. 04465-33450" dir="ltr" style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s", fontFamily: "var(--font-mono)" }} />
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.quantity}
                          </label>
                          <input value="1" dir="ltr" readOnly style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s", fontFamily: "var(--font-mono)" }} />
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.partName}
                          {" "}
                          <span style={{ color: "var(--salis-orange)" }}>
                            *
                          </span>
                        </label>
                        <input placeholder="e.g. Front Brake Pads Set" style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s" }} />
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.partNameAr}
                        </label>
                        <input placeholder="مثال: طقم فحمات فرامل أمامي" dir="rtl" style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s" }} />
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.prefBrand}
                        </label>
                        <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                          <select style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s", appearance: "none", cursor: "pointer" }}>
                            <option>
                              {V.t?.selectBrand}
                            </option>
                          </select>
                          <Icon name="ChevronDown" size="15" style={{ position: "absolute", insetInlineEnd: "12px", color: "var(--text-muted)", pointerEvents: "none" }} />
                        </span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.altBrands}
                        </label>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "7px", alignItems: "center" }}>
                          {list(V.altBrands).map((ab: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", height: "30px", padding: "0 10px", borderRadius: "8px", background: "rgba(10,94,215,.07)", border: "1px solid rgba(10,94,215,.2)", fontSize: "12px", fontWeight: "500", color: "var(--salis-blue)" }}>
                                {ab}
                                <button style={{ border: "none", background: "none", padding: "0", cursor: "pointer", color: "var(--salis-blue)", display: "flex" }}>
                                  <Icon name="X" size="11" />
                                </button>
                              </span>
                            </React.Fragment>
                          ))}
                          <button style={{ display: "inline-flex", alignItems: "center", gap: "5px", height: "30px", padding: "0 11px", borderRadius: "8px", border: "1px dashed var(--border-strong)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                            <Icon name="Plus" size="12" />
                            {V.t?.add}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "9px", marginBottom: "16px" }}>
                      <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(11,179,255,.09)", color: "#0BB3FF", display: "flex" }}>
                        <Icon name="Car" size="15" />
                      </span>
                      <div>
                        <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {V.t?.vehInfo}
                        </h3>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.vehInfoAr}
                        </p>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "12px" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.make}
                          </label>
                          <input placeholder="e.g. Toyota" style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s" }} />
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.model}
                          </label>
                          <input placeholder="e.g. Camry" style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s" }} />
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.year}
                          </label>
                          <input placeholder="e.g. 2022" dir="ltr" style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s", fontFamily: "var(--font-mono)" }} />
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.vin}
                        </label>
                        <input placeholder={V.t?.vinPh} dir="ltr" style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s", fontFamily: "var(--font-mono)" }} />
                        <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "var(--text-muted)" }}>
                          <Icon name="Info" size="12" />
                          {V.t?.vinHint}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "9px", marginBottom: "16px" }}>
                      <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(249,115,22,.09)", color: "#F97316", display: "flex" }}>
                        <Icon name="MapPin" size="15" />
                      </span>
                      <div>
                        <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {V.t?.delivery}
                        </h3>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.deliveryAr}
                        </p>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.fulfilment}
                        </label>
                        <div style={{ display: "flex", gap: "8px" }}>
                          {list(V.fulfilModes).map((fm: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <button onClick={fm?.click} style={css(fm?.style)}>
                                <Icon name={fm?.icon} size="14" />
                                {fm?.label}
                              </button>
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.neededBy}
                          </label>
                          <input value="2026-07-28" dir="ltr" readOnly style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s", fontFamily: "var(--font-mono)" }} />
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.priority}
                          </label>
                          <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                            <select style={{ height: "42px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", width: "100%", transition: "border-color .15s,box-shadow .15s", appearance: "none", cursor: "pointer" }}>
                              <option>
                                {V.t?.normal}
                              </option>
                            </select>
                            <Icon name="ChevronDown" size="15" style={{ position: "absolute", insetInlineEnd: "12px", color: "var(--text-muted)", pointerEvents: "none" }} />
                          </span>
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.notes}
                        </label>
                        <textarea rows="3" placeholder={V.t?.notesPh} style={{ borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "11px 13px", fontSize: "13px", color: "var(--text-primary)", outline: "none", resize: "vertical", fontFamily: "var(--font-ui)", transition: "border-color .15s,box-shadow .15s" }} />
                      </div>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <div style={{ marginBottom: "14px" }}>
                      <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.regions}
                      </h3>
                      <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {V.t?.regionsAr}
                      </p>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
                      {list(V.regions).map((rg: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
                            <input type="checkbox" checked={rg?.on ?? false} onChange={rg?.toggle} style={{ accentColor: "#0A5ED7", width: "16px", height: "16px", cursor: "pointer" }} />
                            <span style={{ flex: "1", fontSize: "13px", color: "var(--text-body)" }}>
                              {rg?.label}
                            </span>
                            <span style={{ fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                              {rg?.count}
                            </span>
                          </label>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <div style={{ background: "rgba(10,94,215,.05)", borderRadius: "16px", padding: "20px", border: "1px solid rgba(10,94,215,.22)", textAlign: "center" }}>
                    <button style={{ width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "46px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", boxShadow: "0 6px 16px rgba(10,94,215,.3)" }}>
                      <Icon name="Send" size="16" />
                      {V.t?.sendBtn}
                    </button>
                    <p style={{ margin: "11px 0 0", fontSize: "11px", color: "var(--text-muted)", lineHeight: "1.55" }}>
                      {V.t?.sendNote}
                    </p>
                    <div style={{ marginTop: "13px", paddingTop: "12px", borderTop: "1px solid rgba(10,94,215,.15)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                      <Icon name="Building2" size="13" style={{ color: "var(--salis-blue)" }} />
                      <span style={{ fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                        {V.matchCount}
                        {" "}
                        {V.t?.matching}
                      </span>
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

export default withScreenRuntime(PartsNetworkSendRequest);
