/* Site-specific DOM adapters for ChatGPT, Gemini, Qwen, and DeepSeek. */
(function (root) {
  function isGoogleHost() {
    const host = window.location.hostname.toLowerCase();
    return /^([a-z0-9-]+\.)?google\.[a-z.]{2,}$/.test(host) && host !== "gemini.google.com";
  }

  function hasBottomGoogleTextarea() {
    const minTop = (window.innerHeight || 800) * 0.45;
    const nodes = document.querySelectorAll('textarea, div[contenteditable="true"], [role="textbox"]');
    for (const el of nodes) {
      if (el.closest && el.closest("#mem0-extension-root")) continue;
      if (!isVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width >= 150 && rect.top >= minTop) return true;
    }
    return false;
  }

  function hasActiveGoogleAiTab() {
    const activeTabs = document.querySelectorAll(
      '[role="tab"][aria-selected="true"], a[aria-current="page"], [aria-current="page"], [aria-selected="true"]',
    );
    for (const tab of activeTabs) {
      const label = (tab.textContent || "").trim().toLowerCase();
      if (label === "ai mode" || label === "режим ии" || label.includes("режим ии") || label.includes("ai mode")) {
        return true;
      }
    }
    return false;
  }

  function isGoogleAiModeActive() {
    if (!isGoogleHost()) return false;
    const href = window.location.href;
    const params = new URLSearchParams(window.location.search);
    if (params.get("udm") === "50" || href.includes("udm=50") || params.has("aep")) return true;
    if (window.location.pathname.startsWith("/aimode")) return true;
    if (hasActiveGoogleAiTab()) return true;
    if (
      document.querySelector(
        'textarea.FGQVEf, div[data-sge-input] textarea, [data-aim-turn], [data-tr-id], textarea[aria-label*="Ask"], textarea[aria-label*="Спрос"], textarea[aria-label*="Зада"], textarea[placeholder*="Ask"], textarea[placeholder*="Спрос"], textarea[placeholder*="Зада"]',
      )
    ) {
      return true;
    }
    return hasBottomGoogleTextarea();
  }

  function detectSite() {
    const host = window.location.hostname.toLowerCase();
    if (host.includes("chatgpt.com") || host.includes("chat.openai.com")) {
      return "chatgpt";
    }
    if (host.includes("gemini.google.com")) {
      return "gemini";
    }
    if (host.includes("qwen.ai")) {
      return "qwen";
    }
    if (host.includes("deepseek.com")) {
      return "deepseek";
    }
    if (isGoogleHost()) {
      return "google-ai";
    }
    return "generic";
  }

  function isSupportedPageActive() {
    if (isGoogleHost()) return isGoogleAiModeActive();
    return true;
  }

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 16) return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function firstVisible(selectors) {
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const el of nodes) {
        if (isVisible(el)) return el;
      }
    }
    return null;
  }

  const INPUT_SELECTORS = {
    chatgpt: [
      "#prompt-textarea",
      'div[contenteditable="true"][id="prompt-textarea"]',
      'div[contenteditable="true"][role="textbox"]',
      "textarea",
    ],
    gemini: [
      'rich-textarea div.ql-editor[contenteditable="true"]',
      'div.ql-editor[contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]',
      "textarea",
    ],
    qwen: [
      "textarea#chat-input",
      'div[contenteditable="true"][role="textbox"]',
      "textarea",
    ],
    deepseek: [
      "textarea#chat-input",
      "textarea.ds-scroll-area",
      'textarea[placeholder]',
      'div[contenteditable="true"][role="textbox"]',
      "textarea",
    ],
    "google-ai": [
      "textarea.FGQVEf",
      'textarea[aria-label*="Ask"]',
      'textarea[aria-label*="Спрос"]',
      'textarea[aria-label*="Зада"]',
      'textarea[placeholder*="Ask"]',
      'textarea[placeholder*="Спрос"]',
      'textarea[placeholder*="Зада"]',
      "div[data-sge-input] textarea",
      '[role="main"] textarea',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"]',
      "textarea",
      'input[name="q"]',
    ],
    generic: [
      'div[contenteditable="true"][role="textbox"]',
      "textarea",
    ],
  };

  const SEND_SELECTORS = {
    chatgpt: [
      'button[data-testid="send-button"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="Отправить"]',
    ],
    gemini: [
      "button.send-button",
      'button[aria-label*="Send message"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="Отправить"]',
    ],
    qwen: [
      'button[type="submit"]',
      'button[aria-label*="Send"]',
      'button[class*="send"]',
    ],
    deepseek: [
      'div[role="button"].ds-icon-button[aria-disabled="false"]',
      'button[aria-label*="Send"]',
      'button[type="submit"]',
    ],
    "google-ai": [
      'button[aria-label*="Submit"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="Отправить"]',
      'button[type="submit"]',
    ],
    generic: [
      'button[type="submit"]',
      'button[aria-label*="Send"]',
    ],
  };

  const ASSISTANT_SELECTORS = {
    chatgpt: [
      '[data-message-author-role="assistant"] .markdown',
      '[data-message-author-role="assistant"]',
    ],
    gemini: [
      "model-response message-content",
      "model-response .model-response-text",
      "model-response",
    ],
    qwen: [
      '[class*="assistant"] .markdown-body',
      '[class*="assistant"]',
      '[data-role="assistant"]',
      ".markdown-body",
    ],
    deepseek: [
      ".ds-markdown",
      '[class*="assistant"]',
    ],
    "google-ai": [
      'div[data-subtree="aimc"]',
      '[data-aim-turn]:not([data-aim-turn-role="user"])',
      "[data-tr-id]",
      '[role="main"]',
      "#rcnt",
    ],
    generic: [
      '[data-message-author-role="assistant"]',
      ".markdown",
    ],
  };

  const STOP_SELECTORS = {
    chatgpt: ['button[data-testid="stop-button"]'],
    gemini: ['button[aria-label="Stop response"]'],
    qwen: ['button[class*="stop"]:not([disabled])'],
    deepseek: ['div[role="button"][aria-label*="Stop"]:not([aria-disabled="true"])'],
    "google-ai": ['button[aria-label*="Stop"]'],
    generic: ['button[data-testid="stop-button"]'],
  };

  function isGenerating() {
    const site = detectSite();
    const selectors = STOP_SELECTORS[site] || STOP_SELECTORS.generic;
    for (const sel of selectors) {
      if (document.querySelector(sel)) return true;
    }
    return false;
  }

  function findInput() {
    const site = detectSite();
    const selectors = INPUT_SELECTORS[site] || INPUT_SELECTORS.generic;
    if (site === "google-ai") {
      // On Google AI Mode, prefer the lowest visible follow-up input (avoid top SERP search bar).
      let best = null;
      let bestTop = -1;
      for (const sel of selectors) {
        const nodes = document.querySelectorAll(sel);
        for (const el of nodes) {
          if (el.closest && el.closest("#mem0-extension-root")) continue;
          if (!isVisible(el)) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width < 120) continue;
          if (rect.top >= bestTop) {
            bestTop = rect.top;
            best = el;
          }
        }
        if (best) return best;
      }
      return null;
    }
    return firstVisible(selectors);
  }

  function findSendButton() {
    const site = detectSite();
    return firstVisible(SEND_SELECTORS[site] || SEND_SELECTORS.generic);
  }

  function getInputText(el) {
    if (!el) return "";
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      return el.value || "";
    }
    return (el.innerText || el.textContent || "").trim();
  }

  function setInputText(el, text) {
    if (!el) return false;
    el.focus();

    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
      if (descriptor && descriptor.set) {
        descriptor.set.call(el, text);
      } else {
        el.value = text;
      }
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    // Contenteditable editors (ProseMirror, Quill, Angular rich-textarea)
    try {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      selection.removeAllRanges();
      selection.addRange(range);

      const inserted = document.execCommand("insertText", false, text);
      if (inserted && (el.textContent || "").trim().length > 0) {
        return true;
      }
    } catch {
      // Fall through to DOM assignment below.
    }

    el.replaceChildren();
    const lines = String(text).split("\n");
    for (const line of lines) {
      const p = document.createElement("p");
      if (line) {
        p.textContent = line;
      } else {
        p.appendChild(document.createElement("br"));
      }
      el.appendChild(p);
    }
    el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function isInsideUserMessage(el) {
    return Boolean(
      el.closest('[data-message-author-role="user"], user-query, [data-role="user"], [data-aim-turn-role="user"], form'),
    );
  }

  function getAssistantMessages() {
    const site = detectSite();
    const selectors = ASSISTANT_SELECTORS[site] || ASSISTANT_SELECTORS.generic;
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      if (nodes.length === 0) continue;
      const list = [];
      for (let i = 0; i < nodes.length; i++) {
        if (!isInsideUserMessage(nodes[i])) list.push(nodes[i]);
      }
      if (list.length > 0) return list;
    }
    return [];
  }

  function stripMetaPromptFromText(text) {
    if (!text) return "";
    const catHeader = "Доступные категории:";
    const catIdx = text.lastIndexOf(catHeader);
    if (catIdx !== -1) {
      const afterHeader = text.slice(catIdx + catHeader.length);
      const lines = afterHeader.split("\n");
      let i = 0;
      // Skip blank lines and `- Category: desc` or `<ul><li>` rendered category lines belonging to our prompt.
      while (i < lines.length) {
        const trimmed = lines[i].trim();
        const isMem0Line = /^(?:[-*•]\s*)?\*{0,2}\[?MEM0\]?\*{0,2}(?::|\s+\[)/i.test(trimmed);
        if (isMem0Line) break;
        const looksLikePromptCatLine =
          trimmed === "" ||
          trimmed.startsWith("- ") ||
          /^[A-Za-zА-Яа-я0-9 &/_-]{2,40}:\s+\S/.test(trimmed);
        if (looksLikePromptCatLine) {
          i++;
        } else {
          break;
        }
      }
      return lines.slice(i).join("\n").trim();
    }

    const marker = "MEM0: [Категория 1, Категория 2] Краткий самодостаточный факт";
    const markerIdx = text.lastIndexOf(marker);
    if (markerIdx !== -1) {
      return text.slice(markerIdx + marker.length).trim();
    }
    return text.trim();
  }

  function getLatestAssistantText() {
    const msgs = getAssistantMessages();
    for (let i = msgs.length - 1; i >= 0; i--) {
      const txt = stripMetaPromptFromText(msgs[i].innerText || msgs[i].textContent || "");
      if (txt.length > 0) return txt;
    }
    return "";
  }

  function extractJsonCandidates(text) {
    const candidates = [];
    if (!text || !text.includes("mem0_facts")) return candidates;

    // 1. Balanced { ... } blocks mentioning mem0_facts (linear scan, no regex backtracking)
    const markerIdx = text.lastIndexOf('"mem0_facts"');
    if (markerIdx !== -1) {
      const openIdx = text.lastIndexOf("{", markerIdx);
      if (openIdx !== -1) {
        let depth = 0;
        let inString = false;
        let escaped = false;
        for (let i = openIdx; i < text.length; i++) {
          const ch = text[i];
          if (escaped) {
            escaped = false;
            continue;
          }
          if (ch === "\\") {
            escaped = true;
            continue;
          }
          if (ch === '"') {
            inString = !inString;
            continue;
          }
          if (!inString) {
            if (ch === "{") depth++;
            else if (ch === "}") {
              depth--;
              if (depth === 0) {
                candidates.push(text.slice(openIdx, i + 1));
                break;
              }
            }
          }
        }
      }
    }

    // 2. Linear fenced code block scan around ``` ... ```
    let pos = 0;
    while (pos < text.length) {
      const start = text.indexOf("```", pos);
      if (start === -1) break;
      const lineEnd = text.indexOf("\n", start + 3);
      if (lineEnd === -1) break;
      const end = text.indexOf("```", lineEnd + 1);
      if (end === -1) break;
      const block = text.slice(lineEnd + 1, end).trim();
      if (block.includes("mem0_facts")) candidates.push(block);
      pos = end + 3;
    }

    // 3. Raw trimmed text
    candidates.push(text.trim());
    return candidates;
  }

  const PLACEHOLDER_FACTS = new Set([
    "самодостаточный факт",
    "краткий самодостаточный факт",
    "<fact>",
    "...",
  ]);
  const IGNORED_CATEGORY_LABELS = new Set(["none", "нет", "без категории", "категория 1", "категория 2"]);

  function parseCategoryTagList(raw) {
    if (!raw) return [];
    return String(raw)
      .split(",")
      .map((c) => c.trim())
      .filter((c) => c && !IGNORED_CATEGORY_LABELS.has(c.toLowerCase()));
  }

  const PROMPT_LINE_PREFIXES = [
    "выпиши из нашего текущего диалога",
    "правила:",
    "оставляй только устойчивые факты",
    "игнорируй разовые вопросы",
    "каждый факт пиши одной самодостаточной",
    "не используй блоки кода и json",
    "доступные категории:",
  ];

  function isPromptBoilerplate(text) {
    const lower = text.trim().toLowerCase();
    if (!lower) return true;
    if (PLACEHOLDER_FACTS.has(lower)) return true;
    return PROMPT_LINE_PREFIXES.some((prefix) => lower.startsWith(prefix));
  }

  function parseMem0PlainLines(text) {
    const cleanText = stripMetaPromptFromText(text);
    if (!cleanText || !cleanText.toUpperCase().includes("MEM0")) return [];
    const results = [];
    const mem0LineRe =
      /^(?:[-*•]\s*|\d+[.)]\s*)?(?:\*{0,2}MEM0\*{0,2}\s*:\*{0,2}\s*(?:\[([^\]]*)\]\s*)?|\[MEM0\]\s*(?:\[([^\]]*)\]\s*:?\s*)?|\*{0,2}MEM0\*{0,2}\s+\[([^\]]+)\]\s*:?\s*)(.*)$/i;
    const lines = cleanText.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const match = mem0LineRe.exec(line);
      if (!match) continue;
      const rawCats = match[1] ?? match[2] ?? match[3] ?? "";
      let fact = (match[4] || "").trim();
      if (!fact && i + 1 < lines.length) {
        const nextLine = lines[i + 1].trim();
        if (nextLine && !mem0LineRe.test(nextLine)) {
          fact = nextLine;
          i++;
        }
      }
      if (!fact || isPromptBoilerplate(fact)) continue;
      const categories = parseCategoryTagList(rawCats);
      results.push({ fact, categories });
    }
    return results;
  }

  function normalizeFactEntry(entry) {
    if (typeof entry === "string") {
      const fact = entry.trim();
      return fact && !PLACEHOLDER_FACTS.has(fact.toLowerCase()) ? { fact, categories: [] } : null;
    }
    if (entry && typeof entry === "object") {
      const fact = String(entry.fact || entry.text || entry.memory || "").trim();
      if (!fact || PLACEHOLDER_FACTS.has(fact.toLowerCase())) return null;
      const rawCats = Array.isArray(entry.categories) ? entry.categories : [];
      const categories = rawCats.map((c) => String(c || "").trim()).filter(Boolean);
      return { fact, categories };
    }
    return null;
  }

  function parseMem0FactsJson(text) {
    for (const candidate of extractJsonCandidates(text)) {
      if (!candidate.includes("mem0_facts")) continue;
      try {
        const parsed = JSON.parse(candidate);
        if (parsed && Array.isArray(parsed.mem0_facts)) {
          const items = parsed.mem0_facts.map(normalizeFactEntry).filter(Boolean);
          if (items.length > 0) return items;
        }
      } catch {
        // Try next candidate.
      }
    }
    return [];
  }

  function parseBulletsFallback(text) {
    const cleanText = stripMetaPromptFromText(text);
    if (!cleanText) return [];
    const lines = cleanText.split("\n");
    const results = [];
    for (const rawLine of lines) {
      const line = rawLine.trim();
      const bulletMatch = /^(?:[-*•]|\d+[.)])\s+(.+)$/.exec(line);
      if (bulletMatch) {
        const cleaned = bulletMatch[1].replace(/^\*\*|\*\*$/g, "").trim();
        if (cleaned.length >= 16 && !cleaned.endsWith(":") && !isPromptBoilerplate(cleaned)) {
          results.push({ fact: cleaned, categories: [] });
        }
      }
    }
    return results;
  }

  function extractItemsFromText(raw) {
    const cleaned = stripMetaPromptFromText(raw);
    const hasPlain = cleaned.toUpperCase().includes("MEM0");
    const hasJson = cleaned.includes("mem0_facts");
    if (!hasPlain && !hasJson) return [];
    const items = hasPlain ? parseMem0PlainLines(cleaned) : [];
    return items.length > 0 ? items : (hasJson ? parseMem0FactsJson(cleaned) : []);
  }

  function findDetectedFactsOnPage() {
    const msgs = getAssistantMessages();
    for (let i = msgs.length - 1; i >= 0; i--) {
      const raw = msgs[i].innerText || msgs[i].textContent || "";
      const items = extractItemsFromText(raw);
      if (items.length > 0) {
        return { items, rawText: stripMetaPromptFromText(raw), fromMarker: true };
      }
    }

    if (detectSite() === "google-ai") {
      const mainContainer = document.querySelector('[role="main"], #rcnt');
      if (mainContainer) {
        const raw = mainContainer.innerText || mainContainer.textContent || "";
        const items = extractItemsFromText(raw);
        if (items.length > 0) {
          return { items, rawText: stripMetaPromptFromText(raw), fromMarker: true };
        }
      }
    }
    return null;
  }

  root.Mem0SiteAdapter = {
    detectSite,
    isSupportedPageActive,
    isGenerating,
    findInput,
    findSendButton,
    getInputText,
    setInputText,
    getLatestAssistantText,
    parseMem0PlainLines,
    parseMem0FactsJson,
    parseBulletsFallback,
    findDetectedFactsOnPage,
  };
})(globalThis);
