import { describe, it, expect } from 'vitest';
import { getExtractor } from '../../../src/content/extractors/registry';

describe('getExtractor', () => {
  it('returns youtube extractor for youtube.com/watch URLs', () => {
    const ext = getExtractor('https://www.youtube.com/watch?v=abc123');
    expect(ext).not.toBeNull();
  });
  it('returns netflix extractor for netflix.com/watch URLs', () => {
    const ext = getExtractor('https://www.netflix.com/watch/12345');
    expect(ext).not.toBeNull();
  });
  it('returns disney extractor for disneyplus.com/video URLs', () => {
    const ext = getExtractor('https://www.disneyplus.com/video/abc-123');
    expect(ext).not.toBeNull();
  });
  it('returns hulu extractor for hulu.com/watch URLs', () => {
    const ext = getExtractor('https://www.hulu.com/watch/abc-123');
    expect(ext).not.toBeNull();
  });
  it('returns prime extractor for primevideo.com/detail URLs', () => {
    const ext = getExtractor('https://www.primevideo.com/detail/abc/ref=something');
    expect(ext).not.toBeNull();
  });
  it('returns prime extractor for amazon.com/gp/video URLs', () => {
    const ext = getExtractor('https://www.amazon.com/gp/video/detail/abc123');
    expect(ext).not.toBeNull();
  });
  it('returns null for unsupported URLs', () => {
    const ext = getExtractor('https://www.example.com/video');
    expect(ext).toBeNull();
  });
});
