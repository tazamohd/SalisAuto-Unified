/**
 * CreatePIN — GENERATED from project/CreatePIN.dc.html by tools/dc2tsx.mjs.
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

class CreatePIN extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},pin:""};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const pin=this.state.pin;
    const dots=Array.from({length:4},(_,i)=>({style:"width:16px;height:16px;border-radius:50%;background:"+(i<pin.length?"var(--salis-gradient)":"var(--surface-inset)")+";border:1px solid var(--border-default)"}));
    const keys=["1","2","3","4","5","6","7","8","9","","0","⌫"].map(k=>({label:k,press:()=>{
      if(k==="⌫")this.setState({pin:pin.slice(0,-1)});
      else if(k&&pin.length<4){const np=pin+k;this.setState({pin:np});if(np.length===4)setTimeout(()=>this.navigate("/biometric-setup"),300);}
    }}));
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",dots,keys,t:{title:t("Create PIN")||"Create PIN"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Create-PIN" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "20px", maxWidth: "340px", padding: "16px", animation: "fadeUp .3s ease" }}>
          <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)" }}>
            {V.t?.title}
          </h2>
          <div dir="ltr" style={{ display: "flex", gap: "12px" }}>
            {list(V.dots).map((d: any, $index: number) => (
              <React.Fragment key={$index}>
                <span style={css(d?.style)} />
              </React.Fragment>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,64px)", gap: "12px" }}>
            {list(V.keys).map((k: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={k?.press} style={{ width: "64px", height: "64px", borderRadius: "50%", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-display)", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {k?.label}
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CreatePIN);
