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
