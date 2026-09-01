/**
 * OBDDiagnostics — GENERATED from project/OBDDiagnostics.dc.html by tools/dc2tsx.mjs.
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

class OBDDiagnostics extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,D:null,pick:0,cleared:false,tick:0,toast:null,narrow:false};
  componentDidMount(){
    import("@/dc/gms").then(m=>this.setState({D:m}));
    this._iv=setInterval(()=>this.setState(s=>({tick:s.tick+1})),1600);
    this._mq=window.matchMedia("(max-width:900px)");
    this._onMq=()=>this.setState({narrow:this._mq.matches});
    this._onMq(); this._mq.addEventListener("change",this._onMq);
  }
  componentWillUnmount(){ clearInterval(this._iv); clearTimeout(this._tt); if(this._mq) this._mq.removeEventListener("change",this._onMq); }
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar", D=this.state.D, AR=(D&&D.AR)||{}, t=s=>rtl?(AR[s]||s):s;
    const DEV=(D&&D.OBD_DEVICES)||[], ALLC=(D&&D.DTC_CODES)||[];
    const sel=DEV[this.state.pick]||{vehicle:"—",vin:"—",bay:"—",id:"—",status:"offline",rpm:0,coolant:0,voltage:0,load:0,dtc:0};

    const STAT={live:[t("Live"),"var(--salis-blue)","rgba(10,94,215,.12)"],idle:[t("Idle"),"#0BB3FF","rgba(11,179,255,.12)"],offline:[t("Offline"),"var(--text-muted)","rgba(100,116,139,.13)"]};
    const devices=DEV.map((d,i)=>{
      const on=i===this.state.pick, s=STAT[d.status]||STAT.offline;
      return {vehicle:d.vehicle, meta:d.plate+" · "+d.bay, dtc:d.dtc, hasDtc:d.dtc>0,
        pick:()=>this.setState({pick:i,cleared:false}),
        dotStyle:"width:8px;height:8px;border-radius:50%;flex-shrink:0;background:"+s[1]+";"+(d.status==="live"?"animation:liveDot 1.4s infinite":""),
        cardStyle:"width:100%;padding:11px 13px;border-radius:12px;cursor:pointer;text-align:start;transition:all .15s ease;font-family:var(--font-ui,'Inter',sans-serif);"+(on?"background:rgba(10,94,215,.07);border:1.5px solid var(--salis-blue)":"background:var(--surface-card);border:1px solid var(--border-default)")};
    });

    // live jitter only when the device is streaming
    const j=(base,amp)=>sel.status==="live"&&base>0?Math.max(0,Math.round((base+(Math.sin(this.state.tick*1.7+base)*amp))*10)/10):base;
    const pid=(label,value,unit,pct,color)=>({label,value:value+(unit?" "+unit:""),color,
      barStyle:"height:100%;width:"+Math.max(2,Math.min(100,pct))+"%;border-radius:9999px;background:"+color+";transition:width .8s ease"});
    const rpm=j(sel.rpm,55), cool=j(sel.coolant,1.5), volt=Math.round(j(sel.voltage,.15)*10)/10, load=j(sel.load,3);
    const pids=[
      pid(t("Engine RPM"),Math.round(rpm),"",rpm/70,"var(--salis-blue)"),
      pid(t("Coolant"),Math.round(cool),"°C",cool,cool>105?"#F97316":"var(--salis-blue)"),
      pid(t("Battery"),volt.toFixed(1),"V",(volt/15)*100,volt<12?"#F97316":"#0BB3FF"),
      pid(t("Engine load"),Math.round(load),"%",load,"#0BB3FF")];

    const SEV={high:["#F97316","rgba(249,115,22,.13)","AlertTriangle"],medium:["#0BB3FF","rgba(11,179,255,.13)","AlertCircle"],low:["var(--text-muted)","rgba(100,116,139,.13)","Info"]};
    const shown=this.state.cleared?[]:ALLC.slice(0,sel.dtc);
    const codes=shown.map((c,i)=>{
      const s=SEV[c.severity]||SEV.low;
      return {code:c.code, desc:rtl?c.ar:c.desc, system:t(c.system), freeze:c.freeze,
        sevIcon:s[2],
        sevStyle:"width:28px;height:28px;border-radius:9px;flex-shrink:0;display:flex;align-items:center;justify-content:center;margin-top:1px;background:"+s[1]+";color:"+s[0],
        sysPill:"padding:1px 7px;border-radius:9999px;background:var(--surface-inset);color:var(--text-muted);font-size:10px;font-weight:600;font-family:var(--font-action)",
        rowStyle:"display:flex;align-items:flex-start;gap:11px;padding:13px 18px;"+(i?"border-top:1px solid var(--border-default)":""),
        toKb:()=>{this.navigate("/technician-kb");},
        toJob:()=>fire(t("Added to job card"),c.code+" · "+(rtl?c.ar:c.desc))};
    });

    const toast=this.state.toast;
    const fire=(title,desc,err)=>{clearTimeout(this._tt);this.setState({toast:{title,desc,err:!!err}});this._tt=setTimeout(()=>this.setState({toast:null}),3200);};
    const s=STAT[sel.status]||STAT.offline;

    return{
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      cols:this.state.narrow?"1fr":"minmax(240px,285px) 1fr",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{title:t("OBD-II Live Diagnostics"),sub:t("Connected scan tools across the workshop"),
        liveCount:DEV.filter(d=>d.status==="live").length+" "+t("streaming"),
        oem:t("OEM tools"),devices:t("Scan tools"),
        pairH:t("Pair a new tool"),pairSub:t("Plug the dongle into the OBD port and hold the pair button for 3 seconds."),
        rescan:t("Re-scan"),clearCodes:t("Clear codes"),
        dtcH:t("Trouble codes"),dtcSub:t("Read from the last scan, newest first"),
        freeze:t("Freeze frame"),procedure:t("Procedure"),addToJob:t("Add to job"),
        cleanH:t("No codes stored"),cleanSub:t("The ECU reports no active or pending faults.")},
      devices,sel:{vehicle:sel.vehicle,vin:sel.vin,bay:t(sel.bay),id:sel.id,
        statusLabel:s[0],
        statusPill:"padding:2px 9px;border-radius:9999px;font-size:11px;font-weight:600;font-family:var(--font-action);background:"+s[2]+";color:"+s[1]},
      pids,codes,hasCodes:shown.length>0,noCodes:shown.length===0,
      dtcCount:shown.length,
      dtcCountPill:"min-width:24px;height:24px;padding:0 8px;border-radius:9999px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;"+(shown.length?"background:rgba(249,115,22,.14);color:#F97316":"background:rgba(10,94,215,.1);color:var(--salis-blue)"),
      scan:()=>{this.setState({cleared:false});fire(t("Scan complete"),sel.dtc?sel.dtc+" "+t("codes found"):t("No codes stored"));},
      clearCodes:()=>{this.setState({cleared:true});fire(t("Codes cleared"),t("Drive cycle required to confirm the repair."));},
      hasToast:!!toast,toastTitle:toast?toast.title:"",toastDesc:toast?toast.desc:"",
      toastIcon:toast&&toast.err?"AlertCircle":"CheckCircle2",
      toastIconStyle:"padding:6px;border-radius:8px;display:flex;flex-shrink:0;"+(toast&&toast.err?"background:rgba(249,115,22,.13);color:#F97316":"background:rgba(10,94,215,.12);color:var(--salis-blue)"),
      closeToast:()=>this.setState({toast:null})
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="OBD Diagnostics" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "12px 20px", display: "flex", alignItems: "center", gap: "11px", position: "sticky", top: "0", zIndex: "20", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ width: "30px", height: "30px", borderRadius: "9px", background: "var(--salis-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name="Activity" size="15" style={{ color: "#fff" }} />
          </div>
          <div style={{ minWidth: "0", flex: "1" }}>
            <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
              {V.t?.title}
            </p>
            <p style={{ margin: "0", fontSize: "11.5px", color: "var(--text-muted)" }}>
              {V.t?.sub}
            </p>
          </div>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "5px 10px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontSize: "11.5px", fontWeight: "600", fontFamily: "var(--font-action)", flexShrink: "0" }}>
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--salis-blue)", animation: "liveDot 1.4s infinite" }} />
            {V.t?.liveCount}
          </span>
          <a href={"/oemintegrations"} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 11px", borderRadius: "8px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "6px", fontSize: "11.5px", fontWeight: "600", color: "var(--text-body)", fontFamily: "var(--font-action)", flexShrink: "0" }}>
            <Icon name="Plug" size="13" />
            {V.t?.oem}
          </a>
          <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-action)", fontSize: "11.5px", flexShrink: "0" }}>
            <Icon name="Globe" size="13" />
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="15" />
          </button>
        </header>
        <div style={css(`max-width:1320px;margin:0 auto;padding:18px 20px 40px;display:grid;grid-template-columns:${V.cols ?? ""};gap:16px;align-items:start;animation:fadeUp .3s ease`)}>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: "0" }}>
            <p style={{ margin: "0", fontSize: "11px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
              {V.t?.devices}
            </p>
            {list(V.devices).map((d: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={d?.pick} className={"dvc"} style={css(d?.cardStyle)}>
                  <div style={{ display: "flex", alignItems: "center", gap: "9px", width: "100%" }}>
                    <span style={css(d?.dotStyle)} />
                    <div style={{ flex: "1", minWidth: "0", textAlign: "start" }}>
                      <p style={{ margin: "0", fontSize: "12.5px", fontWeight: "700", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {d?.vehicle}
                      </p>
                      <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-mono,monospace)" }}>
                        {d?.meta}
                      </p>
                    </div>
                    {d?.hasDtc ? (
                      <>
                        <span style={{ flexShrink: "0", minWidth: "19px", height: "19px", padding: "0 5px", borderRadius: "9999px", background: "rgba(249,115,22,.15)", color: "#F97316", fontSize: "10.5px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center", fontVariantNumeric: "tabular-nums" }}>
                          {d?.dtc}
                        </span>
                      </>
                    ) : null}
                  </div>
                </button>
              </React.Fragment>
            ))}
            <div style={{ padding: "12px 14px", borderRadius: "12px", background: "rgba(10,94,215,.05)", border: "1px dashed rgba(10,94,215,.28)", display: "flex", gap: "9px", alignItems: "flex-start" }}>
              <Icon name="Bluetooth" size="14" style={{ color: "var(--salis-blue)", flexShrink: "0", marginTop: "1px" }} />
              <div>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                  {V.t?.pairH}
                </p>
                <p style={{ margin: "2px 0 0", fontSize: "11px", lineHeight: "1.45", color: "var(--text-muted)" }}>
                  {V.t?.pairSub}
                </p>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "15px", minWidth: "0" }}>
            <div style={{ padding: "16px 18px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "14px", flexWrap: "wrap" }}>
                <div style={{ minWidth: "0" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <p style={{ margin: "0", fontSize: "18px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.sel?.vehicle}
                    </p>
                    <span style={css(V.sel?.statusPill)}>
                      {V.sel?.statusLabel}
                    </span>
                  </div>
                  <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "var(--text-muted)", fontFamily: "var(--font-mono,monospace)" }}>
                    {"VIN "}
                    {V.sel?.vin}
                    {" · "}
                    {V.sel?.bay}
                    {" · "}
                    {V.sel?.id}
                  </p>
                </div>
                <div style={{ display: "flex", gap: "7px" }}>
                  <button onClick={V.scan} style={{ height: "34px", padding: "0 13px", borderRadius: "9px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontSize: "12px", fontWeight: "600", fontFamily: "var(--font-action)", display: "flex", alignItems: "center", gap: "6px", boxShadow: "0 3px 10px rgba(10,94,215,.25)" }}>
                    <Icon name="RefreshCw" size="13" />
                    {V.t?.rescan}
                  </button>
                  <button onClick={V.clearCodes} className={cx(undefined, pseudo("hover", "background:rgba(249,115,22,.07)"))} style={{ height: "34px", padding: "0 13px", borderRadius: "9px", border: "1.5px solid rgba(249,115,22,.4)", background: "var(--surface-card)", color: "#F97316", cursor: "pointer", fontSize: "12px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                    {V.t?.clearCodes}
                  </button>
                </div>
              </div>
              <div style={{ marginTop: "14px", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(112px,1fr))", gap: "9px" }}>
                {list(V.pids).map((p: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ padding: "11px 13px", borderRadius: "11px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                      <p style={{ margin: "0", fontSize: "10px", fontWeight: "600", letterSpacing: ".04em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                        {p?.label}
                      </p>
                      <p style={css(`margin:4px 0 0;font-size:19px;font-family:var(--font-display);font-weight:900;color:${p?.color ?? ""};font-variant-numeric:tabular-nums;line-height:1.1`)}>
                        {p?.value}
                      </p>
                      <div style={{ marginTop: "7px", height: "3px", borderRadius: "9999px", background: "var(--border-default)", overflow: "hidden" }}>
                        <div style={css(p?.barStyle)} />
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              {" "}
              <div style={{ padding: "13px 18px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                <div>
                  <p style={{ margin: "0", fontSize: "14.5px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                    {V.t?.dtcH}
                  </p>
                  <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "var(--text-muted)" }}>
                    {V.t?.dtcSub}
                  </p>
                </div>
                <span style={css(V.dtcCountPill)}>
                  {V.dtcCount}
                </span>
              </div>
              {" "}
              {V.hasCodes ? (
                <>
                  {list(V.codes).map((c: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={css(c?.rowStyle)}>
                        <span style={css(c?.sevStyle)}>
                          <Icon name={c?.sevIcon} size="14" />
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <span style={{ fontSize: "13.5px", fontWeight: "800", color: "var(--text-heading)", fontFamily: "var(--font-mono,monospace)" }}>
                              {c?.code}
                            </span>
                            <span style={css(c?.sysPill)}>
                              {c?.system}
                            </span>
                            {c?.freeze ? (
                              <>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "1px 7px", borderRadius: "9999px", background: "rgba(11,179,255,.12)", color: "#0BB3FF", fontSize: "10px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                                  <Icon name="Camera" size="9" />
                                  {V.t?.freeze}
                                </span>
                              </>
                            ) : null}
                          </div>
                          <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "var(--text-body)", textWrap: "pretty" }}>
                            {c?.desc}
                          </p>
                        </div>
                        <div style={{ display: "flex", gap: "6px", flexShrink: "0" }}>
                          <button onClick={c?.toKb} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.07)"))} style={{ height: "29px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontSize: "11px", fontWeight: "600", color: "var(--salis-blue)", fontFamily: "var(--font-action)", display: "flex", alignItems: "center", gap: "5px" }}>
                            <Icon name="BookOpen" size="11" />
                            {V.t?.procedure}
                          </button>
                          <button onClick={c?.toJob} style={{ height: "29px", padding: "0 10px", borderRadius: "8px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontSize: "11px", fontWeight: "600", fontFamily: "var(--font-action)" }}>
                            {V.t?.addToJob}
                          </button>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </>
              ) : null}
              {" "}
              {V.noCodes ? (
                <>
                  <div style={{ padding: "38px 20px", textAlign: "center" }}>
                    <span style={{ display: "inline-flex", padding: "11px", borderRadius: "12px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)" }}>
                      <Icon name="ShieldCheck" size="20" />
                    </span>
                    <p style={{ margin: "12px 0 0", fontSize: "14.5px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.cleanH}
                    </p>
                    <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "var(--text-muted)" }}>
                      {V.t?.cleanSub}
                    </p>
                  </div>
                </>
              ) : null}
              {" "}
            </div>
          </div>
        </div>
        {V.hasToast ? (
          <>
            <div style={{ position: "fixed", bottom: "20px", insetInlineEnd: "20px", zIndex: "100", display: "flex", alignItems: "flex-start", gap: "11px", background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "13px 15px", boxShadow: "var(--shadow-lg)", maxWidth: "320px", animation: "fadeUp .25s ease" }}>
              <span style={css(V.toastIconStyle)}>
                <Icon name={V.toastIcon} size="17" />
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "13.5px", fontWeight: "600", color: "var(--text-heading)" }}>
                  {V.toastTitle}
                </p>
                <p style={{ margin: "2px 0 0", fontSize: "12px", lineHeight: "1.5", color: "var(--text-muted)" }}>
                  {V.toastDesc}
                </p>
              </div>
              <button onClick={V.closeToast} aria-label="Dismiss" style={{ border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", padding: "0", display: "flex", flexShrink: "0" }}>
                <Icon name="X" size="13" />
              </button>
            </div>
          </>
        ) : null}
      </div>
      </>
    );
  }
}

export default withScreenRuntime(OBDDiagnostics);
