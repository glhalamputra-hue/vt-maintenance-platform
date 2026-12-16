import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types/index.js';
import { apiRequest } from '../services/api.js';
import { auth, signInWithGoogle, logOutFirebase } from '../lib/firebase.js';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  loginWithGoogle: () => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const TEKNISI_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
  const STORAGE_KEY = 'last_activity_teknisi';
  const ROLE_KEY = 'auth_user_role';

  const checkAuth = async () => {
    try {
      await auth.authStateReady();

      const storedRole = localStorage.getItem(ROLE_KEY);
      const lastActiveStr = localStorage.getItem(STORAGE_KEY);

      // Check if previously logged in as Teknisi and session exceeded 15 minutes while web was closed
      if (storedRole?.toLowerCase() === 'teknisi' && lastActiveStr) {
        const lastActive = parseInt(lastActiveStr, 10);
        const elapsed = Date.now() - lastActive;
        if (!isNaN(lastActive) && elapsed >= TEKNISI_TIMEOUT_MS) {
          localStorage.removeItem('auth_token');
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(ROLE_KEY);
          sessionStorage.setItem(
            'auto_logout_msg',
            'Technician session was automatically logged out because the browser was closed or inactive for more than 15 minutes for data security.'
          );
          try {
            await apiRequest('/auth/logout?reason=inactivity', { method: 'POST' });
          } catch {
            // ignore
          }
          try {
            if (auth.currentUser) {
              await logOutFirebase();
            }
          } catch {
            // ignore
          }
          setUser(null);
          setLoading(false);
          return;
        }
      }

      const res = await apiRequest<{ success: boolean; user: User; token?: string }>('/auth/me');
      if (res.success && res.user) {
        const role = res.user.role?.toLowerCase();
        localStorage.setItem(ROLE_KEY, role);

        if (role === 'teknisi') {
          if (lastActiveStr) {
            const lastActive = parseInt(lastActiveStr, 10);
            const elapsed = Date.now() - lastActive;
            if (!isNaN(lastActive) && elapsed >= TEKNISI_TIMEOUT_MS) {
              localStorage.removeItem('auth_token');
              localStorage.removeItem(STORAGE_KEY);
              localStorage.removeItem(ROLE_KEY);
              sessionStorage.setItem(
                'auto_logout_msg',
                'Technician session was automatically logged out because the browser was closed or inactive for more than 15 minutes for data security.'
              );
              try {
                await apiRequest('/auth/logout?reason=inactivity', { method: 'POST' });
              } catch {
                // ignore
              }
              try {
                if (auth.currentUser) {
                  await logOutFirebase();
                }
              } catch {
                // ignore
              }
              setUser(null);
              setLoading(false);
              return;
            }
          }
          // Refresh activity timestamp
          localStorage.setItem(STORAGE_KEY, Date.now().toString());
        }

        setUser(res.user);
        if (res.token) {
          localStorage.setItem('auth_token', res.token);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
      localStorage.removeItem('auth_token');
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(ROLE_KEY);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await apiRequest<{ success: boolean; user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (res.success && res.user) {
      if (res.token) {
        localStorage.setItem('auth_token', res.token);
      }
      const role = res.user.role?.toLowerCase();
      localStorage.setItem(ROLE_KEY, role);
      if (role === 'teknisi') {
        localStorage.setItem(STORAGE_KEY, Date.now().toString());
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
      setUser(res.user);
      return res.user;
    }
    throw new Error('Login failed.');
  };

  const loginWithGoogle = async (): Promise<User> => {
    const credential = await signInWithGoogle();
    const idToken = await credential.user.getIdToken();

    const res = await apiRequest<{ success: boolean; user: User }>('/auth/firebase', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`
      }
    });

    if (res.success && res.user) {
      localStorage.removeItem('auth_token');
      const role = res.user.role?.toLowerCase();
      localStorage.setItem(ROLE_KEY, role);
      if (role === 'teknisi') {
        localStorage.setItem(STORAGE_KEY, Date.now().toString());
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
      setUser(res.user);
      return res.user;
    }

    await logOutFirebase();
    throw new Error('Google sign-in verification failed.');
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      try {
        if (auth.currentUser) {
          await logOutFirebase();
        }
      } catch {
        // ignore
      }
      localStorage.removeItem('auth_token');
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(ROLE_KEY);
      setUser(null);
    }
  };

  const refreshUser = async () => {
    await checkAuth();
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
