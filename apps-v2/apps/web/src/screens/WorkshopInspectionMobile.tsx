/**
 * WorkshopInspectionMobile — GENERATED from project/WorkshopInspection.Mobile.dc.html by tools/dc2tsx.mjs.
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

class WorkshopInspectionMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},results:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const stepLabels=["Check-In","Inspection","Estimate","QC","Delivery"];
    const steps=stepLabels.map((l,i)=>{const done=i<1;const current=i===1;return{label:t(l==="QC"?"Quality Check":l),icon:done?"✓":String(i+1),hasLine:i<4,
      dotStyle:"width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:9px;font-weight:700;"+(current?"background:var(--salis-gradient);color:#fff":done?"background:var(--salis-blue);color:#fff":"background:var(--surface-inset);border:1px solid var(--border-default);color:var(--text-muted)"),
      labelColor:current?"color:var(--salis-blue)":done?"color:var(--text-heading)":"color:var(--text-muted)",lineColor:done?"background:var(--salis-blue)":"background:var(--border-default)"};});
    const R=this.state.results;
    const btn=(key,val,bg,fg)=>"height:28px;padding:0 10px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-size:11px;font-weight:600;border:none;"+(R[key]===val?"background:"+bg+";color:"+fg:"background:var(--surface-inset);color:var(--text-muted)");
    const cats=[["Cog","Engine & Transmission",["Oil Level","Coolant","Transmission Fluid"]],["Disc","Brakes & Suspension",["Brake Pads","Brake Discs","Shock Absorbers"]],["CircleDot","Tires & Wheels",["Tire Tread","Tire Pressure","Wheel Alignment"]],["Zap","Electrical & Lighting",["Battery","Headlights","Indicators"]],["Droplets","Fluids & Filters",["Coolant","Brake Fluid","Air Filter"]],["Car","Body & Interior",["Windshield","Paint Condition","Seats"]]];
    let total=0,done=0;
    const categories=cats.map(([icon,catL,items])=>{const ci=items.map(item=>{const k=catL+"-"+item;total++;if(R[k])done++;
      return{label:t(item),passStyle:btn(k,"pass","rgba(10,94,215,.15)","#0A5ED7"),failStyle:btn(k,"fail","rgba(249,115,22,.15)","#F97316"),
        setPass:()=>this.setState(s=>({results:{...s.results,[k]:"pass"}})),setFail:()=>this.setState(s=>({results:{...s.results,[k]:"fail"}}))};});
      return{icon,label:t(catL),items:ci,doneCount:items.filter(i=>R[catL+"-"+i]).length,totalCount:items.length};});
    const pct=total?Math.round(done/total*100):0;
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      steps,categories,progressPct:pct+"%",progressBar:"height:100%;border-radius:2px;background:var(--salis-gradient);width:"+pct+"%;transition:width .3s ease",
      submit:()=>this.navigate("/workshop-estimate"),
      t:{title:t("Vehicle Inspection"),pass:t("Pass"),fail:t("Fail"),submitInspection:t("Submit Inspection")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Inspection-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/workshop-check-in"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px", background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "8px", padding: "4px 10px" }}>
            <div style={{ width: "60px", height: "4px", borderRadius: "2px", background: "var(--surface-inset)" }}>
              <div style={css(V.progressBar)} />
            </div>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "10px", fontWeight: "700", color: "var(--salis-blue)" }}>
              {V.progressPct}
            </span>
          </div>
        </div>
        <div style={{ padding: "8px 16px", overflowX: "auto", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "0", background: "var(--surface-card)" }}>
          {list(V.steps).map((s: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ display: "flex", alignItems: "center", gap: "0", flexShrink: "0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <span style={css(s?.dotStyle)}>
                    {s?.icon}
                  </span>
                  <span style={css(`font-family:var(--font-action);font-size:10px;font-weight:600;white-space:nowrap;${s?.labelColor ?? ""}`)}>
                    {s?.label}
                  </span>
                </div>
                {s?.hasLine ? (
                  <>
                    <div style={css(`width:12px;height:2px;margin:0 3px;border-radius:1px;flex-shrink:0;${s?.lineColor ?? ""}`)} />
                  </>
                ) : null}
              </div>
            </React.Fragment>
          ))}
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          {list(V.categories).map((cat: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ padding: "5px", borderRadius: "6px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                    <Icon name={cat?.icon} size="14" />
                  </span>
                  <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {cat?.label}
                  </h3>
                  <span style={{ flex: "1" }} />
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)" }}>
                    {cat?.doneCount}
                    {"/"}
                    {cat?.totalCount}
                  </span>
                </div>
                {list(cat?.items).map((item: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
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
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </React.Fragment>
          ))}
          <button onClick={V.submit} style={{ width: "100%", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", flexShrink: "0" }}>
            <Icon name="CheckCircle" size="18" />
            {V.t?.submitInspection}
          </button>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkshopInspectionMobile);
