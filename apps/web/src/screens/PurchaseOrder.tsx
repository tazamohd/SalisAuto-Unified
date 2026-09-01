/**
 * PurchaseOrder — GENERATED from project/PurchaseOrder.dc.html by tools/dc2tsx.mjs.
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

class PurchaseOrder extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;"+(active?"background:var(--salis-gradient);color:#fff":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Inventory"))};});
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-family:var(--font-mono);font-size:11px;font-weight:600;background:"+bg+";color:"+fg;
    const lowStockItems=[
      {name:t("Brake Pads (Front)"),sku:"BP-FR-220",stock:"18",reorder:"25"},
      {name:t("Spark Plug Set"),sku:"SP-SET-04",stock:"12",reorder:"20"},
      {name:t("Power Steering")+" Fluid",sku:"PS-FL-009",stock:"8",reorder:"15"}
    ];
    const orderRows=[
      {name:t("Brake Pads (Front)"),sku:"BP-FR-220",stock:"18",stockStyle:pill("rgba(249,115,22,.12)","#F97316"),orderQty:"50",unitCost:"SAR 28",total:"SAR 1,400"},
      {name:t("Spark Plug Set"),sku:"SP-SET-04",stock:"12",stockStyle:pill("rgba(249,115,22,.12)","#F97316"),orderQty:"40",unitCost:"SAR 32",total:"SAR 1,280"},
      {name:t("Air Filter (Universal)"),sku:"AF-UN-002",stock:"96",stockStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),orderQty:"30",unitCost:"SAR 18",total:"SAR 540"},
      {name:t("Oil Filter (Toyota)"),sku:"OF-TY-118",stock:"142",stockStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),orderQty:"60",unitCost:"SAR 12",total:"SAR 720"},
      {name:t("Power Steering")+" Fluid",sku:"PS-FL-009",stock:"8",stockStyle:pill("rgba(249,115,22,.12)","#F97316"),orderQty:"30",unitCost:"SAR 29.67",total:"SAR 890"}
    ];
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,lowStockItems,orderRows,supplierName:rtl?"شركة قطع الغيار المتحدة":"United Auto Parts Co.",contactPerson:rtl?"فهد القحطاني":"Fahad Al-Qahtani",
      reorderAlert:"3 "+t("items below reorder level"),
      t:{admin:t("ADMIN"),logout:t("Logout"),backToInventory:t("Back to Job Cards"),createPO:t("Create Purchase Order"),
        supplier:t("Supplier"),supplierName:t("Supplier Name"),contactPerson:t("Contact Person"),orderDate:t("Order Date"),expectedDelivery:t("Expected Delivery"),
        stockAlert:t("Stock Alert"),orderItems:t("Order Items"),addItem:t("Add Item"),
        partName:t("Part Name"),currentStock:rtl?"المخزون الحالي":"Current",orderQty:rtl?"الكمية المطلوبة":"Order Qty",unitCost:rtl?"سعر الوحدة":"Unit Cost",total:t("Total"),
        subtotal:t("Subtotal"),vat:t("VAT (15%)"),saveDraft:t("Save Draft"),placeOrder:t("Place Order")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Purchase-Order" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div>
                <a href={"/inventory"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.backToInventory}
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="ShoppingCart" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.createPO}
                    </h1>
                    <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      <span dir="ltr">
                        PO-2026-0087
                      </span>
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 14px", borderRadius: "8px", background: "rgba(249,115,22,.08)", border: "1px solid rgba(249,115,22,.2)" }}>
                  <Icon name="AlertTriangle" size="14" style={{ color: "#F97316" }} />
                  <span style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600", color: "#F97316" }}>
                    {V.reorderAlert}
                  </span>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="Building2" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.supplier}
                    </h3>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                        {V.t?.supplierName}
                      </label>
                      <input value={V.supplierName ?? ""} readOnly className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                        {V.t?.contactPerson}
                      </label>
                      <input value={V.contactPerson ?? ""} readOnly className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                        {V.t?.orderDate}
                      </label>
                      <div style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", display: "flex", alignItems: "center", fontSize: "13px", color: "var(--text-body)" }}>
                        Jul 22, 2026
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
                        {V.t?.expectedDelivery}
                      </label>
                      <div style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", display: "flex", alignItems: "center", fontSize: "13px", color: "var(--text-body)" }}>
                        Jul 29, 2026
                      </div>
                    </div>
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="AlertTriangle" size="16" style={{ color: "#F97316" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.stockAlert}
                    </h3>
                  </div>
                  {list(V.lowStockItems).map((ls: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                            {ls?.name}
                          </p>
                          <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {ls?.sku}
                          </p>
                        </div>
                        <div style={{ textAlign: "end" }}>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "#F97316" }}>
                            {ls?.stock}
                          </span>
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                            {" / "}
                            {ls?.reorder}
                          </span>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
                <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="Package" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.orderItems}
                    </h3>
                  </div>
                  <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ height: "30px", padding: "0 12px", borderRadius: "6px", border: "1px solid var(--salis-blue)", background: "none", color: "var(--salis-blue)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                    <Icon name="Plus" size="12" />
                    {V.t?.addItem}
                  </button>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ padding: "10px 20px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.partName}
                      </th>
                      <th style={{ padding: "10px 12px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        SKU
                      </th>
                      <th style={{ padding: "10px 12px", textAlign: "center", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.currentStock}
                      </th>
                      <th style={{ padding: "10px 12px", textAlign: "center", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.orderQty}
                      </th>
                      <th style={{ padding: "10px 12px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.unitCost}
                      </th>
                      <th style={{ padding: "10px 20px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".03em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.total}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list(V.orderRows).map((r: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.02)"))} style={{ borderBottom: "1px solid var(--border-default)" }}>
                          <td style={{ padding: "12px 20px", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                            {r?.name}
                          </td>
                          <td dir="ltr" style={{ padding: "12px 12px", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-muted)" }}>
                            {r?.sku}
                          </td>
                          <td style={{ padding: "12px 12px", textAlign: "center" }}>
                            <span style={css(r?.stockStyle)}>
                              {r?.stock}
                            </span>
                          </td>
                          <td style={{ padding: "12px 12px", textAlign: "center", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--salis-blue)" }}>
                            {r?.orderQty}
                          </td>
                          <td dir="ltr" style={{ padding: "12px 12px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-body)" }}>
                            {r?.unitCost}
                          </td>
                          <td dir="ltr" style={{ padding: "12px 20px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {r?.total}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: "flex", gap: "24px", justifyContent: "flex-end" }}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", width: "320px", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--text-body)" }}>
                    <span>
                      {V.t?.subtotal}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                      SAR 4,830
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--text-body)" }}>
                    <span>
                      {V.t?.vat}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                      SAR 724.50
                    </span>
                  </div>
                  <div style={{ height: "1px", background: "var(--border-default)" }} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "800", color: "var(--text-heading)" }}>
                    <span>
                      {V.t?.total}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                      SAR 5,554.50
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
                    <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ flex: "1", height: "44px", border: "1.5px solid var(--border-strong)", borderRadius: "8px", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                      <Icon name="Save" size="14" />
                      {V.t?.saveDraft}
                    </button>
                    <button style={{ flex: "1", height: "44px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                      <Icon name="Send" size="14" />
                      {V.t?.placeOrder}
                    </button>
                  </div>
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

export default withScreenRuntime(PurchaseOrder);
