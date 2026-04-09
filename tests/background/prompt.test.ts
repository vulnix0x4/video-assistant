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
