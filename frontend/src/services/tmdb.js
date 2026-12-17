const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/';
const DEFAULT_TMDB_READ_TOKEN =
  'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJlMzdmYmJiM2NjZTEwODc0ZTdmODA5NGIyOWUwMWZjZCIsIm5iZiI6MTc5NDg0NTgyNC43ODQ5OTk4LCJzdWIiOiI2YWZiMmM4MDgwNTM1ZGI4ODk2ZTQ5N2IiLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0.P_IA_x2uRkZU22CwturzHTy3RdbTyDjwL_O3xyDCm5A';

const FALLBACK_POSTER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750" viewBox="0 0 500 750">
      <rect width="100%" height="100%" fill="#181b26"/>
      <circle cx="250" cy="320" r="60" fill="#202433" stroke="#e50914" stroke-width="3"/>
      <polygon points="235,295 235,345 278,320" fill="#e50914"/>
      <text x="50%" y="430" fill="#94a3b8" font-family="sans-serif" font-size="22" text-anchor="middle">No Poster Available</text>
    </svg>`
  );

const FALLBACK_BACKDROP =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0a0b0e"/>
          <stop offset="100%" stop-color="#181b26"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)"/>
      <text x="50%" y="50%" fill="#94a3b8" font-family="sans-serif" font-size="28" text-anchor="middle">CineVault</text>
    </svg>`
  );

/**
 * Returns the full TMDB image URL or a fallback SVG placeholder when path is null/empty.
 * @param {string|null} path - TMDB image path (e.g. "/abc.jpg")
 * @param {string} size - TMDB image size (e.g. "w500", "w1280", "w185", "original")
 * @returns {string}
 */
export function getImageUrl(path, size = 'w500') {
  if (!path) {
    return size === 'w1280' || size === 'original' ? FALLBACK_BACKDROP : FALLBACK_POSTER;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${IMAGE_BASE_URL}${size}${normalizedPath}`;
}

/**
 * Core fetch wrapper for TMDB API v3 with Bearer token authentication.
 * @param {string} endpoint - API path starting with "/"
 * @param {Record<string, string|number|undefined>} params - Query parameters
 */
async function tmdbFetch(endpoint, params = {}) {
  const token = import.meta.env.VITE_TMDB_READ_TOKEN || DEFAULT_TMDB_READ_TOKEN;
  if (!token) {
    throw new Error(
      'Missing VITE_TMDB_READ_TOKEN in environment variables (.env). Please add your TMDB API Read Access Token.'
    );
  }

  const url = new URL(`${BASE_URL}${endpoint}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    let errorMessage = `TMDB API Error (${response.status})`;
    try {
      const errData = await response.json();
      if (errData?.status_message) {
        errorMessage = errData.status_message;
      }
    } catch {
      // Ignore JSON parse errors on error responses
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

/**
 * Fetch popular movies list (/movie/popular)
 * @param {number} page
 */
export async function fetchPopularMovies(page = 1) {
  return tmdbFetch('/movie/popular', { language: 'en-US', page });
}

/**
 * Fetch popular TV shows list (/tv/popular) with normalized title/release_date fields
 * @param {number} page
 */
export async function fetchPopularTvShows(page = 1) {
  const data = await tmdbFetch('/tv/popular', { language: 'en-US', page });
  return {
    ...data,
    results: (data.results || []).map((item) => ({
      ...item,
      media_type: 'tv',
      title: item.name || item.title || 'Untitled Series',
      release_date: item.first_air_date || item.release_date || '',
    })),
  };
}

/**
 * Fetch top rated movies & TV shows list (/movie/top_rated & /tv/top_rated)
 * Combines and sorts both top-rated movies and top-rated TV series by vote_average.
 * @param {number} page
 */
export async function fetchTopRatedMovies(page = 1) {
  const [moviesData, tvData] = await Promise.all([
    tmdbFetch('/movie/top_rated', { language: 'en-US', page }),
    tmdbFetch('/tv/top_rated', { language: 'en-US', page }).catch(() => ({ results: [], total_pages: 1 })),
  ]);

  const normalizedMovies = (moviesData.results || []).map((item) => ({
    ...item,
    media_type: 'movie',
    title: item.title || item.name || 'Untitled',
    release_date: item.release_date || item.first_air_date || '',
  }));

  const normalizedTv = (tvData.results || []).map((item) => ({
    ...item,
    media_type: 'tv',
    title: item.name || item.title || 'Untitled Series',
    release_date: item.first_air_date || item.release_date || '',
  }));

  const combined = [...normalizedMovies, ...normalizedTv].sort(
    (a, b) => (b.vote_average || 0) - (a.vote_average || 0)
  );

  return {
    page,
    results: combined,
    total_pages: Math.max(moviesData.total_pages || 1, tvData.total_pages || 1),
  };
}

/**
 * Fetch upcoming movies list (/movie/upcoming)
 * @param {number} page
 */
export async function fetchUpcomingMovies(page = 1) {
  return tmdbFetch('/movie/upcoming', { language: 'en-US', page });
}

/**
 * Fetch now playing movies in theaters (/movie/now_playing)
 * @param {number} page
 */
export async function fetchNowPlayingMovies(page = 1) {
  return tmdbFetch('/movie/now_playing', { language: 'en-US', page });
}

/**
 * Fetch trending movies and TV shows (/trending/all/{time_window})
 * Normalizes TV fields (name -> title, first_air_date -> release_date) and excludes person entries.
 * @param {'day'|'week'} timeWindow
 * @param {number} page
 */
export async function fetchTrendingMovies(timeWindow = 'week', page = 1) {
  const data = await tmdbFetch(`/trending/all/${timeWindow}`, { language: 'en-US', page });
  return {
    ...data,
    results: (data.results || [])
      .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
      .map((item) => ({
        ...item,
        media_type: item.media_type || (item.first_air_date ? 'tv' : 'movie'),
        title: item.title || item.name || 'Untitled',
        release_date: item.release_date || item.first_air_date || '',
      })),
  };
}

/**
 * Fetch movies or TV shows by category key ('popular' | 'popular_tv' | 'top_rated' | 'upcoming' | 'now_playing' | 'trending')
 * @param {'popular'|'popular_tv'|'top_rated'|'upcoming'|'now_playing'|'trending'} category
 * @param {number} page
 */
export async function fetchMoviesByCategory(category = 'popular', page = 1) {
  if (category === 'trending') {
    return fetchTrendingMovies('week', page);
  }
  if (category === 'popular_tv') {
    return fetchPopularTvShows(page);
  }
  if (category === 'top_rated') {
    return fetchTopRatedMovies(page);
  }
  const validCategories = ['popular', 'upcoming', 'now_playing'];
  const safeCategory = validCategories.includes(category) ? category : 'popular';
  return tmdbFetch(`/movie/${safeCategory}`, { language: 'en-US', page });
}

/**
 * Search movies and TV shows by query (/search/multi)
 * Normalizes TV fields (name -> title, first_air_date -> release_date) and excludes person entries.
 * @param {string} query
 * @param {number} page
 */
export async function searchMovies(query, page = 1) {
  const data = await tmdbFetch('/search/multi', {
    query,
    include_adult: 'false',
    language: 'en-US',
    page,
  });
  return {
    ...data,
    results: (data.results || [])
      .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
      .map((item) => ({
        ...item,
        media_type: item.media_type || (item.first_air_date ? 'tv' : 'movie'),
        title: item.title || item.name || 'Untitled',
        release_date: item.release_date || item.first_air_date || '',
      })),
  };
}

/**
 * Search movies, TV shows, and actors/people by query (/search/multi)
 * @param {string} query
 * @param {number} page
 */
export async function searchMulti(query, page = 1) {
  const data = await tmdbFetch('/search/multi', {
    query,
    include_adult: 'false',
    language: 'en-US',
    page,
  });
  return {
    ...data,
    results: (data.results || [])
      .filter(
        (item) =>
          item.media_type === 'movie' ||
          item.media_type === 'tv' ||
          item.media_type === 'person'
      )
      .map((item) => {
        if (item.media_type === 'person') {
          return {
            ...item,
            media_type: 'person',
            name: item.name || 'Unknown',
            title: item.name || 'Unknown',
            profile_path: item.profile_path || null,
            known_for_department: item.known_for_department || 'Acting',
            known_for: item.known_for || [],
          };
        }
        return {
          ...item,
          media_type: item.media_type || (item.first_air_date ? 'tv' : 'movie'),
          title: item.title || item.name || 'Untitled',
          release_date: item.release_date || item.first_air_date || '',
        };
      }),
  };
}

/**
 * Fetch full movie details including credits, videos, recommendations, and watch providers
 * @param {number|string} movieId
 */
export async function fetchMovieDetails(movieId) {
  return tmdbFetch(`/movie/${movieId}`, {
    append_to_response: 'credits,videos,recommendations,watch/providers',
    language: 'en-US',
  });
}

/**
 * Fetch full TV show details including credits, videos, recommendations, and watch providers
 * @param {number|string} tvId
 */
export async function fetchTvDetails(tvId) {
  const data = await tmdbFetch(`/tv/${tvId}`, {
    append_to_response: 'credits,videos,recommendations,watch/providers',
    language: 'en-US',
  });
  return {
    ...data,
    media_type: 'tv',
    title: data.name || data.title || 'Untitled Series',
    release_date: data.first_air_date || data.release_date || '',
    runtime: data.episode_run_time?.[0] || null,
  };
}

/**
 * Discover movies or TV shows with real TMDB server-side filters (/discover/movie or /discover/tv)
 * @param {object} options
 * @param {'movie'|'tv'} [options.mediaType='movie']
 * @param {number|string|null} [options.genreId]
 * @param {number|string|null} [options.year]
 * @param {number|string|null} [options.minRating]
 * @param {'default'|'rating'|'newest'} [options.sortBy='default']
 * @param {number} [options.page=1]
 */
export async function discoverTitles({
  mediaType = 'movie',
  genreId = null,
  year = null,
  minRating = null,
  sortBy = 'default',
  page = 1,
} = {}) {
  const isTv = mediaType === 'tv';
  const endpoint = isTv ? '/discover/tv' : '/discover/movie';

  let tmdbSort = 'popularity.desc';
  let minVotes;

  if (sortBy === 'rating') {
    tmdbSort = 'vote_average.desc';
    minVotes = 200;
  } else if (sortBy === 'newest') {
    tmdbSort = isTv ? 'first_air_date.desc' : 'primary_release_date.desc';
    minVotes = 20;
  }

  if (minRating && (!minVotes || minVotes < 50)) {
    minVotes = 50;
  }

  const params = {
    language: 'en-US',
    include_adult: 'false',
    sort_by: tmdbSort,
    page,
    with_genres: genreId || undefined,
    'vote_average.gte': minRating || undefined,
    'vote_count.gte': minVotes,
  };

  if (year) {
    if (isTv) {
      params.first_air_date_year = year;
    } else {
      params.primary_release_year = year;
    }
  }

  const data = await tmdbFetch(endpoint, params);
  return {
    ...data,
    results: (data.results || []).map((item) => ({
      ...item,
      media_type: isTv ? 'tv' : 'movie',
      title: item.title || item.name || 'Untitled',
      release_date: item.release_date || item.first_air_date || '',
    })),
  };
}

/**
 * Fetch TV season details including episodes (/tv/{id}/season/{season_number})
 * @param {number|string} tvId
 * @param {number|string} seasonNumber
 */
export async function fetchTvSeasonDetails(tvId, seasonNumber) {
  return tmdbFetch(`/tv/${tvId}/season/${seasonNumber}`, {
    language: 'en-US',
  });
}

/**
 * Fetch official TMDB movie & TV genre lists (/genre/movie/list & /genre/tv/list)
 * @returns {Promise<{ genres: Array<{ id: number, name: string }> }>}
 */
export async function fetchGenres() {
  const [movieGenres, tvGenres] = await Promise.all([
    tmdbFetch('/genre/movie/list', { language: 'en-US' }),
    tmdbFetch('/genre/tv/list', { language: 'en-US' }).catch(() => ({ genres: [] })),
  ]);
  const map = new Map();
  [...(movieGenres.genres || []), ...(tvGenres.genres || [])].forEach((g) => {
    if (g && g.id && !map.has(g.id)) {
      map.set(g.id, g);
    }
  });
  return { genres: Array.from(map.values()) };
}

/**
 * Fetch full actor/person details including combined movie & TV credits (/person/{id}?append_to_response=combined_credits)
 * @param {number|string} personId
 */
export async function fetchActorDetails(personId) {
  const data = await tmdbFetch(`/person/${personId}`, {
    append_to_response: 'combined_credits',
    language: 'en-US',
  });
  const normalizedCast = (data.combined_credits?.cast || []).map((item) => ({
    ...item,
    media_type: item.media_type || (item.first_air_date ? 'tv' : 'movie'),
    title: item.title || item.name || 'Untitled',
    release_date: item.release_date || item.first_air_date || '',
  }));
  return {
    ...data,
    combined_credits: {
      ...data.combined_credits,
      cast: normalizedCast,
    },
    movie_credits: {
      cast: normalizedCast,
    },
  };
}
