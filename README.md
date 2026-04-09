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
