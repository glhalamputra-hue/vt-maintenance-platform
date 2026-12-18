import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import {
  AppSkin,
  PerSkinThemeMap,
  SKIN_STORAGE_KEY,
  SkinCapabilities,
  ThemeMode,
  getSkinCapabilities,
  getThemeStorageKey,
  readInitialSkinAndThemes,
  setThemeForActiveSkin,
  toggleThemeForActiveSkin
} from '../utils/skinTheme.js';
import { setUiAudioSkinGate } from '../utils/soundEffects.js';

interface ThemeContextType {
  skin: AppSkin;
  isProfessional: boolean;
  isZzz: boolean;
  capabilities: SkinCapabilities;
  setSkin: (skin: AppSkin) => void;
  toggleSkin: () => void;
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyDocumentSkinAndTheme(targetSkin: AppSkin, targetTheme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-skin', targetSkin);
  root.classList.remove('skin-professional', 'skin-zzz', 'skin-office');
  root.classList.add(targetSkin === 'professional' ? 'skin-professional' : 'skin-zzz');

  if (targetSkin === 'professional') {
    root.classList.remove('vt-cursor-zzz');
  }

  if (targetTheme === 'dark') {
    root.classList.add('dark');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
  }
}

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const initial = useMemo(() => {
    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    return readInitialSkinAndThemes(storage);
  }, []);

  const [skin, setSkinState] = useState<AppSkin>(initial.skin);
  const [themesBySkin, setThemesBySkin] = useState<PerSkinThemeMap>(initial.themes);

  const theme = themesBySkin[skin];
  const capabilities = useMemo(() => getSkinCapabilities(skin), [skin]);

  useEffect(() => {
    applyDocumentSkinAndTheme(skin, theme);
    setUiAudioSkinGate(capabilities.enableZzzUiAudio);
  }, [skin, theme, capabilities.enableZzzUiAudio]);

  const setSkin = (nextSkin: AppSkin) => {
    setSkinState(nextSkin);
    try {
      localStorage.setItem(SKIN_STORAGE_KEY, nextSkin);
    } catch {
      // ignore storage errors
    }
    const nextTheme = themesBySkin[nextSkin];
    applyDocumentSkinAndTheme(nextSkin, nextTheme);
    setUiAudioSkinGate(getSkinCapabilities(nextSkin).enableZzzUiAudio);
  };

  const toggleSkin = () => {
    setSkin(skin === 'professional' ? 'zzz' : 'professional');
  };

  const setTheme = (nextTheme: ThemeMode) => {
    const updated = setThemeForActiveSkin(skin, themesBySkin, nextTheme);
    setThemesBySkin(updated);
    try {
      localStorage.setItem(getThemeStorageKey(skin), nextTheme);
    } catch {
      // ignore storage errors
    }
    applyDocumentSkinAndTheme(skin, nextTheme);
  };

  const toggleTheme = () => {
    const updated = toggleThemeForActiveSkin(skin, themesBySkin);
    const nextTheme = updated[skin];
    setThemesBySkin(updated);
    try {
      localStorage.setItem(getThemeStorageKey(skin), nextTheme);
    } catch {
      // ignore storage errors
    }
    applyDocumentSkinAndTheme(skin, nextTheme);
  };

  return (
    <ThemeContext.Provider
      value={{
        skin,
        isProfessional: skin === 'professional',
        isZzz: skin === 'zzz',
        capabilities,
        setSkin,
        toggleSkin,
        theme,
        isDark: theme === 'dark',
        toggleTheme,
        setTheme
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
