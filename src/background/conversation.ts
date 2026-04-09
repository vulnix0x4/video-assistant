// src/background/conversation.ts

import { MAX_CONVERSATION_MESSAGES } from '../common/constants';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export class ConversationManager {
  private histories = new Map<number, Message[]>();

  getHistory(tabId: number): Message[] {
    return this.histories.get(tabId) ?? [];
  }

  addMessage(tabId: number, role: 'user' | 'assistant', content: string): void {
    const history = this.histories.get(tabId) ?? [];
    history.push({ role, content });

    if (history.length > MAX_CONVERSATION_MESSAGES) {
      history.splice(0, history.length - MAX_CONVERSATION_MESSAGES);
    }

    this.histories.set(tabId, history);
  }

  clearHistory(tabId: number): void {
    this.histories.delete(tabId);
  }
}
