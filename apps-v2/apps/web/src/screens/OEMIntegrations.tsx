/**
 * OEMIntegrations — GENERATED from project/OEMIntegrations.dc.html by tools/dc2tsx.mjs.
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

class OEMIntegrations extends DCLogic<Props, any> {

  state={dark:null,lang:null,D:null,filter:"all",toast:null};
  componentDidMount(){ import("@/dc/gms").then(m=>this.setState({D:m})); }
  componentWillUnmount(){ clearTimeout(this._tt); }
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar", D=this.state.D, AR=(D&&D.AR)||{}, t=s=>rtl?(AR[s]||s):s;
    const toast=this.state.toast;
    const fire=(title,desc,err)=>{clearTimeout(this._tt);this.setState({toast:{title,desc,err:!!err}});this._tt=setTimeout(()=>this.setState({toast:null}),3200);};
    const ALL=(D&&D.OEM_TOOLS)||[];
    const f=this.state.filter;
    const ST={connected:[t("Connected"),"var(--salis-blue)","rgba(10,94,215,.12)"],pending:[t("Pending licence"),"#F97316","rgba(249,115,22,.13)"],available:[t("Available"),"var(--text-muted)","rgba(100,116,139,.13)"]};
    const TABS=[["all",t("All")],["connected",t("Connected")],["pending",t("Pending")],["available",t("Available")]];
    const tabs=TABS.map(([k,label])=>({label,pick:()=>this.setState({filter:k}),
      style:"flex-shrink:0;height:32px;padding:0 13px;border-radius:9999px;cursor:pointer;font-size:12px;font-weight:600;font-family:var(--font-action);transition:all .15s ease;"+(f===k?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)")}));
    const list=ALL.filter(o=>f==="all"||o.status===f);
    const tools=list.map(o=>{
      const s=ST[o.status]||ST.available, isC=o.status==="connected";
      return {tool:o.tool,brand:o.brand,protocol:o.protocol,vehicles:o.vehicles.toLocaleString("en-US")+" "+t("vehicles"),
        statusLabel:s[0],
        pill:"flex-shrink:0;padding:2px 8px;border-radius:9999px;font-size:10.5px;font-weight:600;font-family:var(--font-action);background:"+s[2]+";color:"+s[1],
        icStyle:"width:34px;height:34px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:rgba(10,94,215,.1);color:var(--salis-blue)",
        licenceLine:isC?t("Licence to")+" "+o.expires:t("Licence")+": "+t(o.licence),
        btnLabel:isC?t("Configure"):o.status==="pending"?t("Add licence"):t("Connect"),
        btnStyle:"height:29px;padding:0 12px;border-radius:8px;cursor:pointer;font-size:11.5px;font-weight:600;font-family:var(--font-action);"+(isC?"border:1px solid var(--border-default);background:var(--surface-card);color:var(--text-body)":"border:none;background:var(--salis-gradient);color:#fff"),
        act:()=>fire(isC?t("Opening configuration"):t("Connection started"),o.tool+" · "+o.brand)};
    });
    const st=(n,label,icon,color)=>({n,label,icon,icStyle:"width:32px;height:32px;border-radius:9px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,"+color+" 12%,transparent);color:"+color});
    return{
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      hasToast:!!toast,toastTitle:toast?toast.title:"",toastDesc:toast?toast.desc:"",
      toastIcon:toast&&toast.err?"AlertCircle":"CheckCircle2",
      toastIconStyle:"padding:6px;border-radius:8px;display:flex;flex-shrink:0;"+(toast&&toast.err?"background:rgba(249,115,22,.13);color:#F97316":"background:rgba(10,94,215,.12);color:var(--salis-blue)"),
      closeToast:()=>this.setState({toast:null}),
      t:{title:t("OEM Diagnostic Software"),sub:t("Genuine manufacturer tools linked to the workshop"),live:t("Live OBD"),
        note:t("Each manufacturer tool runs under its own licence and connects through a J2534 pass-thru interface. SALIS AUTO stores the session log and attaches the diagnostic report to the job card — it does not replace or emulate the manufacturer software."),
        protocol:t("Protocol"),fleetCovered:t("Fleet covered")},
      tabs,tools,
      stats:[st(ALL.length,t("Brands supported"),"Boxes","#0A5ED7"),
             st(ALL.filter(o=>o.status==="connected").length,t("Connected"),"CheckCircle2","#0A5ED7"),
             st(ALL.filter(o=>o.status==="pending").length,t("Awaiting licence"),"Clock","#F97316"),
             st(ALL.reduce((a,o)=>a+o.vehicles,0).toLocaleString("en-US"),t("Vehicles covered"),"Car","#0BB3FF")]
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="OEM Integrations" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "12px 20px", display: "flex", alignItems: "center", gap: "11px", position: "sticky", top: "0", zIndex: "20", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ width: "30px", height: "30px", borderRadius: "9px", background: "var(--salis-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name="Plug" size="15" style={{ color: "#fff" }} />
          </div>
          <div style={{ minWidth: "0", flex: "1" }}>
            <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
              {V.t?.title}
            </p>
            <p style={{ margin: "0", fontSize: "11.5px", color: "var(--text-muted)" }}>
              {V.t?.sub}
            </p>
          </div>
          <a href={"/obddiagnostics"} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 11px", borderRadius: "8px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "6px", fontSize: "11.5px", fontWeight: "600", color: "var(--text-body)", fontFamily: "var(--font-action)", flexShrink: "0" }}>
            <Icon name="Activity" size="13" />
            {V.t?.live}
          </a>
          <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-action)", fontSize: "11.5px", flexShrink: "0" }}>
            <Icon name="Globe" size="13" />
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="15" />
          </button>
        </header>
        <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "18px 20px 40px", display: "flex", flexDirection: "column", gap: "15px", animation: "fadeUp .3s ease" }}>
          <div style={{ padding: "15px 18px", borderRadius: "13px", background: "rgba(10,94,215,.05)", border: "1px solid rgba(10,94,215,.16)", display: "flex", gap: "11px", alignItems: "flex-start" }}>
            <Icon name="Info" size="15" style={{ color: "var(--salis-blue)", flexShrink: "0", marginTop: "2px" }} />
            <p style={{ margin: "0", fontSize: "12.5px", lineHeight: "1.6", color: "var(--text-body)", textWrap: "pretty", maxWidth: "88ch" }}>
              {V.t?.note}
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(136px,1fr))", gap: "10px" }}>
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
          <div style={{ display: "flex", gap: "7px", overflowX: "auto", paddingBottom: "2px" }}>
            {list(V.tabs).map((tb: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={tb?.pick} style={css(tb?.style)}>
                  {tb?.label}
                </button>
              </React.Fragment>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: "12px" }}>
            {list(V.tools).map((o: any, $index: number) => (
              <React.Fragment key={$index}>
                <div className={"icard"} style={{ padding: "15px 16px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "12px", transition: "all .18s ease" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "11px" }}>
                    <span style={css(o?.icStyle)}>
                      <Icon name="Wrench" size="17" />
                    </span>
                    <div style={{ flex: "1", minWidth: "0" }}>
                      <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {o?.tool}
                      </p>
                      <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {o?.brand}
                      </p>
                    </div>
                    <span style={css(o?.pill)}>
                      {o?.statusLabel}
                    </span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "9px" }}>
                    <div style={{ padding: "8px 10px", borderRadius: "9px", background: "var(--surface-inset)" }}>
                      <p style={{ margin: "0", fontSize: "9.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                        {V.t?.protocol}
                      </p>
                      <p style={{ margin: "3px 0 0", fontSize: "11.5px", fontWeight: "600", color: "var(--text-heading)", fontFamily: "var(--font-mono,monospace)" }}>
                        {o?.protocol}
                      </p>
                    </div>
                    <div style={{ padding: "8px 10px", borderRadius: "9px", background: "var(--surface-inset)" }}>
                      <p style={{ margin: "0", fontSize: "9.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                        {V.t?.fleetCovered}
                      </p>
                      <p style={{ margin: "3px 0 0", fontSize: "11.5px", fontWeight: "600", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" }}>
                        {o?.vehicles}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "9px", paddingTop: "11px", borderTop: "1px solid var(--border-default)" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                      {o?.licenceLine}
                    </span>
                    <button onClick={o?.act} style={css(o?.btnStyle)}>
                      {o?.btnLabel}
                    </button>
                  </div>
                </div>
              </React.Fragment>
            ))}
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

export default withScreenRuntime(OEMIntegrations);
