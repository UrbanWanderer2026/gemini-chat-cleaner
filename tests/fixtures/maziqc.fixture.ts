/**
 * Sanitized MaZiqc fixtures derived from Gate 0 protocol verification (2026-12-31).
 * Contains ZERO cookies, ZERO SNlM0e tokens, and ZERO personal chat titles.
 *
 * Verified schema:
 * - topArr[0]: null
 * - topArr[1]: nextCursor (string | null)
 * - topArr[2]: chat items array
 *   - item[0]: chatId ("c_...")
 *   - item[1]: title (string)
 *   - item[5]: [epochSeconds, nanos] -> updatedAt = item[5][0] * 1000
 *   - item[9]: type marker (2 = standard chat)
 */

export const MAZIQC_PAGE_1_PAYLOAD: unknown[] = [
  null,
  'CURSOR_PAGE_2_TOKEN',
  [
    ['c_demo_001', 'Sample Chat Alpha', null, null, null, [1767139200, 123000000], null, null, null, 2],
    ['c_demo_002', 'Sample Chat Beta', null, null, null, [1767052800, 0], null, null, null, 2],
  ],
];

export const MAZIQC_PAGE_2_FINAL_PAYLOAD: unknown[] = [
  null,
  null,
  [
    ['c_demo_003', 'Sample Chat Gamma', null, null, null, [1766966400, 0], null, null, null, 2],
  ],
];

/**
 * Fixture with pinned indicators & malformed pinned metadata to verify Fail-Safe locking:
 * - item 1: explicit pinned boolean true at metadata slot
 * - item 2: malformed pinned metadata (unexpected object) -> must Fail-Safe to isPinned: true, pinnedUncertain: true
 * - item 3: explicit normal chat (null/false pinned metadata) -> isPinned: false
 */
export const MAZIQC_PINNED_FAILSAFE_PAYLOAD: unknown[] = [
  null,
  null,
  [
    ['c_pin_001', 'Pinned Roadmap', null, null, null, [1767139200, 0], null, null, null, 2, true],
    ['c_pin_002', 'Malformed Meta Chat', null, null, null, [1767139100, 0], null, null, null, 2, { unexpected: 1 }],
    ['c_norm_003', 'Regular Note', null, null, null, [1767139000, 0], null, null, null, 2, null],
  ],
];

export function wrapBatchExecuteEnvelope(rpcId: string, innerData: unknown, wrbStatus: unknown = null): string {
  const innerJson = JSON.stringify(innerData);
  const envelope = [['wrb.fr', rpcId, innerJson, null, null, wrbStatus, 'generic']];
  const chunk = JSON.stringify(envelope);
  return `)]}'\n\n${chunk.length}\n${chunk}\n25\n[["e",4,null,null,123]]\n`;
}
