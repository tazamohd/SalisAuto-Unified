/**
 * InventoryReports — GENERATED from project/InventoryReports.dc.html by tools/dc2tsx.mjs.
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

class InventoryReports extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null,period:"month"};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="inventory-reports";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;const period=this.state.period;const tabStyle=a=>"height:32px;padding:0 14px;border:none;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");const periodTabs=["week","month","quarter","year"].map(p=>({label:t(p==="week"?"This Week":p==="month"?"This Month":p==="quarter"?"This Quarter":"This Year"),click:()=>this.setState({period:p}),style:tabStyle(period===p)}));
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
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},userName,userInitial:userName.trim()[0]||"K",navGroups,periodTabs,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Inventory Reports" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <nav style={{ flex: "1", padding: "12px", overflowY: "auto" }}>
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="Package" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.title}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                      {V.t?.subtitle}
                    </p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <div style={{ display: "flex", gap: "6px" }}>
                    {list(V.periodTabs).map((pt: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <button onClick={pt?.click} style={css(pt?.style)}>
                          {pt?.label}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Download" size="15" />
                    {V.t?.export}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.kpis).map((k: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                        <span style={css(k?.iconStyle)}>
                          <Icon name={k?.icon} size="18" />
                        </span>
                        <span style={{ fontSize: "13px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {k?.label}
                        </span>
                      </div>
                      <h3 dir="ltr" style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                        {k?.value}
                      </h3>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "6px" }}>
                        <span style={css(`display:inline-flex;align-items:center;gap:2px;font-size:12px;font-weight:600;color:${k?.trendColor ?? ""}`)}>
                          <Icon name={k?.trendIcon} size="13" />
                          {k?.trend}
                        </span>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.vsPrev}
                        </span>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 20px", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.trendTitle}
                  </h3>
                  <svg viewBox="0 0 600 190" style={{ width: "100%", height: "auto", display: "block" }}>
                    <defs>
                      <lineargradient id={V.gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0A5ED7" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#0A5ED7" stopOpacity="0" />
                      </lineargradient>
                    </defs>
                    <path d={V.areaPath} fill={`url(#${V.gradId ?? ""})`} />
                    <path d={V.linePath} fill="none" stroke="#0A5ED7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    {list(V.axisLabels).map((ax: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <text x={ax?.x} y="182" fontSize="11" fill="#64748B" fontFamily="Inter,sans-serif">
                          {ax?.label}
                        </text>
                      </React.Fragment>
                    ))}
                  </svg>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 20px", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.breakdownTitle}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    {list(V.breakdown).map((b: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                            <span style={{ color: "var(--text-body)" }}>
                              {b?.label}
                            </span>
                            <span style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-muted)" }}>
                              {b?.display}
                            </span>
                          </div>
                          <div style={{ height: "6px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                            <div style={css(`height:100%;width:${b?.pct ?? ""}%;background:${b?.color ?? ""};border-radius:9999px`)} />
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center" }}>
                  <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.tableTitle}
                  </h3>
                </div>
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
                        <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.04)"))} style={{ transition: "background .15s" }}>
                          {list(r?.cells).map((cell: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <td style={css(cell?.style)}>
                                {cell?.v}
                              </td>
                            </React.Fragment>
                          ))}
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(InventoryReports);
