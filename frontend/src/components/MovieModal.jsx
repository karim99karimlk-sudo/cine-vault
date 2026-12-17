import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faStar, faClock, faTv } from '@fortawesome/free-solid-svg-icons';
import {
  fetchMovieDetails,
  fetchTvDetails,
  fetchTvSeasonDetails,
  getImageUrl,
} from '../services/tmdb';
import './MovieModal.css';

function formatRuntime(minutes) {
  if (!minutes || minutes <= 0) return 'N/A';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export default function MovieModal({
  movie,
  isSaved = false,
  onClose = () => {},
  onToggleWatchlist = () => {},
  onSelectMovie = () => {},
}) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showTrailer, setShowTrailer] = useState(false);

  // TV Season & Episodes state
  const [selectedSeason, setSelectedSeason] = useState(null);
  const [seasonData, setSeasonData] = useState(null);
  const [seasonError, setSeasonError] = useState(null);

  const isTvShow = Boolean(
    movie && (movie.media_type === 'tv' || (!movie.title && Boolean(movie.name)))
  );

  useEffect(() => {
    if (!movie?.id) return;

    let isMounted = true;
    const fetchDetails = isTvShow ? fetchTvDetails : fetchMovieDetails;

    fetchDetails(movie.id)
      .then((data) => {
        if (isMounted) {
          setDetails(data);
          setError(null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message || 'Failed to load details.');
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [movie?.id, isTvShow]);

  // Available TV seasons (prefer regular seasons > 0, fallback to all)
  const seasons = useMemo(() => {
    const raw = details?.seasons || [];
    const regular = raw.filter((s) => s.season_number > 0);
    return regular.length > 0 ? regular : raw;
  }, [details?.seasons]);

  const activeSeasonNumber =
    selectedSeason !== null ? selectedSeason : seasons[0]?.season_number ?? null;

  useEffect(() => {
    if (!isTvShow || !movie?.id || activeSeasonNumber === null) return;

    let isMounted = true;

    fetchTvSeasonDetails(movie.id, activeSeasonNumber)
      .then((data) => {
        if (isMounted) {
          setSeasonData(data);
          setSeasonError(null);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setSeasonError(err.message || 'Failed to load episodes.');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isTvShow, movie?.id, activeSeasonNumber]);

  const seasonLoading =
    isTvShow &&
    activeSeasonNumber !== null &&
    (!seasonData || seasonData.season_number !== activeSeasonNumber) &&
    !seasonError;
  const activeEpisodes =
    seasonData && seasonData.season_number === activeSeasonNumber
      ? seasonData.episodes || []
      : [];

  // Close on Escape key & lock body scroll
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  if (!movie) return null;

  const data = details || movie;
  const releaseYear = data.release_date ? data.release_date.slice(0, 4) : 'TBA';
  const rating =
    typeof data.vote_average === 'number' && data.vote_average > 0
      ? data.vote_average.toFixed(1)
      : 'NR';

  const genres = details?.genres || [];
  const cast = details?.credits?.cast?.slice(0, 8) || [];
  const director =
    details?.credits?.crew?.find((member) => member.job === 'Director')?.name ||
    details?.created_by?.map((c) => c.name).join(', ') ||
    'N/A';
  const studio =
    details?.production_companies?.slice(0, 2).map((c) => c.name).join(' / ') ||
    details?.networks?.slice(0, 2).map((n) => n.name).join(' / ') ||
    'N/A';

  // Find official YouTube Trailer (or fallback to any YouTube video)
  const videos = details?.videos?.results || [];
  const trailer =
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
    videos.find((v) => v.site === 'YouTube');

  // Extract Watch Providers (prioritizing US, GB, CA, or first available region)
  const providersByRegion = details?.['watch/providers']?.results || {};
  const regionData =
    providersByRegion.US ||
    providersByRegion.GB ||
    providersByRegion.CA ||
    Object.values(providersByRegion)[0] ||
    null;

  const watchProviders = (() => {
    if (!regionData) return [];
    const rawList = [
      ...(regionData.flatrate || []),
      ...(regionData.free || []),
      ...(regionData.rent || []),
      ...(regionData.buy || []),
    ];
    const seen = new Set();
    return rawList
      .filter((p) => {
        if (!p || !p.provider_id || seen.has(p.provider_id)) return false;
        seen.add(p.provider_id);
        return true;
      })
      .slice(0, 6);
  })();

  // Extract up to 6 Recommendations ("More Like This")
  const recommendations = (details?.recommendations?.results || [])
    .slice(0, 6)
    .map((item) => ({
      ...item,
      media_type: item.media_type || (item.first_air_date ? 'tv' : 'movie'),
      title: item.title || item.name || 'Untitled',
      release_date: item.release_date || item.first_air_date || '',
    }));

  return (
    <div className="cv-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={data.title}>
      <div className="cv-modal-container" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cv-modal-close" onClick={onClose} aria-label="Close modal">
          ✕
        </button>

        {/* W1280 Backdrop Banner or Embedded YouTube Trailer */}
        {showTrailer && trailer ? (
          <div className="cv-modal-trailer-wrap">
            <iframe
              src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1&rel=0`}
              title={trailer.name || `${data.title} Trailer`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="cv-modal-iframe"
            />
          </div>
        ) : (
          <div
            className="cv-modal-hero"
            style={{
              backgroundImage: `url('${getImageUrl(data.backdrop_path || data.poster_path, 'w1280')}')`,
            }}
          >
            <div className="cv-modal-hero-overlay">
              <div className="cv-hero-btns">
                {trailer && (
                  <button
                    type="button"
                    className="cv-btn cv-btn-primary"
                    onClick={() => setShowTrailer(true)}
                  >
                    ▶ Watch Trailer
                  </button>
                )}
                <button
                  type="button"
                  className="cv-btn cv-btn-secondary"
                  onClick={() => onToggleWatchlist(data)}
                >
                  {isSaved ? '✓ In My List' : '+ Add to List'}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="cv-modal-body">
          <div className="cv-modal-header-row">
            <div>
              <h2 className="cv-modal-title">{data.title}</h2>
              {details?.tagline && <p className="cv-modal-tagline">"{details.tagline}"</p>}
            </div>
            {showTrailer && (
              <button
                type="button"
                className="cv-btn cv-btn-secondary cv-btn-sm"
                onClick={() => setShowTrailer(false)}
              >
                ✕ Close Trailer
              </button>
            )}
          </div>

          <div className="cv-modal-meta">
            <span className="cv-meta-rating">
              <FontAwesomeIcon icon={faStar} /> {rating}
            </span>
            <span>{releaseYear}</span>
            {isTvShow && details?.number_of_seasons ? (
              <span>
                <FontAwesomeIcon icon={faTv} /> {details.number_of_seasons}{' '}
                {details.number_of_seasons === 1 ? 'Season' : 'Seasons'}
              </span>
            ) : null}
            {details?.runtime ? (
              <span>
                <FontAwesomeIcon icon={faClock} /> {formatRuntime(details.runtime)}
              </span>
            ) : null}
            {details?.status && <span className="cv-age-tag">{details.status}</span>}
          </div>

          {genres.length > 0 && (
            <div className="cv-hero-genres" style={{ marginBottom: '1.25rem', flexWrap: 'wrap' }}>
              {genres.map((g) => (
                <span key={g.id} className="cv-genre-tag">
                  {g.name}
                </span>
              ))}
            </div>
          )}

          <p className="cv-modal-desc">
            {data.overview || 'No synopsis available for this title.'}
          </p>

          {loading && (
            <div className="cv-modal-loading">
              <div className="cv-skeleton-line cv-skeleton-shimmer" style={{ width: '60%', height: '18px' }} />
              <div className="cv-skeleton-line cv-skeleton-shimmer" style={{ width: '90%', height: '60px', marginTop: '0.75rem' }} />
            </div>
          )}

          {error && (
            <div className="cv-error-inline">
              ⚠️ Could not load extended details: {error}
            </div>
          )}

          {!loading && details && (
            <>
              <div className="cv-modal-grid">
                <div>
                  <div className="cv-crew-label">Director</div>
                  <div className="cv-crew-val">{director}</div>
                </div>
                <div>
                  <div className="cv-crew-label">Studio</div>
                  <div className="cv-crew-val">{studio}</div>
                </div>
                <div>
                  <div className="cv-crew-label">Votes</div>
                  <div className="cv-crew-val">
                    {details.vote_count ? details.vote_count.toLocaleString() : '0'} reviews
                  </div>
                </div>
              </div>

              {/* Where to Watch (Streaming Providers) */}
              {watchProviders.length > 0 && (
                <div className="cv-providers-section">
                  <div className="cv-crew-label" style={{ marginBottom: '0.75rem' }}>
                    Where to Watch
                  </div>
                  <div className="cv-providers-list">
                    {watchProviders.map((provider) => (
                      <div key={provider.provider_id} className="cv-provider-badge" title={provider.provider_name}>
                        <img
                          src={getImageUrl(provider.logo_path, 'w92')}
                          alt={provider.provider_name}
                          className="cv-provider-logo"
                          loading="lazy"
                        />
                        <span className="cv-provider-name">{provider.provider_name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TV Show Seasons & Episodes Explorer */}
              {isTvShow && seasons.length > 0 && (
                <div className="cv-seasons-section">
                  <div className="cv-seasons-header">
                    <div className="cv-crew-label" style={{ marginBottom: 0 }}>
                      Episodes{' '}
                      {activeEpisodes.length > 0 ? `(${activeEpisodes.length})` : ''}
                    </div>
                    <select
                      className="cv-season-select"
                      value={activeSeasonNumber ?? ''}
                      onChange={(e) => {
                        setSeasonError(null);
                        setSelectedSeason(Number(e.target.value));
                      }}
                      aria-label="Select season"
                    >
                      {seasons.map((s) => (
                        <option key={s.id || s.season_number} value={s.season_number}>
                          {s.name || `Season ${s.season_number}`}
                          {s.episode_count ? ` (${s.episode_count} eps)` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {seasonError ? (
                    <div className="cv-error-inline">
                      ⚠️ Could not load season episodes: {seasonError}
                    </div>
                  ) : seasonLoading ? (
                    <div className="cv-episodes-list" aria-busy="true">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <div key={idx} className="cv-episode-card cv-episode-skeleton">
                          <div className="cv-episode-still cv-skeleton-shimmer" />
                          <div className="cv-episode-info">
                            <div
                              className="cv-skeleton-line cv-skeleton-shimmer"
                              style={{ width: '55%', height: '16px', marginBottom: '0.45rem' }}
                            />
                            <div
                              className="cv-skeleton-line cv-skeleton-shimmer"
                              style={{ width: '90%', height: '30px' }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : activeEpisodes.length === 0 ? (
                    <p className="cv-episodes-empty">No episode information available for this season.</p>
                  ) : (
                    <div className="cv-episodes-list">
                      {activeEpisodes.map((ep) => (
                        <div key={ep.id || ep.episode_number} className="cv-episode-card">
                          <div className="cv-episode-still-wrap">
                            <img
                              src={getImageUrl(ep.still_path || data.backdrop_path, 'w300')}
                              alt={ep.name || `Episode ${ep.episode_number}`}
                              className="cv-episode-still"
                              loading="lazy"
                            />
                            <span className="cv-episode-num">E{ep.episode_number}</span>
                          </div>
                          <div className="cv-episode-info">
                            <div className="cv-episode-top">
                              <h4 className="cv-episode-title">
                                {ep.episode_number}. {ep.name || `Episode ${ep.episode_number}`}
                              </h4>
                              <div className="cv-episode-meta">
                                {ep.runtime ? <span>{formatRuntime(ep.runtime)}</span> : null}
                                {typeof ep.vote_average === 'number' && ep.vote_average > 0 ? (
                                  <span className="cv-meta-rating">
                                    <FontAwesomeIcon icon={faStar} /> {ep.vote_average.toFixed(1)}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            {ep.air_date && (
                              <div className="cv-episode-date">{ep.air_date}</div>
                            )}
                            <p className="cv-episode-overview">
                              {ep.overview || 'No synopsis available for this episode.'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Top Cast Section */}
              {cast.length > 0 && (
                <div className="cv-cast-section">
                  <div className="cv-crew-label" style={{ marginBottom: '0.9rem' }}>
                    Top Cast <span className="cv-cast-hint">(Click an actor to view profile)</span>
                  </div>
                  <div className="cv-cast-grid">
                    {cast.map((actor) => (
                      <Link
                        key={actor.cast_id || actor.id}
                        to={`/actor/${actor.id}`}
                        state={{ actor }}
                        className="cv-cast-card cv-cast-link"
                        onClick={onClose}
                        title={`View ${actor.name}'s profile and movies`}
                      >
                        <img
                          src={getImageUrl(actor.profile_path, 'w185')}
                          alt={actor.name}
                          className="cv-cast-avatar"
                          loading="lazy"
                        />
                        <div className="cv-cast-info">
                          <div className="cv-cast-name">{actor.name}</div>
                          <div className="cv-cast-character">{actor.character}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Embedded Trailer Preview Section if not already playing in header */}
              {trailer && !showTrailer && (
                <div className="cv-trailer-section">
                  <div className="cv-crew-label" style={{ marginBottom: '0.9rem' }}>
                    Official Trailer — {trailer.name}
                  </div>
                  <div className="cv-modal-trailer-wrap cv-trailer-inline">
                    <iframe
                      src={`https://www.youtube.com/embed/${trailer.key}?rel=0`}
                      title={trailer.name || `${data.title} Trailer`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="cv-modal-iframe"
                      loading="lazy"
                    />
                  </div>
                </div>
              )}

              {/* More Like This (Recommendations) */}
              {recommendations.length > 0 && (
                <div className="cv-recommendations-section">
                  <div className="cv-crew-label" style={{ marginBottom: '0.9rem' }}>
                    More Like This
                  </div>
                  <div className="cv-recommendations-grid">
                    {recommendations.map((rec) => {
                      const recYear = rec.release_date ? rec.release_date.slice(0, 4) : 'TBA';
                      const recRating =
                        typeof rec.vote_average === 'number' && rec.vote_average > 0
                          ? rec.vote_average.toFixed(1)
                          : 'NR';
                      return (
                        <div
                          key={`${rec.media_type}-${rec.id}`}
                          className="cv-rec-card"
                          onClick={() => onSelectMovie(rec)}
                          title={rec.title}
                        >
                          <div className="cv-rec-poster-wrap">
                            <img
                              src={getImageUrl(rec.poster_path || rec.backdrop_path, 'w342')}
                              alt={rec.title}
                              className="cv-rec-poster"
                              loading="lazy"
                            />
                            {rec.media_type === 'tv' && (
                              <span className="cv-media-badge">TV</span>
                            )}
                          </div>
                          <div className="cv-rec-info">
                            <div className="cv-rec-title">{rec.title}</div>
                            <div className="cv-rec-meta">
                              <span>{recYear}</span>
                              <span className="cv-meta-rating">
                                <FontAwesomeIcon icon={faStar} /> {recRating}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
