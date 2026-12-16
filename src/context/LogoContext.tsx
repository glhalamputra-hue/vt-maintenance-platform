import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';

interface LogoContextType {
  logoUrl: string | null;
  setLogoUrl: (url: string | null) => Promise<void>;
  resetToDefaultLogo: () => Promise<void>;
  isModalOpen: boolean;
  openLogoModal: () => void;
  closeLogoModal: () => void;
  loading: boolean;
}

const LogoContext = createContext<LogoContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'gi_maintenance_custom_logo';

export const LogoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [logoUrl, setLogoUrlState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LOCAL_STORAGE_KEY) || null;
    } catch {
      return null;
    }
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Sync logo from server on mount
  useEffect(() => {
    let mounted = true;
    apiRequest<{ success: boolean; logo: string | null }>('/settings/logo')
      .then((res) => {
        if (!mounted) return;
        if (res.success) {
          if (res.logo) {
            setLogoUrlState(res.logo);
            try {
              localStorage.setItem(LOCAL_STORAGE_KEY, res.logo);
            } catch {}
          } else {
            // Server has no custom logo: clear local cache
            setLogoUrlState(null);
            try {
              localStorage.removeItem(LOCAL_STORAGE_KEY);
            } catch {}
          }
        }
      })
      .catch(() => {
        // Fallback to local storage if offline
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setLogoUrl = async (url: string | null) => {
    setLoading(true);
    try {
      if (url) {
        // 1. Send to server so database is guaranteed updated
        const res = await apiRequest<{ success: boolean; message?: string }>('/settings/logo', {
          method: 'POST',
          body: JSON.stringify({ logo: url })
        });
        if (!res.success) {
          throw new Error(res.message || 'Failed to save logo to server database.');
        }
        // 2. Only after server confirms save, update state & local storage
        setLogoUrlState(url);
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, url);
        } catch {}
      } else {
        await resetToDefaultLogo();
      }
    } finally {
      setLoading(false);
    }
  };

  const resetToDefaultLogo = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>('/settings/logo', {
        method: 'DELETE'
      });
      if (!res.success) {
        throw new Error(res.message || 'Failed to reset logo in server database.');
      }
      setLogoUrlState(null);
      try {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
      } catch {}
    } finally {
      setLoading(false);
    }
  };

  const openLogoModal = () => setIsModalOpen(true);
  const closeLogoModal = () => setIsModalOpen(false);

  return (
    <LogoContext.Provider
      value={{
        logoUrl,
        setLogoUrl,
        resetToDefaultLogo,
        isModalOpen,
        openLogoModal,
        closeLogoModal,
        loading
      }}
    >
      {children}
    </LogoContext.Provider>
  );
};

export const useLogo = () => {
  const context = useContext(LogoContext);
  if (!context) {
    throw new Error('useLogo must be used within a LogoProvider');
  }
  return context;
};
