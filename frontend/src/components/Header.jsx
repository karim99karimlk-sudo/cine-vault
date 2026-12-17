import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faMagnifyingGlass,
  faStar,
  faUser,
  faRightToBracket,
  faUserPlus,
  faRightFromBracket,
  faBookmark,
  faChevronDown,
  faClockRotateLeft,
  faFire,
} from '@fortawesome/free-solid-svg-icons';
import { searchMulti, fetchTrendingMovies, getImageUrl } from '../services/tmdb';
import { useDebounce } from '../hooks/useDebounce';
import './header.css';

const RECENT_SEARCHES_KEY = 'cv_recent_searches';
const FALLBACK_TRENDING_CHIPS = [
  'Interstellar',
  'Dune',
  'Breaking Bad',
  'Christopher Nolan',
  'Stranger Things',
  'Oppenheimer',
];

function loadRecentSearches() {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string' && s.trim()) : [];
  } catch {
    return [];
  }
}

export default function Header({
  watchlistCount = 0,
  genreMap = {},
  onSelectMovie = () => {},
  user = null,
  onOpenAuth = () => {},
  onLogOut = () => {},
}) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState(loadRecentSearches);
  const [trendingChips, setTrendingChips] = useState(FALLBACK_TRENDING_CHIPS);

  const debouncedQuery = useDebounce(searchQuery.trim(), 400);
  const searchBoxRef = useRef(null);
  const profileRef = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentCategory = searchParams.get('category') || 'popular';
  const pathname = location.pathname;

  // Sticky header scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close dropdowns when clicking outside or pressing Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsDropdownOpen(false);
        setIsProfileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Fetch live trending titles once for quick search chips
  useEffect(() => {
    let isMounted = true;
    fetchTrendingMovies('week', 1)
      .then((data) => {
        if (!isMounted) return;
        const titles = (data.results || [])
          .map((item) => item.title || item.name)
          .filter(Boolean)
          .slice(0, 6);
        if (titles.length > 0) {
          setTrendingChips(titles);
        }
      })
      .catch(() => {
        // Keep fallback trending chips
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Persist recent searches to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches));
    } catch {
      // Ignore storage errors
    }
  }, [recentSearches]);

  const addRecentSearch = (term) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setRecentSearches((prev) => {
      const next = [cleaned, ...prev.filter((s) => s.toLowerCase() !== cleaned.toLowerCase())];
      return next.slice(0, 6);
    });
  };

  const removeRecentSearch = (term, e) => {
    e.stopPropagation();
    setRecentSearches((prev) => prev.filter((s) => s !== term));
  };

  const handleChipClick = (term) => {
    setSearchQuery(term);
    setHighlightedIndex(-1);
    setLoading(true);
    setIsDropdownOpen(true);
    addRecentSearch(term);
  };

  // Fetch search results for floating dropdown
  useEffect(() => {
    if (!debouncedQuery) {
      return;
    }

    let isMounted = true;
    searchMulti(debouncedQuery, 1)
      .then((data) => {
        if (!isMounted) return;
        setResults((data.results || []).slice(0, 8));
        setHighlightedIndex(-1);
        setLoading(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setResults([]);
        setHighlightedIndex(-1);
        setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [debouncedQuery]);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const handleInputChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    setHighlightedIndex(-1);
    if (val.trim()) {
      setLoading(true);
      setIsDropdownOpen(true);
    } else {
      setResults([]);
      setLoading(false);
      setIsDropdownOpen(false);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setResults([]);
    setHighlightedIndex(-1);
    setLoading(false);
    setIsDropdownOpen(true);
  };

  const handleSelectResult = (item) => {
    if (searchQuery.trim()) {
      addRecentSearch(searchQuery.trim());
    } else if (item.title || item.name) {
      addRecentSearch(item.title || item.name);
    }
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
    if (item.media_type === 'person') {
      navigate(`/actor/${item.id}`, { state: { actor: item } });
      return;
    }
    onSelectMovie(item);
  };

  const handleInputKeyDown = (e) => {
    if (!isDropdownOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && results[highlightedIndex]) {
      e.preventDefault();
      handleSelectResult(results[highlightedIndex]);
    }
  };

  return (
    <header className={`cv-header ${isScrolled ? 'scrolled' : ''}`}>
      {/* Logo */}
      <Link
        to="/"
        className="cv-logo-container"
        onClick={() => {
          closeMobileMenu();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      >
        <span className="cv-logo-icon">🎬</span>
        <span className="cv-logo-text">CineVault</span>
      </Link>

      {/* Navigation Links */}
      <ul className={`cv-nav-links ${mobileMenuOpen ? 'active' : ''}`}>
        <li>
          <Link
            to="/"
            className={`cv-nav-link ${pathname === '/' ? 'active' : ''}`}
            onClick={() => {
              closeMobileMenu();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Home
          </Link>
        </li>
        <li>
          <Link
            to="/movies?category=popular"
            className={`cv-nav-link ${
              pathname === '/movies' && currentCategory === 'popular' ? 'active' : ''
            }`}
            onClick={closeMobileMenu}
          >
            Movies
          </Link>
        </li>
        <li>
          <Link
            to="/movies?category=popular_tv"
            className={`cv-nav-link ${
              pathname === '/movies' && currentCategory === 'popular_tv' ? 'active' : ''
            }`}
            onClick={closeMobileMenu}
          >
            TV Shows
          </Link>
        </li>
        <li>
          <Link
            to="/movies?category=top_rated"
            className={`cv-nav-link ${
              pathname === '/movies' && currentCategory === 'top_rated' ? 'active' : ''
            }`}
            onClick={closeMobileMenu}
          >
            Top Rated
          </Link>
        </li>
        <li>
          <Link
            to="/movies?category=upcoming"
            className={`cv-nav-link ${
              pathname === '/movies' && currentCategory === 'upcoming' ? 'active' : ''
            }`}
            onClick={closeMobileMenu}
          >
            Upcoming
          </Link>
        </li>
        <li>
          <Link
            to="/watchlist"
            className={`cv-nav-link ${pathname === '/watchlist' ? 'active' : ''}`}
            onClick={closeMobileMenu}
          >
            My List <span className="cv-badge">{watchlistCount}</span>
          </Link>
        </li>
      </ul>

      {/* Header Actions (Search & Profile) */}
      <div className="cv-header-actions">
        <div className="cv-search-box" ref={searchBoxRef}>
          <FontAwesomeIcon icon={faMagnifyingGlass} className="cv-search-icon" />
          <input
            type="text"
            className="cv-search-input"
            placeholder="Search movies, TV shows, actors..."
            value={searchQuery}
            onChange={handleInputChange}
            onKeyDown={handleInputKeyDown}
            onFocus={() => {
              setIsDropdownOpen(true);
            }}
            aria-label="Search movies, TV shows, and actors"
            aria-expanded={isDropdownOpen}
          />
          {searchQuery && (
            <button
              type="button"
              className="cv-search-clear"
              onClick={handleClearSearch}
              aria-label="Clear search"
              title="Clear search"
            >
              ✕
            </button>
          )}

          {/* Floating Search Dropdown: Empty state (Recent + Trending) OR Live Results */}
          {isDropdownOpen && (
            <div className="cv-search-dropdown" role="listbox" aria-label="Search suggestions and results">
              {!searchQuery.trim() ? (
                <div className="cv-search-suggestions">
                  {recentSearches.length > 0 && (
                    <div className="cv-search-suggestion-group">
                      <div className="cv-search-suggestion-header">
                        <span className="cv-search-suggestion-title">
                          <FontAwesomeIcon icon={faClockRotateLeft} /> Recent Searches
                        </span>
                        <button
                          type="button"
                          className="cv-search-clear-recent"
                          onClick={() => setRecentSearches([])}
                        >
                          Clear all
                        </button>
                      </div>
                      <div className="cv-search-chips">
                        {recentSearches.map((term) => (
                          <div
                            key={term}
                            className="cv-search-chip recent"
                            onClick={() => handleChipClick(term)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') handleChipClick(term);
                            }}
                          >
                            <span>{term}</span>
                            <button
                              type="button"
                              className="cv-search-chip-remove"
                              onClick={(e) => removeRecentSearch(term, e)}
                              aria-label={`Remove ${term} from recent searches`}
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="cv-search-suggestion-group">
                    <div className="cv-search-suggestion-header">
                      <span className="cv-search-suggestion-title">
                        <FontAwesomeIcon icon={faFire} className="cv-search-fire-icon" /> Trending Now
                      </span>
                    </div>
                    <div className="cv-search-chips">
                      {trendingChips.map((title) => (
                        <button
                          key={title}
                          type="button"
                          className="cv-search-chip trending"
                          onClick={() => handleChipClick(title)}
                        >
                          {title}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : loading ? (
                <div className="cv-search-dropdown-status">
                  Searching for "{searchQuery.trim()}"...
                </div>
              ) : results.length === 0 ? (
                <div className="cv-search-dropdown-status">
                  No results found for "{searchQuery.trim()}"
                </div>
              ) : (
                <ul className="cv-search-results-list">
                  {results.map((item, idx) => {
                    const isPerson = item.media_type === 'person';
                    const isTv = item.media_type === 'tv';

                    if (isPerson) {
                      const knownForTitle =
                        item.known_for?.[0]?.title || item.known_for?.[0]?.name || '';

                      return (
                        <li key={`person-${item.id}`}>
                          <button
                            type="button"
                            className={`cv-search-result-item ${idx === highlightedIndex ? 'active' : ''}`}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            onClick={() => handleSelectResult(item)}
                          >
                            <img
                              src={getImageUrl(item.profile_path, 'w185')}
                              alt={item.name}
                              className="cv-search-result-thumb person"
                              loading="lazy"
                            />
                            <div className="cv-search-result-info">
                              <div className="cv-search-result-title">{item.name}</div>
                              <div className="cv-search-result-meta">
                                <span className="cv-search-type-tag person">Actor</span>
                                <span>{item.known_for_department || 'Acting'}</span>
                                {knownForTitle && (
                                  <>
                                    <span>•</span>
                                    <span className="cv-search-result-known-for">
                                      {knownForTitle}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    }

                    const year = item.release_date ? item.release_date.slice(0, 4) : 'TBA';
                    const rating =
                      typeof item.vote_average === 'number' && item.vote_average > 0
                        ? item.vote_average.toFixed(1)
                        : 'NR';
                    const primaryGenre =
                      (item.genre_ids?.[0] && genreMap[item.genre_ids[0]]) ||
                      (isTv ? 'TV Series' : 'Movie');

                    return (
                      <li key={`${item.media_type || 'item'}-${item.id}`}>
                        <button
                          type="button"
                          className={`cv-search-result-item ${idx === highlightedIndex ? 'active' : ''}`}
                          onMouseEnter={() => setHighlightedIndex(idx)}
                          onClick={() => handleSelectResult(item)}
                        >
                          <img
                            src={getImageUrl(item.poster_path, 'w185')}
                            alt={item.title}
                            className="cv-search-result-thumb"
                            loading="lazy"
                          />
                          <div className="cv-search-result-info">
                            <div className="cv-search-result-title">{item.title}</div>
                            <div className="cv-search-result-meta">
                              <span className={`cv-search-type-tag ${isTv ? 'tv' : 'movie'}`}>
                                {isTv ? 'TV' : 'Movie'}
                              </span>
                              <span>{year}</span>
                              <span>•</span>
                              <span>{primaryGenre}</span>
                              <span>•</span>
                              <span className="cv-search-result-rating">
                                <FontAwesomeIcon icon={faStar} /> {rating}
                              </span>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="cv-user-profile" ref={profileRef}>
          <button
            type="button"
            className={`cv-profile-trigger ${isProfileOpen ? 'open' : ''}`}
            onClick={() => setIsProfileOpen((prev) => !prev)}
            aria-label="Account menu"
            aria-expanded={isProfileOpen}
            title={user ? user.name : 'Sign in or Log in'}
          >
            {user ? (
              <span className="cv-avatar cv-avatar-initials">
                {user.name.trim().charAt(0).toUpperCase()}
              </span>
            ) : (
              <span className="cv-avatar cv-avatar-guest">
                <FontAwesomeIcon icon={faUser} />
              </span>
            )}
            <FontAwesomeIcon icon={faChevronDown} className="cv-profile-chevron" />
          </button>

          {isProfileOpen && (
            <div className="cv-profile-dropdown" role="menu" aria-label="User account">
              {user ? (
                <>
                  <div className="cv-profile-header">
                    <span className="cv-avatar cv-avatar-initials cv-profile-header-avatar">
                      {user.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="cv-profile-user-meta">
                      <div className="cv-profile-name">{user.name}</div>
                      <div className="cv-profile-email">{user.email}</div>
                    </div>
                  </div>

                  <div className="cv-profile-divider" />

                  <Link
                    to="/watchlist"
                    className="cv-profile-item"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileOpen(false);
                      closeMobileMenu();
                    }}
                  >
                    <FontAwesomeIcon icon={faBookmark} className="cv-profile-item-icon" />
                    <span>My List</span>
                    <span className="cv-badge" style={{ marginLeft: 'auto' }}>
                      {watchlistCount}
                    </span>
                  </Link>

                  <button
                    type="button"
                    className="cv-profile-item cv-profile-logout"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onLogOut();
                    }}
                  >
                    <FontAwesomeIcon icon={faRightFromBracket} className="cv-profile-item-icon" />
                    <span>Log Out</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="cv-profile-guest-header">
                    <div className="cv-profile-name">Welcome to CineVault</div>
                    <div className="cv-profile-email">Sign in or create an account</div>
                  </div>

                  <div className="cv-profile-divider" />

                  <button
                    type="button"
                    className="cv-profile-item cv-profile-primary-action"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onOpenAuth('login');
                    }}
                  >
                    <FontAwesomeIcon icon={faRightToBracket} className="cv-profile-item-icon" />
                    <span>Log In</span>
                  </button>

                  <button
                    type="button"
                    className="cv-profile-item"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onOpenAuth('signup');
                    }}
                  >
                    <FontAwesomeIcon icon={faUserPlus} className="cv-profile-item-icon" />
                    <span>Sign Up</span>
                  </button>

                  <div className="cv-profile-divider" />

                  <Link
                    to="/watchlist"
                    className="cv-profile-item"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileOpen(false);
                      closeMobileMenu();
                    }}
                  >
                    <FontAwesomeIcon icon={faBookmark} className="cv-profile-item-icon" />
                    <span>My List</span>
                    <span className="cv-badge" style={{ marginLeft: 'auto' }}>
                      {watchlistCount}
                    </span>
                  </Link>
                </>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className="cv-mobile-menu-btn"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? '✕' : '☰'}
        </button>
      </div>
    </header>
  );
}
