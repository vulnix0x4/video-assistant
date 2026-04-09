import type { PlatformExtractor } from './types';
import { YouTubeExtractor } from './youtube';
import { NetflixExtractor } from './netflix';
import { DisneyExtractor } from './disney';
import { HuluExtractor } from './hulu';
import { PrimeExtractor } from './prime';

const extractors: PlatformExtractor[] = [
  new YouTubeExtractor(),
  new NetflixExtractor(),
  new DisneyExtractor(),
  new HuluExtractor(),
  new PrimeExtractor(),
];

export function getExtractor(url: string): PlatformExtractor | null {
  return extractors.find((e) => e.matches(url)) ?? null;
}
