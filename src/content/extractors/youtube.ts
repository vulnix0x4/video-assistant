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
      const pageHtml = await fetch(`https://www.youtube.com/watch?v=${videoId}`).then((r) => r.text());
      const captionMatch = pageHtml.match(/"captionTracks":\[.*?"baseUrl":"(.*?)"/);
      if (!captionMatch) return null;
      const captionUrl = captionMatch[1].replace(/\\u0026/g, '&');
      const captionResponse = await fetch(captionUrl);
      const captionXml = await captionResponse.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(captionXml, 'text/xml');
      const texts = doc.querySelectorAll('text');
      const lines: string[] = [];
      for (const text of texts) {
        const start = parseFloat(text.getAttribute('start') ?? '0');
        if (currentTime != null && start > currentTime) break;
        if (currentTime != null && start < currentTime - TRANSCRIPT_WINDOW_SECONDS) continue;
        const mins = Math.floor(start / 60);
        const secs = Math.floor(start % 60);
        const timestamp = `${mins}:${secs.toString().padStart(2, '0')}`;
        const content = text.textContent?.replace(/\n/g, ' ').trim() ?? '';
        if (content) lines.push(`[${timestamp}] ${content}`);
      }
      return lines.length > 0 ? lines.join('\n') : null;
    } catch {
      return null;
    }
  }
}
