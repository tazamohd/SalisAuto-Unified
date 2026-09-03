/**
 * WorkshopInspection — GENERATED from project/WorkshopInspection.dc.html by tools/dc2tsx.mjs.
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

class WorkshopInspection extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},results:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;transition:all .15s ease;"+(active?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 12px rgba(10,94,215,.25)":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,false))};});
    const stepData=[["Check-In",false,false,true],["Inspection",true,false,false],["Estimate",false,true,false],["Repair",false,true,false],["Quality Check",false,true,false],["Delivery",false,true,false]];
    const steps=stepData.map(([label,current,future,done],i)=>({label:t(label),num:String(i+1),current,future,done,hasLine:i<stepData.length-1,
      dotStyle:"width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;"+(current?"background:var(--salis-gradient);color:#fff;box-shadow:0 2px 8px rgba(10,94,215,.3)":done?"background:var(--salis-blue);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:var(--text-muted)"),
      labelColor:current?"color:var(--salis-blue)":done?"color:var(--text-heading)":"color:var(--text-muted)",lineColor:done?"background:var(--salis-blue)":"background:var(--border-default)"}));
    const inspCats=[
      ["Cog","Engine & Transmission",["Oil Level","Coolant","Transmission Fluid","Engine Noise"]],
      ["Disc","Brakes & Suspension",["Brake Pads","Brake Discs","Brake Fluid","Shock Absorbers"]],
      ["CircleDot","Tires & Wheels",["Tire Tread","Tire Pressure","Wheel Alignment"]],
      ["Zap","Electrical & Lighting",["Battery","Headlights","Tail Lights","Indicators"]],
      ["Droplets","Fluids & Filters",["Coolant","Power Steering","Air Filter"]],
      ["Car","Body & Interior",["Windshield","Paint Condition","Interior Trim","Seats"]]
    ];
    const R=this.state.results;
    const btnStyle=(key,val,bg,fg)=>"height:26px;padding:0 8px;border-radius:4px;cursor:pointer;font-family:var(--font-action);font-size:10px;font-weight:600;border:none;white-space:nowrap;"+(R[key]===val?"background:"+bg+";color:"+fg:"background:var(--surface-inset);color:var(--text-muted)");
    let totalItems=0,doneItems=0;
    const categories=inspCats.map(([icon,catLabel,items])=>{
      const catItems=items.map(item=>{
        const key=catLabel+"-"+item;totalItems++;
        if(R[key])doneItems++;
        return {label:t(item),
          passStyle:btnStyle(key,"pass","rgba(10,94,215,.15)","#0A5ED7"),
          failStyle:btnStyle(key,"fail","rgba(249,115,22,.15)","#F97316"),
          naStyle:btnStyle(key,"na","rgba(100,116,139,.12)","#64748B"),
          setPass:()=>this.setState(s=>({results:{...s.results,[key]:"pass"}})),
          setFail:()=>this.setState(s=>({results:{...s.results,[key]:"fail"}})),
          setNA:()=>this.setState(s=>({results:{...s.results,[key]:"na"}}))};
      });
      const done=catItems.filter(i=>R[catLabel+"-"+i.label]||R[catLabel+"-"+(rtl?"":"")+i.label]).length;
      return {icon,label:t(catLabel),items:catItems,doneCount:items.filter(i=>R[catLabel+"-"+i]).length,totalCount:items.length};
    });
    const pct=totalItems?Math.round(doneItems/totalItems*100):0;
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,steps,categories,progressPct:pct+"%",
      progressStyle:"height:100%;border-radius:3px;background:var(--salis-gradient);width:"+pct+"%;transition:width .3s ease",
      submitInspection:()=>this.navigate("/workshop-estimate"),
      t:{admin:t("ADMIN"),logout:t("Logout"),backToCheckIn:t("Back to Job Cards"),vehicleInspection:t("Vehicle Inspection"),multiPoint:t("Multi-Point Inspection"),
        progress:rtl?"التقدم":"Progress",pass:t("Pass"),fail:t("Fail"),na:t("N/A"),submitInspection:t("Submit Inspection")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Workshop-Inspection" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  Khalid Al-Amri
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
            <button onClick={V.toggleTheme} aria-label="Toggle theme" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div>
                <a href={"/workshop-check-in"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.backToCheckIn}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="SearchCheck" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.vehicleInspection}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      {V.t?.multiPoint}
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "8px 16px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-muted)" }}>
                    {V.t?.progress}
                  </span>
                  <div style={{ width: "120px", height: "6px", borderRadius: "3px", background: "var(--surface-inset)" }}>
                    <div style={css(V.progressStyle)} />
                  </div>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "700", color: "var(--salis-blue)" }}>
                    {V.progressPct}
                  </span>
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px 24px", display: "flex", alignItems: "center", gap: "0", overflowX: "auto" }}>
                {list(V.steps).map((s: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0", flex: "1", minWidth: "0" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" }}>
                        <span style={css(s?.dotStyle)}>
                          {s?.done ? (
                            <>
                              <Icon name="Check" size="12" strokeWidth={"3"} />
                            </>
                          ) : null}
                          {s?.current ? (
                            <>
                              <span style={{ fontSize: "11px", fontWeight: "700" }}>
                                {s?.num}
                              </span>
                            </>
                          ) : null}
                          {s?.future ? (
                            <>
                              <span style={{ fontSize: "11px", fontWeight: "600" }}>
                                {s?.num}
                              </span>
                            </>
                          ) : null}
                        </span>
                        <span style={css(`font-family:var(--font-action);font-size:12px;font-weight:600;${s?.labelColor ?? ""}`)}>
                          {s?.label}
                        </span>
                      </div>
                      {s?.hasLine ? (
                        <>
                          <div style={css(`flex:1;height:2px;margin:0 10px;border-radius:1px;${s?.lineColor ?? ""}`)} />
                        </>
                      ) : null}
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                {list(V.categories).map((cat: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                          <Icon name={cat?.icon} size="16" />
                        </span>
                        <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                          {cat?.label}
                        </h3>
                        <span style={{ flex: "1" }} />
                        <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", fontWeight: "600", color: "var(--text-muted)" }}>
                          {cat?.doneCount}
                          {"/"}
                          {cat?.totalCount}
                        </span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {list(cat?.items).map((item: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                              <span style={{ flex: "1", fontSize: "13px", color: "var(--text-body)" }}>
                                {item?.label}
                              </span>
                              <div style={{ display: "flex", gap: "4px" }}>
                                <button onClick={item?.setPass} style={css(item?.passStyle)}>
                                  {V.t?.pass}
                                </button>
                                <button onClick={item?.setFail} style={css(item?.failStyle)}>
                                  {V.t?.fail}
                                </button>
                                <button onClick={item?.setNA} style={css(item?.naStyle)}>
                                  {V.t?.na}
                                </button>
                              </div>
                            </div>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <button onClick={V.submitInspection} style={{ width: "100%", maxWidth: "400px", height: "48px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", alignSelf: "flex-end" }}>
                <Icon name="CheckCircle" size="18" />
                {V.t?.submitInspection}
              </button>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkshopInspection);
