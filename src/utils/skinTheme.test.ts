import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SKIN,
  DEFAULT_THEME_BY_SKIN,
  PRO_THEME_STORAGE_KEY,
  SKIN_STORAGE_KEY,
  ZZZ_THEME_STORAGE_KEY,
  LEGACY_ZZZ_THEME_KEY,
  getSkinCapabilities,
  normalizeSkin,
  readInitialSkinAndThemes,
  setThemeForActiveSkin,
  toggleThemeForActiveSkin
} from './skinTheme.js';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, val: string) => {
      store.set(key, val);
    }
  };
}

test('default native skin is zzz (dark) while professional defaults to light mode', () => {
  assert.equal(DEFAULT_SKIN, 'zzz');
  assert.equal(DEFAULT_THEME_BY_SKIN.zzz, 'dark');
  assert.equal(DEFAULT_THEME_BY_SKIN.professional, 'light');

  const initial = readInitialSkinAndThemes(createMemoryStorage());
  assert.equal(initial.skin, 'zzz');
  assert.equal(initial.themes.zzz, 'dark');
  assert.equal(initial.themes.professional, 'light');
});

test('reads saved skin and independent per-skin light/dark themes', () => {
  const storage = createMemoryStorage({
    [SKIN_STORAGE_KEY]: 'professional',
    [PRO_THEME_STORAGE_KEY]: 'dark',
    [ZZZ_THEME_STORAGE_KEY]: 'light'
  });

  const result = readInitialSkinAndThemes(storage);
  assert.equal(result.skin, 'professional');
  assert.equal(result.themes.professional, 'dark');
  assert.equal(result.themes.zzz, 'light');
});

test('falls back to legacy ZZZ theme key if dedicated zzz key is absent', () => {
  const storage = createMemoryStorage({
    [LEGACY_ZZZ_THEME_KEY]: 'light'
  });

  const result = readInitialSkinAndThemes(storage);
  assert.equal(result.skin, 'zzz');
  assert.equal(result.themes.zzz, 'light');
  assert.equal(result.themes.professional, 'light');
});

test('invalid storage values safely fall back to zzz + dark (and light for professional)', () => {
  assert.equal(normalizeSkin('office'), 'zzz');
  assert.equal(normalizeSkin(null), 'zzz');
  assert.equal(normalizeSkin('professional'), 'professional');

  const storage = createMemoryStorage({
    [SKIN_STORAGE_KEY]: 'unknown-skin',
    [PRO_THEME_STORAGE_KEY]: 'sepia',
    [ZZZ_THEME_STORAGE_KEY]: 'neon'
  });
  const result = readInitialSkinAndThemes(storage);
  assert.equal(result.skin, 'zzz');
  assert.equal(result.themes.zzz, 'dark');
  assert.equal(result.themes.professional, 'light');
});

test('toggling or setting theme only mutates active skin preference', () => {
  const start = { professional: 'light' as const, zzz: 'dark' as const };
  const afterProToggle = toggleThemeForActiveSkin('professional', start);
  assert.equal(afterProToggle.professional, 'dark');
  assert.equal(afterProToggle.zzz, 'dark');

  const afterZzzSet = setThemeForActiveSkin('zzz', afterProToggle, 'light');
  assert.equal(afterZzzSet.professional, 'dark');
  assert.equal(afterZzzSet.zzz, 'light');
});

test('professional skin gates ZZZ-only FX while preserving smooth transitions, 3D hover, and Command Palette', () => {
  const pro = getSkinCapabilities('professional');
  assert.equal(pro.enableSmoothTransitions, true);
  assert.equal(pro.enable3dCardHover, true);
  assert.equal(pro.enableCommandPalette, true);
  assert.equal(pro.enableZzzCursor, false);
  assert.equal(pro.enablePageShutter, false);
  assert.equal(pro.enableBangbooPatrol, false);
  assert.equal(pro.enableComboAndConfetti, false);
  assert.equal(pro.enableZzzUiAudio, false);
  assert.equal(pro.enableHeaderRadar, false);

  const zzz = getSkinCapabilities('zzz');
  assert.equal(zzz.enableSmoothTransitions, true);
  assert.equal(zzz.enable3dCardHover, true);
  assert.equal(zzz.enableCommandPalette, true);
  assert.equal(zzz.enableZzzCursor, true);
  assert.equal(zzz.enablePageShutter, true);
  assert.equal(zzz.enableBangbooPatrol, true);
  assert.equal(zzz.enableComboAndConfetti, true);
  assert.equal(zzz.enableZzzUiAudio, true);
  assert.equal(zzz.enableHeaderRadar, true);
});
