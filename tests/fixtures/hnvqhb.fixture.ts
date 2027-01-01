/**
 * Sanitized hNvQHb fixture derived from Gate 0 protocol verification (2026-12-31).
 * Key Gate 0 finding: data[0] turns are in REVERSE chronological order (newest first, turn[4][0] descending).
 * - turn[0]: [chatId, responseId]
 * - turn[2][0][0]: User prompt text
 * - turn[3][0][0]: Gemini primary candidate block (e.g. [rcId, [markdownText], ...])
 * - turn[4]: [epochSeconds, nanos]
 */

export const HNVQHB_REVERSE_TURNS_PAYLOAD: unknown[] = [
  [
    // Newer turn (Turn 2) appears FIRST in raw hNvQHb response
    [
      ['c_demo_001', 'r_turn_2'],
      null,
      [['Second question with attachment?'], null, null, null, ['image_placeholder.png']],
      [[['rc_2', ['Here is the **second** answer.\n\n```ts\nconsole.log("ok");\n```']]]],
      [1767139300, 0],
    ],
    // Older turn (Turn 1) appears SECOND in raw hNvQHb response
    [
      ['c_demo_001', 'r_turn_1'],
      null,
      [['First question?']],
      [[['rc_1', ['First answer paragraph 1.', 'First answer paragraph 2.']]]],
      [1767139200, 0],
    ],
  ],
];

/**
 * Fault-tolerance fixture: missing user text (image-only prompt) & nested/empty assistant candidate.
 */
export const HNVQHB_MALFORMED_TURN_PAYLOAD: unknown[] = [
  [
    [
      ['c_demo_002', 'r_edge_1'],
      null,
      [null],
      [[['rc_edge', null]]],
      [1767139500, 0],
    ],
  ],
];
