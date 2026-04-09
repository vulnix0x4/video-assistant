// tests/background/conversation.test.ts

import { describe, it, expect, beforeEach } from 'vitest';
import { ConversationManager } from '../../src/background/conversation';

describe('ConversationManager', () => {
  let manager: ConversationManager;

  beforeEach(() => {
    manager = new ConversationManager();
  });

  it('returns empty history for unknown tab', () => {
    expect(manager.getHistory(1)).toEqual([]);
  });

  it('adds messages to a tab conversation', () => {
    manager.addMessage(1, 'user', 'Who is that?');
    manager.addMessage(1, 'assistant', 'That is Bob.');

    const history = manager.getHistory(1);
    expect(history).toHaveLength(2);
    expect(history[0]).toEqual({ role: 'user', content: 'Who is that?' });
    expect(history[1]).toEqual({ role: 'assistant', content: 'That is Bob.' });
  });

  it('keeps separate histories per tab', () => {
    manager.addMessage(1, 'user', 'Tab 1 question');
    manager.addMessage(2, 'user', 'Tab 2 question');

    expect(manager.getHistory(1)).toHaveLength(1);
    expect(manager.getHistory(2)).toHaveLength(1);
    expect(manager.getHistory(1)[0].content).toBe('Tab 1 question');
    expect(manager.getHistory(2)[0].content).toBe('Tab 2 question');
  });

  it('clears history for a specific tab', () => {
    manager.addMessage(1, 'user', 'Hello');
    manager.addMessage(2, 'user', 'World');

    manager.clearHistory(1);

    expect(manager.getHistory(1)).toEqual([]);
    expect(manager.getHistory(2)).toHaveLength(1);
  });

  it('caps history at MAX_CONVERSATION_MESSAGES', () => {
    for (let i = 0; i < 25; i++) {
      manager.addMessage(1, 'user', `Message ${i}`);
    }

    const history = manager.getHistory(1);
    expect(history).toHaveLength(20);
    expect(history[0].content).toBe('Message 5');
    expect(history[19].content).toBe('Message 24');
  });
});
