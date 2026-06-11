import { describe, it, expect } from 'vitest';
import { parseSseData, extractChunks } from './deepseek';

describe('parseSseData', () => {
  it('解析正文增量', () => {
    const line = JSON.stringify({
      choices: [{ delta: { content: '你好' } }],
    });
    expect(parseSseData(line)).toEqual({ content: '你好' });
  });

  it('解析思考增量', () => {
    const line = JSON.stringify({
      choices: [{ delta: { reasoning_content: '让我想想' } }],
    });
    expect(parseSseData(line)).toEqual({ reasoning: '让我想想' });
  });

  it('同时含正文与思考', () => {
    const line = JSON.stringify({
      choices: [{ delta: { content: 'a', reasoning_content: 'b' } }],
    });
    expect(parseSseData(line)).toEqual({ content: 'a', reasoning: 'b' });
  });

  it('[DONE] 返回 null', () => {
    expect(parseSseData('[DONE]')).toBeNull();
    expect(parseSseData(' [DONE] ')).toBeNull();
  });

  it('空字符串返回 null', () => {
    expect(parseSseData('')).toBeNull();
    expect(parseSseData('   ')).toBeNull();
  });

  it('非法 JSON 返回 null', () => {
    expect(parseSseData('{不是json')).toBeNull();
  });

  it('无 delta 内容返回 null', () => {
    const line = JSON.stringify({ choices: [{ delta: {} }] });
    expect(parseSseData(line)).toBeNull();
  });

  it('空字符串增量被忽略', () => {
    const line = JSON.stringify({
      choices: [{ delta: { content: '' } }],
    });
    expect(parseSseData(line)).toBeNull();
  });
});

describe('extractChunks', () => {
  it('提取多行完整 SSE', () => {
    const buffer =
      'data: ' +
      JSON.stringify({ choices: [{ delta: { content: 'A' } }] }) +
      '\n' +
      'data: ' +
      JSON.stringify({ choices: [{ delta: { content: 'B' } }] }) +
      '\n';
    const { chunks, rest } = extractChunks(buffer);
    expect(chunks).toEqual([{ content: 'A' }, { content: 'B' }]);
    expect(rest).toBe('');
  });

  it('保留不完整的尾行', () => {
    const buffer =
      'data: ' +
      JSON.stringify({ choices: [{ delta: { content: 'A' } }] }) +
      '\ndata: {"cho';
    const { chunks, rest } = extractChunks(buffer);
    expect(chunks).toEqual([{ content: 'A' }]);
    expect(rest).toBe('data: {"cho');
  });

  it('跳过 [DONE] 与空行', () => {
    const buffer =
      'data: ' +
      JSON.stringify({ choices: [{ delta: { content: 'A' } }] }) +
      '\n\ndata: [DONE]\n';
    const { chunks, rest } = extractChunks(buffer);
    expect(chunks).toEqual([{ content: 'A' }]);
    expect(rest).toBe('');
  });

  it('忽略非 data 行', () => {
    const buffer = ': keep-alive\nevent: ping\n';
    const { chunks } = extractChunks(buffer);
    expect(chunks).toEqual([]);
  });
});
