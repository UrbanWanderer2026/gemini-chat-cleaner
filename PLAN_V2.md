# PLAN_V2 — gemini-chat-cleaner V2 实施计划

> 基线：`main` @ `v0.2.0`（`b1fe9d0`，README 双语更新已在 `0100219` 提交并推送）。
> 本文档记录 V2 的目标、不可突破的红线、文件映射与 Slice 0–3 清单。

## 一、V2 目标

1. **修复全量加载被截断的根因**：V1 的 `MaZiqc` 载荷 `[pageSize, cursor, [0, null, 1]]` 会被服务端截断在 9 条且 `hasNextCursor=false`，导致真实目录加载不完整。V2 改为实测有效载荷 `[pageSize, cursor, [null, null, 1, null, null, null, null, null, null, 1]]`，首页即返回满页且游标可正常翻页。
2. **断点续拉与去重**：加载触发页数上限后可携带 `startCursor` / `existingIds` 继续拉取，避免重复。
3. **深模块 UI 拆分 + 中英双语 + 无障碍**：面板瘦身为装配层，拆分 `prefs` / `i18n` / `state` / `confirmModal` / `settingsDrawer`，补齐 `role="dialog"`、`aria-modal`、焦点陷阱与 `:focus-visible`。
4. **时间筛选、直接全删、进度胶囊与断点续删**：新增时间预设、排序、快捷芯片、`selectAllUnpinned`、删除会话对账（成功移出 / 失败与未执行项保持勾选）、页面角落实时进度胶囊。
5. **协议诊断自救与 CWS 合规**：`probeListConnectivity` 只读探针、高级排查抽屉、`PRIVACY.md` 与 `CWS_SUBMISSION.md`。

## 二、不可突破的红线

1. **零第三方运行时依赖**：禁止 React / Vue / UI 框架 / 外部压缩库。
2. **manifest 零新增权限**：`host_permissions` 锁定 `["https://gemini.google.com/*"]`，严禁新增 `storage` 等任何权限。
3. **本地配置持久化**：语言偏好、悬浮按钮开关、`rpcId` 热覆盖统一使用 `gcc_v2_` 命名空间前缀的同源 `localStorage`，读写包裹 `try/catch` 防隐私模式抛错。
4. **IIFE 包体**：`dist/content.js + dist/mainWorld.js + dist/serviceWorker.js` 总字节目标 `<= 110 KB`，CI 硬上限 `<= 120 KB`，零顶层 `import/export`。
5. **禁止侧边栏 DOM 模拟点击兜底 / 改造原生侧边栏**；删除完成后绝不自动刷新页面（保护未发送草稿）。
6. **严禁提交**任何真实 Cookie、`SNlM0e` Token 或私人对话标题。
7. **非目标**：不做自定义文件夹/标签管理、不做自定义正则模板 CRUD 管理面板。

## 三、文件映射

| 领域 | 文件 | 责任 |
|---|---|---|
| 共享类型 | `src/shared/types.ts` | `ChatItem`、`LoadEndReason`、桥接消息契约 |
| 本地配置 | `src/shared/prefs.ts`（新增） | `UserPrefs`（locale / showFloatingButton / rpcOverrides），`gcc_v2_` 前缀 + try/catch |
| rpcId 配置 | `src/shared/rpcConfig.ts` | 经 `prefs.ts` 读取/写入 rpcId 热覆盖 |
| 列表协议 | `src/protocol/listChats.ts` | 新载荷、全量分页、断点续拉、`loadEndReason` |
| 探针 | `src/protocol/probe.ts`（新增） | `probeListConnectivity` 只读连通性验证 |
| 删除队列 | `src/queue/serialQueue.ts` | 通用限流串行队列 |
| 删除会话 | `src/queue/deleteSession.ts`（新增） | 删除对账 + 待删摘要纯文本 |
| 筛选选择 | `src/selection/filterStore.ts` | 时间筛选 / 排序 / 芯片 / `selectAllUnpinned` / `getSelectionSummary` |
| 国际化 | `src/ui/i18n.ts`（新增） | 中英字典、`detectInitialLocale`、`t()` |
| 面板状态 | `src/ui/state.ts`（新增） | 面板单一状态源 |
| 确认弹窗 | `src/ui/confirmModal.ts`（新增） | 独立高危确认弹窗（焦点陷阱 / 安全锚点 / 复制摘要） |
| 设置抽屉 | `src/ui/settingsDrawer.ts`（新增） | 独立设置抽屉（语言 / 悬浮按钮 / rpcId / 高级排查） |
| 面板装配 | `src/ui/panel.ts` | 主装配层（瘦身） |
| 内容入口 | `src/content/index.ts` | 编排加载 / 筛选 / 删除 / 导出 / 进度胶囊 |
| 主世界桥 | `src/bridge/mainWorld.ts` | 同源 `batchexecute` 只读上下文 |
| 打包脚本 | `scripts/check-bundle-size.mjs`（新增） | IIFE 总字节门禁 |

## 四、Slice 清单

### Slice 0（`feat/v2-slice-0-full-load`）— 全量加载修复与断点续拉
- 更新 `MaZiqc` 请求载荷为 `[pageSize, cursor, [null, null, 1, null, null, null, null, null, null, 1]]`。
- 核对并安全兼容新载荷置顶字段解析（置顶标记仍在 `item[10]`，`item[9]` 为类型标记、可为 null，严禁误判为置顶）。
- `fetchAllChats` 返回 `{ items, nextCursor, pagesFetched, loadEndReason }`，支持 `startCursor` / `existingIds`。
- UI 顶部展示加载完结原因；`max_pages_reached` 且存在 `nextCursor` 时显示“继续加载”。

### Slice 1（`feat/v2-slice-1-ui-i18n`）— 深模块拆分、中英双语与无障碍
- `src/shared/prefs.ts`、`src/ui/i18n.ts`、`src/ui/state.ts`、`src/ui/confirmModal.ts`、`src/ui/settingsDrawer.ts`。
- 面板顶部与确认弹窗标出账号路径；弹窗 `role="dialog"` / `aria-modal` / Tab 焦点陷阱 / 焦点回退 / `:focus-visible`。
- `scripts/check-bundle-size.mjs` 接入 `package.json` 与 CI。

### Slice 2（`feat/v2-slice-2-filter-direct-delete`）— 时间筛选、直接全删、进度胶囊与断点续删
- `filterStore`：时间预设 `all / older_7d / older_30d / older_90d / custom`、正倒序、`none / short_title` 芯片、`selectAllUnpinned`、`getSelectionSummary`。
- `queue/deleteSession.ts`：`reconcileDeleteSession` 与 `formatDeletionSummaryText`。
- UI：筛选栏 / 安全区与危险区物理隔离 / 安全锚点 + 复制摘要 / 进度胶囊最小化 / 断点续删入口。

### Slice 3（`feat/v2-slice-3-diagnostics-cws`）— 协议诊断自救与 CWS 合规文档
- `src/protocol/probe.ts`：`probeListConnectivity`（pageSize=1 只读探针，先校验 rpcId 正则）。
- 设置抽屉高级排查区块（复制 batchexecute 过滤词 / rpcId 热覆盖 / 测试连通性）。
- `docs/PRIVACY.md`、`docs/CWS_SUBMISSION.md`，更新 `CHANGELOG.md` 与 `README.md`。

## 五、强制门禁（每切片提交前 + 全量完成后）

1. `npm run compile`（0 错误）
2. `npm run test:run`（全部通过）
3. `npm run build`
4. `npm run check:iife`（零顶层 import/export）
5. `node scripts/check-bundle-size.mjs`（`<= 120 KB`，尽量 `<= 110 KB`）
6. 检查 `git diff` manifest 权限零新增 + 无敏感信息泄漏
