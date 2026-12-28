import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { authAPI } from '@/services/api';
import { API_BASE_URL } from '@/config/api';
import {
  SESSION_TIMEOUT_MS,
  setAuthCookies,
  getAuthTokenCookie,
  getCurrentUserCookie,
  getSessionExpiryCookie,
  refreshAuthCookies,
  clearAuthCookies,
} from '@/utils/authCookies';
import { toast } from 'sonner';

interface User {
  id: string;
  email: string;
  name: string;
}

interface AuthResult {
  success: boolean;
  error?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  signup: (email: string, password: string, name: string) => Promise<AuthResult>;
  logout: () => void;
}

const decodeJwt = (token: string) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

const getJwtExpiryMs = (token: string): number | null => {
  const decoded = decodeJwt(token);
  if (!decoded || typeof decoded.exp !== 'number') return null;
  return decoded.exp * 1000;
};

const isTokenExpired = (token: string): boolean => {
  if (!token) return true;
  const expMs = getJwtExpiryMs(token);
  if (!expMs) return true;
  // Add a 10 second safety buffer
  return Date.now() >= expMs - 10000;
};

const isSessionValid = (): boolean => {
  const token = getAuthTokenCookie();
  const storedUser = getCurrentUserCookie();
  const sessionExp = getSessionExpiryCookie();

  if (!token || !storedUser || isTokenExpired(token)) return false;
  if (!sessionExp || Date.now() >= sessionExp) return false;
  return true;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(() => {
    if (!isSessionValid()) {
      clearAuthCookies();
      return null;
    }
    return getCurrentUserCookie();
  });

  const [sessionExpiresAt, setSessionExpiresAt] = useState<number | null>(() =>
    isSessionValid() ? getSessionExpiryCookie() : null
  );

  const [loading, setLoading] = useState(() => isSessionValid());

  const logout = useCallback(() => {
    clearAuthCookies();
    setSessionExpiresAt(null);
    setUser(null);
  }, []);

  // Verify stored cookie session against backend on mount
  useEffect(() => {
    const verifyStoredSession = async () => {
      const storedToken = getAuthTokenCookie();
      const storedUser = getCurrentUserCookie();
      const sessionExp = getSessionExpiryCookie();

      if (!storedToken || !storedUser || !sessionExp || Date.now() >= sessionExp || isTokenExpired(storedToken)) {
        clearAuthCookies();
        setSessionExpiresAt(null);
        setUser(null);
        setLoading(false);
        return;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);

      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${storedToken}`,
          },
          signal: controller.signal,
        });

        if (response.ok) {
          const userData = await response.json();
          setUser({ id: userData.id, email: userData.email, name: userData.name });
        } else if (response.status === 401 || response.status === 403) {
          clearAuthCookies();
          setSessionExpiresAt(null);
          setUser(null);
        } else {
          setUser(storedUser);
        }
      } catch {
        setUser(storedUser);
      } finally {
        clearTimeout(timeoutId);
        setLoading(false);
      }
    };

    verifyStoredSession();
  }, []);

  // Auto-logout timer based on cookie expiry + sliding inactivity renewal
  const lastActivityRefreshRef = useRef<number>(0);

  useEffect(() => {
    if (!user || !sessionExpiresAt) return;

    const remainingMs = sessionExpiresAt - Date.now();
    if (remainingMs <= 0) {
      logout();
      toast.info('Session expired due to inactivity. Please log in again.');
      return;
    }

    const timeoutId = window.setTimeout(() => {
      logout();
      toast.info('Session expired due to inactivity. Please log in again.');
    }, remainingMs);

    return () => window.clearTimeout(timeoutId);
  }, [user, sessionExpiresAt, logout]);

  useEffect(() => {
    if (!user) return;

    const handleActivity = () => {
      const now = Date.now();
      // Throttle cookie refresh to once every 30 seconds
      if (now - lastActivityRefreshRef.current < 30_000) return;

      const token = getAuthTokenCookie();
      if (!token || isTokenExpired(token)) {
        logout();
        return;
      }

      const jwtExpMs = getJwtExpiryMs(token) ?? undefined;
      const newExpiry = refreshAuthCookies(jwtExpMs);
      if (newExpiry) {
        lastActivityRefreshRef.current = now;
        setSessionExpiresAt(newExpiry);
      } else {
        logout();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !isSessionValid()) {
        logout();
        toast.info('Session expired. Please log in again.');
      }
    };

    const events: (keyof WindowEventMap)[] = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user, logout]);

  const startSession = (token: string, userToStore: User) => {
    const jwtExpMs = getJwtExpiryMs(token);
    const ttlMs = jwtExpMs ? Math.min(SESSION_TIMEOUT_MS, Math.max(0, jwtExpMs - Date.now())) : SESSION_TIMEOUT_MS;
    const expiresAt = setAuthCookies(token, userToStore, ttlMs);
    lastActivityRefreshRef.current = Date.now();
    setSessionExpiresAt(expiresAt);
    setUser(userToStore);
  };

  const signup = async (email: string, password: string, name: string): Promise<AuthResult> => {
    try {
      const response = await authAPI.signup(email, password, name);
      const userToStore = { id: response.id, email: response.email, name: response.name };
      startSession(response.token, userToStore);
      return { success: true };
    } catch (error: any) {
      console.error('Signup error:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Email already exists or signup failed';
      return { success: false, error: errorMessage };
    }
  };

  const login = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const response = await authAPI.login(email, password);
      const userToStore = { id: response.id, email: response.email, name: response.name };
      startSession(response.token, userToStore);
      return { success: true };
    } catch (error: any) {
      console.error('Login error:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Invalid email or password';
      return { success: false, error: errorMessage };
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
