/* Site-specific DOM adapters for ChatGPT, Gemini, Qwen, and DeepSeek. */
(function (root) {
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
    return "generic";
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
    generic: [
      '[data-message-author-role="assistant"]',
      ".markdown",
    ],
  };

  const STOP_SELECTORS = {
    chatgpt: [
      'button[data-testid="stop-button"]',
      'button[aria-label*="Stop generating"]',
      'button[aria-label*="Stop streaming"]',
      'button[aria-label*="Остановить"]',
    ],
    gemini: [
      'button[aria-label*="Stop response"]',
      'button[aria-label*="Stop"]',
    ],
    qwen: [
      'button[aria-label*="Stop"]',
      'button[class*="stop"]',
    ],
    deepseek: [
      'div[role="button"][aria-label*="Stop"]',
      'button[aria-label*="Stop"]',
    ],
    generic: [
      'button[data-testid="stop-button"]',
      'button[aria-label*="Stop"]',
    ],
  };

  function isGenerating() {
    const site = detectSite();
    return Boolean(firstVisible(STOP_SELECTORS[site] || STOP_SELECTORS.generic));
  }

  function findInput() {
    const site = detectSite();
    return firstVisible(INPUT_SELECTORS[site] || INPUT_SELECTORS.generic);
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

    el.innerHTML = "";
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
      el.closest('[data-message-author-role="user"], user-query, [data-role="user"]'),
    );
  }

  function getAssistantMessages() {
    const site = detectSite();
    const selectors = ASSISTANT_SELECTORS[site] || ASSISTANT_SELECTORS.generic;
    for (const sel of selectors) {
      const list = Array.from(document.querySelectorAll(sel)).filter(
        (el) => !isInsideUserMessage(el) && (el.textContent || "").trim().length > 0,
      );
      if (list.length > 0) return list;
    }
    return [];
  }

  function getLatestAssistantText() {
    const msgs = getAssistantMessages();
    if (msgs.length === 0) return "";
    const last = msgs[msgs.length - 1];
    return (last.innerText || last.textContent || "").trim();
  }

  function extractJsonCandidates(text) {
    const candidates = [];
    if (!text) return candidates;

    // 1. Fenced code blocks ```json ... ``` or ``` ... ```
    const fenceRe = /```(?:json)?\s*([\s\S]*?)```/gi;
    let match;
    while ((match = fenceRe.exec(text)) !== null) {
      if (match[1]) candidates.push(match[1].trim());
    }

    // 2. Balanced { ... } blocks mentioning mem0_facts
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

    // 3. Raw trimmed text
    candidates.push(text.trim());
    return candidates;
  }

  const PLACEHOLDER_FACTS = new Set(["самодостаточный факт", "<fact>", "..."]);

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
    if (!text) return [];
    const lines = text.split("\n");
    const results = [];
    for (const rawLine of lines) {
      const line = rawLine.trim();
      const bulletMatch = /^(?:[-*•]|\d+[.)])\s+(.+)$/.exec(line);
      if (bulletMatch) {
        const cleaned = bulletMatch[1].replace(/^\*\*|\*\*$/g, "").trim();
        if (cleaned.length >= 12) {
          results.push({ fact: cleaned, categories: [] });
        }
      }
    }
    return results;
  }

  function findDetectedFactsOnPage() {
    const msgs = getAssistantMessages();
    for (let i = msgs.length - 1; i >= Math.max(0, msgs.length - 3); i--) {
      const text = (msgs[i].textContent || "").trim();
      const items = parseMem0FactsJson(text);
      if (items.length > 0) {
        return { items, rawText: text, fromMarker: true };
      }
    }
    return null;
  }

  root.Mem0SiteAdapter = {
    detectSite,
    isGenerating,
    findInput,
    findSendButton,
    getInputText,
    setInputText,
    getLatestAssistantText,
    parseMem0FactsJson,
    parseBulletsFallback,
    findDetectedFactsOnPage,
  };
})(globalThis);
