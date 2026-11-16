/**
 * SystemIntegrations — GENERATED from project/SystemIntegrations.dc.html by tools/dc2tsx.mjs.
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

class SystemIntegrations extends DCLogic<Props, any> {

  state={dark:null,lang:null,D:null,filter:"all",toast:null};
  componentDidMount(){ import("@/dc/gms").then(m=>this.setState({D:m})); }
  componentWillUnmount(){ clearTimeout(this._tt); }
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar", D=this.state.D, AR=(D&&D.AR)||{}, t=s=>rtl?(AR[s]||s):s;
    const toast=this.state.toast;
    const fire=(title,desc,err)=>{clearTimeout(this._tt);this.setState({toast:{title,desc,err:!!err}});this._tt=setTimeout(()=>this.setState({toast:null}),3200);};
    const ALL=(D&&D.SYS_INTEGRATIONS)||[];
    const f=this.state.filter;
    const ST={connected:[t("Connected"),"var(--salis-blue)","rgba(10,94,215,.12)"],pending:[t("Setup pending"),"#F97316","rgba(249,115,22,.13)"],available:[t("Available"),"var(--text-muted)","rgba(100,116,139,.13)"]};
    const CATS=["all",...[...new Set(ALL.map(i=>i.cat))]];
    const tabs=CATS.map(k=>({label:t(k==="all"?"All":k),pick:()=>this.setState({filter:k}),
      style:"flex-shrink:0;height:32px;padding:0 13px;border-radius:9999px;cursor:pointer;font-size:12px;font-weight:600;font-family:var(--font-action);transition:all .15s ease;"+(f===k?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)")}));
    const list=ALL.filter(i=>f==="all"||i.cat===f);
    const items=list.map(i=>{
      const s=ST[i.status]||ST.available, isC=i.status==="connected";
      return {name:rtl?i.ar:i.name, cat:t(i.cat), detail:rtl?i.ar_detail:i.detail, icon:i.icon,
        statusLabel:s[0],
        pill:"padding:2px 8px;border-radius:9999px;font-size:10.5px;font-weight:600;font-family:var(--font-action);background:"+s[2]+";color:"+s[1],
        dot:"width:8px;height:8px;border-radius:50%;flex-shrink:0;margin-top:5px;background:"+s[1],
        catPill:"display:inline-block;margin-top:3px;padding:1px 7px;border-radius:9999px;background:rgba(11,179,255,.12);color:#0BB3FF;font-size:10px;font-weight:600;font-family:var(--font-action)",
        icStyle:"width:34px;height:34px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:rgba(10,94,215,.1);color:var(--salis-blue)",
        btnLabel:isC?t("Manage"):t("Connect"),
        btnStyle:"height:28px;padding:0 12px;border-radius:8px;cursor:pointer;font-size:11.5px;font-weight:600;font-family:var(--font-action);"+(isC?"border:1px solid var(--border-default);background:var(--surface-card);color:var(--text-body)":"border:none;background:var(--salis-gradient);color:#fff"),
        act:()=>fire(isC?t("Opening settings"):t("Connection started"),rtl?i.ar:i.name)};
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
      t:{title:t("System Integrations"),sub:t("Government, insurance, payments, telematics and ERP")},
      tabs,items,
      stats:[st(ALL.length,t("Integrations"),"Network","#0A5ED7"),
             st(ALL.filter(i=>i.status==="connected").length,t("Connected"),"CheckCircle2","#0A5ED7"),
             st(ALL.filter(i=>i.status==="pending").length,t("Setup pending"),"Clock","#F97316"),
             st([...new Set(ALL.map(i=>i.cat))].length,t("Categories"),"Layers","#0BB3FF")]
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="System Integrations" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "12px 20px", display: "flex", alignItems: "center", gap: "11px", position: "sticky", top: "0", zIndex: "20", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ width: "30px", height: "30px", borderRadius: "9px", background: "var(--salis-gradient)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name="Network" size="15" style={{ color: "#fff" }} />
          </div>
          <div style={{ minWidth: "0", flex: "1" }}>
            <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
              {V.t?.title}
            </p>
            <p style={{ margin: "0", fontSize: "11.5px", color: "var(--text-muted)" }}>
              {V.t?.sub}
            </p>
          </div>
          <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ height: "32px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-action)", fontSize: "11.5px", flexShrink: "0" }}>
            <Icon name="Globe" size="13" />
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="15" />
          </button>
        </header>
        <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "18px 20px 40px", display: "flex", flexDirection: "column", gap: "15px", animation: "fadeUp .3s ease" }}>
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
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(290px,1fr))", gap: "12px" }}>
            {list(V.items).map((i: any, $index: number) => (
              <React.Fragment key={$index}>
                <div className={"icard"} style={{ padding: "15px 16px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "11px", transition: "all .18s ease" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "11px" }}>
                    <span style={css(i?.icStyle)}>
                      <Icon name={i?.icon} size="17" />
                    </span>
                    <div style={{ flex: "1", minWidth: "0" }}>
                      <p style={{ margin: "0", fontSize: "13.5px", fontWeight: "700", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {i?.name}
                      </p>
                      <span style={css(i?.catPill)}>
                        {i?.cat}
                      </span>
                    </div>
                    <span style={css(i?.dot)} />
                  </div>
                  <p style={{ margin: "0", fontSize: "12px", lineHeight: "1.5", color: "var(--text-muted)", textWrap: "pretty" }}>
                    {i?.detail}
                  </p>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "9px", paddingTop: "10px", borderTop: "1px solid var(--border-default)" }}>
                    <span style={css(i?.pill)}>
                      {i?.statusLabel}
                    </span>
                    <button onClick={i?.act} style={css(i?.btnStyle)}>
                      {i?.btnLabel}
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

export default withScreenRuntime(SystemIntegrations);
