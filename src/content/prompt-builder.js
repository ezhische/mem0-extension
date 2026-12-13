/* Prompt & context formatting helpers for Mem0 Self-Hosted Assistant. */
(function (root) {
  function buildExtractionPrompt(categories) {
    const catList = Array.isArray(categories) && categories.length > 0
      ? categories
          .map((c) => (c.description ? `- ${c.name}: ${c.description}` : `- ${c.name}`))
          .join("\n")
      : "- Preferences\n- Work & Projects\n- Infrastructure & Ops\n- Personal & Life\n- Decisions & Plans";

    return [
      "Выпиши из нашего текущего диалога только долговечные, переиспользуемые факты, которые стоит сохранить в мою общую долговременную память.",
      "",
      "Правила:",
      "1. Оставляй только устойчивые факты о пользователе, проектах, архитектуре, инфраструктуре, предпочтениях, решениях и договорённостях.",
      "2. Игнорируй разовые вопросы, отладочные логи, куски кода, временный прогресс и любые секреты (пароли, токены, API-ключи).",
      "3. Каждый факт пиши одной самодостаточной строкой на языке диалога (с явным названием проекта/сервиса и датой, если она важна).",
      "4. Не используй блоки кода и JSON — выведи ТОЛЬКО плоские строки строго в таком формате (подбери 1–2 категории из списка ниже):",
      "MEM0: [Категория 1, Категория 2] Краткий самодостаточный факт",
      "",
      "Доступные категории:",
      catList,
    ].join("\n");
  }

  function formatContextBlock(memories, existingDraft) {
    const lines = memories
      .map((m) => {
        const cats = Array.isArray(m.metadata?.categories) && m.metadata.categories.length > 0
          ? ` [${m.metadata.categories.join(", ")}]`
          : "";
        return `- ${m.memory}${cats}`;
      })
      .join("\n");

    const block = `[Контекст из моей памяти Mem0]\n${lines}`;
    const trimmedDraft = String(existingDraft || "").trim();
    return trimmedDraft ? `${block}\n\n${trimmedDraft}` : `${block}\n\n`;
  }

  root.Mem0PromptBuilder = {
    buildExtractionPrompt,
    formatContextBlock,
  };
})(globalThis);
