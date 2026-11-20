/**
 * OrganizationSelection — GENERATED from project/OrganizationSelection.dc.html by tools/dc2tsx.mjs.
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

class OrganizationSelection extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},picked:"SALIS AUTO Holding",query:""};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const q=this.state.query.trim().toLowerCase();
    const all=[["SALIS AUTO Holding",24],["Al-Amri Auto Group",11],["Najd Motors Est.",6]];
    const orgs=all.filter(([n])=>!q||n.toLowerCase().includes(q)).map(([n,members])=>{const on=this.state.picked===n;
      return {label:n,members,picked:on,select:()=>this.setState({picked:n}),
        style:"width:100%;display:flex;align-items:center;gap:10px;height:60px;padding:0 14px;border-radius:10px;cursor:pointer;font-family:var(--font-action);font-size:14px;font-weight:500;box-sizing:border-box;"+(on?"border:1.5px solid var(--salis-blue);background:rgba(10,94,215,.06);color:var(--salis-blue)":"border:1px solid var(--border-default);background:var(--surface-card);color:var(--text-body)")};
    });
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",orgs,query:this.state.query,setQuery:e=>this.setState({query:e.target.value}),
      t:{title:t("Organization Selection"),desc:t("Select your organization"),continue:t("Continue"),searchPlaceholder:t("Search customers, vehicles, parts...").split(",")[0],members:lang==="ar"?"عضو":"members",createNew:lang==="ar"?"إنشاء مؤسسة جديدة":"Create New Organization"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Organization-Selection" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", bottom: "0", left: "0", width: "700px", height: "700px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", gap: "20px", maxWidth: "440px", width: "100%", padding: "16px", animation: "fadeUp .3s ease" }}>
          <div style={{ textAlign: "center" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "100px", height: "auto" }} />
            <h1 style={{ margin: "12px 0 0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "6px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.t?.desc}
            </p>
          </div>
          <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <Icon name="Search" size="15" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)" }} />
            <input value={V.query ?? ""} onChange={V.setQuery} placeholder={V.t?.searchPlaceholder} style={{ width: "100%", height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", paddingInlineStart: "34px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {list(V.orgs).map((o: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={o?.select} style={css(o?.style)}>
                  {" "}
                  <span style={{ width: "36px", height: "36px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", flexShrink: "0" }}>
                    <Icon name="Building2" size="16" />
                  </span>
                  {" "}
                  <span style={{ flex: "1", textAlign: "start", display: "flex", flexDirection: "column" }}>
                    <span>
                      {o?.label}
                    </span>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: "400" }}>
                      {o?.members}
                      {" "}
                      {V.t?.members}
                    </span>
                  </span>
                  {" "}
                  {o?.picked ? (
                    <>
                      <Icon name="Check" size="16" />
                    </>
                  ) : null}
                  {" "}
                </button>
              </React.Fragment>
            ))}
            <button style={{ width: "100%", display: "flex", alignItems: "center", gap: "10px", height: "52px", padding: "0 14px", borderRadius: "10px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", boxSizing: "border-box", border: "1.5px dashed var(--border-strong)", background: "none", color: "var(--text-muted)" }}>
              <span style={{ width: "36px", height: "36px", borderRadius: "10px", background: "var(--surface-inset)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                <Icon name="Plus" size="16" />
              </span>
              <span>
                {V.t?.createNew}
              </span>
            </button>
          </div>
          <a href={"/workspace-selection"} style={{ width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "48px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", boxSizing: "border-box" }}>
            {V.t?.continue}
          </a>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(OrganizationSelection);
