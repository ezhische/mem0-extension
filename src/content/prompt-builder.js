/* Prompt & context formatting helpers for Mem0 Self-Hosted Assistant. */
(function (root) {
  function buildExtractionPrompt(categories) {
    const catList = Array.isArray(categories) && categories.length > 0
      ? categories
          .map((c) => (c.description ? `- "${c.name}": ${c.description}` : `- "${c.name}"`))
          .join("\n")
      : '- "Preferences"\n- "Work & Projects"\n- "Infrastructure & Ops"\n- "Personal & Life"\n- "Decisions & Plans"';

    return [
      "Извлеки из нашего текущего диалога только долговечные, переиспользуемые факты, которые стоит сохранить в мою общую долговременную память (Mem0).",
      "",
      "Правила:",
      "1. Включай только устойчивые факты о пользователе, проектах, архитектуре, инфраструктуре, предпочтениях, принятых решениях и договорённостях.",
      "2. Игнорируй разовые вопросы, отладочные логи, фрагменты кода, временное состояние и любые секреты (пароли, токены, API-ключи).",
      "3. Каждый факт сформулируй как одно короткое самодостаточное утверждение на языке диалога (укажи название проекта/сервиса и конкретные даты, если они важны).",
      "4. Для каждого факта подбери 1–2 подходящие категории строго из списка ниже:",
      catList,
      "",
      "Верни ответ СТРОГО в одном JSON-блоке вида:",
      "```json",
      "{",
      '  "mem0_facts": [',
      '    { "fact": "Самодостаточный факт", "categories": ["Work & Projects"] }',
      "  ]",
      "}",
      "```",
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
