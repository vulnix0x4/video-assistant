import type { VideoContext } from '../../common/messages';

export interface PlatformExtractor {
  matches(url: string): boolean;
  extract(): Promise<VideoContext>;
}
