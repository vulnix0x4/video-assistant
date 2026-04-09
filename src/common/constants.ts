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
