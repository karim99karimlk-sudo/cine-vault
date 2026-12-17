import { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faEnvelope,
  faLock,
  faUser,
  faEye,
  faEyeSlash,
} from '@fortawesome/free-solid-svg-icons';
import './AuthModal.css';

export default function AuthModal({
  initialMode = 'login',
  onClose = () => {},
  onLogIn = () => ({ ok: false }),
  onSignUp = () => ({ ok: false }),
  onSuccess = () => {},
}) {
  const [mode, setMode] = useState(initialMode); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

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

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const result =
      mode === 'signup'
        ? onSignUp({ name, email, password })
        : onLogIn({ email, password });

    if (!result.ok) {
      setError(result.error || 'Authentication failed.');
      return;
    }

    onSuccess(
      mode === 'signup'
        ? `Welcome to CineVault, ${result.user.name}!`
        : `Welcome back, ${result.user.name}!`
    );
    onClose();
  };

  return (
    <div
      className="cv-auth-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'signup' ? 'Sign Up' : 'Log In'}
    >
      <div className="cv-auth-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="cv-auth-close"
          onClick={onClose}
          aria-label="Close modal"
        >
          ✕
        </button>

        <div className="cv-auth-header">
          <div className="cv-auth-brand">
            <span>🎬</span>
            <span className="cv-logo-text">CineVault</span>
          </div>
          <h2 className="cv-auth-title">
            {mode === 'signup' ? 'Create Your Account' : 'Welcome Back'}
          </h2>
          <p className="cv-auth-subtitle">
            {mode === 'signup'
              ? 'Join CineVault to personalize your cinematic experience.'
              : 'Log in to access your profile and watchlist.'}
          </p>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="cv-auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`cv-auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Log In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`cv-auth-tab ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => switchMode('signup')}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <div className="cv-auth-error" role="alert">
            {error}
          </div>
        )}

        <form className="cv-auth-form" onSubmit={handleSubmit} noValidate>
          {mode === 'signup' && (
            <div className="cv-auth-field">
              <label htmlFor="cv-auth-name" className="cv-auth-label">
                Full Name
              </label>
              <div className="cv-auth-input-wrap">
                <FontAwesomeIcon icon={faUser} className="cv-auth-input-icon" />
                <input
                  id="cv-auth-name"
                  type="text"
                  className="cv-auth-input"
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
            </div>
          )}

          <div className="cv-auth-field">
            <label htmlFor="cv-auth-email" className="cv-auth-label">
              Email Address
            </label>
            <div className="cv-auth-input-wrap">
              <FontAwesomeIcon icon={faEnvelope} className="cv-auth-input-icon" />
              <input
                id="cv-auth-email"
                type="email"
                className="cv-auth-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="cv-auth-field">
            <label htmlFor="cv-auth-password" className="cv-auth-label">
              Password
            </label>
            <div className="cv-auth-input-wrap">
              <FontAwesomeIcon icon={faLock} className="cv-auth-input-icon" />
              <input
                id="cv-auth-password"
                type={showPassword ? 'text' : 'password'}
                className="cv-auth-input cv-auth-input-password"
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
              />
              <button
                type="button"
                className="cv-auth-eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
              </button>
            </div>
          </div>

          <button type="submit" className="cv-btn cv-btn-primary cv-auth-submit">
            {mode === 'signup' ? 'Create Account' : 'Log In'}
          </button>
        </form>

        <div className="cv-auth-footer">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                className="cv-auth-switch-link"
                onClick={() => switchMode('signup')}
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                className="cv-auth-switch-link"
                onClick={() => switchMode('login')}
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
