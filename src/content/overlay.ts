// src/content/overlay.ts

import type {
  AskQuestionMessage,
  BackgroundToContentMessage,
  VideoContext,
} from '../common/messages';
import overlayStyles from './overlay.css?inline';

interface OverlayOptions {
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  showShortcutHint: boolean;
  onAskQuestion: (question: string) => void;
}

export class Overlay {
  private shadow: ShadowRoot;
  private container: HTMLDivElement;
  private trigger: HTMLButtonElement;
  private panel: HTMLDivElement;
  private messagesEl: HTMLDivElement;
  private inputEl: HTMLInputElement;
  private sendBtn: HTMLButtonElement;
  private contextBadge: HTMLSpanElement;
  private hintEl: HTMLDivElement;
  private isOpen = false;
  private isStreaming = false;
  private currentStreamEl: HTMLDivElement | null = null;
  private options: OverlayOptions;

  // Drag state
  private isDragging = false;
  private dragOffsetX = 0;
  private dragOffsetY = 0;

  constructor(options: OverlayOptions) {
    this.options = options;

    // Create host element with Shadow DOM
    this.container = document.createElement('div');
    this.container.id = 'video-assistant-root';
    this.shadow = this.container.attachShadow({ mode: 'closed' });

    // Inject styles
    const style = document.createElement('style');
    style.textContent = overlayStyles;
    this.shadow.appendChild(style);

    // Build UI
    this.trigger = this.buildTrigger();
    this.hintEl = this.buildShortcutHint();
    this.panel = this.buildPanel();
    this.messagesEl = this.panel.querySelector('.va-messages')!;
    this.inputEl = this.panel.querySelector('.va-input')!;
    this.sendBtn = this.panel.querySelector('.va-send-btn')!;
    this.contextBadge = this.panel.querySelector('.va-context-badge')!;

    this.shadow.appendChild(this.trigger);
    this.shadow.appendChild(this.hintEl);
    this.shadow.appendChild(this.panel);

    this.applyPosition();
    this.bindEvents();

    document.body.appendChild(this.container);
  }

  private buildTrigger(): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = 'va-trigger';
    btn.textContent = '?';
    btn.title = 'Ask about this video (Alt+Q)';
    return btn;
  }

  private buildShortcutHint(): HTMLDivElement {
    const hint = document.createElement('div');
    hint.className = 'va-shortcut-hint';
    hint.innerHTML = 'Alt+Q';
    if (!this.options.showShortcutHint) hint.style.display = 'none';
    return hint;
  }

  private buildPanel(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.className = 'va-overlay hidden';
    panel.innerHTML = `
      <div class="va-header">
        <div class="va-header-left">
          <span class="va-header-title">Video Assistant</span>
          <span class="va-context-badge"></span>
        </div>
        <button class="va-close-btn">&times;</button>
      </div>
      <div class="va-messages">
        <div class="va-empty">Ask a question about what you're watching</div>
      </div>
      <div class="va-input-area">
        <input class="va-input" type="text" placeholder="Ask about this video..." />
        <button class="va-send-btn">&uarr;</button>
      </div>
    `;
    return panel;
  }

  private applyPosition(): void {
    const pos = this.options.position;
    const isTop = pos.startsWith('top');
    const isLeft = pos.endsWith('left');

    this.trigger.style[isTop ? 'top' : 'bottom'] = '20px';
    this.trigger.style[isLeft ? 'left' : 'right'] = '20px';
    this.trigger.style[isTop ? 'bottom' : 'top'] = 'auto';
    this.trigger.style[isLeft ? 'right' : 'left'] = 'auto';

    this.hintEl.style[isTop ? 'top' : 'bottom'] = '72px';
    this.hintEl.style[isLeft ? 'left' : 'right'] = '20px';
    this.hintEl.style[isTop ? 'bottom' : 'top'] = 'auto';
    this.hintEl.style[isLeft ? 'right' : 'left'] = 'auto';

    this.panel.style[isTop ? 'top' : 'bottom'] = '76px';
    this.panel.style[isLeft ? 'left' : 'right'] = '20px';
    this.panel.style[isTop ? 'bottom' : 'top'] = 'auto';
    this.panel.style[isLeft ? 'right' : 'left'] = 'auto';
  }

  private bindEvents(): void {
    this.trigger.addEventListener('click', () => this.toggle());
    this.panel.querySelector('.va-close-btn')!.addEventListener('click', () => this.close());

    this.inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.handleSend();
      }
      if (e.key === 'Escape') this.close();
    });

    this.sendBtn.addEventListener('click', () => this.handleSend());

    // Drag handling
    const header = this.panel.querySelector('.va-header')!;
    header.addEventListener('mousedown', (e) => this.startDrag(e as MouseEvent));
    document.addEventListener('mousemove', (e) => this.onDrag(e));
    document.addEventListener('mouseup', () => this.endDrag());

    // Click outside to close
    document.addEventListener('click', (e) => {
      if (this.isOpen && !this.container.contains(e.target as Node)) {
        this.close();
      }
    });
  }

  private startDrag(e: MouseEvent): void {
    this.isDragging = true;
    const rect = this.panel.getBoundingClientRect();
    this.dragOffsetX = e.clientX - rect.left;
    this.dragOffsetY = e.clientY - rect.top;
    e.preventDefault();
  }

  private onDrag(e: MouseEvent): void {
    if (!this.isDragging) return;
    // Switch to absolute positioning for free drag
    this.panel.style.left = `${e.clientX - this.dragOffsetX}px`;
    this.panel.style.top = `${e.clientY - this.dragOffsetY}px`;
    this.panel.style.right = 'auto';
    this.panel.style.bottom = 'auto';
  }

  private endDrag(): void {
    this.isDragging = false;
  }

  private handleSend(): void {
    const question = this.inputEl.value.trim();
    if (!question || this.isStreaming) return;

    this.addMessage('user', question);
    this.inputEl.value = '';
    this.options.onAskQuestion(question);
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  open(): void {
    this.isOpen = true;
    this.trigger.classList.add('hidden');
    this.hintEl.style.display = 'none';
    this.panel.classList.remove('hidden');
    this.inputEl.focus();
  }

  close(): void {
    this.isOpen = false;
    this.trigger.classList.remove('hidden');
    if (this.options.showShortcutHint) this.hintEl.style.display = '';
    this.panel.classList.add('hidden');
  }

  setContextBadge(text: string): void {
    this.contextBadge.textContent = text;
  }

  addMessage(role: 'user' | 'assistant' | 'error', content: string): void {
    // Remove empty state message
    const empty = this.messagesEl.querySelector('.va-empty');
    if (empty) empty.remove();

    const msg = document.createElement('div');
    msg.className = `va-message ${role}`;
    msg.textContent = content;
    this.messagesEl.appendChild(msg);
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;

    if (role === 'assistant') {
      this.currentStreamEl = msg;
    }
  }

  startStream(): void {
    this.isStreaming = true;
    this.sendBtn.disabled = true;

    // Remove empty state
    const empty = this.messagesEl.querySelector('.va-empty');
    if (empty) empty.remove();

    const msg = document.createElement('div');
    msg.className = 'va-message assistant';
    msg.textContent = '';
    this.messagesEl.appendChild(msg);
    this.currentStreamEl = msg;
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
  }

  appendStreamChunk(text: string): void {
    if (this.currentStreamEl) {
      this.currentStreamEl.textContent += text;
      this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
    }
  }

  endStream(): void {
    this.isStreaming = false;
    this.sendBtn.disabled = false;
    this.currentStreamEl = null;
  }

  showError(error: string): void {
    this.addMessage('error', error);
    this.isStreaming = false;
    this.sendBtn.disabled = false;
    this.currentStreamEl = null;
  }

  destroy(): void {
    this.container.remove();
  }
}
