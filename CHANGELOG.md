# Changelog — gemini-chat-cleaner

## [Unreleased] — V2

### Slice 0 — MaZiqc 全量加载修复与断点续拉
- 修正 `MaZiqc` 请求载荷为实测有效的 `[pageSize, cursor, [null, null, 1, null, null, null, null, null, null, 1]]`，修复 V1 载荷被服务端截断在 9 条的问题。
- `fetchAllChats` 返回 `FetchAllChatsResult`（含 `loadEndReason` / `nextCursor` / `pagesFetched` / `error?`），支持 `startCursor` 与 `existingIds` 断点续拉去重。
- 面板状态栏按加载完结原因显示文案，并在触达上限时提供「继续加载」入口。

### Slice 1 — 深模块拆分、中英双语与无障碍
- 新增 `src/shared/prefs.ts`（`gcc_v2_` 命名空间 + try/catch 降级）、`src/ui/i18n.ts`（中英双语字典 + 语言检测 + 插值）、`src/ui/state.ts`、`src/ui/confirmModal.ts`、`src/ui/settingsDrawer.ts`，将 `panel.ts` 瘦身为主装配层。
- 面板与确认弹窗显式标注当前账号路径；弹窗补齐 `role="dialog"` / `aria-modal` / Tab 焦点陷阱 / 焦点回退与 `:focus-visible`。
- 新增 `scripts/check-bundle-size.mjs`（>120 KB 非 0 退出、>110 KB 告警）并接入 package.json 与 CI；构建启用 esbuild 内置压缩以守住体积预算。

### Slice 2 — 时间筛选、直接全删、进度胶囊与断点续删
- `filterStore` 新增时间预设（all/older_7d/30d/90d/custom）、正倒序排序、短标题芯片、`selectAllUnpinned()` 与 `getSelectionSummary()`；缺失 `updatedAt` 的条目在时间筛选下默认不匹配（宁漏删不错删）。
- 新增 `src/queue/deleteSession.ts`：`reconcileDeleteSession`（成功项移除、失败与未执行项保持勾选）与 `formatDeletionSummaryText`（一键复制待删清单）。
- 操作栏物理隔离「安全区（导出/导出并删除）」与「危险区（直接删除·不导出）」；确认弹窗展示正向安全锚点与「复制待删标题摘要」。
- 删除运行中支持最小化为页面角落实时进度胶囊（已完成/总数 + 停止 + 点击展开），`Esc` 不再干扰 Gemini 原生输入框；队列熔断/中止后失败与未执行项保持勾选并提供「继续清理剩余 X 条」。

### Slice 3 — 协议诊断自救与 CWS 合规文档
- 新增 `src/protocol/probe.ts`：`probeListConnectivity`（pageSize=1 只读探针，请求前校验 rpcId `/^[A-Za-z0-9]{5,8}$/`）。
- 设置抽屉新增默认折叠的「高级排查」区块（复制 batchexecute 过滤词、接口连通性测试）；主面板遇 `PARSE_ERROR` 或连续 HTTP 400 时错误横幅提供一键直达。
- 新增 `docs/PRIVACY.md` 与 `docs/CWS_SUBMISSION.md`（单一用途、零外部网络请求、`world:"MAIN"` 同源读取上下文说明与中英商店文案）。

## [0.2.0] - 2026-12-31 (Gate 3 Approved)

### Slice 4 — Markdown ZIP 导出与删前备份
- 新增 `src/protocol/readChat.ts`：解析 `hNvQHb` 对话轮次（按 Gate 0 实测将时间倒序反转为正序），支持附件/富文本容错。
- 新增 `src/exporter/toMarkdown.ts`：生成带 YAML Frontmatter 的标准 Markdown 与跨平台安全文件名。
- 新增 `src/exporter/storeZip.ts`：零依赖 Store 模式（Method 0 + UTF-8 Flag + IEEE CRC-32）ZIP 打包器。
- 新增 `src/exporter/exportAndDelete.ts`：复用限流队列（300ms±100ms），支持 `>100` 条内存提醒、60s 延迟释放 ObjectURL 及**导出失败自动阻断删除**。

### Slice 3 — 通用限流删除队列与高危确认
- 新增 `src/queue/serialQueue.ts`：支持随机抖动间隔、指数退避重试、单条超时熔断、`AbortSignal` 中止与失败列表保留重试。
- 新增 `src/protocol/deleteChat.ts`：`GzXR5e` 限流删除（450ms±150ms）与高危批次判定（`>=20` 条或含置顶）。
- 新增 `src/shared/rpcConfig.ts`：基于同源 `localStorage` 的 `rpcId` 热覆盖与 `/^[A-Za-z0-9]{5,8}$/` 严格校验（零新增权限）。
- 在 Shadow DOM 面板接入高危二次确认弹窗（3 秒冷却或输入待删数量 N 解锁）、`Esc` 优先级栈（中止队列 > 关弹窗 > 收起面板）及非破坏性“一键刷新同步侧栏”提示条。

### Slice 2 — 搜索筛选、窗口化渲染与多选交互
- 新增 `src/selection/filterStore.ts`：关键词/正则搜索（150ms 防抖）、全选/反选/清空、`Shift` 区间连选、默认置顶保护锁与 60 条/批窗口化渲染。

### Slice 1 — 工程骨架、双世界桥接与全量列表面板
- `esbuild` 独立 IIFE 构建 + `check:iife` + GitHub Actions CI + 敏感词扫描。
- `accountPath` + `batchexecute` + `listChats`（`MaZiqc` 全量分页 + 置顶 Fail-Safe）。
- `MAIN`/`ISOLATED` 双世界 `PING/PONG` 异步就绪握手与 Shadow DOM 独立抽屉面板。
