# Changelog — gemini-chat-cleaner

## [0.2.0-rc.1] - 2026-12-31 (Pending Gate 3 Real-Chrome Sign-off)

### Slice 4 — Markdown ZIP 导出与删前备份
- 新增 `src/protocol/readChat.ts`：解析 `hNvQHb` 对话轮次（按 Gate 0 实测将时间倒序反转为正序），支持附件/富文本容错。
- 新增 `src/exporter/toMarkdown.ts`：生成带 YAML Frontmatter 的标准 Markdown 与跨平台安全文件名。
- 新增 `src/exporter/storeZip.ts`：零依赖 Store 模式（Method 0 + UTF-8 Flag + IEEE CRC-32）ZIP 打包器。
- 新增 `src/exporter/exportAndDelete.ts`：复用限流队列（300ms±100ms），支持 `>100` 条内存提醒、60s 延迟释放 ObjectURL 及**导出失败自动阻断删除**。

### Slice 3 — 通用限流删除队列与高危确认
- 新增 `src/queue/serialQueue.ts`：支持随机抖动间隔、指数退避重试、单条超时熔断、`AbortSignal` 中止与失败列表保留重试。
- 新增 `src/protocol/deleteChat.ts`：`GzXR5e` 限流删除（450ms±150ms）与高危批次判定（`>=20` 条或含置顶）。
- 新增 `src/shared/rpcConfig.ts`：基于 `localStorage` 的 `rpcId` 热覆盖与 `/^[A-Za-z0-9]{5,8}$/` 严格校验（零额外权限）。
- 在 Shadow DOM 面板接入高危二次确认弹窗（3 秒冷却或输入待删数量 N 解锁）、`Esc` 优先级栈（中止队列 > 关弹窗 > 收起面板）及非破坏性“一键刷新同步侧栏”提示条。

### Slice 2 — 搜索筛选、窗口化渲染与多选交互
- 新增 `src/selection/filterStore.ts`：关键词/正则搜索（150ms 防抖）、全选/反选/清空、`Shift` 区间连选、默认置顶保护锁与 60 条/批窗口化渲染。

### Slice 1 — 工程骨架、双世界桥接与全量列表面板
- `esbuild` 独立 IIFE 构建 + `check:iife` + GitHub Actions CI + 敏感词扫描。
- `accountPath` + `batchexecute` + `listChats`（`MaZiqc` 全量分页 + 置顶 Fail-Safe）。
- `MAIN`/`ISOLATED` 双世界 `PING/PONG` 异步就绪握手与 Shadow DOM 独立抽屉面板。
