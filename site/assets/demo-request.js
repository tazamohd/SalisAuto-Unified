/* Salisco: demo request form. Opens an email with the details filled in.
   Set LEAD_API_BASE to post to an API instead. */
(function demoRequestForm() {
  const form = document.getElementById("demoForm");
  if (!form) return;

  const LEAD_API_BASE = "";
  const FALLBACK_EMAIL = "info@saleisco.com";

  const note = document.getElementById("demoFormNote");
  const submitBtn = form.querySelector('button[type="submit"]');
  const submitLabel = submitBtn?.querySelector(".btn-label");
  const isAr = document.documentElement.lang === "ar";

  const T = isAr ? {
    name: "أدخل اسمك.", nameLen: "احرص ألا يتجاوز 160 حرفًا.",
    emailOrPhone: "يرجى إدخال بريد إلكتروني أو رقم هاتف للرد عليك.",
    email: "أدخل بريدًا إلكترونيًا صحيحًا.", phone: "أدخل رقم هاتف صحيحًا.",
    company: "أدخل اسم الشركة أو الورشة.", type: "اختر نوع النشاط.",
    consent: "يرجى تأكيد رغبتك في أن نتواصل معك.",
    fixFields: "يرجى تصحيح الحقول المظلَّلة.", sending: "جارٍ الإرسال…",
    sentApi: "شكرًا — سيتواصل معك فريقنا قريبًا.",
    apiError: "تعذّر الوصول إلى خادمنا الآن — يرجى استخدام رابط البريد أدناه بدلًا من ذلك.",
    mailto: "جارٍ فتح تطبيق البريد لإرسال هذا إلى فريقنا…",
  } : {
    name: "Enter your name.", nameLen: "Keep it under 160 characters.",
    emailOrPhone: "Provide an email or a phone number so we can reply.",
    email: "Enter a valid email address.", phone: "Enter a valid phone number.",
    company: "Enter a company or workshop name.", type: "Select a business type.",
    consent: "Please confirm you'd like us to contact you.",
    fixFields: "Please fix the highlighted fields.", sending: "Sending…",
    sentApi: "Thanks — our team will be in touch shortly.",
    apiError: "We couldn't reach our server just now — please use the email link below instead.",
    mailto: "Opening your email app to send this to our team…",
  };

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const PHONE_RE = /^[+0-9][0-9\s-]{6,20}$/;

  function fieldError(id, msg) {
    const el = document.getElementById(id + "-err");
    const input = document.getElementById(id);
    if (el) el.textContent = msg || "";
    if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
  }

  function validate(data) {
    let ok = true;
    if (!data.name) { fieldError("df-name", T.name); ok = false; } else fieldError("df-name");
    if (data.name.length > 160) { fieldError("df-name", T.nameLen); ok = false; }

    const hasEmail = !!data.email, hasPhone = !!data.phone;
    if (!hasEmail && !hasPhone) {
      fieldError("df-email", T.emailOrPhone);
      ok = false;
    } else {
      fieldError("df-email", hasEmail && !EMAIL_RE.test(data.email) ? T.email : "");
      if (hasEmail && !EMAIL_RE.test(data.email)) ok = false;
      fieldError("df-phone", hasPhone && !PHONE_RE.test(data.phone) ? T.phone : "");
      if (hasPhone && !PHONE_RE.test(data.phone)) ok = false;
    }
    if (!data.company) { fieldError("df-company", T.company); ok = false; } else fieldError("df-company");
    if (!data.businessType) { fieldError("df-type", T.type); ok = false; } else fieldError("df-type");
    if (!data.consent) { fieldError("df-consent", T.consent); ok = false; } else fieldError("df-consent");
    return ok;
  }

  function setBusy(busy) {
    if (submitBtn) submitBtn.disabled = busy;
    if (submitLabel) submitLabel.dataset.orig = submitLabel.dataset.orig || submitLabel.textContent;
    if (note) note.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function track(event, detail) {
    // No sensitive field values are ever passed here — see README-analytics.md.
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event }, detail || {}));
  }

  let started = false;
  form.addEventListener("input", () => { if (!started) { started = true; track("demo_form_start"); } }, { once: false });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const data = {
      name: (fd.get("name") || "").toString().trim(),
      email: (fd.get("email") || "").toString().trim(),
      phone: (fd.get("phone") || "").toString().trim(),
      company: (fd.get("company") || "").toString().trim(),
      businessType: (fd.get("businessType") || "").toString(),
      teamSize: (fd.get("teamSize") || "").toString(),
      msg: (fd.get("message") || "").toString().trim(),
      consent: fd.get("consent") === "on",
    };

    if (!validate(data)) {
      track("demo_form_error");
      if (note) { note.textContent = T.fixFields; note.className = "form-note err"; }
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    const message = [
      `Business type: ${data.businessType}`,
      data.teamSize ? `Approximate size: ${data.teamSize}` : null,
      data.msg ? `\n${data.msg}` : null,
    ].filter(Boolean).join("\n").slice(0, 2000);

    const payload = {
      name: data.name.slice(0, 160),
      company: data.company.slice(0, 200),
      message,
      source: "saleisco.com demo request",
    };
    if (data.email) payload.email = data.email;
    if (data.phone) payload.phone = data.phone;

    setBusy(true);
    if (note) { note.textContent = T.sending; note.className = "form-note"; }

    if (LEAD_API_BASE) {
      try {
        const res = await fetch(LEAD_API_BASE.replace(/\/$/, "") + "/public/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        setBusy(false);
        if (!res.ok) throw new Error("request failed");
        track("demo_form_submit", { method: "api" });
        note.textContent = T.sentApi;
        note.className = "form-note ok";
        form.reset();
        return;
      } catch (err) {
        setBusy(false);
        track("demo_form_error", { method: "api" });
        note.textContent = T.apiError;
        note.className = "form-note err";
        return;
      }
    }

    // No API configured yet: an honest, working fallback — a pre-filled
    // email draft, not a fake "submitted" confirmation.
    setBusy(false);
    const subject = encodeURIComponent(`Demo request — ${data.company}`);
    const bodyLines = [
      `Name: ${data.name}`, `Company: ${data.company}`, `Business type: ${data.businessType}`,
      data.teamSize ? `Approximate size: ${data.teamSize}` : null,
      data.email ? `Email: ${data.email}` : null, data.phone ? `Phone: ${data.phone}` : null,
      data.msg ? `\nMessage:\n${data.msg}` : null,
    ].filter(Boolean).join("\n");
    window.location.href = `mailto:${FALLBACK_EMAIL}?subject=${subject}&body=${encodeURIComponent(bodyLines)}`;
    track("demo_form_submit", { method: "mailto" });
    note.textContent = T.mailto;
    note.className = "form-note ok";
  });
})();
