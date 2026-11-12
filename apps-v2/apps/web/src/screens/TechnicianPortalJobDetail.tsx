/**
 * TechnicianPortalJobDetail — GENERATED from project/TechnicianPortal.JobDetail.dc.html by tools/dc2tsx.mjs.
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

class TechnicianPortalJobDetail extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},secs:4680,checked:{"Diagnostics scan":true,"Drain old oil":true,"Replace oil filter":false,"Refill engine oil":false,"Replace brake pads":false}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));this._iv=setInterval(()=>this.setState(s=>({secs:s.secs+1})),1000);}
  componentWillUnmount(){clearInterval(this._iv);}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const h=Math.floor(this.state.secs/3600),m=Math.floor((this.state.secs%3600)/60),s=this.state.secs%60;
    const C=this.state.checked;const keys=Object.keys(C);
    const doneCount=keys.filter(k=>C[k]).length;
    const tasks=keys.map(k=>{const done=C[k];return{label:t(k),done,est:done?"":"~20m",
      toggle:()=>this.setState(ss=>({checked:{...ss.checked,[k]:!done}})),
      cbStyle:"width:18px;height:18px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;border:none;"+(done?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
      textStyle:done?"color:var(--text-muted);text-decoration:line-through":"color:var(--text-body)"};});
    const pct=Math.round(doneCount/keys.length*100);
    const partsUsed=[{name:t("Oil Filter (Toyota)"),sku:"OF-TY-118",qty:"1"},{name:t("Brake Pads (Front)"),sku:"BP-FR-220",qty:"1"},{name:"5W-30 Engine Oil 4L",sku:"OL-5W30-4",qty:"1"}];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      elapsedTime:String(h)+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0"),
      tasks,partsUsed,taskProgress:doneCount+"/"+keys.length,
      progressBar:"height:100%;border-radius:2px;background:var(--salis-gradient);width:"+pct+"%;transition:width .3s ease",
      t:{jobDetail:rtl?"تفاصيل المهمة":"Job Detail",inProgress:t("In Progress"),timeTracking:rtl?"تتبع الوقت":"Time Tracking",
        elapsed:rtl?"الوقت المنقضي":"Elapsed",started:rtl?"البدء":"Started",estimated:rtl?"المتوقع":"Est.",
        pause:rtl?"إيقاف":"Pause",complete:t("Complete"),tasks:rtl?"المهام":"Tasks",
        partsUsed:rtl?"القطع المستخدمة":"Parts Used",photos:rtl?"الصور":"Photos",add:t("Add")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Technician-JobDetail" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/technician-portal"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.jobDetail}
            </h1>
            <p dir="ltr" style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              JC-A3F8B2C1
            </p>
          </div>
          <span style={{ padding: "3px 10px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontSize: "10px", fontWeight: "600" }}>
            {V.t?.inProgress}
          </span>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ width: "42px", height: "42px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "15px", fontWeight: "700", flexShrink: "0" }}>
              A
            </span>
            <div style={{ flex: "1" }}>
              <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                Ahmed Al-Rashid
              </p>
              <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                Toyota Camry 2022 · RUH 4821
              </p>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1.5px solid var(--salis-blue)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Clock" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.timeTracking}
              </h3>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div style={{ flex: "1", textAlign: "center" }}>
                <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "28px", fontWeight: "900", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                  {V.elapsedTime}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.elapsed}
                </p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", gap: "16px" }}>
                  <span style={{ color: "var(--text-muted)" }}>
                    {V.t?.started}
                  </span>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", color: "var(--text-body)" }}>
                    10:00 AM
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", gap: "16px" }}>
                  <span style={{ color: "var(--text-muted)" }}>
                    {V.t?.estimated}
                  </span>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", color: "var(--text-body)" }}>
                    2.5h
                  </span>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button style={{ flex: "1", height: "40px", border: "1.5px solid var(--salis-orange)", borderRadius: "8px", background: "none", color: "var(--salis-orange)", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
                <Icon name="Pause" size="14" />
                {V.t?.pause}
              </button>
              <button style={{ flex: "1", height: "40px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "12px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                <Icon name="CheckCircle" size="14" />
                {V.t?.complete}
              </button>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Icon name="ClipboardCheck" size="14" style={{ color: "var(--salis-blue)" }} />
                <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.tasks}
                </h3>
              </div>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                {V.taskProgress}
              </span>
            </div>
            <div style={{ height: "4px", borderRadius: "2px", background: "var(--surface-inset)" }}>
              <div style={css(V.progressBar)} />
            </div>
            {list(V.tasks).map((task: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <button onClick={task?.toggle} style={css(task?.cbStyle)}>
                    {task?.done ? (
                      <>
                        <Icon name="Check" size="10" strokeWidth={"3"} />
                      </>
                    ) : null}
                  </button>
                  <span style={css(`flex:1;font-size:12px;${task?.textStyle ?? ""}`)}>
                    {task?.label}
                  </span>
                  <span dir="ltr" style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                    {task?.est}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Icon name="Package" size="14" style={{ color: "var(--salis-blue)" }} />
                <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.partsUsed}
                </h3>
              </div>
              <button style={{ height: "26px", padding: "0 10px", borderRadius: "6px", border: "1px solid var(--salis-blue)", background: "none", color: "var(--salis-blue)", fontFamily: "var(--font-action)", fontSize: "10px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "3px" }}>
                <Icon name="Plus" size="10" />
                {V.t?.add}
              </button>
            </div>
            {list(V.partsUsed).map((pu: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <span style={{ flex: "1", fontSize: "12px", color: "var(--text-body)" }}>
                    {pu?.name}
                  </span>
                  <span dir="ltr" style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                    {pu?.sku}
                  </span>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {"×"}
                    {pu?.qty}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Camera" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.photos}
              </h3>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <div style={{ width: "72px", height: "72px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="Image" size="20" style={{ color: "var(--text-muted)" }} />
              </div>
              <div style={{ width: "72px", height: "72px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="Image" size="20" style={{ color: "var(--text-muted)" }} />
              </div>
              <div style={{ width: "72px", height: "72px", borderRadius: "10px", border: "1.5px dashed var(--border-strong)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "2px", color: "var(--text-muted)", cursor: "pointer" }}>
                <Icon name="Plus" size="16" />
                <span style={{ fontSize: "9px" }}>
                  {V.t?.add}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(TechnicianPortalJobDetail);
