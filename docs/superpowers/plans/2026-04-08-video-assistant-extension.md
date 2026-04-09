# Video Assistant Chrome Extension — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an open-source Chrome extension that lets users ask AI-powered questions about whatever video they're watching, using transcripts for YouTube and metadata lookups for streaming services.

**Architecture:** Content Script + Background Service Worker pattern. Content scripts detect the platform, extract video context, and render a draggable floating overlay. The service worker handles all API calls (OpenRouter for AI, TMDB for metadata), manages conversation history per tab, and builds spoiler-aware prompts.

**Tech Stack:** TypeScript, Vite + CRXJS (Chrome extension build tooling), Chrome Manifest V3, Shadow DOM, OpenRouter API, TMDB API, YouTube timedtext API.

---

## File Structure

```
video-assistant/
├── manifest.json                    # MV3 manifest — permissions, content scripts, service worker
├── package.json                     # Dependencies and scripts
├── tsconfig.json                    # TypeScript config
├── vite.config.ts                   # Vite + CRXJS build config
├── .gitignore
├── assets/
│   └── icons/
│       ├── icon16.png
│       ├── icon48.png
│       └── icon128.png
├── src/
│   ├── common/
│   │   ├── constants.ts             # Default model, recommended models list, TMDB key
│   │   ├── storage.ts               # Typed chrome.storage.local helpers (get/set API key, model, settings)
│   │   └── messages.ts              # Message types for chrome.runtime messaging between content ↔ service worker
│   ├── content/
│   │   ├── index.ts                 # Entry point — detect platform, init extractor, mount overlay
│   │   ├── overlay.ts               # Floating overlay component (Shadow DOM, draggable, chat UI)
│   │   ├── overlay.css              # Overlay styles (injected into Shadow DOM)
│   │   └── extractors/
│   │       ├── types.ts             # VideoContext interface, PlatformExtractor interface
│   │       ├── registry.ts          # Maps URLs to extractors, returns matching one
│   │       ├── youtube.ts           # YouTube extractor — transcript + timestamp
│   │       ├── netflix.ts           # Netflix extractor — title/episode/timestamp from DOM
│   │       ├── disney.ts            # Disney+ extractor
│   │       ├── hulu.ts              # Hulu extractor
│   │       └── prime.ts             # Prime Video extractor
│   ├── background/
│   │   ├── service-worker.ts        # Entry — listens for messages, routes to handlers
│   │   ├── api.ts                   # OpenRouter API client (streaming via fetch + ReadableStream)
│   │   ├── prompt.ts                # Builds system + context + history + question prompt
│   │   ├── conversation.ts          # Per-tab conversation history (Map<tabId, Message[]>)
│   │   └── tmdb.ts                  # TMDB API client — search show, get episode summary
│   └── options/
│       ├── options.html             # Settings page shell
│       ├── options.ts               # Settings page logic — save/load, model chips
│       └── options.css              # Settings page styles
└── tests/
    ├── common/
    │   ├── storage.test.ts
    │   └── messages.test.ts
    ├── content/
    │   ├── extractors/
    │   │   ├── registry.test.ts
    │   │   └── youtube.test.ts
    │   └── overlay.test.ts
    └── background/
        ├── prompt.test.ts
        ├── conversation.test.ts
        └── api.test.ts
```

---

### Task 1: Project Scaffolding & Build Config

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `manifest.json`
- Create: `.gitignore`
- Create: `assets/icons/icon16.png`, `assets/icons/icon48.png`, `assets/icons/icon128.png`

- [ ] **Step 1: Initialize package.json**

```bash
npm init -y
```

- [ ] **Step 2: Install dependencies**

```bash
npm install -D typescript vite @crxjs/vite-plugin@beta @types/chrome vitest
```

- [ ] **Step 3: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "outDir": "dist",
    "rootDir": "src",
    "jsx": "preserve",
    "types": ["chrome", "vitest/globals"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts"]
}
```

- [ ] **Step 4: Create vite.config.ts**

```typescript
import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

export default defineConfig({
  plugins: [crx({ manifest })],
  test: {
    globals: true,
    environment: 'node',
  },
});
```

- [ ] **Step 5: Create manifest.json**

```json
{
  "manifest_version": 3,
  "name": "Video Assistant",
  "version": "0.1.0",
  "description": "Ask AI-powered questions about any video you're watching",
  "permissions": ["storage", "activeTab"],
  "host_permissions": [
    "https://www.youtube.com/*",
    "https://www.netflix.com/*",
    "https://www.disneyplus.com/*",
    "https://www.hulu.com/*",
    "https://www.amazon.com/gp/video/*",
    "https://www.primevideo.com/*",
    "https://api.themoviedb.org/*",
    "https://openrouter.ai/*"
  ],
  "background": {
    "service_worker": "src/background/service-worker.ts",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": [
        "https://www.youtube.com/watch*",
        "https://www.netflix.com/watch/*",
        "https://www.disneyplus.com/video/*",
        "https://www.hulu.com/watch/*",
        "https://www.amazon.com/gp/video/detail/*",
        "https://www.primevideo.com/detail/*"
      ],
      "js": ["src/content/index.ts"],
      "css": []
    }
  ],
  "options_page": "src/options/options.html",
  "icons": {
    "16": "assets/icons/icon16.png",
    "48": "assets/icons/icon48.png",
    "128": "assets/icons/icon128.png"
  },
  "commands": {
    "toggle-overlay": {
      "suggested_key": {
        "default": "Alt+Q"
      },
      "description": "Toggle Video Assistant overlay"
    }
  }
}
```

- [ ] **Step 6: Create .gitignore**

```
node_modules/
dist/
.superpowers/
*.env
```

- [ ] **Step 7: Create placeholder icons**

Generate simple placeholder PNG icons (16x16, 48x48, 128x128) with a "?" symbol. These can be replaced with proper icons later.

```bash
mkdir -p assets/icons
# Create minimal 1x1 purple PNGs as placeholders (will be replaced with real icons)
# For now, use ImageMagick if available, otherwise create manually
convert -size 16x16 xc:'#6366f1' assets/icons/icon16.png 2>/dev/null || echo "Create placeholder icons manually"
convert -size 48x48 xc:'#6366f1' assets/icons/icon48.png 2>/dev/null || echo "Create placeholder icons manually"
convert -size 128x128 xc:'#6366f1' assets/icons/icon128.png 2>/dev/null || echo "Create placeholder icons manually"
```

If ImageMagick isn't available, create the icons using any method (e.g., an online generator or a simple script). They just need to exist for the manifest.

- [ ] **Step 8: Verify build works**

```bash
npx vite build
```

Expected: Build completes (may warn about missing source files, that's fine).

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts manifest.json .gitignore assets/
git commit -m "feat: scaffold project with Vite + CRXJS + Manifest V3"
```

---

### Task 2: Common Types & Storage Helpers

**Files:**
- Create: `src/common/constants.ts`
- Create: `src/common/messages.ts`
- Create: `src/common/storage.ts`
- Create: `tests/common/storage.test.ts`
- Create: `tests/common/messages.test.ts`

- [ ] **Step 1: Write constants.ts**

```typescript
// src/common/constants.ts

export const DEFAULT_MODEL = 'google/gemma-4-31b';

export const RECOMMENDED_MODELS = [
  { id: 'google/gemma-4-31b', label: 'Gemma 4 31B' },
  { id: 'anthropic/claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
  { id: 'openai/gpt-4o', label: 'GPT-4o' },
  { id: 'meta-llama/llama-4-scout', label: 'Llama 4 Scout' },
  { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
] as const;

export const DEFAULT_SETTINGS = {
  avoidSpoilers: true,
  autoPauseVideo: false,
  showShortcutHint: true,
  overlayPosition: 'bottom-right' as const,
};

export const MAX_CONVERSATION_MESSAGES = 20;
export const TRANSCRIPT_WINDOW_SECONDS = 300; // 5 minutes before current time

// TMDB API key — free tier, register at https://www.themoviedb.org/settings/api
// Users can override this in a future settings update
export const TMDB_API_KEY = ''; // TODO: register and insert your free TMDB API key here
```

- [ ] **Step 2: Write messages.ts**

```typescript
// src/common/messages.ts

export interface VideoContext {
  platform: string;
  title: string;
  transcript?: string;
  showName?: string;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  timestampSeconds?: number;
  totalDurationSeconds?: number;
  episodeSummary?: string;
  contextLevel: 'transcript' | 'episode_timestamp' | 'episode' | 'show';
}

export interface AskQuestionMessage {
  type: 'ASK_QUESTION';
  question: string;
  context: VideoContext;
}

export interface StreamChunkMessage {
  type: 'STREAM_CHUNK';
  text: string;
  done: boolean;
}

export interface StreamErrorMessage {
  type: 'STREAM_ERROR';
  error: string;
}

export interface ClearConversationMessage {
  type: 'CLEAR_CONVERSATION';
}

export type ContentToBackgroundMessage = AskQuestionMessage | ClearConversationMessage;
export type BackgroundToContentMessage = StreamChunkMessage | StreamErrorMessage;
```

- [ ] **Step 3: Write storage.ts**

```typescript
// src/common/storage.ts

import { DEFAULT_MODEL, DEFAULT_SETTINGS } from './constants';

export interface Settings {
  avoidSpoilers: boolean;
  autoPauseVideo: boolean;
  showShortcutHint: boolean;
  overlayPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export interface StorageData {
  apiKey: string;
  modelId: string;
  settings: Settings;
}

const STORAGE_DEFAULTS: StorageData = {
  apiKey: '',
  modelId: DEFAULT_MODEL,
  settings: DEFAULT_SETTINGS,
};

export async function getStorageData(): Promise<StorageData> {
  const data = await chrome.storage.local.get(STORAGE_DEFAULTS);
  return data as StorageData;
}

export async function setApiKey(apiKey: string): Promise<void> {
  await chrome.storage.local.set({ apiKey });
}

export async function setModelId(modelId: string): Promise<void> {
  await chrome.storage.local.set({ modelId });
}

export async function setSettings(settings: Partial<Settings>): Promise<void> {
  const current = await getStorageData();
  await chrome.storage.local.set({
    settings: { ...current.settings, ...settings },
  });
}
```

- [ ] **Step 4: Write tests for messages types**

```typescript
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
```

- [ ] **Step 5: Write tests for storage helpers**

```typescript
// tests/common/storage.test.ts

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getStorageData, setApiKey, setModelId, setSettings } from '../../src/common/storage';
import { DEFAULT_MODEL, DEFAULT_SETTINGS } from '../../src/common/constants';

// Mock chrome.storage.local
const mockStorage: Record<string, unknown> = {};

vi.stubGlobal('chrome', {
  storage: {
    local: {
      get: vi.fn((defaults) => Promise.resolve({ ...defaults, ...mockStorage })),
      set: vi.fn((data) => {
        Object.assign(mockStorage, data);
        return Promise.resolve();
      }),
    },
  },
});

beforeEach(() => {
  Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
});

describe('getStorageData', () => {
  it('returns defaults when storage is empty', async () => {
    const data = await getStorageData();
    expect(data.apiKey).toBe('');
    expect(data.modelId).toBe(DEFAULT_MODEL);
    expect(data.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('returns stored values when present', async () => {
    mockStorage.apiKey = 'sk-test-123';
    mockStorage.modelId = 'openai/gpt-4o';

    const data = await getStorageData();
    expect(data.apiKey).toBe('sk-test-123');
    expect(data.modelId).toBe('openai/gpt-4o');
  });
});

describe('setApiKey', () => {
  it('stores the API key', async () => {
    await setApiKey('sk-new-key');
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ apiKey: 'sk-new-key' });
  });
});

describe('setModelId', () => {
  it('stores the model ID', async () => {
    await setModelId('anthropic/claude-sonnet-4-6');
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ modelId: 'anthropic/claude-sonnet-4-6' });
  });
});

describe('setSettings', () => {
  it('merges partial settings with existing', async () => {
    await setSettings({ avoidSpoilers: false });
    const call = vi.mocked(chrome.storage.local.set).mock.lastCall?.[0];
    expect(call?.settings?.avoidSpoilers).toBe(false);
    expect(call?.settings?.autoPauseVideo).toBe(false);
  });
});
```

- [ ] **Step 6: Run tests**

```bash
npx vitest run
```

Expected: All tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/common/ tests/common/
git commit -m "feat: add common types, constants, and storage helpers"
```

---

### Task 3: Conversation Manager

**Files:**
- Create: `src/background/conversation.ts`
- Create: `tests/background/conversation.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/background/conversation.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement ConversationManager**

```typescript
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
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/background/conversation.test.ts
```

Expected: All 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/background/conversation.ts tests/background/conversation.test.ts
git commit -m "feat: add per-tab conversation history manager"
```

---

### Task 4: Prompt Builder

**Files:**
- Create: `src/background/prompt.ts`
- Create: `tests/background/prompt.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// tests/background/prompt.test.ts

import { describe, it, expect } from 'vitest';
import { buildPrompt } from '../../src/background/prompt';
import type { VideoContext } from '../../src/common/messages';
import type { Message } from '../../src/background/conversation';

describe('buildPrompt', () => {
  const youtubeContext: VideoContext = {
    platform: 'youtube',
    title: 'How Neural Networks Work',
    transcript: '[12:30] The weights determine...\n[13:15] Backpropagation adjusts...',
    timestampSeconds: 810,
    totalDurationSeconds: 1560,
    contextLevel: 'transcript',
  };

  const streamingContext: VideoContext = {
    platform: 'netflix',
    title: 'Breaking Bad',
    showName: 'Breaking Bad',
    season: 3,
    episode: 5,
    episodeTitle: 'Mas',
    timestampSeconds: 1320,
    totalDurationSeconds: 2820,
    episodeSummary: 'Walt is presented with a new lab. Jesse continues dealing.',
    contextLevel: 'episode_timestamp',
  };

  it('builds a prompt with YouTube transcript context', () => {
    const messages = buildPrompt(youtubeContext, [], 'What are weights?', true);

    expect(messages[0].role).toBe('system');
    expect(messages[0].content).toContain('video assistant');
    expect(messages[0].content).toContain('Do NOT reveal');

    const contextMsg = messages[1].content;
    expect(contextMsg).toContain('YouTube');
    expect(contextMsg).toContain('How Neural Networks Work');
    expect(contextMsg).toContain('The weights determine');

    const lastMsg = messages[messages.length - 1];
    expect(lastMsg.role).toBe('user');
    expect(lastMsg.content).toBe('What are weights?');
  });

  it('builds a prompt with streaming metadata context', () => {
    const messages = buildPrompt(streamingContext, [], 'Who is that?', true);

    const contextMsg = messages[1].content;
    expect(contextMsg).toContain('Netflix');
    expect(contextMsg).toContain('Breaking Bad');
    expect(contextMsg).toContain('Season: 3');
    expect(contextMsg).toContain('Episode: 5');
    expect(contextMsg).toContain('Mas');
    expect(contextMsg).toContain('Walt is presented');
  });

  it('includes conversation history', () => {
    const history: Message[] = [
      { role: 'user', content: 'Who is Hank?' },
      { role: 'assistant', content: 'Hank is a DEA agent.' },
    ];

    const messages = buildPrompt(streamingContext, history, 'Is he important?', true);

    expect(messages).toHaveLength(5); // system + context + 2 history + question
    expect(messages[2].content).toBe('Who is Hank?');
    expect(messages[3].content).toBe('Hank is a DEA agent.');
  });

  it('omits spoiler instructions when avoidSpoilers is false', () => {
    const messages = buildPrompt(youtubeContext, [], 'Tell me everything', false);

    expect(messages[0].content).not.toContain('Do NOT reveal');
  });

  it('handles show-level context with minimal info', () => {
    const minimalContext: VideoContext = {
      platform: 'netflix',
      title: 'Stranger Things',
      showName: 'Stranger Things',
      contextLevel: 'show',
    };

    const messages = buildPrompt(minimalContext, [], 'What is this about?', true);
    const contextMsg = messages[1].content;
    expect(contextMsg).toContain('Stranger Things');
    expect(contextMsg).not.toContain('Season');
    expect(contextMsg).not.toContain('undefined');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/background/prompt.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement prompt builder**

```typescript
// src/background/prompt.ts

import type { VideoContext } from '../common/messages';
import type { Message } from './conversation';

interface PromptMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function buildSystemPrompt(avoidSpoilers: boolean): string {
  let prompt =
    'You are a helpful video assistant. The user is currently watching a video and has a question about it. Be concise and helpful.';

  if (avoidSpoilers) {
    prompt +=
      ' IMPORTANT: The user is at the timestamp indicated below. Do NOT reveal any events, plot points, or information that occurs after their current position in the video. If they ask about something that hasn\'t happened yet, tell them to keep watching.';
  }

  return prompt;
}

function buildContextBlock(context: VideoContext): string {
  const lines: string[] = [];

  lines.push(`Platform: ${context.platform}`);

  if (context.contextLevel === 'transcript') {
    lines.push(`Video: "${context.title}"`);
    if (context.timestampSeconds != null && context.totalDurationSeconds != null) {
      lines.push(
        `Current time: ${formatTimestamp(context.timestampSeconds)} / ${formatTimestamp(context.totalDurationSeconds)}`
      );
    }
    if (context.transcript) {
      lines.push('');
      lines.push('Transcript (up to current time):');
      lines.push(context.transcript);
    }
  } else {
    lines.push(`Show: ${context.showName ?? context.title}`);
    if (context.season != null && context.episode != null) {
      let episodeLine = `Season: ${context.season}, Episode: ${context.episode}`;
      if (context.episodeTitle) {
        episodeLine += ` — "${context.episodeTitle}"`;
      }
      lines.push(episodeLine);
    }
    if (context.timestampSeconds != null && context.totalDurationSeconds != null) {
      lines.push(
        `Current time: ~${Math.floor(context.timestampSeconds / 60)} minutes of ${Math.floor(context.totalDurationSeconds / 60)} minutes`
      );
    }
    if (context.episodeSummary) {
      lines.push('');
      lines.push(`Episode summary (up to current point): ${context.episodeSummary}`);
    }
  }

  return lines.join('\n');
}

export function buildPrompt(
  context: VideoContext,
  history: Message[],
  question: string,
  avoidSpoilers: boolean
): PromptMessage[] {
  const messages: PromptMessage[] = [];

  messages.push({ role: 'system', content: buildSystemPrompt(avoidSpoilers) });
  messages.push({ role: 'user', content: buildContextBlock(context) });

  for (const msg of history) {
    messages.push({ role: msg.role, content: msg.content });
  }

  messages.push({ role: 'user', content: question });

  return messages;
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/background/prompt.test.ts
```

Expected: All 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/background/prompt.ts tests/background/prompt.test.ts
git commit -m "feat: add spoiler-aware prompt builder"
```

---

### Task 5: OpenRouter API Client

**Files:**
- Create: `src/background/api.ts`
- Create: `tests/background/api.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/background/api.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement the API client**

```typescript
// src/background/api.ts

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function streamCompletion(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  onChunk: (text: string) => void
): Promise<void> {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://github.com/video-assistant',
      'X-Title': 'Video Assistant',
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter API error (${response.status}): ${errorText}`);
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;

      const data = trimmed.slice(6);
      if (data === '[DONE]') return;

      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) {
          onChunk(content);
        }
      } catch {
        // Skip malformed JSON lines
      }
    }
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run tests/background/api.test.ts
```

Expected: All 3 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/background/api.ts tests/background/api.test.ts
git commit -m "feat: add OpenRouter streaming API client"
```

---

### Task 6: TMDB Client

**Files:**
- Create: `src/background/tmdb.ts`

- [ ] **Step 1: Implement TMDB client**

```typescript
// src/background/tmdb.ts

const TMDB_BASE = 'https://api.themoviedb.org/3';
// Free TMDB API key — register at https://www.themoviedb.org/settings/api to get one
// Store in constants.ts alongside other config so it's easy to find and override
import { TMDB_API_KEY } from '../common/constants';

export interface TMDBShowResult {
  showName: string;
  overview: string;
  tmdbId: number;
}

export interface TMDBEpisodeResult {
  episodeTitle: string;
  overview: string;
  seasonNumber: number;
  episodeNumber: number;
}

export async function searchShow(query: string): Promise<TMDBShowResult | null> {
  const url = `${TMDB_BASE}/search/tv?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}`;
  const response = await fetch(url);
  if (!response.ok) return null;

  const data = await response.json();
  const result = data.results?.[0];
  if (!result) return null;

  return {
    showName: result.name,
    overview: result.overview,
    tmdbId: result.id,
  };
}

export async function searchMovie(query: string): Promise<TMDBShowResult | null> {
  const url = `${TMDB_BASE}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}`;
  const response = await fetch(url);
  if (!response.ok) return null;

  const data = await response.json();
  const result = data.results?.[0];
  if (!result) return null;

  return {
    showName: result.title,
    overview: result.overview,
    tmdbId: result.id,
  };
}

export async function getEpisode(
  tmdbId: number,
  season: number,
  episode: number
): Promise<TMDBEpisodeResult | null> {
  const url = `${TMDB_BASE}/tv/${tmdbId}/season/${season}/episode/${episode}?api_key=${TMDB_API_KEY}`;
  const response = await fetch(url);
  if (!response.ok) return null;

  const data = await response.json();
  return {
    episodeTitle: data.name,
    overview: data.overview,
    seasonNumber: data.season_number,
    episodeNumber: data.episode_number,
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/background/tmdb.ts
git commit -m "feat: add TMDB API client for show/episode metadata"
```

---

### Task 7: Platform Extractors

**Files:**
- Create: `src/content/extractors/types.ts`
- Create: `src/content/extractors/registry.ts`
- Create: `src/content/extractors/youtube.ts`
- Create: `src/content/extractors/netflix.ts`
- Create: `src/content/extractors/disney.ts`
- Create: `src/content/extractors/hulu.ts`
- Create: `src/content/extractors/prime.ts`
- Create: `tests/content/extractors/registry.test.ts`

- [ ] **Step 1: Write extractor types**

```typescript
// src/content/extractors/types.ts

import type { VideoContext } from '../../common/messages';

export interface PlatformExtractor {
  matches(url: string): boolean;
  extract(): Promise<VideoContext>;
}
```

- [ ] **Step 2: Write the registry tests**

```typescript
// tests/content/extractors/registry.test.ts

import { describe, it, expect } from 'vitest';
import { getExtractor } from '../../../src/content/extractors/registry';

describe('getExtractor', () => {
  it('returns youtube extractor for youtube.com/watch URLs', () => {
    const ext = getExtractor('https://www.youtube.com/watch?v=abc123');
    expect(ext).not.toBeNull();
  });

  it('returns netflix extractor for netflix.com/watch URLs', () => {
    const ext = getExtractor('https://www.netflix.com/watch/12345');
    expect(ext).not.toBeNull();
  });

  it('returns disney extractor for disneyplus.com/video URLs', () => {
    const ext = getExtractor('https://www.disneyplus.com/video/abc-123');
    expect(ext).not.toBeNull();
  });

  it('returns hulu extractor for hulu.com/watch URLs', () => {
    const ext = getExtractor('https://www.hulu.com/watch/abc-123');
    expect(ext).not.toBeNull();
  });

  it('returns prime extractor for primevideo.com/detail URLs', () => {
    const ext = getExtractor('https://www.primevideo.com/detail/abc/ref=something');
    expect(ext).not.toBeNull();
  });

  it('returns prime extractor for amazon.com/gp/video URLs', () => {
    const ext = getExtractor('https://www.amazon.com/gp/video/detail/abc123');
    expect(ext).not.toBeNull();
  });

  it('returns null for unsupported URLs', () => {
    const ext = getExtractor('https://www.example.com/video');
    expect(ext).toBeNull();
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx vitest run tests/content/extractors/registry.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 4: Implement YouTube extractor**

```typescript
// src/content/extractors/youtube.ts

import type { VideoContext } from '../../common/messages';
import type { PlatformExtractor } from './types';
import { TRANSCRIPT_WINDOW_SECONDS } from '../../common/constants';

export class YouTubeExtractor implements PlatformExtractor {
  matches(url: string): boolean {
    return url.includes('youtube.com/watch');
  }

  async extract(): Promise<VideoContext> {
    const title = this.getTitle();
    const { currentTime, duration } = this.getTimestamp();
    const transcript = await this.getTranscript(currentTime);

    return {
      platform: 'youtube',
      title,
      transcript: transcript ?? undefined,
      timestampSeconds: currentTime ? Math.floor(currentTime) : undefined,
      totalDurationSeconds: duration ? Math.floor(duration) : undefined,
      contextLevel: transcript ? 'transcript' : 'show',
    };
  }

  private getTitle(): string {
    const titleEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string');
    return titleEl?.textContent?.trim() ?? document.title.replace(' - YouTube', '').trim();
  }

  private getTimestamp(): { currentTime: number | null; duration: number | null } {
    const video = document.querySelector('video');
    if (!video) return { currentTime: null, duration: null };
    return { currentTime: video.currentTime, duration: video.duration };
  }

  private async getTranscript(currentTime: number | null): Promise<string | null> {
    try {
      const videoId = new URLSearchParams(window.location.search).get('v');
      if (!videoId) return null;

      // Fetch the video page to extract caption track URL
      const pageHtml = await fetch(`https://www.youtube.com/watch?v=${videoId}`).then((r) => r.text());
      const captionMatch = pageHtml.match(/"captionTracks":\[.*?"baseUrl":"(.*?)"/);
      if (!captionMatch) return null;

      const captionUrl = captionMatch[1].replace(/\\u0026/g, '&');
      const captionResponse = await fetch(captionUrl);
      const captionXml = await captionResponse.text();

      // Parse the XML transcript
      const parser = new DOMParser();
      const doc = parser.parseFromString(captionXml, 'text/xml');
      const texts = doc.querySelectorAll('text');

      const lines: string[] = [];
      for (const text of texts) {
        const start = parseFloat(text.getAttribute('start') ?? '0');

        // Only include transcript up to current time for spoiler prevention
        if (currentTime != null && start > currentTime) break;

        // Only include transcript within the window before current time
        if (currentTime != null && start < currentTime - TRANSCRIPT_WINDOW_SECONDS) continue;

        const mins = Math.floor(start / 60);
        const secs = Math.floor(start % 60);
        const timestamp = `${mins}:${secs.toString().padStart(2, '0')}`;
        const content = text.textContent?.replace(/\n/g, ' ').trim() ?? '';
        if (content) {
          lines.push(`[${timestamp}] ${content}`);
        }
      }

      return lines.length > 0 ? lines.join('\n') : null;
    } catch {
      return null;
    }
  }
}
```

- [ ] **Step 5: Implement Netflix extractor**

```typescript
// src/content/extractors/netflix.ts

import type { VideoContext } from '../../common/messages';
import type { PlatformExtractor } from './types';

export class NetflixExtractor implements PlatformExtractor {
  matches(url: string): boolean {
    return url.includes('netflix.com/watch');
  }

  async extract(): Promise<VideoContext> {
    const title = this.getTitle();
    const episodeInfo = this.getEpisodeInfo();
    const { currentTime, duration } = this.getTimestamp();

    const contextLevel = episodeInfo.season
      ? currentTime
        ? 'episode_timestamp'
        : 'episode'
      : 'show';

    return {
      platform: 'netflix',
      title,
      showName: title,
      season: episodeInfo.season ?? undefined,
      episode: episodeInfo.episode ?? undefined,
      episodeTitle: episodeInfo.episodeTitle ?? undefined,
      timestampSeconds: currentTime ? Math.floor(currentTime) : undefined,
      totalDurationSeconds: duration ? Math.floor(duration) : undefined,
      contextLevel,
    };
  }

  private getTitle(): string {
    // Netflix shows the title in various places
    const titleEl =
      document.querySelector('[data-uia="video-title"]') ??
      document.querySelector('.video-title');
    return titleEl?.textContent?.trim() ?? document.title.replace('Netflix', '').replace('-', '').trim();
  }

  private getEpisodeInfo(): { season: number | null; episode: number | null; episodeTitle: string | null } {
    // Try to extract season/episode from the episode info element
    const infoEl = document.querySelector('[data-uia="video-title"] span');
    const infoText = infoEl?.textContent ?? '';

    const match = infoText.match(/S(\d+):E(\d+)/i);
    if (match) {
      return {
        season: parseInt(match[1], 10),
        episode: parseInt(match[2], 10),
        episodeTitle: infoEl?.nextElementSibling?.textContent?.trim() ?? null,
      };
    }

    return { season: null, episode: null, episodeTitle: null };
  }

  private getTimestamp(): { currentTime: number | null; duration: number | null } {
    const video = document.querySelector('video');
    if (!video) return { currentTime: null, duration: null };
    return { currentTime: video.currentTime, duration: video.duration };
  }
}
```

- [ ] **Step 6: Implement Disney+ extractor**

```typescript
// src/content/extractors/disney.ts

import type { VideoContext } from '../../common/messages';
import type { PlatformExtractor } from './types';

export class DisneyExtractor implements PlatformExtractor {
  matches(url: string): boolean {
    return url.includes('disneyplus.com/video');
  }

  async extract(): Promise<VideoContext> {
    const title = this.getTitle();
    const episodeInfo = this.getEpisodeInfo();
    const { currentTime, duration } = this.getTimestamp();

    const contextLevel = episodeInfo.season
      ? currentTime
        ? 'episode_timestamp'
        : 'episode'
      : 'show';

    return {
      platform: 'disneyplus',
      title,
      showName: title,
      season: episodeInfo.season ?? undefined,
      episode: episodeInfo.episode ?? undefined,
      episodeTitle: episodeInfo.episodeTitle ?? undefined,
      timestampSeconds: currentTime ? Math.floor(currentTime) : undefined,
      totalDurationSeconds: duration ? Math.floor(duration) : undefined,
      contextLevel,
    };
  }

  private getTitle(): string {
    const titleEl = document.querySelector('[data-testid="title"]');
    return titleEl?.textContent?.trim() ?? document.title.replace('| Disney+', '').trim();
  }

  private getEpisodeInfo(): { season: number | null; episode: number | null; episodeTitle: string | null } {
    const subtitleEl = document.querySelector('[data-testid="subtitle"]');
    const text = subtitleEl?.textContent ?? '';
    const match = text.match(/S(\d+)\s*E(\d+)/i);
    if (match) {
      return {
        season: parseInt(match[1], 10),
        episode: parseInt(match[2], 10),
        episodeTitle: text.replace(match[0], '').replace(/[^\w\s]/g, '').trim() || null,
      };
    }
    return { season: null, episode: null, episodeTitle: null };
  }

  private getTimestamp(): { currentTime: number | null; duration: number | null } {
    const video = document.querySelector('video');
    if (!video) return { currentTime: null, duration: null };
    return { currentTime: video.currentTime, duration: video.duration };
  }
}
```

- [ ] **Step 7: Implement Hulu extractor**

```typescript
// src/content/extractors/hulu.ts

import type { VideoContext } from '../../common/messages';
import type { PlatformExtractor } from './types';

export class HuluExtractor implements PlatformExtractor {
  matches(url: string): boolean {
    return url.includes('hulu.com/watch');
  }

  async extract(): Promise<VideoContext> {
    const title = this.getTitle();
    const episodeInfo = this.getEpisodeInfo();
    const { currentTime, duration } = this.getTimestamp();

    const contextLevel = episodeInfo.season
      ? currentTime
        ? 'episode_timestamp'
        : 'episode'
      : 'show';

    return {
      platform: 'hulu',
      title,
      showName: title,
      season: episodeInfo.season ?? undefined,
      episode: episodeInfo.episode ?? undefined,
      episodeTitle: episodeInfo.episodeTitle ?? undefined,
      timestampSeconds: currentTime ? Math.floor(currentTime) : undefined,
      totalDurationSeconds: duration ? Math.floor(duration) : undefined,
      contextLevel,
    };
  }

  private getTitle(): string {
    const titleEl = document.querySelector('[class*="title"]');
    return titleEl?.textContent?.trim() ?? document.title.replace('Watch', '').replace('| Hulu', '').trim();
  }

  private getEpisodeInfo(): { season: number | null; episode: number | null; episodeTitle: string | null } {
    const infoEl = document.querySelector('[class*="episode-info"], [class*="metadata"]');
    const text = infoEl?.textContent ?? '';
    const match = text.match(/S(\d+)\s*E(\d+)/i);
    if (match) {
      return {
        season: parseInt(match[1], 10),
        episode: parseInt(match[2], 10),
        episodeTitle: null,
      };
    }
    return { season: null, episode: null, episodeTitle: null };
  }

  private getTimestamp(): { currentTime: number | null; duration: number | null } {
    const video = document.querySelector('video');
    if (!video) return { currentTime: null, duration: null };
    return { currentTime: video.currentTime, duration: video.duration };
  }
}
```

- [ ] **Step 8: Implement Prime Video extractor**

```typescript
// src/content/extractors/prime.ts

import type { VideoContext } from '../../common/messages';
import type { PlatformExtractor } from './types';

export class PrimeExtractor implements PlatformExtractor {
  matches(url: string): boolean {
    return url.includes('primevideo.com/detail') || url.includes('amazon.com/gp/video');
  }

  async extract(): Promise<VideoContext> {
    const title = this.getTitle();
    const episodeInfo = this.getEpisodeInfo();
    const { currentTime, duration } = this.getTimestamp();

    const contextLevel = episodeInfo.season
      ? currentTime
        ? 'episode_timestamp'
        : 'episode'
      : 'show';

    return {
      platform: 'primevideo',
      title,
      showName: title,
      season: episodeInfo.season ?? undefined,
      episode: episodeInfo.episode ?? undefined,
      episodeTitle: episodeInfo.episodeTitle ?? undefined,
      timestampSeconds: currentTime ? Math.floor(currentTime) : undefined,
      totalDurationSeconds: duration ? Math.floor(duration) : undefined,
      contextLevel,
    };
  }

  private getTitle(): string {
    const titleEl =
      document.querySelector('[data-automation-id="title"]') ??
      document.querySelector('.atvwebplayersdk-title-text');
    return titleEl?.textContent?.trim() ?? document.title.replace('Prime Video', '').replace('-', '').trim();
  }

  private getEpisodeInfo(): { season: number | null; episode: number | null; episodeTitle: string | null } {
    const subtitleEl =
      document.querySelector('[data-automation-id="subtitle"]') ??
      document.querySelector('.atvwebplayersdk-subtitle-text');
    const text = subtitleEl?.textContent ?? '';
    const match = text.match(/S(\d+)\s*E(\d+)/i);
    if (match) {
      return {
        season: parseInt(match[1], 10),
        episode: parseInt(match[2], 10),
        episodeTitle: text.replace(match[0], '').replace(/[^\w\s]/g, '').trim() || null,
      };
    }
    return { season: null, episode: null, episodeTitle: null };
  }

  private getTimestamp(): { currentTime: number | null; duration: number | null } {
    const video = document.querySelector('video');
    if (!video) return { currentTime: null, duration: null };
    return { currentTime: video.currentTime, duration: video.duration };
  }
}
```

- [ ] **Step 9: Implement the registry**

```typescript
// src/content/extractors/registry.ts

import type { PlatformExtractor } from './types';
import { YouTubeExtractor } from './youtube';
import { NetflixExtractor } from './netflix';
import { DisneyExtractor } from './disney';
import { HuluExtractor } from './hulu';
import { PrimeExtractor } from './prime';

const extractors: PlatformExtractor[] = [
  new YouTubeExtractor(),
  new NetflixExtractor(),
  new DisneyExtractor(),
  new HuluExtractor(),
  new PrimeExtractor(),
];

export function getExtractor(url: string): PlatformExtractor | null {
  return extractors.find((e) => e.matches(url)) ?? null;
}
```

- [ ] **Step 10: Run tests to verify they pass**

```bash
npx vitest run tests/content/extractors/registry.test.ts
```

Expected: All 7 tests pass.

- [ ] **Step 11: Commit**

```bash
git add src/content/extractors/ tests/content/extractors/
git commit -m "feat: add platform extractors for YouTube, Netflix, Disney+, Hulu, Prime"
```

---

### Task 8: Background Service Worker

**Files:**
- Create: `src/background/service-worker.ts`

- [ ] **Step 1: Implement the service worker**

```typescript
// src/background/service-worker.ts

import { ConversationManager } from './conversation';
import { buildPrompt } from './prompt';
import { streamCompletion } from './api';
import { searchShow, searchMovie, getEpisode } from './tmdb';
import { getStorageData } from '../common/storage';
import type {
  ContentToBackgroundMessage,
  BackgroundToContentMessage,
  VideoContext,
} from '../common/messages';

const conversations = new ConversationManager();

async function enrichContextWithTMDB(context: VideoContext): Promise<VideoContext> {
  if (context.contextLevel === 'transcript') return context;
  if (!context.showName) return context;

  try {
    const showResult =
      (await searchShow(context.showName)) ?? (await searchMovie(context.showName));

    if (!showResult) return context;

    if (context.season != null && context.episode != null) {
      const episodeResult = await getEpisode(showResult.tmdbId, context.season, context.episode);
      if (episodeResult) {
        return {
          ...context,
          episodeTitle: context.episodeTitle ?? episodeResult.episodeTitle,
          episodeSummary: episodeResult.overview,
        };
      }
    }

    return { ...context, episodeSummary: showResult.overview };
  } catch {
    return context;
  }
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'video-assistant') return;

  port.onMessage.addListener(async (msg: ContentToBackgroundMessage) => {
    const tabId = port.sender?.tab?.id;
    if (!tabId) return;

    if (msg.type === 'CLEAR_CONVERSATION') {
      conversations.clearHistory(tabId);
      return;
    }

    if (msg.type === 'ASK_QUESTION') {
      const { apiKey, modelId, settings } = await getStorageData();

      if (!apiKey) {
        const errorMsg: BackgroundToContentMessage = {
          type: 'STREAM_ERROR',
          error: 'No API key set. Please configure your OpenRouter API key in the extension settings.',
        };
        port.postMessage(errorMsg);
        return;
      }

      const enrichedContext = await enrichContextWithTMDB(msg.context);

      const history = conversations.getHistory(tabId);
      const promptMessages = buildPrompt(
        enrichedContext,
        history,
        msg.question,
        settings.avoidSpoilers
      );

      conversations.addMessage(tabId, 'user', msg.question);

      let fullResponse = '';

      try {
        await streamCompletion(apiKey, modelId, promptMessages, (chunk) => {
          fullResponse += chunk;
          const chunkMsg: BackgroundToContentMessage = {
            type: 'STREAM_CHUNK',
            text: chunk,
            done: false,
          };
          port.postMessage(chunkMsg);
        });

        const doneMsg: BackgroundToContentMessage = {
          type: 'STREAM_CHUNK',
          text: '',
          done: true,
        };
        port.postMessage(doneMsg);

        conversations.addMessage(tabId, 'assistant', fullResponse);
      } catch (error) {
        const errorMsg: BackgroundToContentMessage = {
          type: 'STREAM_ERROR',
          error: error instanceof Error ? error.message : 'Unknown error occurred',
        };
        port.postMessage(errorMsg);
      }
    }
  });
});

// Clear conversation when tab navigates to a new page
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) {
    conversations.clearHistory(tabId);
  }
});

// Clean up when tab closes
chrome.tabs.onRemoved.addListener((tabId) => {
  conversations.clearHistory(tabId);
});

// Handle keyboard shortcut
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-overlay' && tab.id) {
    chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_OVERLAY' });
  }
});
```

- [ ] **Step 2: Commit**

```bash
git add src/background/service-worker.ts
git commit -m "feat: add background service worker with message routing and TMDB enrichment"
```

---

### Task 9: Floating Overlay UI

**Files:**
- Create: `src/content/overlay.css`
- Create: `src/content/overlay.ts`

- [ ] **Step 1: Write the overlay CSS**

```css
/* src/content/overlay.css */

:host {
  all: initial;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 14px;
  color: #e2e8f0;
}

.va-trigger {
  position: fixed;
  z-index: 2147483647;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, #6366f1, #8b5cf6);
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 15px rgba(99, 102, 241, 0.4);
  transition: transform 0.2s, box-shadow 0.2s;
  color: white;
  font-size: 20px;
  font-weight: bold;
}

.va-trigger:hover {
  transform: scale(1.1);
  box-shadow: 0 6px 20px rgba(99, 102, 241, 0.5);
}

.va-trigger.hidden {
  display: none;
}

.va-shortcut-hint {
  position: fixed;
  z-index: 2147483646;
  color: #94a3b8;
  font-size: 11px;
  text-align: right;
  pointer-events: none;
}

.va-overlay {
  position: fixed;
  z-index: 2147483647;
  width: 340px;
  max-height: 450px;
  border-radius: 16px;
  background: rgba(15, 15, 25, 0.95);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.va-overlay.hidden {
  display: none;
}

.va-header {
  padding: 10px 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: grab;
  user-select: none;
}

.va-header:active {
  cursor: grabbing;
}

.va-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.va-header-title {
  font-weight: 600;
  font-size: 13px;
}

.va-context-badge {
  color: #6366f1;
  font-size: 11px;
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.va-close-btn {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  font-size: 16px;
  padding: 0 4px;
  line-height: 1;
}

.va-close-btn:hover {
  color: #e2e8f0;
}

.va-messages {
  flex: 1;
  overflow-y: auto;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 100px;
  max-height: 300px;
}

.va-message {
  padding: 8px 12px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.5;
  max-width: 85%;
  word-wrap: break-word;
}

.va-message.user {
  background: rgba(99, 102, 241, 0.15);
  color: #c7d2fe;
  align-self: flex-end;
  border-bottom-right-radius: 4px;
}

.va-message.assistant {
  background: rgba(255, 255, 255, 0.05);
  color: #94a3b8;
  align-self: flex-start;
  border-bottom-left-radius: 4px;
}

.va-message.error {
  background: rgba(239, 68, 68, 0.1);
  color: #fca5a5;
  align-self: center;
  text-align: center;
  font-size: 12px;
}

.va-input-area {
  padding: 8px 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  gap: 8px;
  align-items: center;
}

.va-input {
  flex: 1;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 13px;
  color: #e2e8f0;
  outline: none;
  font-family: inherit;
}

.va-input::placeholder {
  color: #64748b;
}

.va-input:focus {
  border-color: rgba(99, 102, 241, 0.5);
}

.va-send-btn {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: #6366f1;
  border: none;
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}

.va-send-btn:hover {
  background: #5558e6;
}

.va-send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.va-empty {
  color: #64748b;
  text-align: center;
  font-size: 12px;
  padding: 20px 10px;
}
```

- [ ] **Step 2: Write the overlay component**

```typescript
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
```

- [ ] **Step 3: Commit**

```bash
git add src/content/overlay.ts src/content/overlay.css
git commit -m "feat: add floating draggable overlay UI with Shadow DOM"
```

---

### Task 10: Content Script Entry Point

**Files:**
- Create: `src/content/index.ts`

- [ ] **Step 1: Implement the content script entry**

```typescript
// src/content/index.ts

import { getExtractor } from './extractors/registry';
import { Overlay } from './overlay';
import { getStorageData } from '../common/storage';
import type { VideoContext, BackgroundToContentMessage, AskQuestionMessage } from '../common/messages';

let overlay: Overlay | null = null;
let currentContext: VideoContext | null = null;

async function init(): Promise<void> {
  const extractor = getExtractor(window.location.href);
  if (!extractor) return;

  const { settings } = await getStorageData();

  // Extract initial context
  currentContext = await extractor.extract();

  overlay = new Overlay({
    position: settings.overlayPosition,
    showShortcutHint: settings.showShortcutHint,
    onAskQuestion: handleQuestion,
  });

  // Set context badge
  updateContextBadge();

  // Listen for keyboard shortcut from background
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'TOGGLE_OVERLAY') {
      overlay?.toggle();

      // Auto-pause handling
      if (settings.autoPauseVideo) {
        const video = document.querySelector('video');
        if (video) {
          if (overlay && !video.paused) {
            video.pause();
          }
        }
      }
    }
  });
}

function updateContextBadge(): void {
  if (!overlay || !currentContext) return;

  let badge = currentContext.title;
  if (currentContext.season != null && currentContext.episode != null) {
    badge = `${currentContext.showName ?? currentContext.title} S${currentContext.season}E${currentContext.episode}`;
  }
  overlay.setContextBadge(badge);
}

async function handleQuestion(question: string): Promise<void> {
  if (!overlay) return;

  // Re-extract context to get current timestamp
  const extractor = getExtractor(window.location.href);
  if (extractor) {
    currentContext = await extractor.extract();
    updateContextBadge();
  }

  if (!currentContext) {
    overlay.showError("Couldn't detect what you're watching.");
    return;
  }

  overlay.startStream();

  const port = chrome.runtime.connect({ name: 'video-assistant' });

  const message: AskQuestionMessage = {
    type: 'ASK_QUESTION',
    question,
    context: currentContext,
  };

  port.postMessage(message);

  port.onMessage.addListener((msg: BackgroundToContentMessage) => {
    if (msg.type === 'STREAM_CHUNK') {
      if (msg.done) {
        overlay!.endStream();
        port.disconnect();
      } else {
        overlay!.appendStreamChunk(msg.text);
      }
    } else if (msg.type === 'STREAM_ERROR') {
      overlay!.showError(msg.error);
      port.disconnect();
    }
  });
}

init();
```

- [ ] **Step 2: Commit**

```bash
git add src/content/index.ts
git commit -m "feat: add content script entry point with platform detection and messaging"
```

---

### Task 11: Options / Settings Page

**Files:**
- Create: `src/options/options.html`
- Create: `src/options/options.css`
- Create: `src/options/options.ts`

- [ ] **Step 1: Write options.html**

```html
<!-- src/options/options.html -->
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Video Assistant — Settings</title>
  <link rel="stylesheet" href="options.css" />
</head>
<body>
  <div class="settings-container">
    <h1>Video Assistant Settings</h1>

    <section>
      <h2>API Configuration</h2>

      <div class="field">
        <label for="api-key">OpenRouter API Key</label>
        <div class="input-row">
          <input type="password" id="api-key" placeholder="sk-or-v1-..." />
          <button id="toggle-key" class="small-btn">Show</button>
        </div>
        <p class="hint">Get your key at <a href="https://openrouter.ai/keys" target="_blank">openrouter.ai/keys</a></p>
      </div>

      <div class="field">
        <label for="model-id">Model ID</label>
        <input type="text" id="model-id" placeholder="google/gemma-4-31b" />
        <p class="hint">Enter any model ID from <a href="https://openrouter.ai/models" target="_blank">openrouter.ai/models</a></p>
        <div class="model-chips" id="model-chips"></div>
      </div>
    </section>

    <section>
      <h2>Behavior</h2>

      <div class="toggle-row">
        <label for="avoid-spoilers">Avoid spoilers</label>
        <input type="checkbox" id="avoid-spoilers" />
      </div>

      <div class="toggle-row">
        <label for="auto-pause">Auto-pause video while asking</label>
        <input type="checkbox" id="auto-pause" />
      </div>

      <div class="toggle-row">
        <label for="show-hint">Show keyboard shortcut hint</label>
        <input type="checkbox" id="show-hint" />
      </div>
    </section>

    <section>
      <h2>Appearance</h2>

      <div class="field">
        <label>Default overlay position</label>
        <div class="position-picker" id="position-picker">
          <button data-pos="top-left">Top Left</button>
          <button data-pos="top-right">Top Right</button>
          <button data-pos="bottom-left">Bottom Left</button>
          <button data-pos="bottom-right">Bottom Right</button>
        </div>
      </div>
    </section>

    <div id="status" class="status"></div>
  </div>

  <script type="module" src="options.ts"></script>
</body>
</html>
```

- [ ] **Step 2: Write options.css**

```css
/* src/options/options.css */

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #0f0f1a;
  color: #e2e8f0;
  min-height: 100vh;
  padding: 2rem;
}

.settings-container {
  max-width: 600px;
  margin: 0 auto;
}

h1 {
  font-size: 1.5rem;
  margin-bottom: 2rem;
}

h2 {
  font-size: 1rem;
  color: #94a3b8;
  margin-bottom: 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

section {
  margin-bottom: 2rem;
}

.field {
  margin-bottom: 1.25rem;
}

label {
  display: block;
  font-size: 0.85rem;
  color: #94a3b8;
  margin-bottom: 0.3rem;
}

input[type='text'],
input[type='password'] {
  width: 100%;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 0.6rem 0.8rem;
  font-size: 0.9rem;
  color: #e2e8f0;
  font-family: monospace;
  outline: none;
}

input[type='text']:focus,
input[type='password']:focus {
  border-color: rgba(99, 102, 241, 0.5);
}

.input-row {
  display: flex;
  gap: 0.5rem;
}

.input-row input {
  flex: 1;
}

.small-btn {
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 0.5rem 0.8rem;
  color: #94a3b8;
  cursor: pointer;
  font-size: 0.8rem;
  white-space: nowrap;
}

.small-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}

.hint {
  font-size: 0.75rem;
  color: #64748b;
  margin-top: 0.3rem;
}

.hint a {
  color: #6366f1;
  text-decoration: none;
}

.hint a:hover {
  text-decoration: underline;
}

.model-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.5rem;
}

.model-chip {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  padding: 0.3rem 0.6rem;
  font-size: 0.75rem;
  color: #94a3b8;
  font-family: monospace;
  cursor: pointer;
  transition: all 0.15s;
}

.model-chip:hover {
  background: rgba(99, 102, 241, 0.1);
  border-color: rgba(99, 102, 241, 0.3);
}

.model-chip.active {
  background: rgba(99, 102, 241, 0.15);
  border-color: rgba(99, 102, 241, 0.4);
  color: #c7d2fe;
}

.toggle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.6rem 0;
}

.toggle-row label {
  margin-bottom: 0;
}

input[type='checkbox'] {
  appearance: none;
  width: 36px;
  height: 20px;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 10px;
  position: relative;
  cursor: pointer;
  transition: background 0.2s;
}

input[type='checkbox']::after {
  content: '';
  width: 16px;
  height: 16px;
  background: #64748b;
  border-radius: 50%;
  position: absolute;
  top: 2px;
  left: 2px;
  transition: all 0.2s;
}

input[type='checkbox']:checked {
  background: #6366f1;
}

input[type='checkbox']:checked::after {
  background: white;
  left: 18px;
}

.position-picker {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.position-picker button {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 0.5rem;
  color: #94a3b8;
  font-size: 0.8rem;
  cursor: pointer;
  transition: all 0.15s;
}

.position-picker button:hover {
  background: rgba(255, 255, 255, 0.1);
}

.position-picker button.active {
  background: rgba(99, 102, 241, 0.1);
  border-color: #6366f1;
  color: #e2e8f0;
}

.status {
  font-size: 0.8rem;
  color: #34d399;
  min-height: 1.5rem;
  transition: opacity 0.3s;
}
```

- [ ] **Step 3: Write options.ts**

```typescript
// src/options/options.ts

import { getStorageData, setApiKey, setModelId, setSettings } from '../common/storage';
import { RECOMMENDED_MODELS } from '../common/constants';
import type { Settings } from '../common/storage';

const apiKeyInput = document.getElementById('api-key') as HTMLInputElement;
const toggleKeyBtn = document.getElementById('toggle-key') as HTMLButtonElement;
const modelIdInput = document.getElementById('model-id') as HTMLInputElement;
const modelChipsContainer = document.getElementById('model-chips') as HTMLDivElement;
const avoidSpoilersInput = document.getElementById('avoid-spoilers') as HTMLInputElement;
const autoPauseInput = document.getElementById('auto-pause') as HTMLInputElement;
const showHintInput = document.getElementById('show-hint') as HTMLInputElement;
const positionPicker = document.getElementById('position-picker') as HTMLDivElement;
const statusEl = document.getElementById('status') as HTMLDivElement;

let currentPosition: Settings['overlayPosition'] = 'bottom-right';

function showStatus(msg: string): void {
  statusEl.textContent = msg;
  statusEl.style.opacity = '1';
  setTimeout(() => {
    statusEl.style.opacity = '0';
  }, 2000);
}

function renderModelChips(): void {
  modelChipsContainer.innerHTML = '';
  for (const model of RECOMMENDED_MODELS) {
    const chip = document.createElement('span');
    chip.className = 'model-chip';
    chip.textContent = model.id;
    if (model.id === modelIdInput.value) chip.classList.add('active');
    chip.addEventListener('click', () => {
      modelIdInput.value = model.id;
      setModelId(model.id);
      renderModelChips();
      showStatus('Model updated');
    });
    modelChipsContainer.appendChild(chip);
  }
}

function updatePositionPicker(): void {
  positionPicker.querySelectorAll('button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.pos === currentPosition);
  });
}

async function loadSettings(): Promise<void> {
  const data = await getStorageData();

  apiKeyInput.value = data.apiKey;
  modelIdInput.value = data.modelId;
  avoidSpoilersInput.checked = data.settings.avoidSpoilers;
  autoPauseInput.checked = data.settings.autoPauseVideo;
  showHintInput.checked = data.settings.showShortcutHint;
  currentPosition = data.settings.overlayPosition;

  renderModelChips();
  updatePositionPicker();
}

// Event listeners — save on change
toggleKeyBtn.addEventListener('click', () => {
  if (apiKeyInput.type === 'password') {
    apiKeyInput.type = 'text';
    toggleKeyBtn.textContent = 'Hide';
  } else {
    apiKeyInput.type = 'password';
    toggleKeyBtn.textContent = 'Show';
  }
});

apiKeyInput.addEventListener('change', () => {
  setApiKey(apiKeyInput.value);
  showStatus('API key saved');
});

modelIdInput.addEventListener('change', () => {
  setModelId(modelIdInput.value);
  renderModelChips();
  showStatus('Model updated');
});

avoidSpoilersInput.addEventListener('change', () => {
  setSettings({ avoidSpoilers: avoidSpoilersInput.checked });
  showStatus('Settings saved');
});

autoPauseInput.addEventListener('change', () => {
  setSettings({ autoPauseVideo: autoPauseInput.checked });
  showStatus('Settings saved');
});

showHintInput.addEventListener('change', () => {
  setSettings({ showShortcutHint: showHintInput.checked });
  showStatus('Settings saved');
});

positionPicker.querySelectorAll('button').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentPosition = btn.dataset.pos as Settings['overlayPosition'];
    setSettings({ overlayPosition: currentPosition });
    updatePositionPicker();
    showStatus('Position updated');
  });
});

loadSettings();
```

- [ ] **Step 4: Commit**

```bash
git add src/options/
git commit -m "feat: add settings page with API key, model selection, and preferences"
```

---

### Task 12: Build, Load & Smoke Test

**Files:**
- Modify: `package.json` (add scripts)

- [ ] **Step 1: Add build scripts to package.json**

Add these to the `"scripts"` section of `package.json`:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

- [ ] **Step 2: Run all tests**

```bash
npm test
```

Expected: All tests pass.

- [ ] **Step 3: Run production build**

```bash
npm run build
```

Expected: Build succeeds, outputs to `dist/` directory.

- [ ] **Step 4: Verify dist/ structure**

```bash
ls dist/
```

Expected: Should contain `manifest.json`, built JS files, assets, and the options page.

- [ ] **Step 5: Manual smoke test**

1. Open Chrome → `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked" → select the `dist/` folder
4. Navigate to a YouTube video
5. Verify the floating "?" button appears in the bottom-right corner
6. Click it — the chat overlay should open
7. Go to the extension's options page and enter an OpenRouter API key
8. Return to the YouTube video, type a question, and verify you get a streamed response

- [ ] **Step 6: Commit**

```bash
git add package.json
git commit -m "feat: add build scripts and finalize project setup"
```

---

### Task 13: README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write README.md**

```markdown
# Video Assistant

An open-source Chrome extension that lets you ask AI-powered questions about any video you're watching.

Works with:
- **YouTube** — uses actual video transcripts for precise, contextual answers
- **Netflix, Disney+, Hulu, Prime Video** — identifies what you're watching and fetches show/episode metadata

Powered by any AI model via [OpenRouter](https://openrouter.ai) — bring your own API key.

## Features

- Floating chat overlay that stays out of your way
- Spoiler-aware — only uses context up to your current timestamp
- Conversational — ask follow-up questions naturally
- Draggable overlay — move it wherever you want
- Keyboard shortcut (Alt+Q) to toggle
- Choose any AI model available on OpenRouter

## Setup

### Prerequisites

- Node.js 18+
- An [OpenRouter API key](https://openrouter.ai/keys)

### Build

```bash
npm install
npm run build
```

### Install in Chrome

1. Open `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `dist/` folder

### Configure

1. Right-click the extension icon → "Options"
2. Enter your OpenRouter API key
3. Choose a model (default: `google/gemma-4-31b`)

## Development

```bash
npm run dev     # Start dev server with hot reload
npm test        # Run tests
npm run build   # Production build
```

## Adding a New Platform

Create a new extractor in `src/content/extractors/`:

1. Create `your-platform.ts` implementing the `PlatformExtractor` interface
2. Add it to the `extractors` array in `src/content/extractors/registry.ts`
3. Add the URL pattern to `manifest.json` under `content_scripts.matches` and `host_permissions`

## License

MIT
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add README with setup, usage, and contribution guide"
```
