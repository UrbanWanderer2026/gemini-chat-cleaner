# Coding Standards — gemini-chat-cleaner

1. **Zero External UI/Runtime Dependencies**: No React, Vue, Tailwind, or runtime npm packages inside `src/`. Pure TypeScript + native DOM / Shadow DOM only.
2. **Strict Layer Boundaries (4-Agent Charter)**:
   - `src/protocol/*` must remain pure, side-effect-free (no `window`, `document`, or `chrome.*` globals) so every protocol rule is unit-testable in Node via Vitest.
   - `src/ui/*` and `src/content/*` must never call `fetch` directly; all Gemini RPC calls must go through `src/bridge/client.ts`.
3. **MV3 & IIFE Safety**:
   - Content scripts (`content.js`, `mainWorld.js`) must compile to standalone IIFE bundles with zero top-level `import` / `export`.
   - Every `chrome.*` call in content scripts must handle `Extension context invalidated` gracefully without throwing unhandled rejections.
4. **Security & Privacy**:
   - Never commit cookies, `SNlM0e` tokens, personal chat titles, or raw HAR/network captures.
   - `window.postMessage` listeners must verify `event.source === window`, `event.origin === window.location.origin`, and channel namespace.
   - Never use `innerHTML` with untrusted chat titles or server strings; always use `textContent` / DOM APIs to prevent XSS.
5. **TypeScript Hygiene**:
   - Strict mode enabled (`noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`).
   - Avoid `any`; use `unknown` and explicit type guards at protocol/message boundaries.
6. **Git Hygiene**:
   - Follow Conventional Commits (`feat:`, `fix:`, `test:`, `chore:`, `ci:`, `docs:`).
   - Never merge into `main` without passing CI and Gate 1 human approval.
