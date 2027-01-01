# gemini-chat-cleaner (Gemini 对话清理助手)

轻量、开源、纯本地运行的 Chrome / Edge Manifest V3 扩展：通过同源 `batchexecute` RPC 突破 Gemini 侧边栏懒加载限制，实现全量历史对话管理、置顶保护与批量清理。

## 当前进度

- **Gate 0**：已完成真实环境协议探针（锁定 `MaZiqc` / `hNvQHb` 结构）
- **Slice 1 (`feat/slice-1-list-panel`)**：esbuild IIFE 骨架 + GitHub Actions CI + `MaZiqc` 全量分页 TDD + 双世界 PING/PONG 桥接 + Shadow DOM 列表面板

## 本地开发与加载

```bash
npm install
npm run compile    # TypeScript 类型检查
npm run test:run   # Vitest 单元测试
npm run build      # esbuild 独立 IIFE 打包 -> dist/
npm run check:iife # 校验 content.js / mainWorld.js 零顶层 import/export
```

加载到 Chrome / Edge：
1. 打开 `chrome://extensions/`（或 `edge://extensions/`）并开启右上角 **开发者模式**。
2. 点击 **加载已解压的扩展程序**，选择本项目构建后的 `dist/` 目录。
3. 打开 `https://gemini.google.com/app`，点击浏览器右上角扩展图标即可呼出全量对话列表面板。
