/**
 * InventoryReportsMobile — GENERATED from project/InventoryReports.Mobile.dc.html by tools/dc2tsx.mjs.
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

class InventoryReportsMobile extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null,drawer:false,period:"month"};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const MH=D?D.MOBILE_HREF:{};const open=this.state.open??NAV.map(g=>g.label);const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="inventory-reports";return{label:t(it.l),icon:g.icon,href:MH[it.r]||it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;const period=this.state.period;const periodTabs=[];
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const tint=[["rgba(10,94,215,.1)","#0A5ED7"],["rgba(11,179,255,.1)","#0BB3FF"],["rgba(249,115,22,.1)","#F97316"],["rgba(11,31,59,.1)","#0B1F3B"]];
const kpiRaw=[["Package","Stock Value","SAR 234.8K","+3.4%","up"],["RefreshCw","Turnover Rate","4.2x","+0.3x","up"],["AlertTriangle","Below Reorder","18","+4","up"],["Archive","Dead Stock","SAR 12.4K","-8.1%","down"]];
const kpis=kpiRaw.map((k,i)=>({icon:k[0],label:t(k[1]),value:k[2],trend:k[3],trendColor:"#0A5ED7",trendIcon:k[4]==="up"?"ArrowUpRight":"ArrowDownRight",iconStyle:ic(tint[i][0],tint[i][1])}));
const bdRaw=[["Filters & Fluids","SAR 68K",100,"#0A5ED7"],["Brake Components","SAR 52K",76,"#0BB3FF"],["Electrical Parts","SAR 44K",65,"#F97316"],["Tires","SAR 40K",59,"#0B1F3B"],["Body Parts","SAR 31K",46,"#64748B"]];
const breakdown=bdRaw.map(b=>({label:t(b[0]),display:b[1],pct:String(b[2]),color:b[3]}));
const colRaw=["Part","SKU","On Hand","Reorder Level","Value"];
const hStyle=(last)=>"height:44px;padding:0 24px;text-align:"+(last?"end":"start")+";font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border-default)";
const cols=colRaw.map((c,i)=>({label:t(c),style:hStyle(i>=colRaw.length-1)}));
const rowRaw=[["Oil Filter (Toyota)","OF-TY-001","124","40","SAR 5,580"],["Brake Pads (Front)","BP-FR-220","18","30","SAR 5,580"],["Air Filter (Universal)","AF-UN-110","86","25","SAR 8,170"],["Spark Plug Set","SP-ST-045","52","20","SAR 7,280"],["Battery 12V","BT-12V-800","14","15","SAR 5,320"],["Coolant 4L","CL-4L-300","96","30","SAR 7,200"]];
const cStyle=(i,n)=>"padding:12px 24px;border-bottom:1px solid var(--border-default);"+(i===0?"font-weight:500":i>=n-1?"text-align:end;font-family:var(--font-mono);font-size:13px;font-weight:600":"font-family:var(--font-mono);font-size:13px;color:var(--text-body)");
const rows=rowRaw.map(rw=>({cells:rw.map((v,i)=>({v:i===0?t(v):v,style:cStyle(i,rw.length)})),primary:t(rw[0]),secondary:colRaw.slice(1,3).map((c,j)=>t(c)+": "+rw[j+1]).join(" · "),metric:rw[rw.length-1]}));
const axisRaw=[["20","Jan"],["230","Mar"],["440","May"],["560","Jul"]];
const axisLabels=axisRaw.map(a=>({x:a[0],label:t(a[1])}));
const extra={kpis,breakdown,cols,rows,axisLabels,gradId:"g_InventoryReports",linePath:"M20,90 C90,98 160,88 230,104 C300,116 370,102 440,118 C500,130 560,124 580,132",areaPath:"M20,90 C90,98 160,88 230,104 C300,116 370,102 440,118 C500,130 560,124 580,132 L580,168 L20,168 Z",
 t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Inventory Reports"),subtitle:t("Reports & Analytics"),export:t("Export Report"),vsPrev:t("vs Last Period"),trendTitle:t("Trend"),breakdownTitle:t("Breakdown"),tableTitle:t("Details")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",drawerOpen:this.state.drawer,openDrawer:()=>this.setState({drawer:true}),closeDrawer:()=>this.setState({drawer:false}),toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},userName,userInitial:userName.trim()[0]||"K",navGroups,periodTabs,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Inventory Reports-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
          <button onClick={V.openDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
            <Icon name="Menu" size="20" />
          </button>
          <p style={{ margin: "0", flex: "1", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.title}
          </p>
          <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px", animation: "fadeUp .3s ease" }}>
            <div className={"hscroll"} style={{ display: "flex", gap: "10px", overflowX: "auto", margin: "0 -16px", padding: "0 16px 4px", scrollSnapType: "x mandatory" }}>
              {list(V.kpis).map((k: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ scrollSnapAlign: "start", flex: "0 0 62%", background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      {k?.label}
                    </span>
                    <h3 dir="ltr" style={{ margin: "6px 0 0", fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {k?.value}
                    </h3>
                    <span style={css(`display:inline-flex;align-items:center;gap:2px;font-size:11px;font-weight:600;color:${k?.trendColor ?? ""};margin-top:2px`)}>
                      <Icon name={k?.trendIcon} size="12" />
                      {k?.trend}
                    </span>
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.breakdownTitle}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {list(V.breakdown).map((b: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "3px" }}>
                        <span style={{ color: "var(--text-body)" }}>
                          {b?.label}
                        </span>
                        <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                          {b?.display}
                        </span>
                      </div>
                      <div style={{ height: "5px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                        <div style={css(`height:100%;width:${b?.pct ?? ""}%;background:${b?.color ?? ""};border-radius:9999px`)} />
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            {list(V.rows).map((r: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                      {r?.primary}
                    </p>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--salis-blue)" }}>
                      {r?.metric}
                    </span>
                  </div>
                  <p style={{ margin: "0", fontSize: "12px", color: "var(--text-muted)" }}>
                    {r?.secondary}
                  </p>
                </div>
              </React.Fragment>
            ))}
          </div>
        </main>
        {V.drawerOpen ? (
          <>
            <div onClick={V.closeDrawer} style={{ position: "fixed", inset: "0", background: "rgba(0,0,0,.45)", zIndex: "20" }} />
            <aside style={{ position: "fixed", top: "0", bottom: "0", insetInlineStart: "0", width: "78%", maxWidth: "300px", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", zIndex: "21", boxShadow: "var(--shadow-lg)" }}>
              <div style={{ padding: "14px 12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "1", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                    {V.userInitial}
                  </span>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                      {V.userName}
                    </p>
                    <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                      PRO
                    </span>
                  </div>
                </div>
                <button onClick={V.closeDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
                  <Icon name="X" size="18" />
                </button>
              </div>
              <nav style={{ flex: "1", padding: "8px 12px", overflowY: "auto" }}>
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
                                    <span>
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
                <button onClick={V.toggleLang} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                  <Icon name="Globe" size="14" />
                  <span>
                    {V.langLabel}
                  </span>
                </button>
                <a href={"/login"} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)" }}>
                  <Icon name="LogOut" size="16" />
                  <span>
                    {V.t?.logout}
                  </span>
                </a>
              </div>
            </aside>
          </>
        ) : null}
      </div>
      </>
    );
  }
}

export default withScreenRuntime(InventoryReportsMobile);
