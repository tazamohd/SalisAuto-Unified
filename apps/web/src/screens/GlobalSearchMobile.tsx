/**
 * GlobalSearchMobile — GENERATED from project/GlobalSearch.Mobile.dc.html by tools/dc2tsx.mjs.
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

class GlobalSearchMobile extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null,drawer:false,filter:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const MH=D?D.MOBILE_HREF:{};const open=this.state.open??NAV.map(g=>g.label);const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="global-search";return{label:t(it.l),icon:g.icon,href:MH[it.r]||it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
const filter=this.state.filter??"all";
const tabStyle=a=>"height:32px;padding:0 12px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;white-space:nowrap;flex-shrink:0;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const tabDefs=[["all","All","12"],["vehicles","Vehicles","4"],["jobs","Job Cards","5"],["customers","Customers","2"],["invoices","Invoices","1"]];
const tabs=tabDefs.map(f=>({label:t(f[1]),count:f[2],click:()=>this.setState({filter:f[0]}),style:tabStyle(filter===f[0])}));
const g=(key,label,items)=>({key,label:t(label),items});
const allGroups=[
 g("vehicles","Vehicles",[
  {title:"Toyota Camry 2022",sub:"RUH 4821 · Ahmed Al-Rashid",icon:"Car",iconStyle:ic("rgba(10,94,215,.08)","#0A5ED7")},
  {title:"Toyota Camry 2020",sub:"RUH 7734 · Sara Al-Mutairi",icon:"Car",iconStyle:ic("rgba(10,94,215,.08)","#0A5ED7")},
  {title:"Toyota Camry 2023",sub:"JED 1188 · Gulf Transport Co.",icon:"Car",iconStyle:ic("rgba(10,94,215,.08)","#0A5ED7")}]),
 g("jobs","Job Cards",[
  {title:"JC-A3F8B2C1 · In Progress",sub:"Toyota Camry 2022 · Yousef Al-Otaibi",icon:"ClipboardList",iconStyle:ic("rgba(11,179,255,.08)","#0BB3FF")},
  {title:"JC-H2K9L440 · Delivered",sub:"Toyota Camry 2020 · Majed Al-Shehri",icon:"ClipboardList",iconStyle:ic("rgba(11,179,255,.08)","#0BB3FF")}]),
 g("invoices","Invoices",[
  {title:"INV-2026-0142 · SAR 1,840",sub:"Toyota Camry 2022 · Paid",icon:"Receipt",iconStyle:ic("rgba(249,115,22,.08)","#F97316")}])
];
const groups=allGroups.filter(x=>filter==="all"||x.key===filter);
const recent=["brake pads","INV-2026-0139","Ahmed Al-Rashid","RUH 9955"];
const extra={tabs,groups,recent,t:{title:t("Global Search"),logout:t("Logout"),recent:t("Recent Searches")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",drawerOpen:this.state.drawer,openDrawer:()=>this.setState({drawer:true}),closeDrawer:()=>this.setState({drawer:false}),toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},userName,userInitial:userName.trim()[0]||"K",navGroups,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="GlobalSearch-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <Icon name="Search" size="16" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)" }} />
              <input value="camry" readOnly style={{ width: "100%", height: "46px", borderRadius: "12px", border: "1.5px solid var(--salis-blue)", background: "var(--surface-card)", padding: "0 40px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", boxShadow: "0 0 0 3px rgba(10,94,215,.1)" }} />
              <button style={{ position: "absolute", insetInlineEnd: "10px", width: "24px", height: "24px", border: "none", borderRadius: "6px", background: "var(--surface-inset)", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="X" size="13" />
              </button>
            </span>
            <div className={"hscroll"} style={{ display: "flex", gap: "8px", overflowX: "auto" }}>
              {list(V.tabs).map((tb: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button onClick={tb?.click} style={css(tb?.style)}>
                    {tb?.label}
                    {" "}
                    <span style={{ fontFamily: "var(--font-mono)", opacity: ".7" }}>
                      {tb?.count}
                    </span>
                  </button>
                </React.Fragment>
              ))}
            </div>
            {list(V.groups).map((grp: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <p style={{ margin: "0", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)" }}>
                    {grp?.label}
                  </p>
                  {list(grp?.items).map((r: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "13px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
                        <span style={css(r?.iconStyle)}>
                          <Icon name={r?.icon} size="15" />
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {r?.title}
                          </p>
                          <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {r?.sub}
                          </p>
                        </div>
                        <Icon name="ChevronRight" size="14" style={{ color: "var(--text-muted)", flexShrink: "0" }} />
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </React.Fragment>
            ))}
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)" }}>
              <p style={{ margin: "0 0 10px", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)" }}>
                {V.t?.recent}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {list(V.recent).map((rc: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button style={{ height: "28px", padding: "0 11px", borderRadius: "7px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "11px", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "5px" }}>
                      <Icon name="Clock" size="11" style={{ color: "var(--text-faint)" }} />
                      {rc}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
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
                        <button onClick={g?.toggle} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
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

export default withScreenRuntime(GlobalSearchMobile);
