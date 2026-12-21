import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { authService } from '../services/auth.service.js';
import { clearAccessToken, setAccessToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((data) => {
    if (data?.accessToken) setAccessToken(data.accessToken);
    setUser(data?.user ?? null);
    try {
      if (data?.user) localStorage.setItem('celebra_session', '1');
      else localStorage.removeItem('celebra_session');
    } catch {
      void 0;
    }
  }, []);

  const login = useCallback(
    async (payload) => {
      const data = await authService.login(payload);
      applySession(data);
      return data.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (payload) => {
      const data = await authService.register(payload);
      applySession(data);
      return data.user;
    },
    [applySession],
  );

  const signup = useCallback(
    async (payload) => {
      const data = await authService.signup(payload);
      applySession(data);
      return data;
    },
    [applySession],
  );

  const refresh = useCallback(async () => {
    const data = await authService.refresh();
    applySession(data);
    return data.user;
  }, [applySession]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // La deconnexion doit reussir cote client meme si l'appel echoue.
    }
    clearAccessToken();
    setUser(null);
    try {
      localStorage.removeItem('celebra_session');
    } catch {
      void 0;
    }
  }, []);

  useEffect(() => {
    let active = true;
    let hasSessionHint = false;
    try {
      hasSessionHint = localStorage.getItem('celebra_session') === '1';
    } catch {
      void 0;
    }
    const path = window.location.pathname;
    const protectedRoute = /^\/(?:[a-z]{2}\/)?(?:dashboard|admin|compte)(?:\/|$)/.test(path);
    if (!hasSessionHint && !protectedRoute) {
      setLoading(false);
      return undefined;
    }
    (async () => {
      try {
        const data = await authService.refresh();
        if (active) applySession(data);
      } catch {
        if (active) setUser(null);
        try {
          localStorage.removeItem('celebra_session');
        } catch {
          void 0;
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applySession]);

  const value = useMemo(
    () => ({ user, loading, login, register, signup, refresh, logout, setUser }),
    [user, loading, login, register, signup, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth doit etre utilise a l'interieur de AuthProvider.");
  }
  return ctx;
}
