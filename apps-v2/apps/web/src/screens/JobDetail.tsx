/**
 * JobDetail — GENERATED from project/JobDetail.dc.html by tools/dc2tsx.mjs.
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


type Props = { theme?: any; lang?: any; userName?: any; [key: string]: any } & ScreenRuntime;

class JobDetail extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "ar",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,open:null,data:null};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;
    const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];
    const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{
      const isOpen=open.includes(g.label);
      return {label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),
        toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),
        items:g.items.map(it=>{
          const on=it.r==="job-cards";
          return {label:t(it.l),icon:g.icon,href:it.href||"#",
            style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")};
        })};
    });
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:4px 12px;font-size:13px;font-weight:600;background:"+bg+";color:"+fg+";text-transform:capitalize";
    const j=(D?D.JOBS:[{id:"D8C1B6F4",cust:"Mohammed Hassan",veh:"Lexus ES 350 2020",st:"in_progress"}])[3]||{id:"D8C1B6F4",cust:"Mohammed Hassan",veh:"Lexus ES 350 2020",st:"in_progress"};
    const stB=D?D.ST_BADGE:{},st=stB[j.st]||["rgba(10,94,215,.1)","#0A5ED7"];
    const dotDone="width:26px;height:26px;border-radius:50%;background:var(--salis-gradient);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0";
    const dotPend="width:26px;height:26px;border-radius:50%;background:var(--surface-inset);border:1.5px solid var(--border-strong);color:var(--text-muted);display:flex;align-items:center;justify-content:center;flex-shrink:0";
    const steps=[["CheckCircle","Vehicle Checked In","Jul 18, 9:02 AM",true],["SearchCheck","Diagnostics Started","Jul 18, 9:40 AM",true],["Package","Parts Ordered","Jul 18, 11:15 AM",true],["Wrench","Repair In Progress","Jul 19, 8:30 AM",true],["ShieldCheck","Quality Check","Pending",false],["Car","Ready for Delivery","Pending",false]];
    const timeline=steps.map((s,i)=>({icon:s[0],label:t(s[1]),time:s[3]?s[2]:t(s[2]),hasLine:i<steps.length-1,dotStyle:s[3]?dotDone:dotPend}));
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",backChev:rtl?"ArrowRight":"ArrowLeft",
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,
      job:{id:j.id,cust:j.cust,veh:j.veh,st:t(j.st.replace(/_/g," ")),stStyle:pill(st[0],st[1])},
      tech:{name:"Yousef Al-Otaibi",initial:"Y"},
      parts:[{name:t("Oil Filter"),price:"SAR 85"},{name:t("Brake Pads"),price:"SAR 310"},{name:t("Air Filter"),price:"SAR 95"}],
      timeline,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),backLink:t("Back to Job Cards"),print:t("Print Job Card"),timeline:t("Timeline"),assignedTech:t("Assigned Technician"),partsUsed:t("Parts Used"),laborCost:t("Labor Cost"),partsCost:t("Parts Cost"),totalCost:t("Total Cost")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Job-Detail" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
                    {" "}
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                      <span>
                        {g?.label}
                      </span>
                      <span style={{ flex: "1" }} />
                      <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                    </button>
                    {" "}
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
                    {" "}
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
            <button onClick={V.toggleTheme} aria-label="Toggle theme" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1100px" }}>
              <div>
                <a href={"/dashboard"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.backLink}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div>
                  <h1 dir="ltr" style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    {V.job?.id}
                  </h1>
                  <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: "14px" }}>
                    {V.job?.cust}
                    {" · "}
                    {V.job?.veh}
                  </p>
                </div>
                <div style={{ display: "flex", gap: "10px" }}>
                  <span style={css(V.job?.stStyle)}>
                    {V.job?.st}
                  </span>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px" }}>
                    <Icon name="Printer" size="15" />
                    {V.t?.print}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 20px", fontSize: "17px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.timeline}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                    {list(V.timeline).map((s: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", gap: "14px" }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                            <span style={css(s?.dotStyle)}>
                              <Icon name={s?.icon} size="14" />
                            </span>
                            {s?.hasLine ? (
                              <>
                                <span style={{ width: "2px", flex: "1", minHeight: "24px", background: "var(--border-default)" }} />
                              </>
                            ) : null}
                          </div>
                          <div style={{ paddingBottom: "20px" }}>
                            <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                              {s?.label}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                              {s?.time}
                            </p>
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.assignedTech}
                    </h3>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700" }}>
                        {V.tech?.initial}
                      </span>
                      <span style={{ fontSize: "14px", color: "var(--text-body)" }}>
                        {V.tech?.name}
                      </span>
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.partsUsed}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {list(V.parts).map((p: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                            <span style={{ color: "var(--text-body)" }}>
                              {p?.name}
                            </span>
                            <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                              {p?.price}
                            </span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-muted)" }}>
                      <span>
                        {V.t?.laborCost}
                      </span>
                      <span>
                        SAR 350
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-muted)" }}>
                      <span>
                        {V.t?.partsCost}
                      </span>
                      <span>
                        SAR 490
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)", paddingTop: "8px", borderTop: "1px solid var(--border-default)" }}>
                      <span>
                        {V.t?.totalCost}
                      </span>
                      <span>
                        SAR 840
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

export default withScreenRuntime(JobDetail);
