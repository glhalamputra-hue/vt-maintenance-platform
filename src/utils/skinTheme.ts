export type AppSkin = 'professional' | 'zzz';
export type ThemeMode = 'light' | 'dark';

export interface PerSkinThemeMap {
  professional: ThemeMode;
  zzz: ThemeMode;
}

export interface SkinCapabilities {
  enableSmoothTransitions: boolean;
  enable3dCardHover: boolean;
  enableCommandPalette: boolean;
  enableZzzCursor: boolean;
  enablePageShutter: boolean;
  enableBangbooPatrol: boolean;
  enableComboAndConfetti: boolean;
  enableZzzUiAudio: boolean;
  enableHeaderRadar: boolean;
}

export const SKIN_STORAGE_KEY = 'gi_app_skin';
export const PRO_THEME_STORAGE_KEY = 'gi_theme_professional';
export const ZZZ_THEME_STORAGE_KEY = 'gi_theme_zzz';
export const LEGACY_ZZZ_THEME_KEY = 'gi_zzz_theme';

export const DEFAULT_SKIN: AppSkin = 'zzz';

export const DEFAULT_THEME_BY_SKIN: PerSkinThemeMap = {
  professional: 'light',
  zzz: 'dark'
};

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem?: (key: string, value: string) => void;
}

export function normalizeSkin(value: string | null | undefined): AppSkin {
  if (value === 'professional') return 'professional';
  return 'zzz';
}

export function normalizeThemeForSkin(
  skin: AppSkin,
  value: string | null | undefined
): ThemeMode {
  if (value === 'light' || value === 'dark') return value;
  return DEFAULT_THEME_BY_SKIN[skin];
}

export function readInitialSkinAndThemes(storage?: StorageLike | null): {
  skin: AppSkin;
  themes: PerSkinThemeMap;
} {
  if (!storage) {
    return {
      skin: DEFAULT_SKIN,
      themes: { ...DEFAULT_THEME_BY_SKIN }
    };
  }

  try {
    const savedSkin = storage.getItem(SKIN_STORAGE_KEY);
    const skin = normalizeSkin(savedSkin);

    const savedProTheme = storage.getItem(PRO_THEME_STORAGE_KEY);
    const savedZzzTheme =
      storage.getItem(ZZZ_THEME_STORAGE_KEY) ?? storage.getItem(LEGACY_ZZZ_THEME_KEY);

    return {
      skin,
      themes: {
        professional: normalizeThemeForSkin('professional', savedProTheme),
        zzz: normalizeThemeForSkin('zzz', savedZzzTheme)
      }
    };
  } catch {
    return {
      skin: DEFAULT_SKIN,
      themes: { ...DEFAULT_THEME_BY_SKIN }
    };
  }
}

export function getThemeStorageKey(skin: AppSkin): string {
  return skin === 'professional' ? PRO_THEME_STORAGE_KEY : ZZZ_THEME_STORAGE_KEY;
}

export function toggleThemeForActiveSkin(
  skin: AppSkin,
  themes: PerSkinThemeMap
): PerSkinThemeMap {
  const current = themes[skin];
  const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
  return {
    ...themes,
    [skin]: next
  };
}

export function setThemeForActiveSkin(
  skin: AppSkin,
  themes: PerSkinThemeMap,
  nextTheme: ThemeMode
): PerSkinThemeMap {
  return {
    ...themes,
    [skin]: nextTheme
  };
}

/**
 * Defines which interactive & visual layers are enabled per skin:
 * - Professional keeps smooth transitions, subtle 3D card hover, and Command Palette (Ctrl+K)
 * - ZZZ enables the full arcade-tactical FX suite
 */
export function getSkinCapabilities(skin: AppSkin): SkinCapabilities {
  if (skin === 'professional') {
    return {
      enableSmoothTransitions: true,
      enable3dCardHover: true,
      enableCommandPalette: true,
      enableZzzCursor: false,
      enablePageShutter: false,
      enableBangbooPatrol: false,
      enableComboAndConfetti: false,
      enableZzzUiAudio: false,
      enableHeaderRadar: false
    };
  }

  return {
    enableSmoothTransitions: true,
    enable3dCardHover: true,
    enableCommandPalette: true,
    enableZzzCursor: true,
    enablePageShutter: true,
    enableBangbooPatrol: true,
    enableComboAndConfetti: true,
    enableZzzUiAudio: true,
    enableHeaderRadar: true
  };
}
