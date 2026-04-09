import type { VideoContext } from '../../common/messages';
import type { PlatformExtractor } from './types';

export class NetflixExtractor implements PlatformExtractor {
  matches(url: string): boolean {
    return url.includes('netflix.com/watch');
  }

  async extract(): Promise<VideoContext> {
    const title = this.getTitle();
    const episodeInfo = this.getEpisodeInfo();
    const { currentTime, duration } = this.getTimestamp();
    const contextLevel = episodeInfo.season ? (currentTime ? 'episode_timestamp' : 'episode') : 'show';
    return {
      platform: 'netflix', title, showName: title,
      season: episodeInfo.season ?? undefined,
      episode: episodeInfo.episode ?? undefined,
      episodeTitle: episodeInfo.episodeTitle ?? undefined,
      timestampSeconds: currentTime ? Math.floor(currentTime) : undefined,
      totalDurationSeconds: duration ? Math.floor(duration) : undefined,
      contextLevel,
    };
  }

  private getTitle(): string {
    const titleEl = document.querySelector('[data-uia="video-title"]') ?? document.querySelector('.video-title');
    return titleEl?.textContent?.trim() ?? document.title.replace('Netflix', '').replace('-', '').trim();
  }

  private getEpisodeInfo(): { season: number | null; episode: number | null; episodeTitle: string | null } {
    const infoEl = document.querySelector('[data-uia="video-title"] span');
    const infoText = infoEl?.textContent ?? '';
    const match = infoText.match(/S(\d+):E(\d+)/i);
    if (match) {
      return { season: parseInt(match[1], 10), episode: parseInt(match[2], 10), episodeTitle: infoEl?.nextElementSibling?.textContent?.trim() ?? null };
    }
    return { season: null, episode: null, episodeTitle: null };
  }

  private getTimestamp(): { currentTime: number | null; duration: number | null } {
    const video = document.querySelector('video');
    if (!video) return { currentTime: null, duration: null };
    return { currentTime: video.currentTime, duration: video.duration };
  }
}
