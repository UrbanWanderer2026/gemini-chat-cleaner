# gemini-chat-cleaner (Gemini 对话清理助手)

**v0.2.0 正式版** — 轻量（~88.5 KB 纯 IIFE）、开源、纯本地运行的 Chrome / Edge Manifest V3 扩展。通过同源 `batchexecute` RPC 突破 Gemini 侧边栏懒加载限制，提供全量历史检索、置顶保护、Markdown ZIP 导出备份与限流安全批量删除。

## 核心特性

- **全量历史拉取**：通过 `MaZiqc` 游标分页拉取全量对话（兼容默认账号与 `/u/N/` 多账号），支持 150–250ms 限流与随时中止。
- **高效筛选与多选**：150ms 防抖关键词/正则搜索、60 条/批窗口化渲染、全选/反选/清空、`Shift` 区间连选、默认置顶保护锁（Fail-Safe）。
- **安全批量删除**：通用串行限流队列 `serialQueue`（450ms±150ms 抖动、指数退避、超时熔断、失败重试）、高危批次二次确认（`>=20` 条或含置顶需 3 秒冷却或输入待删数量 N 解锁）、`Esc` 优先级栈、删后非破坏性侧栏同步提示（保护草稿）。
- **删前一键导出 Markdown ZIP**：通过 `hNvQHb` 读取对话轮次（自动倒序转正序 + 富文本容错），零依赖 Store 模式 UTF-8 ZIP 打包；导出失败自动阻断删除；`>100` 条导出前内存提醒；60 秒延迟释放 Blob防截断。
- **极简权限与零污染**：仅申请 `https://gemini.google.com/*`，Shadow DOM 样式完全隔离，支持 `⚙` 面板热覆盖 `rpcId`。

## 本地开发与验证

```bash
npm install
npm run compile    # TypeScript 严格类型检查
npm run test:run   # Vitest 单元测试 (33/33)
npm run build      # esbuild 独立 IIFE 打包 -> dist/
npm run check:iife # 校验零顶层 import/export
```

## 加载到 Chrome / Edge

1. 打开 `chrome://extensions/`（或 `edge://extensions/`），开启右上角 **开发者模式**。
2. 点击 **加载未打包的扩展程序**，选择本仓库中的 `dist/` 目录。
3. 打开或刷新 `https://gemini.google.com/app`，点击浏览器右上角蓝色图标即可呼出面板。
