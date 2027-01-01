# Gemini Chat Cleaner · Gemini 对话清理助手

[English](#english) | [中文](#中文)






---

## English

**Gemini Chat Cleaner** is a lightweight (~87 KB minified pure IIFE), zero-dependency, local-only Chrome / Edge Manifest V3 extension that lets you fetch your **full** Google Gemini conversation history, filter and batch-select chats safely, export conversations to **Markdown ZIP** backups, and bulk-delete unwanted threads without brittle DOM clicking.

### Why This Extension?
- **No fragile DOM click hacks**: Calls Gemini's same-origin `batchexecute` RPCs (`MaZiqc`, `hNvQHb`, `GzXR5e`) directly via a `MAIN`/`ISOLATED` dual-world bridge—immune to UI language changes and Angular DOM updates.
- **Full history beyond the sidebar**: Cursor-paginates all conversations (supporting both default and `/u/N/` multi-account paths) instead of being limited to the ~20–25 chats loaded in the sidebar.
- **Zero telemetry, minimal permissions**: Runs 100% locally with only `https://gemini.google.com/*` host permission and a Shadow DOM drawer that never pollutes Gemini's styles.

### Key Features (`v0.2.0`)
- **Search & Multi-Select**: 150ms debounced keyword/regex search, 60-item windowed rendering for 1,000+ chats, Select All / Invert / Clear, and `Shift + Click` range selection.
- **Pinned Protection (Fail-Safe)**: Pinned conversations are locked from selection by default (including Fail-Safe locking if metadata format changes).
- **Safe Rate-Limited Bulk Delete**: Serial queue with jittered throttling (`450ms ± 150ms`), exponential backoff retries, per-item timeout circuit breaker, failure retry, and High-Risk Confirmation (`>= 20` chats or any pinned chat requires a 3-second cooldown or typing exact count `N`).
- **Export to Markdown ZIP Before Deleting**: Reads full turns via `hNvQHb` (automatically reverses raw newest-first turns into chronological order), formats clean YAML-frontmatter Markdown, packs a zero-dependency UTF-8 Store-mode ZIP, and **automatically blocks deletion if any export fails**.
- **Draft-Safe & Keyboard-Friendly**: Never force-reloads your active tab after deletion (shows a one-click sidebar sync banner instead); `Esc` priority stack aborts active queues → closes modals → hides the panel; `⚙` modal supports hot-overriding `rpcId`s.
- **V2 additions**: full-history truncation fix with cursor resume + de-dup; time-range presets / sort / short-title chips; "select all unpinned"; direct-delete danger zone with a page-corner progress capsule and resume-delete; bilingual UI (中文/English); built-in connectivity diagnostics; `check-bundle-size` CI gate.

### Quick Install (Chrome / Edge)
1. Download the release package and unzip it locally (or build from source below).
2. Open `chrome://extensions/` (or `edge://extensions/`) and enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `dist/` folder.
4. Open or refresh `https://gemini.google.com/app`, then click the blue extension icon in the browser toolbar.

### Local Development & Testing
```bash
npm install
npm run compile    # Strict TypeScript type check (tsc --noEmit)
npm run test:run   # Vitest unit tests (70/70)
npm run build      # esbuild standalone IIFE bundles -> dist/
npm run check:iife # Verify zero top-level import/export in MV3 bundles
```

---

## 中文

**Gemini 对话清理助手（gemini-chat-cleaner）** 是一款极致轻量（纯 IIFE 打包约 87 KB）、零外部运行时依赖、纯本地开源的 Chrome / Edge Manifest V3 扩展。通过同源 `batchexecute` RPC 突破 Gemini 侧边栏懒加载限制，提供**全量历史检索、置顶保护、Markdown ZIP 一键导出备份与限流安全批量删除**。

### 核心优势
- **彻底告别易卡死的 DOM 模拟点击**：通过 `MAIN`/`ISOLATED` 双世界 `PING/PONG` 桥接直调同源接口（`MaZiqc` / `hNvQHb` / `GzXR5e`），无视中英文界面切换与 Google 前端改版。
- **突破侧栏懒加载限制**：通过游标分页拉取账号全量历史对话（兼容默认账号与 `/u/N/` 多账号），不再受限于侧栏默认的 20–25 条。
- **纯本地、最小权限、零样式污染**：无任何开发者后台，仅申请 `https://gemini.google.com/*` 权限；面板挂载在 Shadow DOM 内，绝不破坏 Gemini 原生布局。

### 功能清单（`v0.2.0`）
- **搜索与高效多选**：150ms 防抖关键词 / 正则搜索、60 条/批窗口化渲染（千条对话流畅滚动）、全选 / 反选 / 清空、`Shift + 点击` 区间连选。
- **置顶保护锁（Fail-Safe）**：默认锁定置顶对话禁止勾选；当置顶字段格式异常时自动按 Fail-Safe 策略视为置顶锁定。
- **限流批量删除与高危护栏**：通用串行限流队列 `serialQueue`（450ms±150ms 随机抖动、指数退避重试、单条超时熔断、失败项保留一键重试）；高危批次（`>= 20` 条或含置顶）强制 **3 秒冷却或输入待删数量 N 解锁**。
- **删前一键导出 Markdown ZIP**：通过 `hNvQHb` 读取对话轮次（自动将原始倒序反转为时间正序，支持富文本/附件容错），生成带 YAML Frontmatter 的 Markdown 并零依赖打包为 UTF-8 ZIP；**「导出并删除」中只要任一条导出失败即自动阻断删除**，`> 100` 条提供内存提醒，60 秒延迟释放 Blob 防大文件截断。
- **草稿保护与快捷操作**：删除后绝不强行刷新页面（提供「一键刷新同步侧栏」提示条）；`Esc` 优先级栈依次响应 **中止队列 > 关闭弹窗 > 收起面板**；右上角 `⚙` 支持经正则校验的 `rpcId` 热覆盖。
- **V2 新增**：修复全量加载截断（断点续拉 + 去重）；时间范围预设 / 排序 / 短标题芯片；「全选全部非置顶」；危险区「直接删除·不导出」+ 页面角落实时进度胶囊 + 断点续删；中英双语界面；内置连通性诊断；`check-bundle-size` 体积门禁。

### 安装与使用（Chrome / Edge）
1. 下载并解压发布包（或按下方命令自行构建）。
2. 打开 `chrome://extensions/`（或 `edge://extensions/`），开启右上角 **开发者模式**。
3. 点击 **加载未打包的扩展程序**，选择目录中的 **`dist/`** 文件夹。
4. 打开或刷新 `https://gemini.google.com/app`，点击浏览器右上角蓝色三条纹扩展图标即可呼出面板。

### 本地开发与验证
```bash
npm install
npm run compile    # TypeScript 严格类型检查
npm run test:run   # Vitest 单元测试 (70/70)
npm run build      # esbuild 独立 IIFE 打包 -> dist/
npm run check:iife # 校验 MV3 产物零顶层 import/export
```

## Privacy & CWS · 隐私与商店合规

- [docs/PRIVACY.md](docs/PRIVACY.md) — single purpose, local-only, zero external network requests, `gcc_v2_` localStorage preferences.
- [docs/CWS_SUBMISSION.md](docs/CWS_SUBMISSION.md) — permissions, `world:"MAIN"` same-origin read context, and bilingual store listing.

## License
MIT
