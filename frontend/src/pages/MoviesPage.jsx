import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faStar, faFilter, faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import MovieCard from '../components/MovieCard';
import { SkeletonGrid } from '../components/SkeletonCard';
import { fetchMoviesByCategory, discoverTitles } from '../services/tmdb';
import './MoviesPage.css';

const CATEGORY_OPTIONS = [
  { id: 'popular', label: 'Popular Movies', shortLabel: 'Popular' },
  { id: 'trending', label: 'Trending This Week', shortLabel: 'Trending' },
  { id: 'now_playing', label: 'Now Playing in Theaters', shortLabel: 'In Theaters' },
  { id: 'top_rated', label: 'Top Rated Masterpieces', shortLabel: 'Top Rated' },
  { id: 'upcoming', label: 'Upcoming Releases', shortLabel: 'Upcoming' },
  { id: 'popular_tv', label: 'Popular TV Shows', shortLabel: 'TV Shows' },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 30 }, (_, i) => CURRENT_YEAR - i);

const RATING_OPTIONS = [
  { value: '', label: 'Any Rating' },
  { value: '6', label: '6.0+ Good' },
  { value: '7', label: '7.0+ Great' },
  { value: '8', label: '8.0+ Acclaimed' },
];

function dedupeMovies(list) {
  const seen = new Set();
  return list.filter((m) => {
    if (!m || !m.id) return false;
    const key = `${m.media_type || 'movie'}-${m.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function MoviesPage({
  genres = [],
  genreMap = {},
  isInWatchlist = () => false,
  onSelectMovie = () => {},
  onToggleWatchlist = () => {},
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category') || 'popular';

  const [selectedGenre, setSelectedGenre] = useState(null);
  const [selectedYear, setSelectedYear] = useState('');
  const [minRating, setMinRating] = useState('');
  const [sortBy, setSortBy] = useState('default'); // 'default' | 'rating' | 'newest'

  const [movies, setMovies] = useState([]);
  const [page, setPage] = useState(2);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  const isDiscoverMode =
    selectedGenre !== null ||
    selectedYear !== '' ||
    minRating !== '' ||
    sortBy !== 'default';

  const discoverMediaType = category === 'popular_tv' ? 'tv' : 'movie';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [category]);

  // Fetch initial 2 pages (up to 40 titles) via /discover when filters are active, or by category otherwise
  useEffect(() => {
    let isMounted = true;

    const loadInitial = async () => {
      try {
        const fetchPage = (p) =>
          isDiscoverMode
            ? discoverTitles({
                mediaType: discoverMediaType,
                genreId: selectedGenre,
                year: selectedYear || null,
                minRating: minRating || null,
                sortBy,
                page: p,
              })
            : fetchMoviesByCategory(category, p);

        const page1 = await fetchPage(1);
        if (!isMounted) return;

        const total = Math.min(page1.total_pages || 1, 500);
        let combined = page1.results || [];
        let loadedPage = 1;

        if (total >= 2) {
          const page2 = await fetchPage(2);
          if (!isMounted) return;
          combined = dedupeMovies([...combined, ...(page2.results || [])]);
          loadedPage = 2;
        }

        setMovies(combined);
        setPage(loadedPage);
        setTotalPages(total);
        setError(null);
        setLoading(false);
      } catch (err) {
        if (!isMounted) return;
        setError(err.message || 'Failed to load movies.');
        setLoading(false);
      }
    };

    loadInitial();

    return () => {
      isMounted = false;
    };
  }, [
    category,
    isDiscoverMode,
    discoverMediaType,
    selectedGenre,
    selectedYear,
    minRating,
    sortBy,
    retryTick,
  ]);

  const handleCategoryChange = (newCategory) => {
    if (newCategory !== category) {
      setLoading(true);
      setSearchParams({ category: newCategory });
    }
  };

  const handleGenreChange = (genreId) => {
    setLoading(true);
    setSelectedGenre((prev) => (prev === genreId ? null : genreId));
  };

  const handleYearChange = (e) => {
    setLoading(true);
    setSelectedYear(e.target.value);
  };

  const handleRatingChange = (e) => {
    setLoading(true);
    setMinRating(e.target.value);
  };

  const handleSortChange = (nextSort) => {
    if (nextSort !== sortBy) {
      setLoading(true);
      setSortBy(nextSort);
    }
  };

  const handleResetFilters = () => {
    setLoading(true);
    setSelectedGenre(null);
    setSelectedYear('');
    setMinRating('');
    setSortBy('default');
  };

  const handleLoadMore = async () => {
    const nextPage = page + 1;
    setLoadingMore(true);
    setError(null);
    try {
      const data = isDiscoverMode
        ? await discoverTitles({
            mediaType: discoverMediaType,
            genreId: selectedGenre,
            year: selectedYear || null,
            minRating: minRating || null,
            sortBy,
            page: nextPage,
          })
        : await fetchMoviesByCategory(category, nextPage);

      const incoming = data.results || [];
      setMovies((prev) => dedupeMovies([...prev, ...incoming]));
      setPage(data.page || nextPage);
      setTotalPages(Math.min(data.total_pages || 1, 500));
    } catch (err) {
      setError(err.message || 'Failed to load more titles.');
    } finally {
      setLoadingMore(false);
    }
  };

  const activeCategoryObj =
    CATEGORY_OPTIONS.find((c) => c.id === category) || CATEGORY_OPTIONS[0];

  const activeFilterSummary = [
    selectedGenre ? genreMap[selectedGenre] : null,
    selectedYear ? selectedYear : null,
    minRating ? `${minRating}+ ★` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <div className="cv-container cv-movies-page">
      {/* Top Bar */}
      <div className="cv-movies-topbar">
        <Link to="/" className="cv-btn cv-btn-secondary cv-btn-sm">
          ← Back to Home
        </Link>

        {/* Sort Pills */}
        <div className="cv-category-pills">
          <button
            type="button"
            className={`cv-pill-btn ${sortBy === 'default' ? 'active' : ''}`}
            onClick={() => handleSortChange('default')}
          >
            Default Order
          </button>
          <button
            type="button"
            className={`cv-pill-btn ${sortBy === 'rating' ? 'active' : ''}`}
            onClick={() => handleSortChange('rating')}
          >
            <FontAwesomeIcon
              icon={faStar}
              style={{ color: 'var(--accent-gold)', marginRight: '0.35rem' }}
            />
            Highest Rated
          </button>
          <button
            type="button"
            className={`cv-pill-btn ${sortBy === 'newest' ? 'active' : ''}`}
            onClick={() => handleSortChange('newest')}
          >
            Newest First
          </button>
        </div>
      </div>

      {/* Header & Category Switcher */}
      <div className="cv-section-header" style={{ marginBottom: '1.5rem' }}>
        <h1 className="cv-section-title" style={{ marginBottom: 0 }}>
          {activeFilterSummary
            ? `${activeFilterSummary} — ${
                discoverMediaType === 'tv' ? 'TV Shows' : 'Movies'
              }`
            : activeCategoryObj.label}
        </h1>

        <div className="cv-category-pills">
          {CATEGORY_OPTIONS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`cv-pill-btn ${category === cat.id ? 'active' : ''}`}
              onClick={() => handleCategoryChange(cat.id)}
            >
              {cat.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* TMDB Discovery Filter Controls (Year, Rating, Reset) */}
      <div className="cv-discover-controls">
        <div className="cv-discover-label">
          <FontAwesomeIcon icon={faFilter} />
          <span>Refine Results</span>
        </div>

        <div className="cv-discover-selects">
          <select
            className="cv-discover-select"
            value={selectedYear}
            onChange={handleYearChange}
            aria-label="Filter by release year"
          >
            <option value="">All Years</option>
            {YEAR_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <select
            className="cv-discover-select"
            value={minRating}
            onChange={handleRatingChange}
            aria-label="Filter by minimum rating"
          >
            {RATING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {isDiscoverMode && (
            <button
              type="button"
              className="cv-discover-reset-btn"
              onClick={handleResetFilters}
            >
              <FontAwesomeIcon icon={faRotateLeft} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Genre Filter Pills */}
      {genres.length > 0 && (
        <div className="cv-filter-bar">
          <div className="cv-tabs" role="tablist" aria-label="Filter by genre">
            <button
              type="button"
              className={`cv-tab-btn ${selectedGenre === null ? 'active' : ''}`}
              onClick={() => {
                if (selectedGenre !== null) {
                  setLoading(true);
                  setSelectedGenre(null);
                }
              }}
            >
              All Genres
            </button>
            {genres.map((genre) => (
              <button
                key={genre.id}
                type="button"
                className={`cv-tab-btn ${selectedGenre === genre.id ? 'active' : ''}`}
                onClick={() => handleGenreChange(genre.id)}
              >
                {genre.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="cv-error-banner" role="alert">
          <div>
            <strong>⚠️ Connection Issue:</strong> {error}
          </div>
          <button
            type="button"
            className="cv-btn cv-btn-primary cv-btn-sm"
            onClick={() => {
              setLoading(true);
              setRetryTick((t) => t + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Movies Grid */}
      {loading ? (
        <SkeletonGrid count={15} />
      ) : movies.length === 0 ? (
        <div className="cv-empty-state">
          <div className="cv-empty-icon">🎬</div>
          <h3>No Titles Found</h3>
          <p>No titles matched the current combination of filters.</p>
          {isDiscoverMode && (
            <button
              type="button"
              className="cv-btn cv-btn-primary cv-btn-sm"
              style={{ marginTop: '1rem' }}
              onClick={handleResetFilters}
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="cv-grid">
            {movies.map((movie) => (
              <MovieCard
                key={`${movie.media_type || 'movie'}-${movie.id}`}
                movie={movie}
                genreMap={genreMap}
                isSaved={isInWatchlist(movie.id)}
                onSelect={onSelectMovie}
                onToggleWatchlist={onToggleWatchlist}
              />
            ))}
          </div>

          {page < totalPages && (
            <div className="cv-pagination">
              <button
                type="button"
                className="cv-btn cv-btn-primary cv-load-more-btn"
                disabled={loadingMore}
                onClick={handleLoadMore}
              >
                {loadingMore ? 'Loading more titles...' : 'Load More Titles'}
              </button>
              <span className="cv-page-indicator">
                Showing {movies.length} titles (Page {page} of {totalPages})
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
