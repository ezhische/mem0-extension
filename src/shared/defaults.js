/* Shared defaults and storage helpers (works in classic scripts and service worker). */
(function (root) {
  const MEM0_DEFAULTS = {
    apiUrl: "https://mem.ezhische.ru/api/v1",
    apiKey: "",
    userId: "ezhische",
    autoSendPrompt: false,
    defaultInfer: false,
    defaultCategory: "",
    defaultProject: "",
    searchTopK: 8,
    showFloatingBar: true,
    alwaysShowOnGoogle: false,
  };

  function normalizeApiUrl(url) {
    return String(url || MEM0_DEFAULTS.apiUrl).trim().replace(/\/+$/, "");
  }

  async function getMem0Settings() {
    const stored = await chrome.storage.local.get(Object.keys(MEM0_DEFAULTS));
    return {
      ...MEM0_DEFAULTS,
      ...stored,
      apiUrl: normalizeApiUrl(stored.apiUrl || MEM0_DEFAULTS.apiUrl),
      userId: String(stored.userId || MEM0_DEFAULTS.userId).trim() || MEM0_DEFAULTS.userId,
      searchTopK: Math.max(1, Math.min(30, Number(stored.searchTopK) || MEM0_DEFAULTS.searchTopK)),
    };
  }

  async function saveMem0Settings(partial) {
    const current = await getMem0Settings();
    const next = {
      ...current,
      ...partial,
    };
    next.apiUrl = normalizeApiUrl(next.apiUrl);
    next.userId = String(next.userId || MEM0_DEFAULTS.userId).trim() || MEM0_DEFAULTS.userId;
    next.searchTopK = Math.max(1, Math.min(30, Number(next.searchTopK) || MEM0_DEFAULTS.searchTopK));
    await chrome.storage.local.set(next);
    return next;
  }

  root.Mem0Shared = {
    DEFAULTS: MEM0_DEFAULTS,
    normalizeApiUrl,
    getSettings: getMem0Settings,
    saveSettings: saveMem0Settings,
  };
})(globalThis);
