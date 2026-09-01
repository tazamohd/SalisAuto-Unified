/**
 * TechnicianKB — GENERATED from project/TechnicianKB.dc.html by tools/dc2tsx.mjs.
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


type Props = { theme?: any; lang?: any; [key: string]: any } & ScreenRuntime;

class TechnicianKB extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,D:null,q:"",cat:"All"};
  componentDidMount(){ import("@/dc/gms").then(m=>this.setState({D:m})); }
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar", D=this.state.D, AR=(D&&D.AR)||{}, t=s=>rtl?(AR[s]||s):s;
    const ALL=(D&&D.KB_PROCEDURES)||[];
    const q=this.state.q.trim().toLowerCase(), cat=this.state.cat;

    const ICON={Brakes:"Disc3",Engine:"Cog",HVAC:"Wind",Electrical:"Zap",Drivetrain:"Settings2","EV / Hybrid":"BatteryCharging"};
    const CATS=["All",...[...new Set(ALL.map(p=>p.cat))]];
    const cats=CATS.map(c=>{
      const on=cat===c;
      return {label:t(c==="All"?"All":c),
        pick:()=>this.setState({cat:c}),
        style:"flex-shrink:0;height:32px;padding:0 13px;border-radius:9999px;cursor:pointer;font-size:12px;font-weight:600;font-family:var(--font-action);transition:all .15s ease;"+(on?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)")};
    });

    const match=p=>{
      if(cat!=="All"&&p.cat!==cat) return false;
      if(!q) return true;
      return ((rtl?p.ar:p.title)+" "+p.title+" "+p.id+" "+p.make+" "+p.cat).toLowerCase().includes(q);
    };
    const list=ALL.filter(match);
    const procs=list.map(p=>({
      id:p.id, title:rtl?p.ar:p.title, make:p.make, cat:t(p.cat), tsb:p.tsb,
      mins:p.mins+" "+t("min"), steps:p.steps+" "+t("steps"),
      views:p.views.toLocaleString("en-US"),
      torque:rtl?p.ar_torque:p.torque,
      icon:ICON[p.cat]||"Wrench",
      icStyle:"width:34px;height:34px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:rgba(10,94,215,.1);color:var(--salis-blue)",
      catPill:"padding:2px 8px;border-radius:9999px;background:rgba(11,179,255,.12);color:#0BB3FF;font-size:10.5px;font-weight:600;font-family:var(--font-action)"}));

    const st=(n,label,icon,color)=>({n,label,icon,
      icStyle:"width:32px;height:32px;border-radius:9px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,"+color+" 12%,transparent);color:"+color});

    return{
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      backIcon:rtl?"ArrowRight":"ArrowLeft", chevIcon:rtl?"ChevronLeft":"ChevronRight",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{title:t("Technician Knowledge Base"),sub:t("Procedures, torque specs and service bulletins"),
        search:t("Search by procedure, code, or vehicle..."),torque:t("Torque specification"),
        open:t("Open"),emptyH:t("Nothing matches"),
        emptySub:t("Try a shorter term, a different category, or search by vehicle."),
        clearFilters:t("Clear filters")},
      q:this.state.q, setQ:e=>this.setState({q:e.target.value}),
      cats, procs, hasResults:list.length>0, noResults:list.length===0,
      reset:()=>this.setState({q:"",cat:"All"}),
      stats:[st(ALL.length,t("Procedures"),"BookOpen","#0A5ED7"),
             st(ALL.filter(p=>p.tsb).length,t("Service bulletins"),"AlertTriangle","#F97316"),
             st([...new Set(ALL.map(p=>p.cat))].length,t("Systems"),"Layers","#0BB3FF"),
             st(ALL.reduce((a,p)=>a+p.views,0).toLocaleString("en-US"),t("Total views"),"Eye","#0A5ED7")]
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Technician KB" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "12px 18px", display: "flex", alignItems: "center", gap: "11px", position: "sticky", top: "0", zIndex: "20", boxShadow: "var(--shadow-sm)" }}>
          <a href={"/technician-portal"} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ width: "32px", height: "32px", borderRadius: "9px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.backIcon} size="15" />
          </a>
          <div style={{ minWidth: "0", flex: "1" }}>
            <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
              {V.t?.title}
            </p>
            <p style={{ margin: "0", fontSize: "11.5px", color: "var(--text-muted)" }}>
              {V.t?.sub}
            </p>
          </div>
          <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-action)", fontSize: "11.5px", fontWeight: "500", flexShrink: "0" }}>
            <Icon name="Globe" size="13" />
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="15" />
          </button>
        </header>
        <div style={{ maxWidth: "1180px", margin: "0 auto", padding: "18px", display: "flex", flexDirection: "column", gap: "15px", animation: "fadeUp .3s ease" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
            <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <Icon name="Search" size="17" style={{ position: "absolute", insetInlineStart: "13px", color: "var(--text-muted)", pointerEvents: "none" }} />
              <input value={V.q ?? ""} onChange={V.setQ} placeholder={V.t?.search} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.14)"))} style={{ width: "100%", height: "46px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 14px", paddingInlineStart: "40px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", transition: "all .2s ease" }} />
            </span>
            <div style={{ display: "flex", gap: "7px", overflowX: "auto", paddingBottom: "2px" }}>
              {list(V.cats).map((c: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button onClick={c?.pick} style={css(c?.style)}>
                    {c?.label}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: "10px" }}>
            {list(V.stats).map((s: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ padding: "13px 15px", borderRadius: "12px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", alignItems: "center", gap: "11px" }}>
                  <span style={css(s?.icStyle)}>
                    <Icon name={s?.icon} size="16" />
                  </span>
                  <div style={{ minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "19px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums", lineHeight: "1.1" }}>
                      {s?.n}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {s?.label}
                    </p>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
          {V.hasResults ? (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: "12px" }}>
                {list(V.procs).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={"pcard"} style={{ padding: "15px 16px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "11px", transition: "all .18s ease", cursor: "pointer" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "11px" }}>
                        <span style={css(p?.icStyle)}>
                          <Icon name={p?.icon} size="17" />
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginBottom: "3px" }}>
                            <span style={{ fontSize: "10.5px", fontWeight: "700", color: "var(--text-muted)", fontFamily: "var(--font-mono,monospace)" }}>
                              {p?.id}
                            </span>
                            {p?.tsb ? (
                              <>
                                <span style={{ padding: "1px 6px", borderRadius: "9999px", background: "rgba(249,115,22,.13)", color: "#F97316", fontSize: "9.5px", fontWeight: "700", letterSpacing: ".04em", fontFamily: "var(--font-action)" }}>
                                  TSB
                                </span>
                              </>
                            ) : null}
                          </div>
                          <p style={{ margin: "0", fontSize: "13.5px", fontWeight: "700", color: "var(--text-heading)", lineHeight: "1.35", textWrap: "pretty" }}>
                            {p?.title}
                          </p>
                          <p style={{ margin: "3px 0 0", fontSize: "11.5px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {p?.make}
                          </p>
                        </div>
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        <span style={css(p?.catPill)}>
                          {p?.cat}
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "2px 8px", borderRadius: "9999px", background: "var(--surface-inset)", color: "var(--text-body)", fontSize: "10.5px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                          <Icon name="Clock" size="10" />
                          {p?.mins}
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "2px 8px", borderRadius: "9999px", background: "var(--surface-inset)", color: "var(--text-body)", fontSize: "10.5px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                          <Icon name="ListOrdered" size="10" />
                          {p?.steps}
                        </span>
                      </div>
                      <div style={{ padding: "9px 11px", borderRadius: "9px", background: "rgba(10,94,215,.05)", borderInlineStart: "2px solid var(--salis-blue)" }}>
                        <p style={{ margin: "0", fontSize: "9.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--salis-blue)", fontFamily: "var(--font-action)" }}>
                          {V.t?.torque}
                        </p>
                        <p style={{ margin: "3px 0 0", fontSize: "11.5px", lineHeight: "1.45", color: "var(--text-body)", fontFamily: "var(--font-mono,monospace)" }}>
                          {p?.torque}
                        </p>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "9px", paddingTop: "10px", borderTop: "1px solid var(--border-default)" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "var(--text-muted)" }}>
                          <Icon name="Eye" size="11" />
                          {p?.views}
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "11.5px", fontWeight: "600", color: "var(--salis-blue)", fontFamily: "var(--font-action)" }}>
                          {V.t?.open}
                          <Icon name={V.chevIcon} size="12" />
                        </span>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </>
          ) : null}
          {V.noResults ? (
            <>
              <div style={{ padding: "44px 20px", textAlign: "center", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)" }}>
                {" "}
                <span style={{ display: "inline-flex", padding: "12px", borderRadius: "13px", background: "var(--surface-inset)", color: "var(--text-muted)" }}>
                  <Icon name="SearchX" size="22" />
                </span>
                {" "}
                <p style={{ margin: "13px 0 0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.emptyH}
                </p>
                {" "}
                <p style={{ margin: "5px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                  {V.t?.emptySub}
                </p>
                {" "}
                <button onClick={V.reset} style={{ marginTop: "15px", height: "36px", padding: "0 15px", borderRadius: "9px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontSize: "12.5px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                  {V.t?.clearFilters}
                </button>
                {" "}
              </div>
            </>
          ) : null}
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(TechnicianKB);
