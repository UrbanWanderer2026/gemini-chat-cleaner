import type { Locale } from '../shared/prefs';

/**
 * Bilingual UI dictionary. Every key MUST provide both `zh-CN` and `en`
 * values (enforced by tests/ui/i18n.test.ts). Wording is human-friendly and
 * avoids protocol jargon in the user-facing strings.
 */

export const STRINGS = {
  'panel.title': { 'zh-CN': 'Gemini 对话清理助手', en: 'Gemini Chat Cleaner' },
  'panel.closeTitle': { 'zh-CN': '关闭面板 (Esc)', en: 'Close panel (Esc)' },
  'panel.settingsTitle': { 'zh-CN': '设置', en: 'Settings' },

  'action.reload': { 'zh-CN': '重新加载', en: 'Reload' },
  'action.stop': { 'zh-CN': '停止', en: 'Stop' },
  'action.resume': { 'zh-CN': '继续加载', en: 'Continue loading' },
  'action.retryFailed': { 'zh-CN': '重试失败项', en: 'Retry failed' },
  'action.retryFailedCount': {
    'zh-CN': '重试失败项 ({count})',
    en: 'Retry failed ({count})',
  },

  'search.placeholder': {
    'zh-CN': '按标题关键词搜索（150ms 防抖，支持 Shift 连选）...',
    en: 'Search by title keyword (150ms debounce, Shift for range)...',
  },
  'filter.regex': { 'zh-CN': '正则', en: 'Regex' },
  'filter.protectPinned': { 'zh-CN': '保护置顶', en: 'Protect pinned' },

  'select.all': { 'zh-CN': '全选', en: 'Select all' },
  'select.allUnpinned': { 'zh-CN': '全选全部非置顶', en: 'Select all unpinned' },
  'select.invert': { 'zh-CN': '反选', en: 'Invert' },
  'select.clear': { 'zh-CN': '清空', en: 'Clear' },

  'status.waiting': {
    'zh-CN': '等待加载全量历史对话...',
    en: 'Waiting to load full history...',
  },
  'status.connecting': {
    'zh-CN': '正在与页面建立安全连接...',
    en: 'Establishing secure connection with the page...',
  },
  'status.fetching': {
    'zh-CN': '已连接，正在分页拉取全量对话...',
    en: 'Connected, fetching full history...',
  },
  'status.loading': {
    'zh-CN': '正在加载：已拉取 {loaded} 条（第 {page} 页）...',
    en: 'Loading: {loaded} fetched (page {page})...',
  },
  'status.loadedAll': {
    'zh-CN': '已加载全部 {count} 条对话',
    en: 'Loaded all {count} chats',
  },
  'status.maxPages': {
    'zh-CN': '已触达加载上限，当前 {count} 条（可继续加载）',
    en: 'Hit loading limit, {count} loaded (continue available)',
  },
  'status.cursorLoop': {
    'zh-CN': '检测到重复游标已停止：当前 {count} 条',
    en: 'Repeated cursor detected, stopped: {count}',
  },
  'status.abortedLoad': {
    'zh-CN': '已中止加载：当前 {count} 条',
    en: 'Loading aborted: {count}',
  },
  'status.loadError': { 'zh-CN': '加载出错', en: 'Load error' },
  'status.loadInterrupted': { 'zh-CN': '加载中断', en: 'Load interrupted' },

  'footer.selected': { 'zh-CN': '已选 {count} 条', en: '{count} selected' },
  'footer.exportOnly': { 'zh-CN': '导出 MD', en: 'Export MD' },
  'footer.exportDelete': { 'zh-CN': '导出并删除', en: 'Export & delete' },
  'footer.delete': { 'zh-CN': '批量删除', en: 'Bulk delete' },
  'footer.deleteDirect': {
    'zh-CN': '直接删除·不导出',
    en: 'Direct delete (no export)',
  },

  'list.empty': {
    'zh-CN': '当前未加载到对话记录。',
    en: 'No chats loaded yet.',
  },
  'list.noMatch': {
    'zh-CN': '没有匹配当前筛选条件的对话。',
    en: 'No chats match the current filter.',
  },
  'list.loadMore': {
    'zh-CN': '展开更多（剩余 {remaining} 条）',
    en: 'Load more ({remaining} remaining)',
  },
  'item.pinned': { 'zh-CN': '已置顶', en: 'Pinned' },
  'item.pinnedUncertain': {
    'zh-CN': '置顶保护(异常格式)',
    en: 'Pinned (uncertain)',
  },
  'item.selectableTitle': {
    'zh-CN': '勾选对话（按住 Shift 可区间连选）',
    en: 'Select chat (Shift for range)',
  },
  'item.lockedTitle': {
    'zh-CN': '置顶对话已锁定保护',
    en: 'Pinned chat is locked',
  },
  'item.untitled': { 'zh-CN': '(无标题对话)', en: '(Untitled chat)' },
  'time.unknown': { 'zh-CN': '时间未知', en: 'Unknown time' },
  'time.never': { 'zh-CN': '从未', en: 'Never' },

  'confirm.cancel': { 'zh-CN': '取消 (Esc)', en: 'Cancel (Esc)' },
  'confirm.exportTitle': {
    'zh-CN': '大批量导出提醒（{count} 条）',
    en: 'Large export notice ({count})',
  },
  'confirm.exportDesc': {
    'zh-CN': '一次导出超过 {threshold} 条会占用较多内存并需要较长时间，建议确认后继续。',
    en: 'Exporting more than {threshold} chats uses more memory and takes longer. Continue?',
  },
  'confirm.exportConfirm': {
    'zh-CN': '继续导出 ZIP',
    en: 'Continue ZIP export',
  },
  'confirm.exportDeleteTitle': {
    'zh-CN': '确认导出并永久删除 {count} 条对话',
    en: 'Confirm export & permanently delete {count} chats',
  },
  'confirm.exportDeleteDesc': {
    'zh-CN': '将先逐条导出为 Markdown ZIP 备份；若任一条导出失败将自动阻断删除。删除后不可撤销。',
    en: 'Exports each chat to a Markdown ZIP first; deletion is blocked if any export fails. Deletion is irreversible.',
  },
  'confirm.deleteTitle': {
    'zh-CN': '确认永久删除 {count} 条对话',
    en: 'Confirm permanent delete of {count} chats',
  },
  'confirm.deleteDesc': {
    'zh-CN': '将通过 Gemini 底层接口永久删除所选对话，无回收站且无法撤销。',
    en: 'Permanently deletes the selected chats via the Gemini API. No recycle bin, cannot be undone.',
  },
  'confirm.deleteConfirm': { 'zh-CN': '确认永久删除', en: 'Confirm delete' },
  'confirm.exportDeleteConfirm': {
    'zh-CN': '确认导出并删除',
    en: 'Confirm export & delete',
  },
  'confirm.highRiskHint': {
    'zh-CN': '高危操作保护（>=20 条或含置顶）：请等待 3 秒冷却，或直接输入待删数量 {count} 解锁。',
    en: 'High-risk protection (>=20 chats or pinned): wait 3s, or type {count} to unlock.',
  },
  'confirm.typeCountPlaceholder': {
    'zh-CN': '输入 {count} 立即解锁',
    en: 'Type {count} to unlock',
  },
  'confirm.confirmLabelCooldown': {
    'zh-CN': '{label} ({seconds}s)',
    en: '{label} ({seconds}s)',
  },
  'confirm.safeAnchor': {
    'zh-CN': '已安全保留：{pinned} 条置顶 + {unselected} 条未选',
    en: 'Safely kept: {pinned} pinned + {unselected} unselected',
  },
  'confirm.copySummary': {
    'zh-CN': '复制待删标题摘要',
    en: 'Copy deletion summary',
  },
  'confirm.copied': { 'zh-CN': '已复制', en: 'Copied' },
  'confirm.accountPath': {
    'zh-CN': '当前账号路径：{path}',
    en: 'Account path: {path}',
  },
  'confirm.accountDefault': { 'zh-CN': '默认账号', en: 'Default account' },
  'confirm.moreItems': {
    'zh-CN': '……以及其余 {count} 条对话',
    en: '...and {count} more chats',
  },
  'confirm.listHeader': { 'zh-CN': '待删除对话清单', en: 'Conversations to delete' },

  'settings.title': { 'zh-CN': '设置', en: 'Settings' },
  'settings.language': { 'zh-CN': '界面语言', en: 'Language' },
  'settings.auto': { 'zh-CN': '自动', en: 'Auto' },
  'settings.floatingButton': {
    'zh-CN': '悬浮按钮',
    en: 'Floating button',
  },
  'settings.floatingHint': {
    'zh-CN': '在 Gemini 页面右下角显示快速开关',
    en: 'Show a quick toggle in the page corner',
  },
  'settings.rpcSection': {
    'zh-CN': '接口标识热覆盖',
    en: 'Interface ID hot override',
  },
  'settings.rpcHint': {
    'zh-CN': '仅当 Google 变更接口时使用（严格校验 5–8 位字母数字，留空恢复默认）。',
    en: 'Only if Google changes the interface (5–8 alphanumeric chars, empty restores default).',
  },
  'settings.rpcList': {
    'zh-CN': '对话列表 (默认 MaZiqc)',
    en: 'List (default MaZiqc)',
  },
  'settings.rpcRead': {
    'zh-CN': '读取对话 (默认 hNvQHb)',
    en: 'Read (default hNvQHb)',
  },
  'settings.rpcDelete': {
    'zh-CN': '删除对话 (默认 GzXR5e)',
    en: 'Delete (default GzXR5e)',
  },
  'settings.save': { 'zh-CN': '保存', en: 'Save' },
  'settings.reset': { 'zh-CN': '恢复默认', en: 'Reset' },
  'settings.advanced': { 'zh-CN': '高级排查', en: 'Advanced diagnostics' },
  'settings.advancedHint': {
    'zh-CN': '当加载/删除报错时，可在此验证接口连通性并复制浏览器开发者工具过滤词。',
    en: 'When loading/deleting fails, verify connectivity and copy a DevTools filter here.',
  },
  'settings.copyFilter': {
    'zh-CN': '复制 batchexecute 过滤词',
    en: 'Copy batchexecute filter',
  },
  'settings.testConnectivity': {
    'zh-CN': '测试连通性',
    en: 'Test connectivity',
  },
  'settings.testing': { 'zh-CN': '测试中...', en: 'Testing...' },
  'settings.testOk': {
    'zh-CN': '连通正常（{count} 条）',
    en: 'Connected ({count} items)',
  },
  'settings.testFail': {
    'zh-CN': '连通失败：{message}',
    en: 'Failed: {message}',
  },

  'banner.syncDeletedCurrent': {
    'zh-CN': '已删除 {count} 条（含当前打开会话）。为保护草稿未自动刷新，建议同步侧栏。',
    en: 'Deleted {count} (incl. current chat). Not auto-refreshed to protect drafts; sync the sidebar.',
  },
  'banner.syncDeleted': {
    'zh-CN': '已删除 {count} 条。为保护未发送草稿未自动刷新页面，可按需同步侧栏。',
    en: 'Deleted {count}. Page not auto-refreshed to protect drafts; sync the sidebar if needed.',
  },
  'banner.refresh': {
    'zh-CN': '一键刷新同步侧栏',
    en: 'Refresh sidebar',
  },
  'banner.retryRemaining': {
    'zh-CN': '继续清理剩余 {count} 条',
    en: 'Continue cleaning {count} remaining',
  },

  'err.invalidated': {
    'zh-CN': '扩展已更新或重载，请刷新当前 Gemini 页面。',
    en: 'Extension was updated or reloaded. Please refresh this Gemini page.',
  },
  'err.credentials': {
    'zh-CN': '页面凭证尚未就绪，请确认已登录并刷新 Gemini 页面。',
    en: 'Page credentials are not ready. Please sign in and refresh this Gemini page.',
  },
  'err.generic': {
    'zh-CN': '操作失败：{message}',
    en: 'Operation failed: {message}',
  },
  'err.regex': {
    'zh-CN': '正则表达式错误：{message}',
    en: 'Regex error: {message}',
  },
  'err.openDiagnostics': {
    'zh-CN': '打开高级排查',
    en: 'Open diagnostics',
  },

  'account.label': { 'zh-CN': '账号路径：{path}', en: 'Account: {path}' },

  // Slice 2: filter bar
  'filter.timeLabel': { 'zh-CN': '时间筛选', en: 'Time filter' },
  'filter.timeAll': { 'zh-CN': '全部时间', en: 'All time' },
  'filter.time7d': { 'zh-CN': '超过 7 天', en: 'Older than 7 days' },
  'filter.time30d': { 'zh-CN': '超过 30 天', en: 'Older than 30 days' },
  'filter.time90d': { 'zh-CN': '超过 90 天', en: 'Older than 90 days' },
  'filter.timeCustom': { 'zh-CN': '自定义区间', en: 'Custom range' },
  'filter.customAfter': { 'zh-CN': '起始(含)', en: 'From (incl.)' },
  'filter.customBefore': { 'zh-CN': '截止(含)', en: 'To (incl.)' },
  'filter.sortLabel': { 'zh-CN': '排序', en: 'Sort' },
  'filter.sortNewest': { 'zh-CN': '最新优先', en: 'Newest first' },
  'filter.sortOldest': { 'zh-CN': '最旧优先', en: 'Oldest first' },
  'filter.chipLabel': { 'zh-CN': '快捷筛选', en: 'Quick filter' },
  'filter.chipNone': { 'zh-CN': '无', en: 'None' },
  'filter.chipShortTitle': { 'zh-CN': '短标题', en: 'Short title' },

  // Slice 2: action zones
  'zone.safe': { 'zh-CN': '安全区（先备份）', en: 'Safe zone (backup first)' },
  'zone.danger': { 'zh-CN': '危险区（不可恢复）', en: 'Danger zone (irreversible)' },
  'zone.dangerHint': {
    'zh-CN': '直接删除，不导出备份',
    en: 'Direct delete, no backup',
  },

  // Slice 2: progress capsule
  'progress.deleting': { 'zh-CN': '删除中', en: 'Deleting' },
  'progress.minimize': { 'zh-CN': '最小化', en: 'Minimize' },
  'progress.expand': { 'zh-CN': '点击展开', en: 'Click to expand' },

  // Slice 2: delete task status
  'task.deletePreparing': {
    'zh-CN': '准备限流删除 {count} 条对话...',
    en: 'Preparing rate-limited deletion of {count} chats...',
  },
  'task.deleteProgress': {
    'zh-CN': '正在删除：成功 {ok} / 失败 {fail} / 共 {total}',
    en: 'Deleting: {ok} ok / {fail} failed / {total} total',
  },
  'task.deleteAborted': { 'zh-CN': '删除已中止', en: 'Deletion aborted' },
  'task.deleteDone': { 'zh-CN': '删除完成', en: 'Deletion complete' },
  'task.deleteFailed': {
    'zh-CN': '有 {count} 条删除失败（首个错误：{message}）',
    en: '{count} failed (first error: {message})',
  },
  'task.deleteResult': {
    'zh-CN': '{prefix}：成功 {ok} 条，失败 {fail} 条',
    en: '{prefix}: {ok} succeeded, {fail} failed',
  },

  // V2 fixes: export / export-and-delete progress and status wording
  'task.exportPreparing': {
    'zh-CN': '正在限流导出 {count} 条对话为 Markdown ZIP（按 Esc 中止）...',
    en: 'Exporting {count} chats to a Markdown ZIP (rate-limited, Esc to abort)...',
  },
  'task.exportProgress': {
    'zh-CN': '正在导出：已完成 {completed} / 失败 {failed} / 共 {total}（按 Esc 中止）',
    en: 'Exporting: {completed} done / {failed} failed / {total} total (Esc to abort)',
  },
  'task.exportAborted': {
    'zh-CN': '导出已中止（已打包 {count} 条）',
    en: 'Export aborted ({count} packaged)',
  },
  'task.exportPartialFail': {
    'zh-CN': '有 {count} 条对话导出失败，其余 {ok} 条已打包下载。',
    en: '{count} chats failed to export; the other {ok} were packaged and downloaded.',
  },
  'task.exportPartialDone': {
    'zh-CN': '导出部分完成：成功 {ok} / 失败 {fail}',
    en: 'Export partially complete: {ok} ok / {fail} failed',
  },
  'task.exportDone': {
    'zh-CN': '导出完成：共 {count} 条 Markdown 已打包下载',
    en: 'Export complete: {count} Markdown files downloaded as ZIP',
  },
  'task.exportInterrupted': { 'zh-CN': '导出中断', en: 'Export interrupted' },
  'task.exportDeletePreparing': {
    'zh-CN': '阶段 1/2：正在导出 {count} 条对话（失败将自动阻断删除）...',
    en: 'Stage 1/2: exporting {count} chats (any failure blocks deletion)...',
  },
  'task.exportStageProgress': {
    'zh-CN': '阶段 1/2 导出中：{completed}/{total}（失败 {failed}）',
    en: 'Stage 1/2 exporting: {completed}/{total} ({failed} failed)',
  },
  'task.exportDeleteDeleting': {
    'zh-CN': '阶段 2/2 删除中：成功 {completed}/{total}（失败 {failed}）',
    en: 'Stage 2/2 deleting: {completed}/{total} ok ({failed} failed)',
  },
  'err.exportBlockedAborted': {
    'zh-CN': '导出阶段已被用户中止，已自动阻断删除操作（零条对话被删）。',
    en: 'Export was aborted by the user; deletion was blocked automatically (0 chats deleted).',
  },
  'err.exportBlockedFailed': {
    'zh-CN': '导出阶段有 {count} 条失败，已自动阻断删除操作以防数据丢失。',
    en: '{count} chats failed to export; deletion was blocked automatically to prevent data loss.',
  },
  'status.deleteBlocked': {
    'zh-CN': '已阻断删除（导出未全部成功）',
    en: 'Deletion blocked (export did not fully succeed)',
  },
  'task.exportDeleteInterrupted': {
    'zh-CN': '导出并删除中断',
    en: 'Export & delete interrupted',
  },
  'confirm.copyFailed': {
    'zh-CN': '复制失败，请手动复制',
    en: 'Copy failed, please copy manually',
  },
} as const;

export type I18nKey = keyof typeof STRINGS;

export type I18nParams = Record<string, string | number>;

export interface I18nStatus {
  key: I18nKey;
  params?: I18nParams;
}

/**
 * Detects initial locale. Priority (highest first) is handled by the caller:
 * saved user prefs > page interface locale (TuX5cc) > navigator.language.
 * This helper resolves the latter two: first non-empty candidate wins.
 */
export function detectInitialLocale(
  wizLang?: string | null,
  navigatorLang?: string,
): Locale {
  for (const candidate of [wizLang, navigatorLang]) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim().toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
    }
  }
  return 'zh-CN';
}

/**
 * Resolves a dictionary entry for a locale with `{param}` interpolation.
 */
export function t(
  locale: Locale,
  key: I18nKey,
  params?: Record<string, string | number>,
): string {
  const entry = STRINGS[key];
  let template: string = entry[locale] ?? entry['en'] ?? key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      template = template.split(`{${name}}`).join(String(value));
    }
  }
  return template;
}
