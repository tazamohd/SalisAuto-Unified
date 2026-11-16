/**
 * WorkshopCheckIn — GENERATED from project/WorkshopCheckIn.dc.html by tools/dc2tsx.mjs.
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

class WorkshopCheckIn extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},odo:"42,180 km",fuel:"3/4",belongings:["Sunglasses","Phone charger"]};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;transition:all .15s ease;"+(active?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 12px rgba(10,94,215,.25)":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,false))};});
    const stepData=[["Check-In",true,false],["Inspection",false,true],["Estimate",false,true],["Repair",false,true],["Quality Check",false,true],["Delivery",false,true]];
    const steps=stepData.map(([label,current,future],i)=>{
      const done=!current&&!future;
      return {label:t(label),num:String(i+1),current,future,done,hasLine:i<stepData.length-1,
        dotStyle:"width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;"+(current?"background:var(--salis-gradient);color:#fff;box-shadow:0 2px 8px rgba(10,94,215,.3)":done?"background:var(--salis-blue);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:var(--text-muted)"),
        labelColor:current?"color:var(--salis-blue)":done?"color:var(--text-heading)":"color:var(--text-muted)",
        lineColor:done?"background:var(--salis-blue)":"background:var(--border-default)"};
    });
    const fuelOpts=["1/4","1/2","3/4","Full"];
    const fuelLevels=fuelOpts.map(f=>({label:f,select:()=>this.setState({fuel:f}),
      style:"flex:1;height:34px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;border:none;"+(this.state.fuel===f?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1px solid var(--border-default);color:var(--text-body)")}));
    const allBelongings=[t("Sunglasses"),t("Phone charger"),t("Documents"),t("Spare key"),t("GPS device")];
    const belongingItems=allBelongings.map(b=>{const on=this.state.belongings.includes(b);return{label:b,toggle:()=>this.setState(s=>({belongings:on?s.belongings.filter(x=>x!==b):[...s.belongings,b]})),
      style:"height:30px;padding:0 10px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;white-space:nowrap;"+(on?"background:rgba(10,94,215,.1);color:var(--salis-blue);border:1px solid var(--salis-blue)":"background:var(--surface-inset);color:var(--text-muted);border:1px solid var(--border-default)")};});
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,steps,fuelLevels,belongingItems,odo:this.state.odo,setOdo:e=>this.setState({odo:e.target.value}),
      colorVal:rtl?"أبيض لؤلؤي":"Pearl White",
      completeCheckIn:()=>this.navigate("/workshop-inspection"),
      t:{admin:t("ADMIN"),logout:t("Logout"),backToJobs:t("Back to Job Cards"),vehicleCheckIn:t("Vehicle Check-In"),customerInfo:t("Customer Information"),vehicleInfo:t("Vehicle Information"),checkInDetails:t("Check-In Details"),
        name:t("Name"),phone:t("Phone"),email:t("Email"),totalVisits:rtl?"إجمالي الزيارات":"Total Visits",makeModel:t("Make & Model"),plate:t("Plate"),color:rtl?"اللون":"Color",vin:"VIN",
        odometer:t("Odometer Reading"),fuelLevel:t("Fuel Level"),reportedIssues:t("Reported Issues"),describeIssues:rtl?"صف المشاكل المبلغ عنها...":"Describe reported issues...",
        belongings:t("Personal Belongings"),exteriorCondition:t("Exterior Condition"),addPhotos:rtl?"إضافة صور":"Add Photos",completeCheckIn:t("Complete Check-In")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Workshop-CheckIn" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <button aria-label="Notifications" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name="Bell" size="16" />
              <span style={{ position: "absolute", top: "5px", insetInlineEnd: "6px", width: "8px", height: "8px", borderRadius: "50%", background: "var(--salis-orange)", border: "2px solid var(--surface-sidebar)" }} />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div>
                <a href={"/job-cards"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.backToJobs}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="ClipboardCheck" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.vehicleCheckIn}
                    </h1>
                    <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      JC-A3F8B2C1 · Ahmed Al-Rashid
                    </p>
                  </div>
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
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="User" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.customerInfo}
                      </h3>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.name}
                        </label>
                        <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                          Ahmed Al-Rashid
                        </p>
                      </div>
                      <div>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.phone}
                        </label>
                        <p dir="ltr" style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                          +966 55 210 4471
                        </p>
                      </div>
                      <div>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.email}
                        </label>
                        <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                          ahmed@email.com
                        </p>
                      </div>
                      <div>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.totalVisits}
                        </label>
                        <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                          7
                        </p>
                      </div>
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="Car" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.vehicleInfo}
                      </h3>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.makeModel}
                        </label>
                        <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                          Toyota Camry 2022
                        </p>
                      </div>
                      <div>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.plate}
                        </label>
                        <p dir="ltr" style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                          RUH 4821
                        </p>
                      </div>
                      <div>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.color}
                        </label>
                        <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--text-body)" }}>
                          {V.colorVal}
                        </p>
                      </div>
                      <div>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {V.t?.vin}
                        </label>
                        <p dir="ltr" style={{ margin: "4px 0 0", fontSize: "13px", fontFamily: "var(--font-mono)", color: "var(--text-body)" }}>
                          6T1BF3FK8NU...
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon name="ClipboardList" size="16" style={{ color: "var(--salis-blue)" }} />
                      <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {V.t?.checkInDetails}
                      </h3>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.odometer}
                          </label>
                          <input value={V.odo ?? ""} onChange={V.setOdo} dir="ltr" className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.fuelLevel}
                          </label>
                          <div style={{ display: "flex", gap: "4px", alignItems: "center", height: "40px" }}>
                            {list(V.fuelLevels).map((fl: any, $index: number) => (
                              <React.Fragment key={$index}>
                                <button onClick={fl?.select} style={css(fl?.style)}>
                                  {fl?.label}
                                </button>
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.reportedIssues}
                        </label>
                        <textarea rows="3" placeholder={V.t?.describeIssues} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ width: "100%", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "10px 12px", fontFamily: "var(--font-ui)", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", resize: "vertical" }} />
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.belongings}
                        </label>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                          {list(V.belongingItems).map((b: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <button onClick={b?.toggle} style={css(b?.style)}>
                                {b?.label}
                              </button>
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.exteriorCondition}
                        </label>
                        <div style={{ height: "120px", borderRadius: "8px", border: "1.5px dashed var(--border-strong)", background: "var(--surface-inset)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "6px", color: "var(--text-muted)", cursor: "pointer" }}>
                          <Icon name="Camera" size="22" />
                          <span style={{ fontSize: "12px" }}>
                            {V.t?.addPhotos}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <button onClick={V.completeCheckIn} style={{ width: "100%", height: "48px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                    <Icon name="Check" size="18" />
                    {V.t?.completeCheckIn}
                  </button>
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

export default withScreenRuntime(WorkshopCheckIn);
