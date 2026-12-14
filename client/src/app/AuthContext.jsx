import { useCallback, useEffect, useState } from 'react';
import {
  changeAccountPassword,
  loginAccount,
  logoutAccount,
  logoutAllDevices,
  refreshAuthSession,
  registerAccount,
  updateCurrentWorkspace,
  updateProfile as updateProfileApi,
} from '../features/auth/authService';
import { setAccessToken, setOnSessionExpired } from '../services/apiClient';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setWorkspace(null);
  }, []);

  useEffect(() => {
    setOnSessionExpired(clearSession);
    return () => setOnSessionExpired(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    async function bootstrapSession() {
      try {
        const session = await refreshAuthSession();
        if (active && session?.accessToken) {
          setAccessToken(session.accessToken);
          setUser(session.user);
          setWorkspace(session.workspace);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setIsBootstrapping(false);
        }
      }
    }
    bootstrapSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const applySession = useCallback((session) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
    setWorkspace(session.workspace);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const session = await loginAccount(credentials);
      applySession(session);
      return session;
    },
    [applySession]
  );

  const register = useCallback(
    async (payload) => {
      const session = await registerAccount(payload);
      applySession(session);
      return session;
    },
    [applySession]
  );

  const updateProfile = useCallback(async (payload) => {
    const result = await updateProfileApi(payload);
    if (result?.user) {
      setUser(result.user);
    }
    return result;
  }, []);

  const updateWorkspaceName = useCallback(async (payload) => {
    const result = await updateCurrentWorkspace(payload);
    if (result?.workspace) {
      setWorkspace(result.workspace);
    }
    return result;
  }, []);

  const changePassword = useCallback(
    async (payload) => {
      const session = await changeAccountPassword(payload);
      applySession(session);
      return session;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await logoutAccount();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const logoutAll = useCallback(async () => {
    try {
      await logoutAllDevices();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = {
    user,
    workspace,
    isAuthenticated: Boolean(user),
    isBootstrapping,
    login,
    register,
    updateProfile,
    updateWorkspaceName,
    changePassword,
    logout,
    logoutAll,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
