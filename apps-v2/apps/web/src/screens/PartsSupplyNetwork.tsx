/**
 * PartsSupplyNetwork — GENERATED from project/PartsSupplyNetwork.dc.html by tools/dc2tsx.mjs.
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

class PartsSupplyNetwork extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null,pane:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);
const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="parts-supply-network";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
const tabStyle=a=>"display:inline-flex;align-items:center;justify-content:center;gap:8px;height:44px;border-radius:10px;cursor:pointer;font-family:var(--font-action);font-size:13px;font-weight:500;border:none;"+(a?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 12px rgba(10,94,215,.25)":"background:none;color:var(--text-body)");
const pick=this.state.pane??"partners";
const tabs=[["partners","Network Partners","Users"],["fulfillment","Fulfillment Orders","Package"],["shipments","Shipments","Truck"],["warehouses","Warehouses","Warehouse"]]
 .map(x=>({label:t(x[1]),icon:x[2],click:()=>this.setState({pane:x[0]}),style:tabStyle(pick===x[0])}));
const hS=a=>"height:42px;padding:0 22px;text-align:"+a+";font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border-default)";
const cols=(...l)=>l.map((x,i)=>({label:x,style:hS(i===0?"start":"start")}));
const PANE={
 partners:{name:t("Network Partners"),note:t("B2B distribution partners by country"),addLabel:t("Add Partner"),
  cols:cols(t("Partner Name"),t("Type"),t("Country"),t("Status")),rows:[],isEmpty:true,emptyIcon:"Users",
  emptyTitle:t("No network partners yet"),emptyBody:t("Add your first B2B partner to start routing fulfillment orders through the supply network.")},
 fulfillment:{name:t("Fulfillment Orders"),note:t("Orders routed to partners for fulfillment"),addLabel:t("New Fulfillment Order"),
  cols:cols(t("Order Reference"),t("Partner"),t("Destination"),t("Status")),rows:[],isEmpty:true,emptyIcon:"Package",
  emptyTitle:t("No fulfillment orders"),emptyBody:t("Fulfillment orders appear here once a partner is assigned to supply a parts order.")},
 shipments:{name:t("Shipments"),note:t("Inbound and outbound consignments"),addLabel:t("Record Shipment"),
  cols:cols(t("Tracking Number"),t("Carrier"),t("Route"),t("Status")),rows:[],isEmpty:true,emptyIcon:"Truck",
  emptyTitle:t("No shipments in transit"),emptyBody:t("Shipments are created automatically when a fulfillment order leaves a partner warehouse.")},
 warehouses:{name:t("Warehouses"),note:t("Distribution points and stock locations"),addLabel:t("Add Warehouse"),
  cols:cols(t("Warehouse Name"),t("Type"),t("Country"),t("Status")),rows:[],isEmpty:true,emptyIcon:"Warehouse",
  emptyTitle:t("No warehouses configured"),emptyBody:t("Register a warehouse to allocate stock and route shipments across regions.")}
};
const pane=PANE[pick];
const tiles=[
 {icon:"Users",label:t("Active Partners"),value:"0",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7")},
 {icon:"Package",label:t("Open Fulfillment"),value:"0",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF")},
 {icon:"Truck",label:t("In Transit"),value:"0",iconStyle:ic("rgba(249,115,22,.09)","#F97316")},
 {icon:"Warehouse",label:t("Warehouses"),value:"0",iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B")}
];
const extra={tabs,pane,tiles,
 t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Parts Supply Network"),
 subtitle:t("Manage B2B partners, fulfillment orders, shipments, and warehouse distribution")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",userName,userInitial:userName.trim()[0]||"K",navGroups,
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Parts Supply Network" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                {V.userInitial}
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {V.userName}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "rgba(10,94,215,.12)", color: "var(--salis-blue)" }}>
                    {V.t?.admin}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                    PRO
                  </span>
                </div>
              </div>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", overflowY: "auto", overflowX: "hidden" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {list(V.navGroups).map((g: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div>
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                      <span>
                        {g?.label}
                      </span>
                      <span style={{ flex: "1" }} />
                      <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                    </button>
                    {g?.open ? (
                      <>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "2px" }}>
                          {list(g?.items).map((it: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <a href={it?.href} style={css(it?.style)}>
                                <Icon name={it?.icon} size="14" />
                                <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                  {it?.label}
                                </span>
                              </a>
                            </React.Fragment>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </nav>
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="16" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "22px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="Network" size="27" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "28px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.title}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)", textWrap: "pretty" }}>
                      {V.t?.subtitle}
                    </p>
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "8px", padding: "6px", borderRadius: "14px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                {list(V.tabs).map((tb: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button onClick={tb?.click} style={css(tb?.style)}>
                      <Icon name={tb?.icon} size="15" />
                      {tb?.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "14px" }}>
                {list(V.tiles).map((ti: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "14px", padding: "16px", boxShadow: "var(--shadow-sm)", display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={css(ti?.iconStyle)}>
                        <Icon name={ti?.icon} size="17" />
                      </span>
                      <div>
                        <p dir="ltr" style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                          {ti?.value}
                        </p>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {ti?.label}
                        </p>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                <div style={{ padding: "18px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "14px", flexWrap: "wrap", borderBottom: "1px solid var(--border-default)" }}>
                  <div>
                    <h2 style={{ margin: "0", fontSize: "17px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.pane?.name}
                    </h2>
                    <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                      {V.pane?.note}
                    </p>
                  </div>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "42px", padding: "0 18px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Plus" size="16" />
                    {V.pane?.addLabel}
                  </button>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        {list(V.pane?.cols).map((c: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <th style={css(c?.style)}>
                              {c?.label}
                            </th>
                          </React.Fragment>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {list(V.pane?.rows).map((r: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <tr style={{ borderBottom: "1px solid var(--border-default)" }}>
                            <td style={{ padding: "13px 22px", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                              {r?.c0}
                            </td>
                            <td style={{ padding: "13px 22px", fontSize: "13px", color: "var(--text-body)" }}>
                              {r?.c1}
                            </td>
                            <td style={{ padding: "13px 22px", fontSize: "13px", color: "var(--text-body)" }}>
                              {r?.c2}
                            </td>
                            <td style={{ padding: "13px 22px" }}>
                              <span style={css(r?.stStyle)}>
                                {r?.status}
                              </span>
                            </td>
                          </tr>
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                  {V.pane?.isEmpty ? (
                    <>
                      <div style={{ padding: "56px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px", textAlign: "center" }}>
                        <span style={{ width: "56px", height: "56px", borderRadius: "16px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <Icon name={V.pane?.emptyIcon} size="24" />
                        </span>
                        <div>
                          <p style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                            {V.pane?.emptyTitle}
                          </p>
                          <p style={{ margin: "5px 0 0", fontSize: "13px", color: "var(--text-muted)", maxWidth: "400px", textWrap: "pretty" }}>
                            {V.pane?.emptyBody}
                          </p>
                        </div>
                        <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "42px", padding: "0 18px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600" }}>
                          <Icon name="Plus" size="16" />
                          {V.pane?.addLabel}
                        </button>
                      </div>
                    </>
                  ) : null}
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

export default withScreenRuntime(PartsSupplyNetwork);
