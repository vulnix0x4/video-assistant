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
