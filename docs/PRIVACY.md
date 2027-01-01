# Privacy Policy · 隐私说明

*This document applies to the **gemini-chat-cleaner** browser extension (Chrome / Edge Manifest V3).*
*本文档适用于 **gemini-chat-cleaner**（Gemini 对话清理助手）浏览器扩展。*

## Single Purpose · 单一用途

The extension has exactly one purpose: help you manage **your own** Google Gemini
conversation history — fetch the full list, filter/select, optionally export
selected conversations to a Markdown ZIP backup, and bulk-delete them — entirely
on the page you already have open.

本扩展只有一个用途：在你已经打开的 Gemini 页面上，帮你管理**你自己**的对话历史——拉取全量列表、筛选勾选、按需导出 Markdown ZIP 备份，并进行批量删除。所有操作都在当前页面本地完成。

## What Data Is Accessed · 访问了哪些数据

- **Conversation metadata** (title, chat id, last-updated time, pinned flag) for
  the currently signed-in account, via Gemini's own same-origin `batchexecute`
  interface.
- **Conversation content** is read **only** when you explicitly click "Export".
  Deletion uses Gemini's own interface; the extension never reads chat content
  during a plain "Delete" operation.

- **当前登录账号的对话元数据**（标题、对话 ID、更新时间、置顶标记），通过 Gemini 自身的同源 `batchexecute` 接口读取。
- **对话正文**仅在您主动点击「导出」时才会读取。「直接删除」走 Gemini 自身删除接口，不会读取对话正文。

## What Is NOT Collected · 不收集什么

- **No telemetry, no analytics, no ads, no tracking.** There is no developer
  backend and no third-party service.
- **Zero external network requests.** Every network request is a same-origin
  request to `https://gemini.google.com/*` using your existing session. Nothing
  ever leaves Google's domain.
- **No cookies, tokens, or conversation content are stored or transmitted
  anywhere.** Login credentials (e.g. the `SNlM0e` CSRF token) are read from the
  page's own in-memory state only to sign same-origin requests, and are never
  persisted or logged.

- **无遥测、无统计、无广告、无追踪**：没有开发者后台，也没有任何第三方服务。
- **零外部网络请求**：所有网络请求都是基于你现有会话、指向 `https://gemini.google.com/*` 的同源请求，数据不会离开 Google 域名。
- **不存储、不外传任何 Cookie / Token / 对话正文**：登录凭证（如 `SNlM0e` CSRF token）仅从页面自身内存中读取、用于签署同源请求，从不持久化，也从不记录。

## Local Preferences · 本地偏好

Your language preference, floating-button toggle, and optional RPC-id overrides
are stored only in the page's own `localStorage` under the `gcc_v2_` namespace.
They never leave your browser.

语言偏好、悬浮按钮开关与可选的接口标识热覆盖仅保存在页面自身的 `localStorage` 中（`gcc_v2_` 命名空间），不会离开你的浏览器。

## Permissions · 权限

The extension requests **no** `storage` permission and **no** host permission
beyond `https://gemini.google.com/*`. It does not read other sites, tabs, or
browsing history.

本扩展**不申请** `storage` 权限，`host_permissions` 仅锁定为 `https://gemini.google.com/*`，不读取其他网站、标签页或浏览历史。

## Data Retention & Deletion · 数据留存与删除

The extension stores nothing on any server. Uninstalling the extension removes
all of its local code and preferences.

扩展不在任何服务器上留存数据。卸载扩展即移除其全部本地代码与偏好。
