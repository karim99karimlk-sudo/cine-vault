import { useState, useEffect, useCallback } from 'react';

const USERS_KEY = 'cv_auth_users';
const SESSION_KEY = 'cv_auth_session';

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function useAuth() {
  const [user, setUser] = useState(() => readStorage(SESSION_KEY, null));

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (err) {
      console.error('Failed to persist auth session:', err);
    }
  }, [user]);

  const signUp = useCallback(({ name, email, password }) => {
    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      return { ok: false, error: 'Please enter your name.' };
    }
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (!password || password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }

    const users = readStorage(USERS_KEY, []);
    if (users.some((u) => u.email === normalizedEmail)) {
      return { ok: false, error: 'An account with this email already exists. Try logging in.' };
    }

    const newAccount = {
      id: Date.now(),
      name: trimmedName,
      email: normalizedEmail,
      password,
      createdAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(USERS_KEY, JSON.stringify([...users, newAccount]));
    } catch {
      return { ok: false, error: 'Unable to save account in browser storage.' };
    }

    const sessionUser = {
      id: newAccount.id,
      name: newAccount.name,
      email: newAccount.email,
    };
    setUser(sessionUser);
    return { ok: true, user: sessionUser };
  }, []);

  const logIn = useCallback(({ email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return { ok: false, error: 'Please enter your email and password.' };
    }

    const users = readStorage(USERS_KEY, []);
    const matched = users.find(
      (u) => u.email === normalizedEmail && u.password === password
    );

    if (!matched) {
      return { ok: false, error: 'Invalid email or password.' };
    }

    const sessionUser = {
      id: matched.id,
      name: matched.name,
      email: matched.email,
    };
    setUser(sessionUser);
    return { ok: true, user: sessionUser };
  }, []);

  const logOut = useCallback(() => {
    setUser(null);
  }, []);

  return {
    user,
    signUp,
    logIn,
    logOut,
  };
}

export default useAuth;
