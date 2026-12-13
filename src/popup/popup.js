function sendBg(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (resp) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!resp?.ok) {
        reject(new Error(resp?.error || "Unknown extension error"));
        return;
      }
      resolve(resp.data);
    });
  });
}

let cachedCategories = [];
let cachedProjects = [];
let selectedAddCategories = new Set();

function switchTab(tabName) {
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  });
}

function populateCategorySelect(selectEl, categories, currentVal, includeUncategorized = true) {
  selectEl.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = "All categories";
  selectEl.appendChild(allOpt);

  for (const cat of categories) {
    const opt = document.createElement("option");
    opt.value = cat.name;
    opt.textContent = typeof cat.count === "number" ? `${cat.name} (${cat.count})` : cat.name;
    selectEl.appendChild(opt);
  }
  if (includeUncategorized) {
    const uncat = document.createElement("option");
    uncat.value = "__uncategorized__";
    uncat.textContent = "Uncategorized";
    selectEl.appendChild(uncat);
  }
  selectEl.value = currentVal || "";
}

function populateProjectInputs(projects, currentVal) {
  const selectEl = document.getElementById("search-project");
  if (selectEl) {
    selectEl.innerHTML = "";
    const allOpt = document.createElement("option");
    allOpt.value = "";
    allOpt.textContent = "All projects";
    selectEl.appendChild(allOpt);
    for (const proj of projects) {
      const opt = document.createElement("option");
      opt.value = proj.name;
      opt.textContent = typeof proj.count === "number" ? `${proj.name} (${proj.count})` : proj.name;
      selectEl.appendChild(opt);
    }
    const noneOpt = document.createElement("option");
    noneOpt.value = "__none__";
    noneOpt.textContent = "No project";
    selectEl.appendChild(noneOpt);
    selectEl.value = currentVal || "";
  }

  const datalist = document.getElementById("projects-datalist");
  if (datalist) {
    datalist.innerHTML = "";
    for (const proj of projects) {
      const opt = document.createElement("option");
      opt.value = proj.name;
      datalist.appendChild(opt);
    }
  }
}

function renderAddCategoryChips(categories) {
  const container = document.getElementById("add-categories");
  container.innerHTML = "";
  for (const cat of categories) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip" + (selectedAddCategories.has(cat.name) ? " selected" : "");
    chip.textContent = cat.name;
    chip.addEventListener("click", () => {
      if (selectedAddCategories.has(cat.name)) {
        selectedAddCategories.delete(cat.name);
      } else {
        selectedAddCategories.add(cat.name);
      }
      chip.classList.toggle("selected");
    });
    container.appendChild(chip);
  }
}

function renderResults(items, container) {
  container.innerHTML = "";
  if (!items || items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "muted";
    empty.textContent = "No memories found.";
    container.appendChild(empty);
    return;
  }

  for (const item of items) {
    const card = document.createElement("div");
    card.className = "memory-card";

    const text = document.createElement("div");
    text.className = "memory-text";
    text.textContent = item.memory || "";
    card.appendChild(text);

    const meta = document.createElement("div");
    meta.className = "memory-meta";

    const badges = document.createElement("div");
    badges.className = "badges";
    if (item.metadata?.project) {
      const p = document.createElement("span");
      p.className = "badge";
      p.textContent = `#${item.metadata.project}`;
      badges.appendChild(p);
    }
    const cats = item.metadata?.categories || [];
    for (const c of cats) {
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
    meta.appendChild(badges);

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "4px";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn small";
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(item.memory || "");
      copyBtn.textContent = "Copied";
      setTimeout(() => {
        copyBtn.textContent = "Copy";
      }, 1000);
    });
    actions.appendChild(copyBtn);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn small";
    delBtn.textContent = "Del";
    delBtn.addEventListener("click", async () => {
      delBtn.disabled = true;
      try {
        await sendBg({ type: "MEM0_DELETE_MEMORY", memoryId: item.id });
        card.remove();
      } catch (err) {
        delBtn.disabled = false;
        alert(err.message);
      }
    });
    actions.appendChild(delBtn);

    meta.appendChild(actions);
    card.appendChild(meta);
    container.appendChild(card);
  }
}

async function runSearch() {
  const query = document.getElementById("search-input").value.trim();
  const category = document.getElementById("search-category").value;
  const project = document.getElementById("search-project").value;
  const container = document.getElementById("search-results");
  container.innerHTML = '<div class="muted">Loading...</div>';

  try {
    const data = query
      ? await sendBg({ type: "MEM0_SEARCH", query, category, project })
      : await sendBg({ type: "MEM0_LIST_MEMORIES", category, project, topK: 30 });
    const items = data?.results || [];
    renderResults(items, container);
  } catch (err) {
    const errEl = document.createElement("div");
    errEl.className = "muted err";
    errEl.textContent = err.message;
    container.innerHTML = "";
    container.appendChild(errEl);
  }
}

async function refreshConnectionAndCategories(settings) {
  const statusLine = document.getElementById("status-line");
  if (!settings.apiKey) {
    statusLine.textContent = "Set your X-API-Key in Settings";
    statusLine.className = "brand-sub err";
    switchTab("settings");
    return;
  }
  try {
    const [data, projData] = await Promise.all([
      sendBg({ type: "MEM0_GET_CATEGORIES" }),
      sendBg({ type: "MEM0_GET_PROJECTS" }).catch(() => ({ projects: [] })),
    ]);
    cachedCategories = data?.categories || [];
    cachedProjects = projData?.projects || [];
    statusLine.textContent = `Connected · ${data?.total_memories ?? 0} memories`;
    statusLine.className = "brand-sub ok";
    populateCategorySelect(
      document.getElementById("search-category"),
      cachedCategories,
      settings.defaultCategory,
      true,
    );
    populateCategorySelect(
      document.getElementById("cfg-category"),
      cachedCategories,
      settings.defaultCategory,
      false,
    );
    populateProjectInputs(cachedProjects, settings.defaultProject);
    renderAddCategoryChips(cachedCategories);
    await runSearch();
  } catch (err) {
    statusLine.textContent = err.message;
    statusLine.className = "brand-sub err";
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  const settings = await sendBg({ type: "MEM0_GET_SETTINGS" });
  document.getElementById("user-pill").textContent = settings.userId;
  document.getElementById("cfg-url").value = settings.apiUrl;
  document.getElementById("cfg-key").value = settings.apiKey;
  document.getElementById("cfg-user").value = settings.userId;
  document.getElementById("cfg-topk").value = String(settings.searchTopK);
  document.getElementById("cfg-autosend").checked = Boolean(settings.autoSendPrompt);
  document.getElementById("cfg-infer").checked = Boolean(settings.defaultInfer);
  document.getElementById("cfg-bar").checked = Boolean(settings.showFloatingBar);
  document.getElementById("cfg-google-always").checked = Boolean(settings.alwaysShowOnGoogle);
  document.getElementById("add-infer").checked = Boolean(settings.defaultInfer);
  document.getElementById("add-project").value = settings.defaultProject || "";
  document.getElementById("cfg-project").value = settings.defaultProject || "";

  document.getElementById("toggle-key").addEventListener("click", (e) => {
    const input = document.getElementById("cfg-key");
    const isPwd = input.type === "password";
    input.type = isPwd ? "text" : "password";
    e.currentTarget.textContent = isPwd ? "Hide" : "Show";
  });

  document.getElementById("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    void runSearch();
  });

  document.getElementById("search-category").addEventListener("change", () => {
    void runSearch();
  });

  document.getElementById("search-project").addEventListener("change", () => {
    void runSearch();
  });

  document.getElementById("add-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = document.getElementById("add-text").value.trim();
    const project = document.getElementById("add-project").value.trim();
    const infer = document.getElementById("add-infer").checked;
    const status = document.getElementById("add-status");
    if (!text) return;

    status.textContent = "Saving...";
    status.className = "muted";
    try {
      await sendBg({
        type: "MEM0_ADD_MEMORY",
        text,
        infer,
        project,
        categories: Array.from(selectedAddCategories),
      });
      document.getElementById("add-text").value = "";
      selectedAddCategories.clear();
      renderAddCategoryChips(cachedCategories);
      status.textContent = "Saved!";
      status.className = "muted ok";
    } catch (err) {
      status.textContent = err.message;
      status.className = "muted err";
    }
  });

  async function persistSettingsFromForm() {
    return sendBg({
      type: "MEM0_SAVE_SETTINGS",
      payload: {
        apiUrl: document.getElementById("cfg-url").value,
        apiKey: document.getElementById("cfg-key").value.trim(),
        userId: document.getElementById("cfg-user").value.trim(),
        searchTopK: Number(document.getElementById("cfg-topk").value) || 8,
        defaultCategory: document.getElementById("cfg-category").value,
        defaultProject: document.getElementById("cfg-project").value.trim(),
        autoSendPrompt: document.getElementById("cfg-autosend").checked,
        defaultInfer: document.getElementById("cfg-infer").checked,
        showFloatingBar: document.getElementById("cfg-bar").checked,
        alwaysShowOnGoogle: document.getElementById("cfg-google-always").checked,
      },
    });
  }

  document.getElementById("settings-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = document.getElementById("settings-status");
    try {
      const next = await persistSettingsFromForm();
      document.getElementById("user-pill").textContent = next.userId;
      document.getElementById("add-infer").checked = Boolean(next.defaultInfer);
      document.getElementById("add-project").value = next.defaultProject || "";
      status.textContent = "Settings saved.";
      status.className = "muted ok";
      await refreshConnectionAndCategories(next);
    } catch (err) {
      status.textContent = err.message;
      status.className = "muted err";
    }
  });

  document.getElementById("test-conn").addEventListener("click", async () => {
    const status = document.getElementById("settings-status");
    status.textContent = "Testing...";
    status.className = "muted";
    try {
      const next = await persistSettingsFromForm();
      const data = await sendBg({ type: "MEM0_GET_CATEGORIES" });
      status.textContent = `OK! ${data?.total_memories ?? 0} memories, ${(data?.categories || []).length} categories.`;
      status.className = "muted ok";
      await refreshConnectionAndCategories(next);
    } catch (err) {
      status.textContent = err.message;
      status.className = "muted err";
    }
  });

  async function inspectActiveTab() {
    const diagText = document.getElementById("diag-text");
    const forceBtn = document.getElementById("force-show-tab");
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        diagText.textContent = "No active tab";
        return;
      }
      const res = await chrome.tabs.sendMessage(tab.id, { type: "MEM0_PING" });
      diagText.textContent = `Tab: ${res.site} · bar=${res.barHidden ? "hidden" : "shown"} · input=${res.hasInput ? "ok" : "none"}`;
      if (res.barHidden) {
        forceBtn.style.display = "inline-block";
        forceBtn.onclick = async () => {
          await chrome.tabs.sendMessage(tab.id, { type: "MEM0_FORCE_SHOW" });
          await inspectActiveTab();
        };
      } else {
        forceBtn.style.display = "none";
      }
    } catch {
      diagText.textContent = "Tab: script not injected on this URL";
      forceBtn.style.display = "none";
    }
  }

  await inspectActiveTab();
  await refreshConnectionAndCategories(settings);
});
