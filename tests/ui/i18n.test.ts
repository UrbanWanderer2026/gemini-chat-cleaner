import { describe, expect, it } from 'vitest';
import { STRINGS, detectInitialLocale, t } from '../../src/ui/i18n';

describe('i18n', () => {
  it('has 100% key parity: every key provides non-empty zh-CN and en strings', () => {
    const entries = Object.entries(STRINGS);
    expect(entries.length).toBeGreaterThan(0);

    for (const [key, entry] of entries) {
      expect(typeof entry['zh-CN'], `zh-CN missing for ${key}`).toBe('string');
      expect(entry['zh-CN'].length, `zh-CN empty for ${key}`).toBeGreaterThan(0);
      expect(typeof entry.en, `en missing for ${key}`).toBe('string');
      expect(entry.en.length, `en empty for ${key}`).toBeGreaterThan(0);
    }
  });

  it('interpolates params into templates for both locales', () => {
    expect(t('zh-CN', 'footer.selected', { count: 5 })).toBe('已选 5 条');
    expect(t('en', 'footer.selected', { count: 5 })).toBe('5 selected');
    expect(t('zh-CN', 'confirm.confirmLabelCooldown', { label: '确认', seconds: 3 })).toBe(
      '确认 (3s)',
    );
  });

  it('leaves unknown params untouched instead of crashing', () => {
    expect(t('en', 'panel.title', { missing: 1 })).toBe('Gemini Chat Cleaner');
  });

  it('detects zh-CN from page locale (TuX5cc) before navigator language', () => {
    expect(detectInitialLocale('zh-Hans', 'en-US')).toBe('zh-CN');
    expect(detectInitialLocale('en', 'zh-CN')).toBe('en');
  });

  it('falls back to navigator language when page locale is missing', () => {
    expect(detectInitialLocale(undefined, 'zh-TW')).toBe('zh-CN');
    expect(detectInitialLocale(null, 'en-US')).toBe('en');
  });

  it('defaults to zh-CN when no locale signal is available', () => {
    expect(detectInitialLocale(undefined, undefined)).toBe('zh-CN');
    expect(detectInitialLocale('', '')).toBe('zh-CN');
  });
});
