/* Content script: isolated Shadow DOM floating bar, context search, and fact review modal. */
(function () {
  if (window.__mem0AssistantInjected) return;
  window.__mem0AssistantInjected = true;

  const Adapter = globalThis.Mem0SiteAdapter;
  const Prompts = globalThis.Mem0PromptBuilder;

  function sendBg(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, (resp) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!resp?.ok) {
          reject(new Error(resp?.error || "Extension error"));
          return;
        }
        resolve(resp.data);
      });
    });
  }

  const SHADOW_CSS = `
    :host {
      all: initial;
      display: block;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    * { box-sizing: border-box; }
    .bar {
      position: fixed;
      bottom: 84px;
      right: 18px;
      z-index: 2147483646;
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 999px;
      background: rgba(17, 19, 24, 0.96);
      color: #f9fafb;
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);
      font-size: 12px;
      user-select: none;
    }
    .bar.hidden { display: none; }
    .logo-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-weight: 600;
      padding: 4px 6px;
      border-radius: 999px;
      cursor: grab;
      color: #e5e7eb;
    }
    .logo-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #8b5cf6;
    }
    .pill-btn {
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.08);
      color: #f3f4f6;
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: background 0.15s;
    }
    .pill-btn:hover { background: rgba(255, 255, 255, 0.18); }
    .pill-btn.accent {
      background: #7c3aed;
      border-color: #7c3aed;
      color: #fff;
    }
    .pill-btn.accent:hover { background: #6d28d9; }
    .pill-btn.highlight {
      background: #059669;
      border-color: #10b981;
      color: #fff;
    }
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      background: rgba(0, 0, 0, 0.52);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .backdrop.open { display: flex; }
    .modal {
      width: 100%;
      max-width: 560px;
      max-height: 85vh;
      background: #14171f;
      color: #f3f4f6;
      border: 1px solid #2b303b;
      border-radius: 12px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      border-bottom: 1px solid #2b303b;
    }
    .modal-title { font-size: 14px; font-weight: 600; }
    .close-btn {
      background: transparent;
      border: 0;
      color: #9ca3af;
      font-size: 18px;
      cursor: pointer;
      padding: 2px 6px;
    }
    .modal-body {
      padding: 14px 16px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .modal-footer {
      padding: 12px 16px;
      border-top: 1px solid #2b303b;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .search-row { display: flex; gap: 8px; flex-wrap: wrap; }
    input[type="text"], select, textarea {
      background: #0d0f14;
      color: #f3f4f6;
      border: 1px solid #2b303b;
      border-radius: 7px;
      padding: 7px 10px;
      font-size: 12px;
      font-family: inherit;
    }
    .search-row input { flex: 1; min-width: 0; }
    .search-row select { width: 150px; }
    .item-card {
      border: 1px solid #2b303b;
      background: #1b1f29;
      border-radius: 8px;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .item-top {
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }
    .item-top textarea {
      flex: 1;
      width: 100%;
      resize: vertical;
      min-height: 48px;
    }
    .item-text {
      flex: 1;
      font-size: 12px;
      line-height: 1.45;
      white-space: pre-wrap;
    }
    .chips { display: flex; flex-wrap: wrap; gap: 5px; }
    .chip {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid #353b48;
      background: #14171f;
      color: #9ca3af;
      cursor: pointer;
    }
    .chip.selected {
      background: #7c3aed;
      border-color: #7c3aed;
      color: #fff;
    }
    .badge {
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 999px;
      background: #111318;
      border: 1px solid #2b303b;
      color: #9ca3af;
    }
    .btn {
      padding: 7px 12px;
      border-radius: 7px;
      border: 1px solid #353b48;
      background: #1f2430;
      color: #f3f4f6;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn.primary {
      background: #7c3aed;
      border-color: #7c3aed;
      color: #fff;
    }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .switch-label {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 12px;
      color: #d1d5db;
      cursor: pointer;
    }
    .muted { font-size: 12px; color: #9ca3af; }
    .toast {
      position: fixed;
      bottom: 24px;
      right: 18px;
      z-index: 2147483647;
      padding: 9px 14px;
      border-radius: 8px;
      background: #111318;
      color: #f9fafb;
      border: 1px solid #374151;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35);
      font-size: 12px;
      display: none;
      pointer-events: none;
    }
    .toast.show { display: block; }
    .toast.err { border-color: #dc2626; color: #fecaca; }
  `;

  function h(tag, attrs = null, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [key, val] of Object.entries(attrs)) {
        if (val === undefined || val === null || val === false) continue;
        if (key === "className") node.className = val;
        else if (key === "style") node.setAttribute("style", val);
        else if (key === "disabled") node.disabled = Boolean(val);
        else node.setAttribute(key, String(val));
      }
    }
    for (const child of children) {
      if (child === undefined || child === null || child === false) continue;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }

  function setMutedMessage(container, text) {
    container.replaceChildren(h("div", { className: "muted" }, text));
  }

  const host = document.createElement("div");
  host.id = "mem0-extension-root";
  const shadow = host.attachShadow({ mode: "open" });

  const styleEl = document.createElement("style");
  styleEl.textContent = SHADOW_CSS;

  shadow.append(
    styleEl,
    h(
      "div",
      { id: "bar", className: "bar" },
      h(
        "div",
        { id: "drag-handle", className: "logo-btn", title: "Drag Mem0 bar" },
        h("span", { className: "logo-dot" }),
        h("span", null, "Mem0"),
      ),
      h("button", { id: "btn-context", className: "pill-btn", type: "button", title: "Search Mem0 and insert context (Alt+M)" }, "Контекст"),
      h("button", { id: "btn-extract", className: "pill-btn accent", type: "button", title: "Insert prompt asking chat to extract facts (Alt+Shift+M)" }, "Собрать факты"),
      h("button", { id: "btn-review", className: "pill-btn", type: "button", title: "Read latest response and save facts to Mem0" }, "Из ответа"),
    ),
    h(
      "div",
      { id: "context-backdrop", className: "backdrop" },
      h(
        "div",
        { className: "modal" },
        h(
          "div",
          { className: "modal-header" },
          h("span", { className: "modal-title" }, "Контекст из Mem0"),
          h("button", { id: "context-close", className: "close-btn", type: "button" }, "×"),
        ),
        h(
          "div",
          { className: "modal-body" },
          h(
            "div",
            { className: "search-row" },
            h("input", { id: "ctx-query", type: "text", placeholder: "Поисковый запрос по памяти..." }),
            h("select", { id: "ctx-category" }, h("option", { value: "" }, "All categories")),
            h("select", { id: "ctx-project" }, h("option", { value: "" }, "All projects")),
            h("button", { id: "ctx-search-btn", className: "btn primary", type: "button" }, "Найти"),
          ),
          h("div", { id: "ctx-results", className: "muted" }, "Введите запрос и нажмите «Найти»."),
        ),
        h(
          "div",
          { className: "modal-footer" },
          h("span", { id: "ctx-count", className: "muted" }, "Выбрано: 0"),
          h(
            "div",
            { style: "display:flex;gap:8px;" },
            h("button", { id: "ctx-cancel", className: "btn", type: "button" }, "Отмена"),
            h("button", { id: "ctx-insert", className: "btn primary", type: "button", disabled: true }, "Вставить в чат"),
          ),
        ),
      ),
    ),
    h(
      "div",
      { id: "review-backdrop", className: "backdrop" },
      h(
        "div",
        { className: "modal" },
        h(
          "div",
          { className: "modal-header" },
          h("span", { className: "modal-title" }, "Сохранить факты в Mem0"),
          h("button", { id: "review-close", className: "close-btn", type: "button" }, "×"),
        ),
        h(
          "div",
          { className: "modal-body" },
          h("div", { id: "review-hint", className: "muted" }),
          h(
            "div",
            { className: "search-row", style: "align-items:center;" },
            h("span", { className: "muted" }, "Проект:"),
            h("input", {
              id: "review-project",
              type: "text",
              list: "review-projects-list",
              placeholder: "опционально, например mem0-selfhosted",
            }),
            h("datalist", { id: "review-projects-list" }),
          ),
          h("div", { id: "review-list", style: "display:flex;flex-direction:column;gap:8px;" }),
          h("div", null, h("button", { id: "review-add-empty", className: "btn", type: "button" }, "+ Добавить факт вручную")),
        ),
        h(
          "div",
          { className: "modal-footer" },
          h(
            "label",
            {
              className: "switch-label",
              title: "Когда включено, сервер прогонит факты через DeepSeek для дедупликации со старой памятью",
            },
            h("input", { id: "review-infer", type: "checkbox" }),
            h("span", null, "Дедупликация на сервере (infer)"),
          ),
          h(
            "div",
            { style: "display:flex;gap:8px;" },
            h("button", { id: "review-cancel", className: "btn", type: "button" }, "Закрыть"),
            h("button", { id: "review-save", className: "btn primary", type: "button" }, "Сохранить выбранные"),
          ),
        ),
      ),
    ),
    h("div", { id: "toast", className: "toast" }),
  );

  (document.body || document.documentElement).appendChild(host);

  const $ = (id) => shadow.getElementById(id);
  let cachedCategories = [];
  let cachedProjects = [];
  let ctxItems = [];
  let ctxSelectedIds = new Set();
  let reviewItems = [];
  let forceShowOnTab = false;

  function showToast(msg, isError = false) {
    const el = $("toast");
    el.textContent = msg;
    el.className = "toast show" + (isError ? " err" : "");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.className = "toast";
    }, 3200);
  }

  async function refreshBarVisibility() {
    try {
      const settings = await sendBg({ type: "MEM0_GET_SETTINGS" });
      const active =
        forceShowOnTab ||
        (Adapter.detectSite() === "google-ai" && settings.alwaysShowOnGoogle) ||
        (Adapter.isSupportedPageActive ? Adapter.isSupportedPageActive() : true);
      const shouldHide = settings.showFloatingBar === false || !active;
      $("bar").classList.toggle("hidden", shouldHide);
      console.debug("[Mem0] visibility:", {
        site: Adapter.detectSite(),
        active,
        shouldHide,
        url: window.location.href,
      });
      return settings;
    } catch (err) {
      console.debug("[Mem0] refreshBarVisibility error:", err);
      return null;
    }
  }

  async function fetchCategoriesSafe() {
    try {
      const data = await sendBg({ type: "MEM0_GET_CATEGORIES" });
      cachedCategories = data?.categories || [];
    } catch {
      // Keep previous cachedCategories if offline or missing API key.
    }
    return cachedCategories;
  }

  async function fetchProjectsSafe() {
    try {
      const data = await sendBg({ type: "MEM0_GET_PROJECTS" });
      cachedProjects = data?.projects || [];
    } catch {
      // Keep previous cachedProjects if offline or unavailable.
    }
    return cachedProjects;
  }

  // Draggable bar (listeners attached only while actively dragging)
  (() => {
    const handle = $("drag-handle");
    const bar = $("bar");
    let startX = 0;
    let startY = 0;
    let origRight = 18;
    let origBottom = 84;

    function onMove(e) {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      bar.style.right = `${Math.max(8, Math.min(window.innerWidth - 120, origRight - dx))}px`;
      bar.style.bottom = `${Math.max(8, Math.min(window.innerHeight - 60, origBottom - dy))}px`;
    }

    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }

    handle.addEventListener("mousedown", (e) => {
      startX = e.clientX;
      startY = e.clientY;
      const rect = bar.getBoundingClientRect();
      origRight = window.innerWidth - rect.right;
      origBottom = window.innerHeight - rect.bottom;
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
      e.preventDefault();
    });
  })();

  // --- Context Search Modal ---
  async function openContextModal() {
    const settings = await sendBg({ type: "MEM0_GET_SETTINGS" });
    const [cats, projs] = await Promise.all([fetchCategoriesSafe(), fetchProjectsSafe()]);
    const sel = $("ctx-category");
    sel.replaceChildren(h("option", { value: "" }, "All categories"));
    for (const c of cats) {
      const opt = document.createElement("option");
      opt.value = c.name;
      opt.textContent = c.name;
      sel.appendChild(opt);
    }
    sel.value = settings.defaultCategory || "";

    const projSel = $("ctx-project");
    projSel.replaceChildren(h("option", { value: "" }, "All projects"));
    for (const p of projs) {
      const opt = document.createElement("option");
      opt.value = p.name;
      opt.textContent = typeof p.count === "number" ? `${p.name} (${p.count})` : p.name;
      projSel.appendChild(opt);
    }
    projSel.appendChild(h("option", { value: "__none__" }, "No project"));
    projSel.value = settings.defaultProject || "";

    const inputEl = Adapter.findInput();
    const draft = Adapter.getInputText(inputEl);
    $("ctx-query").value = draft;
    ctxItems = [];
    ctxSelectedIds = new Set();
    $("ctx-insert").disabled = true;
    $("ctx-count").textContent = "Выбрано: 0";
    $("context-backdrop").classList.add("open");

    if (draft) {
      void runContextSearch();
    } else {
      setMutedMessage($("ctx-results"), "Введите запрос и нажмите «Найти».");
      $("ctx-query").focus();
    }
  }

  function renderContextResults() {
    const container = $("ctx-results");
    container.replaceChildren();
    if (ctxItems.length === 0) {
      setMutedMessage(container, "Ничего не найдено.");
      $("ctx-insert").disabled = true;
      $("ctx-count").textContent = "Выбрано: 0";
      return;
    }

    for (const item of ctxItems) {
      const card = document.createElement("label");
      card.className = "item-card";
      card.style.cursor = "pointer";

      const top = document.createElement("div");
      top.className = "item-top";

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = ctxSelectedIds.has(item.id);
      cb.addEventListener("change", () => {
        if (cb.checked) ctxSelectedIds.add(item.id);
        else ctxSelectedIds.delete(item.id);
        $("ctx-count").textContent = `Выбрано: ${ctxSelectedIds.size}`;
        $("ctx-insert").disabled = ctxSelectedIds.size === 0;
      });
      top.appendChild(cb);

      const text = document.createElement("div");
      text.className = "item-text";
      text.textContent = item.memory || "";
      top.appendChild(text);
      card.appendChild(top);

      const badges = document.createElement("div");
      badges.className = "chips";
      if (item.metadata?.project) {
        const p = document.createElement("span");
        p.className = "badge";
        p.textContent = `#${item.metadata.project}`;
        badges.appendChild(p);
      }
      for (const c of item.metadata?.categories || []) {
        const b = document.createElement("span");
        b.className = "badge";
        b.textContent = c;
        badges.appendChild(b);
      }
      if (typeof item.score === "number") {
        const s = document.createElement("span");
        s.className = "badge";
        s.textContent = `${Math.round(item.score * 100)}%`;
        badges.appendChild(s);
      }
      if (badges.children.length > 0) card.appendChild(badges);
      container.appendChild(card);
    }
    $("ctx-count").textContent = `Выбрано: ${ctxSelectedIds.size}`;
    $("ctx-insert").disabled = ctxSelectedIds.size === 0;
  }

  async function runContextSearch() {
    const query = $("ctx-query").value.trim();
    const category = $("ctx-category").value;
    const project = $("ctx-project").value;
    if (!query) return;
    setMutedMessage($("ctx-results"), "Поиск...");
    try {
      const res = await sendBg({ type: "MEM0_SEARCH", query, category, project });
      ctxItems = res?.results || [];
      ctxSelectedIds = new Set(ctxItems.slice(0, 5).map((x) => x.id));
      renderContextResults();
    } catch (err) {
      const msgEl = document.createElement("div");
      msgEl.className = "muted";
      msgEl.style.color = "#fca5a5";
      msgEl.textContent = err.message;
      $("ctx-results").replaceChildren(msgEl);
    }
  }

  $("btn-context").addEventListener("click", () => void openContextModal());
  $("context-close").addEventListener("click", () => $("context-backdrop").classList.remove("open"));
  $("ctx-cancel").addEventListener("click", () => $("context-backdrop").classList.remove("open"));
  $("ctx-search-btn").addEventListener("click", () => void runContextSearch());
  $("ctx-query").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void runContextSearch();
    }
  });
  $("ctx-insert").addEventListener("click", () => {
    const chosen = ctxItems.filter((x) => ctxSelectedIds.has(x.id));
    if (chosen.length === 0) return;
    const inputEl = Adapter.findInput();
    if (!inputEl) {
      showToast("Не найдено поле ввода чата", true);
      return;
    }
    const existing = Adapter.getInputText(inputEl);
    const formatted = Prompts.formatContextBlock(chosen, existing);
    Adapter.setInputText(inputEl, formatted);
    $("context-backdrop").classList.remove("open");
    showToast(`Вставлено фактов: ${chosen.length}`);
  });

  // --- Extract Prompt Action ---
  async function insertExtractionPrompt() {
    const inputEl = Adapter.findInput();
    if (!inputEl) {
      showToast("Не найдено поле ввода чата", true);
      return;
    }
    const settings = await sendBg({ type: "MEM0_GET_SETTINGS" });
    const cats = await fetchCategoriesSafe();
    const prompt = Prompts.buildExtractionPrompt(cats);
    Adapter.setInputText(inputEl, prompt);

    if (settings.autoSendPrompt) {
      setTimeout(() => {
        const sendBtn = Adapter.findSendButton();
        if (sendBtn && !sendBtn.disabled) {
          sendBtn.click();
          showToast("Промпт отправлен. Дождитесь ответа и нажмите «Сохранить».");
        } else {
          showToast("Промпт вставлен (не удалось нажать Отправить автоматически).");
        }
      }, 150);
    } else {
      showToast("Промпт вставлен — отправьте сообщение в чат.");
    }
  }

  $("btn-extract").addEventListener("click", () => void insertExtractionPrompt());

  // --- Review & Save Extracted Facts Modal ---
  function renderReviewList() {
    const list = $("review-list");
    list.replaceChildren();
    if (reviewItems.length === 0) {
      setMutedMessage(list, "Факты не найдены. Вы можете добавить факт вручную.");
      return;
    }

    reviewItems.forEach((item, idx) => {
      const card = document.createElement("div");
      card.className = "item-card";

      const top = document.createElement("div");
      top.className = "item-top";

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = item.selected;
      cb.addEventListener("change", () => {
        item.selected = cb.checked;
      });
      top.appendChild(cb);

      const ta = document.createElement("textarea");
      ta.value = item.fact;
      ta.addEventListener("input", () => {
        item.fact = ta.value;
      });
      top.appendChild(ta);
      card.appendChild(top);

      if (cachedCategories.length > 0) {
        const chips = document.createElement("div");
        chips.className = "chips";
        const activeLower = new Set((item.categories || []).map((c) => c.toLowerCase()));
        for (const cat of cachedCategories) {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "chip" + (activeLower.has(cat.name.toLowerCase()) ? " selected" : "");
          chip.textContent = cat.name;
          chip.addEventListener("click", () => {
            const exists = (item.categories || []).some((c) => c.toLowerCase() === cat.name.toLowerCase());
            if (exists) {
              item.categories = item.categories.filter((c) => c.toLowerCase() !== cat.name.toLowerCase());
            } else {
              item.categories = [...(item.categories || []), cat.name];
            }
            renderReviewList();
          });
          chips.appendChild(chip);
        }
        card.appendChild(chips);
      }

      list.appendChild(card);
    });
  }

  async function openReviewModal() {
    const settings = await sendBg({ type: "MEM0_GET_SETTINGS" });
    const [, projs] = await Promise.all([fetchCategoriesSafe(), fetchProjectsSafe()]);
    $("review-infer").checked = Boolean(settings.defaultInfer);
    $("review-project").value = settings.defaultProject || "";
    const dl = $("review-projects-list");
    dl.replaceChildren();
    for (const p of projs) {
      const opt = document.createElement("option");
      opt.value = p.name;
      dl.appendChild(opt);
    }

    const detected = Adapter.findDetectedFactsOnPage();
    if (detected && detected.items.length > 0) {
      reviewItems = detected.items.map((it) => ({ ...it, selected: true }));
      $("review-hint").textContent = `Распознано фактов: ${reviewItems.length}`;
    } else {
      const latestText = Adapter.getLatestAssistantText();
      const bullets = Adapter.parseBulletsFallback(latestText);
      if (bullets.length > 0) {
        reviewItems = bullets.map((it) => ({ ...it, selected: true }));
        $("review-hint").textContent = `Строки MEM0: не найдены — извлечено пунктов из последнего ответа: ${reviewItems.length}`;
      } else if (latestText) {
        reviewItems = [{ fact: latestText.slice(0, 1000), categories: [], selected: true }];
        $("review-hint").textContent = "Блок фактов не распознан — подставлен текст последнего ответа (отредактируйте при необходимости).";
      } else {
        reviewItems = [];
        $("review-hint").textContent = "Ответ ассистента пока не найден.";
      }
    }

    renderReviewList();
    $("review-backdrop").classList.add("open");
  }

  $("btn-review").addEventListener("click", () => void openReviewModal());
  $("review-close").addEventListener("click", () => $("review-backdrop").classList.remove("open"));
  $("review-cancel").addEventListener("click", () => $("review-backdrop").classList.remove("open"));
  $("review-add-empty").addEventListener("click", () => {
    reviewItems.push({ fact: "", categories: [], selected: true });
    renderReviewList();
  });

  $("review-save").addEventListener("click", async () => {
    const chosen = reviewItems
      .filter((it) => it.selected && it.fact.trim().length > 0)
      .map((it) => ({
        fact: it.fact.trim(),
        categories: it.categories || [],
        metadata: { site: Adapter.detectSite(), page_url: window.location.href },
      }));
    if (chosen.length === 0) {
      showToast("Выберите хотя бы один непустой факт", true);
      return;
    }

    const saveBtn = $("review-save");
    saveBtn.disabled = true;
    saveBtn.textContent = "Сохраняю...";
    try {
      const infer = $("review-infer").checked;
      const project = $("review-project").value.trim();
      const res = await sendBg({
        type: "MEM0_ADD_BATCH",
        items: chosen,
        infer,
        project,
        source: `browser-${Adapter.detectSite()}`,
      });
      $("review-backdrop").classList.remove("open");
      if (res.errors && res.errors.length > 0) {
        showToast(`Сохранено: ${res.savedCount}, ошибок: ${res.errors.length}`, true);
      } else {
        showToast(`Сохранено в Mem0: ${res.savedCount}`);
      }
    } catch (err) {
      showToast(`Ошибка сохранения: ${err.message}`, true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Сохранить выбранные";
    }
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "MEM0_PING") {
      sendResponse({
        ok: true,
        site: Adapter.detectSite(),
        active: Adapter.isSupportedPageActive ? Adapter.isSupportedPageActive() : true,
        forceShowOnTab,
        barHidden: $("bar").classList.contains("hidden"),
        hasInput: Boolean(Adapter.findInput()),
        url: window.location.href,
      });
      return false;
    }
    if (msg?.type === "MEM0_FORCE_SHOW") {
      forceShowOnTab = true;
      void refreshBarVisibility();
      sendResponse({ ok: true });
      return false;
    }
    if (msg?.type === "MEM0_SHOW_TOAST") {
      showToast(msg.message, Boolean(msg.isError));
    } else if (msg?.type === "MEM0_URL_CHANGED") {
      setTimeout(() => void refreshBarVisibility(), 250);
      setTimeout(() => void refreshBarVisibility(), 1000);
    } else if (msg?.type === "MEM0_COMMAND") {
      if (msg.command === "pull-memory") {
        void openContextModal();
      } else if (msg.command === "extract-facts") {
        const detected = Adapter.findDetectedFactsOnPage();
        if (detected && detected.items.length > 0) {
          void openReviewModal();
        } else {
          void insertExtractionPrompt();
        }
      }
    }
  });

  chrome.storage.onChanged.addListener(() => {
    void refreshBarVisibility();
  });

  if (Adapter.detectSite() === "google-ai") {
    const scheduleRefresh = () => {
      setTimeout(() => void refreshBarVisibility(), 300);
      setTimeout(() => void refreshBarVisibility(), 1000);
      setTimeout(() => void refreshBarVisibility(), 2000);
    };
    window.addEventListener("popstate", scheduleRefresh);
    window.addEventListener("hashchange", scheduleRefresh);
    window.addEventListener("focus", () => void refreshBarVisibility());
    // Detect SPA transitions between normal Google Search and AI Mode (udm=50).
    document.addEventListener("click", scheduleRefresh);
  }

  void refreshBarVisibility();
})();
