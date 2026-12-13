importScripts("shared/defaults.js");

const CONTEXT_MENU_SAVE_ID = "mem0-save-selection";

async function apiRequest(method, path, body = null, query = null) {
  const settings = await Mem0Shared.getSettings();
  if (!settings.apiUrl) {
    throw new Error("Server URL is not configured. Open the Mem0 extension popup to set it.");
  }
  if (!settings.apiKey) {
    throw new Error("API Key is missing. Open the Mem0 extension popup and add your X-API-Key.");
  }

  let url = `${settings.apiUrl}${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        params.set(key, String(val));
      }
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const headers = {
    "X-API-Key": settings.apiKey,
  };
  const options = { method, headers };
  if (body !== null) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const resp = await fetch(url, options);
  const text = await resp.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!resp.ok) {
    const detail = (parsed && (parsed.detail || parsed.error || parsed.message)) || text || `HTTP ${resp.status}`;
    throw new Error(`${detail} (HTTP ${resp.status})`);
  }
  return parsed;
}

async function addSingleMemory({ text, infer, categories, project, metadata }) {
  const settings = await Mem0Shared.getSettings();
  const mergedMeta = { ...(metadata || {}) };
  if (Array.isArray(categories) && categories.length > 0) {
    mergedMeta.categories = categories;
  }
  const payload = {
    messages: [{ role: "user", content: text }],
    user_id: settings.userId,
    infer: Boolean(infer),
  };
  const cleanProject = String(project || "").trim();
  if (cleanProject) {
    payload.project = cleanProject;
  }
  if (Object.keys(mergedMeta).length > 0) {
    payload.metadata = mergedMeta;
  }
  return apiRequest("POST", "/memories", payload);
}

async function addMemoriesBatch({ items, infer, source, project }) {
  const saved = [];
  const errors = [];
  for (const item of items) {
    const text = String(item.fact || item.text || "").trim();
    if (!text) continue;
    try {
      const res = await addSingleMemory({
        text,
        infer,
        categories: item.categories || [],
        project: item.project || project,
        metadata: {
          source: source || "browser-chat-extract",
          ...(item.metadata || {}),
        },
      });
      saved.push({ text, response: res });
    } catch (err) {
      errors.push({ text, error: err.message || String(err) });
    }
  }
  return { savedCount: saved.length, errors, saved };
}

async function notifyTabToast(tabId, message, isError = false) {
  if (!tabId) return;
  try {
    await chrome.tabs.sendMessage(tabId, {
      type: "MEM0_SHOW_TOAST",
      message,
      isError,
    });
  } catch {
    // Active tab may not have content script injected (non-chat page).
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_SAVE_ID,
      title: "Save selection to Mem0",
      contexts: ["selection"],
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_SAVE_ID) return;
  const text = String(info.selectionText || "").trim();
  if (!text) return;

  try {
    const settings = await Mem0Shared.getSettings();
    await addSingleMemory({
      text,
      infer: settings.defaultInfer,
      project: settings.defaultProject,
      metadata: {
        source: "browser-selection",
        page_url: info.pageUrl || tab?.url || "",
        page_title: tab?.title || "",
      },
    });
    await notifyTabToast(tab?.id, "Saved selection to Mem0");
  } catch (err) {
    await notifyTabToast(tab?.id, `Mem0 error: ${err.message}`, true);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "MEM0_COMMAND", command });
  } catch {
    // Ignore on non-supported pages.
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (!changeInfo.url) return;
  chrome.tabs.sendMessage(tabId, { type: "MEM0_URL_CHANGED", url: changeInfo.url }).catch(() => {});
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    switch (message?.type) {
      case "MEM0_GET_SETTINGS": {
        return await Mem0Shared.getSettings();
      }
      case "MEM0_SAVE_SETTINGS": {
        return await Mem0Shared.saveSettings(message.payload || {});
      }
      case "MEM0_GET_CATEGORIES": {
        return await apiRequest("GET", "/categories");
      }
      case "MEM0_GET_PROJECTS": {
        return await apiRequest("GET", "/projects");
      }
      case "MEM0_SEARCH": {
        const settings = await Mem0Shared.getSettings();
        const body = {
          query: String(message.query || "").trim(),
          filters: { user_id: settings.userId },
          top_k: Number(message.topK || settings.searchTopK),
        };
        if (message.category) {
          body.category = message.category;
        }
        const cleanProject = String(message.project || "").trim();
        if (cleanProject) {
          body.project = cleanProject;
        }
        return await apiRequest("POST", "/search", body);
      }
      case "MEM0_LIST_MEMORIES": {
        const settings = await Mem0Shared.getSettings();
        return await apiRequest("GET", "/memories", null, {
          user_id: settings.userId,
          top_k: Number(message.topK || 30),
          category: message.category || undefined,
          project: String(message.project || "").trim() || undefined,
        });
      }
      case "MEM0_ADD_MEMORY": {
        return await addSingleMemory({
          text: String(message.text || "").trim(),
          infer: message.infer,
          categories: message.categories || [],
          project: message.project,
          metadata: message.metadata || { source: "browser-popup" },
        });
      }
      case "MEM0_ADD_BATCH": {
        return await addMemoriesBatch({
          items: message.items || [],
          infer: Boolean(message.infer),
          source: message.source || "browser-chat-extract",
          project: message.project,
        });
      }
      case "MEM0_DELETE_MEMORY": {
        return await apiRequest("DELETE", `/memories/${encodeURIComponent(message.memoryId)}`);
      }
      default:
        throw new Error(`Unknown message type: ${message?.type}`);
    }
  })()
    .then((data) => sendResponse({ ok: true, data }))
    .catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));

  return true;
});
