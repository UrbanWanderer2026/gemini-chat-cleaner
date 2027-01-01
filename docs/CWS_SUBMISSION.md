# Chrome Web Store Submission Notes · CWS 提审说明

Use this checklist when submitting **gemini-chat-cleaner** to the Chrome Web Store.
提审 **gemini-chat-cleaner** 到 Chrome 应用商店时，请对照本清单。

## 1. Single Purpose · 单一用途

The extension does one thing: manage the signed-in user's **own** Gemini
conversation history (full list fetch, filter/select, optional Markdown ZIP
export, bulk delete). There is no unrelated feature, no social sharing, no
account management, and no bundled code.

扩展只做一件事：管理当前登录用户**自己的** Gemini 对话历史（全量拉取、筛选勾选、可选 Markdown ZIP 导出、批量删除）。没有无关功能，没有社交分享，没有账号管理，也没有捆绑代码。

## 2. Permissions & Host Access · 权限与主机访问

- `permissions`: **none added** (no `storage`, no `tabs`, no `activeTab`).
- `host_permissions`: locked to `["https://gemini.google.com/*"]` only.

- `permissions`：**零新增**（无 `storage`、无 `tabs`、无 `activeTab`）。
- `host_permissions`：仅锁定为 `["https://gemini.google.com/*"]`。

## 3. Zero External Network Requests · 零外部网络请求

The extension makes **no** requests to any domain other than
`https://gemini.google.com/*`, and those requests are **same-origin** (carrying
your existing session). There is no remote code, no analytics, no CDN, no
telemetry, and no third-party library at runtime.

扩展**不会**向 `https://gemini.google.com/*` 之外的任何域名发起请求；对 Gemini 的请求均为**同源**请求（复用你现有会话）。没有远程代码、没有统计、没有 CDN、没有遥测，运行时也没有任何第三方库。

## 4. `world: "MAIN"` Same-Origin Read Context · `world:"MAIN"` 同源读取上下文说明

The content scripts run in two worlds:

- **`ISOLATED` world** (default content script): renders the Shadow DOM panel
  and drives the user interface. It cannot see the page's JavaScript objects.
- **`MAIN` world** (`mainWorld.js`): exists **only** to read the page's
  in-memory `WIZ_global_data` (your login session/CSRF token) and to forward
  same-origin `batchexecute` HTTP requests. It is **not** used to inspect other
  sites, read credentials from storage, or exfiltrate data — every value it
  reads is used in-place to construct a same-origin request on
  `https://gemini.google.com/*`, and nothing is persisted.

内容脚本运行在两个世界中：

- **`ISOLATED`（隔离）世界**：默认内容脚本，负责渲染 Shadow DOM 面板与驱动 UI，无法访问页面的 JS 对象。
- **`MAIN`（主）世界**（`mainWorld.js`）：**仅**用于读取页面内存中的 `WIZ_global_data`（你的登录会话 / CSRF token），并转发同源 `batchexecute` HTTP 请求。它**不**用于窥探其他网站、不从存储读取凭证、也不外传数据——它读取的每个值都只在原地用于构造指向 `https://gemini.google.com/*` 的同源请求，且不进行任何持久化。

## 5. Bilingual Store Listing (draft) · 商店文案（中英草稿）

**English**

> **Gemini Chat Cleaner** — fetch your *full* Gemini conversation history,
> filter and batch-select safely, export selected chats to Markdown ZIP
> backups, and bulk-delete unwanted threads — all locally on the page, with no
> external requests and no telemetry. Pinned chats are protected by default,
> and irreversible deletes are guarded by a high-risk confirmation.

**中文**

> **Gemini 对话清理助手** —— 拉取你的 *全量* Gemini 对话历史，安全筛选与批量勾选，按需导出 Markdown ZIP 备份，并批量删除不需要的对话。全部在页面本地完成，零外部请求、零遥测。默认保护置顶对话，不可逆删除均有高危确认护栏。

## 6. Reviewer Test Path · 审核测试路径

1. Sign in to `https://gemini.google.com/app`.
2. Open the panel (toolbar icon). It lists your conversations.
3. Filter by keyword / time range, select chats (pinned chats stay locked).
4. "Export MD" downloads a ZIP of the selected chats.
5. "Direct delete" requires high-risk confirmation (3s cooldown or typing the
   count) for `>= 20` or pinned batches.

1. 登录 `https://gemini.google.com/app`。
2. 点击工具栏图标打开面板，面板会列出你的对话。
3. 按关键词 / 时间范围筛选并勾选（置顶对话默认锁定）。
4. 点「导出 MD」会下载所选对话的 ZIP 备份。
5. 「直接删除」对 `>= 20` 条或含置顶的批次强制高危确认（3 秒冷却或输入数量）。

## 7. Non-goals (intentionally excluded) · 明确排除项

- No custom folder / label management.
- No custom regex-template CRUD panel.
- No auto-refresh after deletion (draft protection).

- 不做自定义文件夹 / 标签管理。
- 不做自定义正则模板的 CRUD 面板。
- 删除后绝不自动刷新页面（草稿保护）。
