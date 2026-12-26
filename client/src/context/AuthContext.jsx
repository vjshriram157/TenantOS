import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { getTenantSubdomain } from '../utils/api';

const AuthContext = createContext(null);
const TOKEN_KEY = 'tenantos_token';
const USER_KEY = 'tenantos_user';

export function AuthProvider({ children }) {
  const [tenantId, setTenantId] = useState(() => getTenantSubdomain());
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  const [error, setError] = useState(null);

  const persistSession = useCallback((nextToken, nextUser) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_KEY, nextToken);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }

    if (nextUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    } else {
      localStorage.removeItem(USER_KEY);
    }

    setToken(nextToken || null);
    setUser(nextUser || null);
  }, []);

  const refreshSession = useCallback(async () => {
    const activeTenant = getTenantSubdomain();
    setTenantId(activeTenant);

    const savedToken = localStorage.getItem(TOKEN_KEY);
    if (!savedToken) {
      setLoading(false);
      return null;
    }

    // Plain localhost defaults to the unauthenticated `abc` tenant; don't wipe the session there.
    const host = window.location.hostname;
    const isPlainLocalhost = host === 'localhost' || host === '127.0.0.1';
    if (isPlainLocalhost) {
      setLoading(false);
      try {
        const savedUser = localStorage.getItem(USER_KEY);
        return savedUser ? JSON.parse(savedUser) : null;
      } catch {
        return null;
      }
    }

    setLoading(true);
    setError(null);
    try {
      const profile = await api.get('/auth/me');
      const resolvedUser = profile?.user || profile;
      persistSession(savedToken, resolvedUser);
      return resolvedUser;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        persistSession(null, null);
      }
      setError(err.message || 'Session expired');
      return null;
    } finally {
      setLoading(false);
    }
  }, [persistSession]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(
    async ({ email, password }) => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.post('/auth/login', { email, password });
        const nextToken = res?.token || res?.accessToken || '';
        const nextUser = res?.user || { email };
        persistSession(nextToken, nextUser);
        return res;
      } catch (err) {
        setError(err.message || 'Sign in failed');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [persistSession]
  );

  const registerTenant = useCallback(
    async ({ companyName, subdomain, fullName, email, password }) => {
      setLoading(true);
      setError(null);
      try {
        const payload = {
          companyName,
          subdomain: subdomain || getTenantSubdomain(),
          fullName,
          email,
          password,
        };
        const res = await api.post('/auth/register', payload);
        // Do not persist a token on plain localhost before redirecting to <subdomain>.localhost/login.
        return res;
      } catch (err) {
        setError(err.message || 'Workspace registration failed');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const logout = useCallback(() => {
    persistSession(null, null);
    setError(null);
  }, [persistSession]);

  const value = useMemo(
    () => ({
      tenantId,
      user,
      token,
      loading,
      error,
      isAuthenticated: Boolean(token && user),
      login,
      registerTenant,
      logout,
      refreshSession,
    }),
    [tenantId, user, token, loading, error, login, registerTenant, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export default AuthContext;