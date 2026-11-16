/**
 * WorkshopCheckInMobile — GENERATED from project/WorkshopCheckIn.Mobile.dc.html by tools/dc2tsx.mjs.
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

class WorkshopCheckInMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},odo:"42,180 km",fuel:"3/4"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const stepData=[["Check-In",true],["Inspection",false],["Estimate",false],["QC",false],["Delivery",false]];
    const steps=stepData.map(([label,current],i)=>({label:t(label==="QC"?"Quality Check":label),num:String(i+1),current,hasLine:i<4,
      dotStyle:"width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:10px;font-weight:700;"+(current?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1px solid var(--border-default);color:var(--text-muted)"),
      labelColor:current?"color:var(--salis-blue)":"color:var(--text-muted)",lineColor:"background:var(--border-default)"}));
    const fuelOpts=["1/4","1/2","3/4","Full"];
    const fuelLevels=fuelOpts.map(f=>({label:f,select:()=>this.setState({fuel:f}),
      style:"flex:1;height:38px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:13px;font-weight:500;border:none;"+(this.state.fuel===f?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1px solid var(--border-default);color:var(--text-body)")}));
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      steps,fuelLevels,odo:this.state.odo,setOdo:e=>this.setState({odo:e.target.value}),
      completeCheckIn:()=>this.navigate("/workshop-inspection"),
      t:{vehicleCheckIn:t("Vehicle Check-In"),customerInfo:t("Customer Information"),vehicleInfo:t("Vehicle Information"),checkInDetails:t("Check-In Details"),
        name:t("Name"),phone:t("Phone"),makeModel:t("Make & Model"),plate:t("Plate"),odometer:t("Odometer Reading"),fuelLevel:t("Fuel Level"),
        reportedIssues:t("Reported Issues"),describeIssues:rtl?"صف المشاكل...":"Describe issues...",addPhotos:rtl?"إضافة صور":"Add Photos",completeCheckIn:t("Complete Check-In")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="CheckIn-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/job-cards"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1", minWidth: "0" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.vehicleCheckIn}
            </h1>
            <p dir="ltr" style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              JC-A3F8B2C1
            </p>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
          <button onClick={V.toggleLang} style={{ height: "30px", padding: "0 8px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "11px" }}>
            <Icon name="Globe" size="12" />
          </button>
        </div>
        <div style={{ padding: "12px 16px", overflowX: "auto", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "0", background: "var(--surface-card)" }}>
          {list(V.steps).map((s: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ display: "flex", alignItems: "center", gap: "0", flexShrink: "0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <span style={css(s?.dotStyle)}>
                    {s?.num}
                  </span>
                  <span style={css(`font-family:var(--font-action);font-size:10px;font-weight:600;white-space:nowrap;${s?.labelColor ?? ""}`)}>
                    {s?.label}
                  </span>
                </div>
                {s?.hasLine ? (
                  <>
                    <div style={css(`width:16px;height:2px;margin:0 4px;border-radius:1px;flex-shrink:0;${s?.lineColor ?? ""}`)} />
                  </>
                ) : null}
              </div>
            </React.Fragment>
          ))}
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "16px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="User" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.customerInfo}
              </h3>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.name}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                  Ahmed Al-Rashid
                </p>
              </div>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.phone}
                </span>
                <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                  +966 55 210 4471
                </p>
              </div>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Car" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.vehicleInfo}
              </h3>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.makeModel}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                  Toyota Camry 2022
                </p>
              </div>
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.plate}
                </span>
                <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                  RUH 4821
                </p>
              </div>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="ClipboardList" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.checkInDetails}
              </h3>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                {V.t?.odometer}
              </label>
              <input value={V.odo ?? ""} onChange={V.setOdo} dir="ltr" className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ height: "46px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-mono)", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                {V.t?.fuelLevel}
              </label>
              <div style={{ display: "flex", gap: "6px" }}>
                {list(V.fuelLevels).map((fl: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button onClick={fl?.select} style={css(fl?.style)}>
                      {fl?.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                {V.t?.reportedIssues}
              </label>
              <textarea rows="3" placeholder={V.t?.describeIssues} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ width: "100%", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "10px 12px", fontFamily: "var(--font-ui)", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", resize: "none" }} />
            </div>
            <div style={{ height: "100px", borderRadius: "8px", border: "1.5px dashed var(--border-strong)", background: "var(--surface-inset)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", color: "var(--text-muted)" }}>
              <Icon name="Camera" size="20" />
              <span style={{ fontSize: "12px" }}>
                {V.t?.addPhotos}
              </span>
            </div>
          </div>
          <button onClick={V.completeCheckIn} style={{ width: "100%", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", flexShrink: "0" }}>
            <Icon name="Check" size="18" />
            {V.t?.completeCheckIn}
          </button>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkshopCheckInMobile);
