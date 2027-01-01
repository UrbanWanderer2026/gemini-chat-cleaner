import { describe, expect, it, vi } from 'vitest';
import { runExportAndDelete } from '../../src/exporter/exportAndDelete';
import { createStoreZip } from '../../src/exporter/storeZip';
import { buildSafeMarkdownFilename, transcriptToMarkdown } from '../../src/exporter/toMarkdown';
import { parseReadChatTurns } from '../../src/protocol/readChat';
import type { ChatItem } from '../../src/shared/types';
import {
  HNVQHB_MALFORMED_TURN_PAYLOAD,
  HNVQHB_REVERSE_TURNS_PAYLOAD,
} from '../fixtures/hnvqhb.fixture';

function makeChat(id: string, title: string): ChatItem {
  return {
    chatId: id,
    title,
    updatedAt: 1767139200000,
    isPinned: false,
    pinnedUncertain: false,
    chatType: 2,
  };
}

describe('Slice 4: readChat + toMarkdown + storeZip + exportAndDelete', () => {
  it('reverses hNvQHb reverse-chronological turns into ascending chronological order', () => {
    const turns = parseReadChatTurns(HNVQHB_REVERSE_TURNS_PAYLOAD);
    expect(turns).toHaveLength(2);
    expect(turns[0].responseId).toBe('r_turn_1');
    expect(turns[0].userText).toBe('First question?');
    expect(turns[0].assistantText).toContain('First answer paragraph 1.');
    expect(turns[1].responseId).toBe('r_turn_2');
    expect(turns[1].userText).toBe('Second question with attachment?');
  });

  it('handles missing user/assistant rich-text blocks gracefully without throwing', () => {
    const turns = parseReadChatTurns(HNVQHB_MALFORMED_TURN_PAYLOAD);
    expect(turns).toHaveLength(1);
    expect(turns[0].userText).toContain('附件或图片');
    expect(turns[0].assistantText).toContain('富媒体');
  });

  it('renders YAML frontmatter Markdown and sanitizes filenames', () => {
    const turns = parseReadChatTurns(HNVQHB_REVERSE_TURNS_PAYLOAD);
    const md = transcriptToMarkdown(
      { chatId: 'c_demo_001', title: 'Test: A/B*Chat', updatedAt: 1767139200000, turns },
      '2026-12-31T18:00:00.000Z',
    );
    expect(md).toContain('title: "Test: A/B*Chat"');
    expect(md).toContain('## Turn 1');
    expect(md).toContain('First question?');
    expect(md).toContain('## Turn 2');

    const filename = buildSafeMarkdownFilename({
      chatId: 'c_demo_001',
      title: 'Test: A/B*Chat',
      updatedAt: 1767139200000,
      turns,
    });
    expect(filename).toBe('2025-12-31_Test_ A_B_Chat_c_demo_001.md');
  });

  it('builds a valid Store-mode ZIP binary with local header, central directory, and EOCD', () => {
    const zip = createStoreZip([
      { filename: '中文对话.md', content: '# 你好 Gemini\n' },
      { filename: '中文对话.md', content: '# 重复文件名测试\n' },
    ]);

    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    // Local header magic PK\x03\x04
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // EOCD magic PK\x05\x06 at tail - 22
    expect(view.getUint32(zip.byteLength - 22, true)).toBe(0x06054b50);
    // Total entries = 2
    expect(view.getUint16(zip.byteLength - 12, true)).toBe(2);
  });

  it('blocks deletion completely if any chat fails during export', async () => {
    const invokeRpc = vi.fn().mockImplementation(async (rpcId: string, payload: unknown) => {
      if (rpcId === 'hNvQHb') {
        const [cid] = payload as [string];
        if (cid === 'c_fail') {
          throw new Error('read failed');
        }
        return HNVQHB_REVERSE_TURNS_PAYLOAD;
      }
      return [];
    });

    const onZipReady = vi.fn();
    const res = await runExportAndDelete(
      [makeChat('c_ok', 'Good'), makeChat('c_fail', 'Broken')],
      invokeRpc,
      {
        exportMinDelayMs: 0,
        exportMaxDelayMs: 0,
        deleteMinDelayMs: 0,
        deleteMaxDelayMs: 0,
        onZipReady,
      },
    );

    expect(res.blockedDeletionDueToExportFailure).toBe(true);
    expect(res.deleteResult).toBeNull();
    expect(onZipReady).not.toHaveBeenCalled();
    // Verify GzXR5e was NEVER called
    expect(invokeRpc.mock.calls.every(([id]) => id === 'hNvQHb')).toBe(true);
  });

  it('downloads ZIP and proceeds to delete when all exports succeed', async () => {
    const invokeRpc = vi.fn().mockImplementation(async (rpcId: string) => {
      if (rpcId === 'hNvQHb') {
        return HNVQHB_REVERSE_TURNS_PAYLOAD;
      }
      return [];
    });

    const onZipReady = vi.fn();
    const res = await runExportAndDelete([makeChat('c_ok', 'Good')], invokeRpc, {
      exportMinDelayMs: 0,
      exportMaxDelayMs: 0,
      deleteMinDelayMs: 0,
      deleteMaxDelayMs: 0,
      onZipReady,
    });

    expect(res.blockedDeletionDueToExportFailure).toBe(false);
    expect(onZipReady).toHaveBeenCalledTimes(1);
    expect(res.deleteResult?.succeeded).toHaveLength(1);
  });
});
