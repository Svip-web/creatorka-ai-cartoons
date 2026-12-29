(() => {
  "use strict";

  // Public registration relay and Ukrainian SmartSender route shared with /ua2.
  const crm = "https://mufiksoft.com/shopifyband/amo-panel/forms.php?req=reg-web";
  const smartSender = "https://aipashamik.customer.smartsender.eu/api/i/store";
  const bot = "https://telegram.me/aicreatorjenny_bot?start=ZGw6MzQyODA5";
  const preset = {
    req: "reg-web",
    stage: "97482948",
    product: "Ai-creator",
    type_lead: "Реєстрація",
    title: "Реєстрація на безкоштовний майстер-клас {{tomorrowDate}}_ua",
    tag: "ua;Воронка_UA;аі мультики"
  };

  const dialog = document.getElementById("signup");
  const form = dialog.querySelector("form");
  const phone = document.getElementById("signup-phone");
  const error = document.getElementById("signup-error");
  const submit = form.querySelector("[type=submit]");
  const label = submit.querySelector("span");
  const idleLabel = label.textContent;
  const success = document.getElementById("signup-success");
  const status = success.querySelector("p");
  const telegram = success.querySelector("a");
  let picker, pending = false;

  function preparePhone() {
    if (picker) return;
    picker = window.intlTelInput(phone, {
      initialCountry: "ua",
      countryOrder: ["ua"],
      excludeCountries: ["ru", "by"],
      countryNameLocale: "uk",
      countrySelectorMode: "DROPDOWN",
      separateDialCode: true,
      formatAsYouType: true,
      strictMode: true,
      placeholderNumberPolicy: "AGGRESSIVE",
      uiTranslations: {
        selectedCountryAriaLabel: "Змінити країну, зараз обрано ${countryName} (${dialCode})",
        noCountrySelected: "Оберіть країну",
        countryListAriaLabel: "Список країн",
        searchPlaceholder: "Пошук країни",
        clearSearchAriaLabel: "Очистити пошук",
        closeCountrySelectorAriaLabel: "Закрити список країн",
        searchEmptyState: "Країн не знайдено",
        searchSummaryAria: count => "Знайдено країн " + count
      }
    });
  }

  // Fetch the country picker only when the visitor approaches registration.
  const trigger = document.querySelector("[data-registration]");
  let phoneLibrary;
  function loadPhone() {
    if (phoneLibrary) return phoneLibrary;
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = "assets/phone/css/intlTelInput.min.css";
    const script = document.createElement("script");
    script.src = "assets/phone/js/intlTelInputWithUtils.min.js";
    phoneLibrary = Promise.all([style, script].map(el => new Promise((resolve, reject) => {
      el.onload = resolve;
      el.onerror = reject;
      document.head.appendChild(el);
    }))).catch(() => {
      style.remove();
      script.remove();
      phoneLibrary = null;
      throw new Error("Phone picker unavailable");
    });
    return phoneLibrary;
  }
  for (const type of ["pointerenter", "focus", "pointerdown"]) {
    trigger.addEventListener(type, () => loadPhone().catch(() => {}), {passive:true});
  }
  trigger.addEventListener("click", async () => {
    dialog.showModal();
    if (picker) return;
    submit.disabled = true;
    try {
      await loadPhone();
      if (!dialog.open) return;
      preparePhone();
    } catch {
      showError("Не вдалося завантажити поле телефону. Оновіть сторінку.");
    } finally {
      submit.disabled = false;
    }
  });

  function showError(message) {
    error.textContent = message;
    error.hidden = !message;
    phone.removeAttribute("aria-invalid");
    phone.removeAttribute("aria-describedby");
  }
  phone.addEventListener("input", () => showError(""));
  phone.addEventListener("countrychange", () => showError(""));

  function cookie(name) {
    try {
      const entry = document.cookie.split(/;\s*/).find(part => part.startsWith(name + "="));
      return entry ? decodeURIComponent(entry.slice(name.length + 1)) : "";
    } catch { return ""; }
  }

  function leadData(number) {
    // Keep campaign attribution separate from form fields and routing.
    const page = new URL(location.pathname, location.origin);
    for (const [key, value] of new URLSearchParams(location.search)) {
      if (/^(utm_[a-z0-9_-]+|fbclid|gclid|gbraid|wbraid|ttclid|campaign_id|adset_id|ad_id|ref|exid)$/i.test(key)) {
        page.searchParams.set(key.toLowerCase(), value);
      }
    }
    let externalId = cookie("exid");
    try { externalId ||= localStorage.getItem("exid") || ""; } catch { /* Optional storage. */ }
    return {
      ...Object.fromEntries(page.searchParams),
      system_url: page.href,
      system_fbc: cookie("_fbc"),
      system_fbp: cookie("_fbp"),
      system_exid: externalId || page.searchParams.get("exid") || "",
      phone: number,
      ...preset
    };
  }

  async function post(url, body, headers = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(url, {
        method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
        headers: {"Content-Type": "application/json", ...headers},
        body: JSON.stringify(body), signal: controller.signal
      });
      if (!response.ok) throw new Error("Request failed");
      const result = await response.json();
      if (!result || result.error || result.success === false) throw new Error("Request rejected");
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  async function openBot(lead, receipt) {
    // A failed bot handoff must never cause another Kommo submission.
    form.hidden = true;
    document.getElementById("signup-title").textContent = "Реєстрацію підтверджено";
    success.hidden = false;
    status.textContent = "Відкриваємо Telegram…";
    const url = new URL(bot);
    try {
      const variables = {...lead};
      for (const key of ["dealId", "contactId", "formHistoryId"]) {
        if (receipt[key]) variables[key] = receipt[key];
      }
      const store = await post(smartSender, {range:[], scope:{}, variables}, {"X-Requested-With":"XMLHttpRequest"});
      if (!store.id) throw new Error("No context");
      const start = atob(url.searchParams.get("start")) + "|" + store.id;
      url.searchParams.set("start", btoa(start).replace(/=+$/, ""));
      telegram.href = url.href;
      telegram.hidden = false;
      status.textContent = "Відкрийте Telegram, щоб отримати доступ до уроку.";
      if (dialog.open) location.assign(url.href);
    } catch {
      telegram.href = bot;
      telegram.hidden = false;
      status.textContent = "Заявку отримано. Відкрийте Telegram за кнопкою нижче.";
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (pending || form.hidden || submit.disabled) return;
    showError("");
    let number;
    try {
      preparePhone();
      number = picker.getNumber("E164");
      if (!picker.isValidNumber() || !/^\+[1-9]\d{6,14}$/.test(number) || /^\+(375|7(?![67]))/.test(number)) {
        showError("Перевірте номер телефону та код країни.");
        phone.setAttribute("aria-invalid", "true");
        phone.setAttribute("aria-describedby", error.id);
        phone.focus();
        return;
      }
    } catch {
      showError("Не вдалося перевірити номер. Оновіть сторінку.");
      return;
    }
    if (location.protocol !== "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
      showError("Реєстрація доступна на опублікованому сайті.");
      return;
    }
    pending = true;
    submit.disabled = true;
    phone.readOnly = true;
    form.setAttribute("aria-busy", "true");
    label.textContent = "Надсилаємо заявку…";
    try {
      const lead = leadData(number);
      const receipt = await post(crm, lead);
      if (!receipt.dealId && !receipt.contactId && receipt.success !== true) throw new Error("Missing CRM confirmation");
      if (receipt.formHistoryId) {
        try { localStorage.setItem("ilFormHistoryId", String(receipt.formHistoryId)); } catch { /* Optional storage. */ }
      }
      await openBot(lead, receipt);
    } catch {
      showError("Не вдалося підтвердити реєстрацію. Спробуйте ще раз.");
    } finally {
      pending = false;
      submit.disabled = false;
      phone.readOnly = false;
      form.removeAttribute("aria-busy");
      label.textContent = idleLabel;
    }
  });
})();
