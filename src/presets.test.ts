import { describe, it, expect } from 'vitest';
import { PRESETS, presetPrompt, DEFAULT_PRESET_ID } from './presets';

describe('presets', () => {
  it('默认预设为空 prompt', () => {
    expect(presetPrompt(DEFAULT_PRESET_ID)).toBe('');
  });

  it('内置预设至少包含默认与翻译', () => {
    const ids = PRESETS.map((p) => p.id);
    expect(ids).toContain('none');
    expect(ids).toContain('translate');
  });

  it('翻译预设有非空 prompt', () => {
    expect(presetPrompt('translate').length).toBeGreaterThan(0);
  });

  it('未知 id 返回空 prompt', () => {
    expect(presetPrompt('not-exist')).toBe('');
  });
});
