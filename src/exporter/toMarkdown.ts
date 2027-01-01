import type { ChatTranscript } from '../protocol/readChat';

/**
 * Formats a ChatTranscript into clean Markdown with YAML frontmatter.
 */
export function transcriptToMarkdown(
  transcript: ChatTranscript,
  exportedAtIso: string = new Date().toISOString(),
): string {
  const safeTitle = transcript.title.replace(/"/g, '\\"');
  const updatedIso =
    transcript.updatedAt > 0 ? new Date(transcript.updatedAt).toISOString() : '';

  const lines: string[] = [
    '---',
    `title: "${safeTitle}"`,
    `chatId: "${transcript.chatId}"`,
    `updatedAt: "${updatedIso}"`,
    `exportedAt: "${exportedAtIso}"`,
    `turns: ${transcript.turns.length}`,
    '---',
    '',
    `# ${transcript.title}`,
    '',
  ];

  if (transcript.turns.length === 0) {
    lines.push('_（该对话暂无可导出的文本轮次）_', '');
    return lines.join('\n');
  }

  transcript.turns.forEach((turn, idx) => {
    const timeLabel =
      turn.timestampMs > 0 ? ` (${new Date(turn.timestampMs).toISOString()})` : '';
    lines.push(`## Turn ${idx + 1}${timeLabel}`, '');
    lines.push('### User', '', turn.userText, '');
    lines.push('### Gemini', '', turn.assistantText, '');
  });

  return lines.join('\n');
}

/**
 * Generates a filesystem-safe Markdown filename: YYYY-MM-DD_<sanitizedTitle>_<shortId>.md
 */
export function buildSafeMarkdownFilename(transcript: ChatTranscript): string {
  const datePrefix =
    transcript.updatedAt > 0
      ? new Date(transcript.updatedAt).toISOString().slice(0, 10)
      : 'unknown-date';

  const cleanTitle = transcript.title
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60) || 'untitled';

  const shortId = transcript.chatId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16) || 'chat';
  return `${datePrefix}_${cleanTitle}_${shortId}.md`;
}
