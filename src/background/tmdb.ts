// src/background/tmdb.ts

const TMDB_BASE = 'https://api.themoviedb.org/3';
// Free TMDB API key — register at https://www.themoviedb.org/settings/api to get one
// Store in constants.ts alongside other config so it's easy to find and override
import { TMDB_API_KEY } from '../common/constants';

export interface TMDBShowResult {
  showName: string;
  overview: string;
  tmdbId: number;
}

export interface TMDBEpisodeResult {
  episodeTitle: string;
  overview: string;
  seasonNumber: number;
  episodeNumber: number;
}

export async function searchShow(query: string): Promise<TMDBShowResult | null> {
  const url = `${TMDB_BASE}/search/tv?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}`;
  const response = await fetch(url);
  if (!response.ok) return null;

  const data = await response.json();
  const result = data.results?.[0];
  if (!result) return null;

  return {
    showName: result.name,
    overview: result.overview,
    tmdbId: result.id,
  };
}

export async function searchMovie(query: string): Promise<TMDBShowResult | null> {
  const url = `${TMDB_BASE}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}`;
  const response = await fetch(url);
  if (!response.ok) return null;

  const data = await response.json();
  const result = data.results?.[0];
  if (!result) return null;

  return {
    showName: result.title,
    overview: result.overview,
    tmdbId: result.id,
  };
}

export async function getEpisode(
  tmdbId: number,
  season: number,
  episode: number
): Promise<TMDBEpisodeResult | null> {
  const url = `${TMDB_BASE}/tv/${tmdbId}/season/${season}/episode/${episode}?api_key=${TMDB_API_KEY}`;
  const response = await fetch(url);
  if (!response.ok) return null;

  const data = await response.json();
  return {
    episodeTitle: data.name,
    overview: data.overview,
    seasonNumber: data.season_number,
    episodeNumber: data.episode_number,
  };
}
