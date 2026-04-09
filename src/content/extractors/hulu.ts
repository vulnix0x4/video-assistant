import type { VideoContext } from '../../common/messages';
import type { PlatformExtractor } from './types';

export class HuluExtractor implements PlatformExtractor {
  matches(url: string): boolean { return url.includes('hulu.com/watch'); }
  async extract(): Promise<VideoContext> {
    const title = this.getTitle();
    const episodeInfo = this.getEpisodeInfo();
    const { currentTime, duration } = this.getTimestamp();
    const contextLevel = episodeInfo.season ? (currentTime ? 'episode_timestamp' : 'episode') : 'show';
    return { platform: 'hulu', title, showName: title, season: episodeInfo.season ?? undefined, episode: episodeInfo.episode ?? undefined, episodeTitle: episodeInfo.episodeTitle ?? undefined, timestampSeconds: currentTime ? Math.floor(currentTime) : undefined, totalDurationSeconds: duration ? Math.floor(duration) : undefined, contextLevel };
  }
  private getTitle(): string { const el = document.querySelector('[class*="title"]'); return el?.textContent?.trim() ?? document.title.replace('Watch', '').replace('| Hulu', '').trim(); }
  private getEpisodeInfo() { const el = document.querySelector('[class*="episode-info"], [class*="metadata"]'); const text = el?.textContent ?? ''; const match = text.match(/S(\d+)\s*E(\d+)/i); if (match) return { season: parseInt(match[1], 10), episode: parseInt(match[2], 10), episodeTitle: null }; return { season: null, episode: null, episodeTitle: null }; }
  private getTimestamp() { const video = document.querySelector('video'); if (!video) return { currentTime: null, duration: null }; return { currentTime: video.currentTime, duration: video.duration }; }
}
