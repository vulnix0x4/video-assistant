// tests/common/messages.test.ts

import { describe, it, expect } from 'vitest';
import type {
  VideoContext,
  AskQuestionMessage,
  StreamChunkMessage,
  StreamErrorMessage,
  ClearConversationMessage,
} from '../../src/common/messages';

describe('message types', () => {
  it('creates a valid AskQuestionMessage', () => {
    const context: VideoContext = {
      platform: 'youtube',
      title: 'Test Video',
      transcript: 'Hello world',
      timestampSeconds: 120,
      totalDurationSeconds: 600,
      contextLevel: 'transcript',
    };

    const msg: AskQuestionMessage = {
      type: 'ASK_QUESTION',
      question: 'What is this about?',
      context,
    };

    expect(msg.type).toBe('ASK_QUESTION');
    expect(msg.context.platform).toBe('youtube');
    expect(msg.context.contextLevel).toBe('transcript');
  });

  it('creates a valid StreamChunkMessage', () => {
    const msg: StreamChunkMessage = {
      type: 'STREAM_CHUNK',
      text: 'Hello',
      done: false,
    };
    expect(msg.type).toBe('STREAM_CHUNK');
    expect(msg.done).toBe(false);
  });

  it('creates a valid StreamErrorMessage', () => {
    const msg: StreamErrorMessage = {
      type: 'STREAM_ERROR',
      error: 'API key not set',
    };
    expect(msg.type).toBe('STREAM_ERROR');
  });

  it('creates a valid ClearConversationMessage', () => {
    const msg: ClearConversationMessage = {
      type: 'CLEAR_CONVERSATION',
    };
    expect(msg.type).toBe('CLEAR_CONVERSATION');
  });
});
