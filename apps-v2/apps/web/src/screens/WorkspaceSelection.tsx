/**
 * WorkspaceSelection — GENERATED from project/WorkspaceSelection.dc.html by tools/dc2tsx.mjs.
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

class WorkspaceSelection extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "ar"
  };

  state={dark:null,lang:null,AR:{},picked:"Al-Amri Auto Center"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const rtl=lang==="ar";
    const data=[
      ["Al-Amri Auto Center","48 "+t("Vehicles"),"12 "+t("Active Jobs"),"8"],
      ["Riyadh North Branch","31 "+t("Vehicles"),"7 "+t("Active Jobs"),"5"],
      ["Jeddah Service Center","22 "+t("Vehicles"),"4 "+t("Active Jobs"),"4"]
    ];
    const workspaces=data.map(([n,vehicles,jobs,team])=>{const on=this.state.picked===n;
      return {label:n,initial:n[0],vehicles,jobs,team,picked:on,notPicked:!on,select:()=>this.setState({picked:n}),
        style:"width:100%;display:flex;align-items:center;gap:12px;padding:14px;border-radius:12px;cursor:pointer;font-family:var(--font-action);transition:all .2s ease;box-sizing:border-box;"+(on?"border:1.5px solid var(--salis-blue);background:rgba(10,94,215,.06);color:var(--salis-blue);box-shadow:0 4px 16px rgba(10,94,215,.1)":"border:1px solid var(--border-default);background:var(--surface-card);color:var(--text-body)")};
    });
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",workspaces,t:{title:t("Workspace Selection"),desc:t("Select a workspace to continue"),continue:t("Continue")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Workspace-Selection" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", left: "0", width: "700px", height: "700px", borderRadius: "50%", background: "radial-gradient(circle,rgba(11,179,255,.1),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", gap: "24px", maxWidth: "460px", width: "100%", padding: "16px", animation: "fadeUp .3s ease" }}>
          <div style={{ textAlign: "center" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "90px", height: "auto" }} />
            <h1 style={{ margin: "12px 0 0", fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "6px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.t?.desc}
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {list(V.workspaces).map((w: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={w?.select} style={css(w?.style)}>
                  {" "}
                  <span style={{ width: "42px", height: "42px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "15px", fontWeight: "800", flexShrink: "0", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                    {w?.initial}
                  </span>
                  {" "}
                  <div style={{ flex: "1", textAlign: "start", minWidth: "0" }}>
                    <span style={{ fontSize: "14px", fontWeight: "600" }}>
                      {w?.label}
                    </span>
                    <div style={{ display: "flex", gap: "12px", marginTop: "4px" }}>
                      <span style={{ display: "flex", alignItems: "center", gap: "3px", fontSize: "11px", opacity: ".7" }}>
                        <Icon name="Car" size="11" />
                        {w?.vehicles}
                      </span>
                      <span style={{ display: "flex", alignItems: "center", gap: "3px", fontSize: "11px", opacity: ".7" }}>
                        <Icon name="Wrench" size="11" />
                        {w?.jobs}
                      </span>
                      <span style={{ display: "flex", alignItems: "center", gap: "3px", fontSize: "11px", opacity: ".7" }}>
                        <Icon name="Users" size="11" />
                        {w?.team}
                      </span>
                    </div>
                  </div>
                  {" "}
                  {w?.picked ? (
                    <>
                      <span style={{ width: "22px", height: "22px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(10,94,215,.3)" }}>
                        <Icon name="Check" size="12" strokeWidth={"3"} />
                      </span>
                    </>
                  ) : null}
                  {" "}
                  {w?.notPicked ? (
                    <>
                      <span style={{ width: "22px", height: "22px", borderRadius: "50%", border: "2px solid var(--border-strong)", flexShrink: "0" }} />
                    </>
                  ) : null}
                  {" "}
                </button>
              </React.Fragment>
            ))}
          </div>
          <a href={"/dashboard"} style={{ width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "48px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
            {V.t?.continue}
          </a>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkspaceSelection);
