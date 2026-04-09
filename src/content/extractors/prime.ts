import type { VideoContext } from '../../common/messages';
import type { PlatformExtractor } from './types';

export class PrimeExtractor implements PlatformExtractor {
  matches(url: string): boolean { return url.includes('primevideo.com/detail') || url.includes('amazon.com/gp/video'); }
  async extract(): Promise<VideoContext> {
    const title = this.getTitle();
    const episodeInfo = this.getEpisodeInfo();
    const { currentTime, duration } = this.getTimestamp();
    const contextLevel = episodeInfo.season ? (currentTime ? 'episode_timestamp' : 'episode') : 'show';
    return { platform: 'primevideo', title, showName: title, season: episodeInfo.season ?? undefined, episode: episodeInfo.episode ?? undefined, episodeTitle: episodeInfo.episodeTitle ?? undefined, timestampSeconds: currentTime ? Math.floor(currentTime) : undefined, totalDurationSeconds: duration ? Math.floor(duration) : undefined, contextLevel };
  }
  private getTitle(): string { const el = document.querySelector('[data-automation-id="title"]') ?? document.querySelector('.atvwebplayersdk-title-text'); return el?.textContent?.trim() ?? document.title.replace('Prime Video', '').replace('-', '').trim(); }
  private getEpisodeInfo() { const el = document.querySelector('[data-automation-id="subtitle"]') ?? document.querySelector('.atvwebplayersdk-subtitle-text'); const text = el?.textContent ?? ''; const match = text.match(/S(\d+)\s*E(\d+)/i); if (match) return { season: parseInt(match[1], 10), episode: parseInt(match[2], 10), episodeTitle: text.replace(match[0], '').replace(/[^\w\s]/g, '').trim() || null }; return { season: null, episode: null, episodeTitle: null }; }
  private getTimestamp() { const video = document.querySelector('video'); if (!video) return { currentTime: null, duration: null }; return { currentTime: video.currentTime, duration: video.duration }; }
}
