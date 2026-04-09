# Video Assistant — Chrome Extension Design Spec

An open-source Chrome extension that lets you ask AI-powered questions about whatever video you're watching. Works with YouTube (transcript-based) and major streaming services (metadata-based).

## Core Concept

While watching any video — YouTube, Netflix, Disney+, Hulu, or Amazon Prime Video — the user clicks a floating button (or presses `Alt+Q`) to open a chat overlay. They ask a question about what they're watching and get a contextual, spoiler-aware answer powered by any AI model via OpenRouter.

## Architecture

**Approach: Content Script + Background Service Worker**

Three main components communicate via Chrome's messaging API:

### Content Script (injected into video pages)
- Detects which platform the user is on via URL matching
- Runs the appropriate platform extractor to gather context
- Renders the floating overlay UI (chat widget)
- Sends user questions + context to the service worker
- Receives and displays streamed AI responses

### Background Service Worker
- Stores the OpenRouter API key securely (via `chrome.storage.local`)
- Receives messages from content scripts containing questions + context
- Builds the full prompt (system + context + history + question)
- Calls the OpenRouter API and streams responses back via `chrome.runtime.connect` port
- Manages per-tab conversation history (resets on navigation)
- Handles model selection and settings

### External APIs
- **OpenRouter** — AI model completions (user provides their own API key)
- **YouTube Timedtext API** — fetches video transcripts/captions
- **TMDB API** — fetches show/movie metadata, episode summaries for streaming services

## Platform Detection & Context Strategy

Each platform has its own extractor module implementing a shared interface. The extension checks the URL to determine which extractor to use.

### YouTube
- **Context source:** Actual video transcript via YouTube's timedtext API
- **Timestamp:** Read from the `<video>` player element
- **Extra metadata:** Video title, channel name, description
- **Prompt behavior:** Only includes transcript up to the current timestamp to prevent spoilers

### Netflix
- **Context source:** Show/episode metadata from TMDB
- **Detection:** Extract title from page DOM elements
- **Timestamp:** Read from Netflix's player progress bar in the DOM
- **Episode detection:** Season/episode from page URL or UI elements

### Disney+
- **Context source:** Show/episode metadata from TMDB
- **Detection:** Extract title from page DOM elements
- **Timestamp:** Read from player progress bar
- **Episode detection:** Season/episode from URL pattern

### Hulu
- **Context source:** Show/episode metadata from TMDB
- **Detection:** Extract title from page DOM elements
- **Timestamp:** Read from player progress bar
- **Episode detection:** Season/episode from URL or UI elements

### Amazon Prime Video
- **Context source:** Show/episode metadata from TMDB
- **Detection:** Extract title from page DOM elements
- **Timestamp:** Read from player progress bar
- **Episode detection:** Season/episode from URL or UI elements

### Graceful Degradation

When the extension can't extract all context levels, it falls back gracefully:

1. **Best:** Transcript + timestamp → "At 14:32, character X said this because..."
2. **Good:** Show + episode + timestamp → "At this point in S3E5, the plot is..."
3. **Okay:** Show + episode → "In this episode, the key events are..."
4. **Minimal:** Show title only → "This show is about... generally speaking..."

The AI is informed of which context level is available so it can calibrate its answer confidence.

### Plugin Architecture

Each extractor lives in its own file (e.g., `youtube.ts`, `netflix.ts`) and implements a shared `PlatformExtractor` interface:

```typescript
interface VideoContext {
  platform: string;
  title: string;
  transcript?: string;          // YouTube only
  showName?: string;            // Streaming services
  season?: number;
  episode?: number;
  episodeTitle?: string;
  timestampSeconds?: number;
  totalDurationSeconds?: number;
  episodeSummary?: string;      // From TMDB
  contextLevel: 'transcript' | 'episode_timestamp' | 'episode' | 'show';
}

interface PlatformExtractor {
  matches(url: string): boolean;
  extract(): Promise<VideoContext>;
}
```

Adding a new platform means writing one new file that implements this interface. No changes to core logic needed.

## Floating Overlay UI

### Collapsed State (default)
- Small floating circular button with "?" icon
- Positioned in the bottom-right corner by default (configurable)
- Subtle shadow and accent color (indigo/purple gradient) to be visible but unobtrusive
- Hover tooltip: "Ask about this video (Alt+Q)"

### Expanded State
- Chat window (~300px wide) appears anchored to the button position
- Semi-transparent dark background with backdrop blur
- **Header bar:** "Video Assistant" label + context badge showing detected content (e.g., "Breaking Bad S3E5") + close button
- **Message area:** Scrollable chat history with user messages (right-aligned, accent color) and AI responses (left-aligned, neutral)
- **Input area:** Text input with send button

### Behavior
- **Open:** Click the "?" button or press `Alt+Q`
- **Close:** Click X, press Escape, or click outside the overlay
- **Draggable:** Grab the header bar to reposition the overlay anywhere on screen
- **Streaming:** AI responses appear token-by-token as they stream in
- **Auto-scroll:** Chat scrolls to newest message automatically

### Shadow DOM
The overlay UI is rendered inside a Shadow DOM to prevent the host page's CSS from interfering with the extension's styles, and vice versa.

## Prompt Construction

The prompt sent to OpenRouter is assembled from four layers:

### 1. System Prompt
```
You are a helpful video assistant. The user is currently watching a video and has a question about it. Be concise and helpful. IMPORTANT: The user is at the timestamp indicated below. Do NOT reveal any events, plot points, or information that occurs after their current position in the video. If they ask about something that hasn't happened yet, tell them to keep watching.
```

### 2. Context Block (varies by platform)

**YouTube example:**
```
Platform: YouTube
Video: "How Neural Networks Work"
Channel: 3Blue1Brown
Current time: 14:32 / 26:10

Transcript (up to current time):
[12:30] So the weights in each layer determine how strongly...
[13:15] When we talk about backpropagation, what we really mean is...
[14:20] This adjustment process happens across every layer...
```

**Streaming example:**
```
Platform: Netflix
Show: Breaking Bad
Season: 3, Episode: 5 — "Mas"
Current time: ~22 minutes of 47 minutes

Episode summary (up to current point): Walt is presented with a new state-of-the-art lab. Jesse continues dealing on his own. Hank begins investigating the RV connection...
```

### 3. Conversation History
Previous messages in the current session, kept as user/assistant pairs.

### 4. Current Question
The user's latest message.

### Token Management
- YouTube transcripts are trimmed to a window around the current timestamp (e.g., 5 minutes before and at current time) to control token usage
- Conversation history is capped at the last 20 messages; older messages are dropped
- The context block is rebuilt on each question to reflect the current timestamp

## Settings / Options Page

Accessed via the extension's options page (`chrome-extension://[id]/options.html`).

### API Configuration
- **OpenRouter API Key** — text input, stored in `chrome.storage.local`, masked by default with reveal toggle
- **Model ID** — free-text input where users type any OpenRouter model ID. Below the input, clickable recommended model chips:
  - `google/gemma-4-31b` (highlighted as default)
  - `anthropic/claude-sonnet-4-6`
  - `openai/gpt-4o`
  - `meta-llama/llama-4-scout`
  - `google/gemini-2.5-flash`
- Clicking a chip fills in the model ID field

### Behavior
- **Avoid spoilers** — toggle, on by default. Controls whether the system prompt includes spoiler prevention instructions
- **Auto-pause video while asking** — toggle, off by default. Pauses the video when the overlay opens, resumes on close
- **Show keyboard shortcut hint** — toggle, on by default. Shows the "Alt+Q" hint near the floating button

### Appearance
- **Default overlay position** — four-option picker: top-left, top-right, bottom-left, bottom-right (default: bottom-right)

## Project Structure

```
video-assistant/
├── manifest.json              # Chrome extension manifest (Manifest V3)
├── src/
│   ├── content/
│   │   ├── index.ts           # Content script entry — detects platform, initializes
│   │   ├── overlay.ts         # Floating overlay UI (Shadow DOM)
│   │   ├── overlay.css        # Overlay styles
│   │   └── extractors/
│   │       ├── types.ts       # PlatformExtractor interface, VideoContext type
│   │       ├── youtube.ts     # YouTube extractor (transcript + timestamp)
│   │       ├── netflix.ts     # Netflix extractor
│   │       ├── disney.ts      # Disney+ extractor
│   │       ├── hulu.ts        # Hulu extractor
│   │       └── prime.ts       # Amazon Prime Video extractor
│   ├── background/
│   │   ├── service-worker.ts  # Main service worker entry
│   │   ├── api.ts             # OpenRouter API client
│   │   ├── prompt.ts          # Prompt construction logic
│   │   └── conversation.ts    # Per-tab conversation history manager
│   ├── options/
│   │   ├── options.html       # Settings page HTML
│   │   ├── options.ts         # Settings page logic
│   │   └── options.css        # Settings page styles
│   └── common/
│       ├── messages.ts        # Message types for chrome.runtime messaging
│       ├── constants.ts       # Shared constants (default model, recommended models, etc.)
│       └── storage.ts         # Typed chrome.storage helpers
├── assets/
│   └── icons/                 # Extension icons (16, 48, 128px)
├── package.json
├── tsconfig.json
├── vite.config.ts             # Build config (Vite + CRXJS or similar)
└── README.md
```

## Tech Stack

- **TypeScript** — type safety across the project
- **Vite + CRXJS** — fast builds with hot reload for Chrome extension development
- **Chrome Manifest V3** — latest extension platform, required for new Chrome Web Store submissions
- **Shadow DOM** — isolate overlay styles from host pages
- **OpenRouter API** — unified access to multiple AI models
- **TMDB API** — free movie/TV metadata (requires a free API key; the extension ships with a default key for convenience, users can override with their own in settings)

## Error Handling

- **No API key set:** Overlay shows a friendly message linking to the settings page
- **API call fails:** Display error in the chat with a retry button
- **Platform not detected:** Button still appears; overlay shows "Couldn't detect what you're watching. You can still ask general questions."
- **Transcript unavailable (YouTube):** Fall back to video title + description only
- **TMDB lookup fails:** Fall back to show title only (graceful degradation)
- **Service worker idle timeout:** Content script re-sends message on failure; service worker wakes up automatically

## Scope Boundaries

### In scope
- Chrome extension with floating overlay UI
- YouTube transcript extraction
- Netflix, Disney+, Hulu, Prime Video metadata extraction
- OpenRouter integration with user API key and free-text model ID
- Conversational chat within a video session
- Spoiler-aware prompting
- Settings page for API key, model, and preferences
- Open source (MIT license)

### Out of scope
- Firefox/Safari/other browser support (future contribution)
- Visual analysis / screen capture of video frames
- Persistent conversation history across sessions
- User accounts or cloud sync
- Custom backend or proxy server
- Mobile support
