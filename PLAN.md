# gemini-chat-cleaner — V1.2 实施计划 (Slice 1 规范)

## Slice 1 (`feat/slice-1-list-panel`) 范围与验收标准

### 1. 构建与工程规范
- 强制使用 `esbuild` 独立 IIFE 打包：`dist/content.js`、`dist/mainWorld.js`、`dist/serviceWorker.js` 零顶层 `import` / `export`。
- GitHub Actions CI（`.github/workflows/ci.yml`）自动执行 `compile`、`test:run`、`build`、`check:iife` 与敏感词检查。
- 脱敏 Fixture 存于 `tests/fixtures/`，严禁包含真实 Cookie、`SNlM0e` 或私人对话标题。

### 2. 协议层 TDD（基于 Gate 0 实测锁定结构）
- `src/protocol/accountPath.ts`：提取默认账号 `""` 或多账号 `/u/N` 路径前缀，拼装 `batchexecute` URL 与 `source-path`。
- `src/protocol/batchexecute.ts`：
  - `f.req` 必须为三层嵌套数组 `[[[rpcId, JSON.stringify(payload), null, "generic"]]]`。
  - 校验 `rpcId` 格式严格符合 `/^[A-Za-z0-9]{5,8}$/`。
  - 解析带 `)]}'` 前缀的响应，提取 `wrb.fr` 数据段并识别鉴权失效错误码（如状态 `[7]`）。
- `src/protocol/listChats.ts`：
  - 解析 `MaZiqc` 响应：`topArr[1]` 为 `nextCursor`，`topArr[2]` 为对话列表数组。
  - 单条字段：`item[0]=chatId`、`item[1]=title`、`item[5][0]*1000=updatedAt`、`item[9]` 为类型标记。
  - 置顶字段 Fail-Safe：当置顶标记存在或格式异常时，默认视为 `isPinned: true`（置顶锁定）。
  - 游标全量分页拉取支持 150–250ms 间隔限流、中途 `AbortSignal` 停止加载及死循环保护。

### 3. 双世界桥接与安全
- 声明式 `world: "MAIN"`（`mainWorld.js`）+ `ISOLATED`（`content.js`）。
- `PING/PONG` 异步就绪握手消除注入竞态。
- `mainWorld.ts` 读取 `window.WIZ_global_data`（`SNlM0e`、`cfb2h`、`FdrFJe`、`TuX5cc`），维护递增 `_reqid` 与动态 `rpcId` 白名单（支持设置页热覆盖且经正则校验）。
- 所有 `chrome.*` 调用包裹上下文失效（`Extension context invalidated`）捕获。

### 4. 交互与 Shadow DOM 面板
- `src/background/serviceWorker.ts`：点击插件图标在 Gemini 页切换面板；在非 Gemini 页自动聚焦已有 Gemini 标签页或新开 `https://gemini.google.com/app`。
- `src/ui/panel.ts` & `src/content/index.ts`：纯原生 TypeScript + Shadow DOM 隔离样式，展示全量对话标题/更新时间/置顶标记、实时加载进度条、“停止加载”按钮与显式错误提示。
