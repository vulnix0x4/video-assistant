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

const PLATFORM_DISPLAY_NAMES: Record<string, string> = {
  youtube: 'YouTube',
  netflix: 'Netflix',
  hulu: 'Hulu',
  disney: 'Disney+',
  hbo: 'HBO Max',
  amazon: 'Amazon Prime Video',
};

function capitalizePlatform(platform: string): string {
  return PLATFORM_DISPLAY_NAMES[platform.toLowerCase()] ?? platform.charAt(0).toUpperCase() + platform.slice(1);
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

  lines.push(`Platform: ${capitalizePlatform(context.platform)}`);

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
