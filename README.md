# Mem0 Self-Hosted Browser Extension

Chrome / Chromium (Manifest V3) extension for using your self-hosted [Mem0](https://github.com/ezhische/mem0) memory server in web AI chats that do not support MCP directly:

- **ChatGPT** (`chatgpt.com`, `chat.openai.com`)
- **Google Gemini** (`gemini.google.com`)
- **Google Search AI Mode** (`google.com/search` / `google.ru/search` with `udm=50` or `/aimode`)
- **Qwen Chat** (`chat.qwen.ai`)
- **DeepSeek Chat** (`chat.deepseek.com`)

## Features

- **Context injection (`Контекст` / `Alt+M`)**: Searches your Mem0 server (`POST /search`) with optional category filtering (`GET /categories`), lets you check/uncheck relevant facts, and prepends them cleanly to your chat input.
- **Chat-assisted fact extraction (`Собрать факты` / `Alt+Shift+M`)**: Inserts a structured meta-prompt (using your live categories) asking the current chat to summarize durable, standalone facts from the conversation into a `mem0_facts` JSON block. By default, it only inserts the prompt so you stay in control (optional auto-send toggle in Settings).
- **Review & Save modal (`Сохранить (N)` / `Из ответа`)**: Automatically highlights when a `mem0_facts` block appears in the assistant's reply (with a bullet-list/raw-text fallback), lets you edit facts, adjust category chips, and toggle server-side deduplication (`infer=true/false`) before saving to `POST /memories`.
- **Popup & Context Menu**: Search/browse/delete memories, quick-save notes with category tags, and right-click **"Save selection to Mem0"** on any webpage.

## Installation (Unpacked)

1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository folder.
4. Click the Mem0 extension icon → **Settings**:
   - **API Base URL**: e.g. `https://mem.ezhische.ru/api/v1`
   - **API Key**: your `X-API-Key`
   - **User ID**: e.g. `ezhische`
   - Click **Test Connection**.
