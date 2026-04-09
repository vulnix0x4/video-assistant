// tests/background/api.test.ts

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { streamCompletion } from '../../src/background/api';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

beforeEach(() => {
  mockFetch.mockReset();
});

function createMockSSEStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

describe('streamCompletion', () => {
  it('streams text chunks from OpenRouter SSE response', async () => {
    const sseData = [
      'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":" world"}}]}\n\n',
      'data: [DONE]\n\n',
    ];

    mockFetch.mockResolvedValue({
      ok: true,
      body: createMockSSEStream(sseData),
    });

    const chunks: string[] = [];
    await streamCompletion(
      'sk-test',
      'google/gemma-4-31b',
      [{ role: 'user', content: 'Hi' }],
      (text) => chunks.push(text)
    );

    expect(chunks).toEqual(['Hello', ' world']);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://openrouter.ai/api/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer sk-test',
        }),
      })
    );
  });

  it('throws on non-ok response', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 401,
      text: () => Promise.resolve('Unauthorized'),
    });

    await expect(
      streamCompletion('bad-key', 'model', [{ role: 'user', content: 'Hi' }], () => {})
    ).rejects.toThrow('OpenRouter API error (401)');
  });

  it('sends correct request body', async () => {
    const sseData = ['data: {"choices":[{"delta":{"content":"Ok"}}]}\n\n', 'data: [DONE]\n\n'];
    mockFetch.mockResolvedValue({ ok: true, body: createMockSSEStream(sseData) });

    const messages = [
      { role: 'system' as const, content: 'You are helpful' },
      { role: 'user' as const, content: 'Hello' },
    ];

    await streamCompletion('sk-test', 'openai/gpt-4o', messages, () => {});

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.model).toBe('openai/gpt-4o');
    expect(body.messages).toEqual(messages);
    expect(body.stream).toBe(true);
  });
});
