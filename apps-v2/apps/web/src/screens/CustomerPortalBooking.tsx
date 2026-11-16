/**
 * CustomerPortalBooking — GENERATED from project/CustomerPortal.Booking.dc.html by tools/dc2tsx.mjs.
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

class CustomerPortalBooking extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},pickedVeh:"Toyota Camry 2022",pickedSvc:"Maintenance",pickedDate:2,pickedTime:"9:00 AM"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const stepData=[["Car",1,true],["Wrench",2,true],["Calendar",3,false],["Check",4,false]];
    const stepLabels=[t("Vehicle"),t("Service"),t("Time"),t("Confirm")];
    const bookingSteps=stepData.map(([_,num,done],i)=>({num:String(num),label:stepLabels[i],hasLine:i<3,
      dotStyle:"width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;"+(i===2?"background:var(--salis-gradient);color:#fff":done?"background:var(--salis-blue);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:var(--text-muted)"),
      labelColor:i===2?"color:var(--salis-blue)":done?"color:var(--text-heading)":"color:var(--text-muted)",lineColor:done?"background:var(--salis-blue)":"background:var(--border-default)"}));
    const vehs=[["Toyota Camry 2022","RUH 4821"],["Lexus ES 350 2020","RUH 7743"]];
    const vehicles=vehs.map(([make,plate])=>{const on=this.state.pickedVeh===make;return{make,plate,picked:on,select:()=>this.setState({pickedVeh:make}),
      style:"width:100%;display:flex;align-items:center;gap:10px;padding:10px;border-radius:10px;cursor:pointer;border:none;font-family:var(--font-action);"+(on?"background:rgba(10,94,215,.06);color:var(--salis-blue)":"background:var(--surface-inset);color:var(--text-body)")};});
    const svcList=[["Wrench","Maintenance"],["Cog","Repair"],["SearchCheck","Inspection"],["CircleDot","Tire Service"],["Droplets","Oil Change"]];
    const services=svcList.map(([icon,label])=>{const on=this.state.pickedSvc===label;return{icon,label:t(label),select:()=>this.setState({pickedSvc:label}),
      style:"display:flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:600;border:none;"+(on?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);color:var(--text-body)")};});
    const dayNames=rtl?["أحد","اثنين","ثلاثاء","أربعاء","خميس"]:["Sun","Mon","Tue","Wed","Thu"];
    const datePills=Array.from({length:5},(_,i)=>({day:dayNames[i],num:String(20+i),select:()=>this.setState({pickedDate:i}),
      style:"display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 12px;border-radius:10px;cursor:pointer;border:none;min-width:48px;flex-shrink:0;"+(this.state.pickedDate===i?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);color:var(--text-body)")}));
    const times=["8:00 AM","9:00 AM","10:00 AM","11:00 AM","1:00 PM","2:00 PM","3:00 PM","4:00 PM","5:00 PM"];
    const bookedTimes=new Set(["11:00 AM","2:00 PM"]);
    const timeSlots=times.map(time=>{const on=this.state.pickedTime===time;const booked=bookedTimes.has(time);
      return{time,select:booked?()=>{}:()=>this.setState({pickedTime:time}),
        style:"height:38px;border-radius:8px;cursor:"+(booked?"default":"pointer")+";font-family:var(--font-mono);font-size:12px;font-weight:600;border:none;"+(booked?"background:var(--surface-inset);color:var(--text-faint);opacity:.5":on?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);color:var(--text-body)")};});
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      bookingSteps,vehicles,services,datePills,timeSlots,
      t:{bookAppointment:t("Book Appointment"),selectVehicle:t("Select Vehicle"),selectService:t("Select Service"),dateTime:t("Date & Time"),
        notes:t("Notes"),notesPlaceholder:rtl?"ملاحظات إضافية...":"Any additional notes...",confirmBooking:t("Confirm Booking")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Customer-Booking" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/customer-portal"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
            {V.t?.bookAppointment}
          </h1>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "16px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0" }}>
            {list(V.bookingSteps).map((bs: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "0", flex: "1" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", flexShrink: "0" }}>
                    <span style={css(bs?.dotStyle)}>
                      {bs?.num}
                    </span>
                    <span style={css(`font-size:9px;font-weight:600;${bs?.labelColor ?? ""}`)}>
                      {bs?.label}
                    </span>
                  </div>
                  {bs?.hasLine ? (
                    <>
                      <div style={css(`flex:1;height:2px;margin:0 6px;margin-bottom:14px;${bs?.lineColor ?? ""}`)} />
                    </>
                  ) : null}
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Car" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.selectVehicle}
              </h3>
            </div>
            {list(V.vehicles).map((v: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={v?.select} style={css(v?.style)}>
                  {" "}
                  <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                    <Icon name="Car" size="14" />
                  </span>
                  {" "}
                  <div style={{ flex: "1", textAlign: "start" }}>
                    <p style={{ margin: "0", fontSize: "13px", fontWeight: "600" }}>
                      {v?.make}
                    </p>
                    <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "10px", opacity: ".7" }}>
                      {v?.plate}
                    </p>
                  </div>
                  {" "}
                  {v?.picked ? (
                    <>
                      <Icon name="CheckCircle" size="16" style={{ color: "var(--salis-blue)" }} />
                    </>
                  ) : null}
                  {" "}
                </button>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Wrench" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.selectService}
              </h3>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {list(V.services).map((svc: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button onClick={svc?.select} style={css(svc?.style)}>
                    <Icon name={svc?.icon} size="14" />
                    <span>
                      {svc?.label}
                    </span>
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Calendar" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.dateTime}
              </h3>
            </div>
            <div style={{ display: "flex", gap: "6px", overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
              {list(V.datePills).map((dp: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button onClick={dp?.select} style={css(dp?.style)}>
                    <span style={{ fontSize: "10px", opacity: ".7" }}>
                      {dp?.day}
                    </span>
                    <span style={{ fontSize: "16px", fontWeight: "700" }}>
                      {dp?.num}
                    </span>
                  </button>
                </React.Fragment>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "6px" }}>
              {list(V.timeSlots).map((ts: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button onClick={ts?.select} dir="ltr" style={css(ts?.style)}>
                    {ts?.time}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
              {V.t?.notes}
            </label>
            <textarea rows="2" placeholder={V.t?.notesPlaceholder} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ width: "100%", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "10px 12px", fontFamily: "var(--font-ui)", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", resize: "none" }} />
          </div>
          <button style={{ width: "100%", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", flexShrink: "0" }}>
            <Icon name="CalendarCheck" size="18" />
            {V.t?.confirmBooking}
          </button>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CustomerPortalBooking);
