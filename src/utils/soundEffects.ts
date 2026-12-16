// Synthesized Web Audio API notification sounds for save/edit/delete confirmations.
// Zero external audio assets needed, instant playback, respects user mute preference.

export type SuccessSoundKind = 'save' | 'edit' | 'delete';

export interface SaveNotificationEvent {
  id: number;
  message: string;
  kind: SuccessSoundKind;
  soundPlayed: boolean;
}

const SOUND_STORAGE_KEY = 'gi_vt_sound_enabled';

let audioCtx: AudioContext | null = null;
let unlockRegistered = false;
let lastPlayedAt = 0;
let notificationSeq = 1;

type SoundPrefListener = (enabled: boolean) => void;
type NotificationListener = (event: SaveNotificationEvent) => void;

const prefListeners = new Set<SoundPrefListener>();
const notificationListeners = new Set<NotificationListener>();

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

function ensureAudioContext(): AudioContext | null {
  if (audioCtx && audioCtx.state !== 'closed') {
    return audioCtx;
  }
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  try {
    audioCtx = new Ctor();
    return audioCtx;
  } catch {
    return null;
  }
}

/**
 * Unlocks Web Audio on the first user gesture so async saves (which finish
 * after network latency) can play immediately without browser autoplay blocks.
 */
export function initSoundUnlock(): void {
  if (unlockRegistered || typeof window === 'undefined') return;
  unlockRegistered = true;

  const unlock = () => {
    const ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
  window.addEventListener('keydown', unlock, { passive: true, capture: true });
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const stored = localStorage.getItem(SOUND_STORAGE_KEY);
    if (stored === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage quota errors
  }
  prefListeners.forEach((listener) => {
    try {
      listener(enabled);
    } catch {
      // ignore
    }
  });
}

export function subscribeSoundPreference(listener: SoundPrefListener): () => void {
  prefListeners.add(listener);
  return () => {
    prefListeners.delete(listener);
  };
}

export function subscribeSaveNotifications(listener: NotificationListener): () => void {
  notificationListeners.add(listener);
  return () => {
    notificationListeners.delete(listener);
  };
}

function scheduleTone(
  ctx: AudioContext,
  masterGain: GainNode,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
  overtoneRatio = 0.22
): void {
  const now = ctx.currentTime + startOffset;

  // Fundamental warm sine wave
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + duration + 0.02);

  // Soft octave harmonic shimmer for a crisp bell-like tone
  if (overtoneRatio > 0) {
    const harmonic = ctx.createOscillator();
    const hGain = ctx.createGain();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    hGain.gain.setValueAtTime(0.0001, now);
    hGain.gain.linearRampToValueAtTime(peakGain * overtoneRatio, now + 0.01);
    hGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.65);

    harmonic.connect(hGain);
    hGain.connect(masterGain);
    harmonic.start(now);
    harmonic.stop(now + duration * 0.7 + 0.02);
  }
}

function renderChime(ctx: AudioContext, kind: SuccessSoundKind): void {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.9, ctx.currentTime);
  master.connect(ctx.destination);

  if (kind === 'delete') {
    // Gentle two-note soft confirmation (E5 -> C5)
    scheduleTone(ctx, master, 659.25, 0.0, 0.18, 0.14, 0.15);
    scheduleTone(ctx, master, 523.25, 0.075, 0.24, 0.13, 0.12);
    return;
  }

  if (kind === 'edit') {
    // Bright crisp two-step upward chime (D5 -> A5 + high sparkle)
    scheduleTone(ctx, master, 587.33, 0.0, 0.22, 0.16, 0.2);
    scheduleTone(ctx, master, 880.0, 0.08, 0.34, 0.18, 0.22);
    scheduleTone(ctx, master, 1174.66, 0.14, 0.32, 0.08, 0.1);
    return;
  }

  // Default 'save': joyful rising C-major confirmation chime (C5 -> E5 -> G5 + C6 shimmer)
  scheduleTone(ctx, master, 523.25, 0.0, 0.22, 0.15, 0.2);
  scheduleTone(ctx, master, 659.25, 0.075, 0.26, 0.16, 0.2);
  scheduleTone(ctx, master, 783.99, 0.15, 0.38, 0.18, 0.22);
  scheduleTone(ctx, master, 1046.5, 0.16, 0.36, 0.06, 0.0);
}

/**
 * Plays a pleasant success chime if sound is enabled (or force=true for preview).
 */
export function playSuccessSound(
  kind: SuccessSoundKind = 'save',
  options?: { force?: boolean }
): boolean {
  if (!options?.force && !isSoundEnabled()) {
    return false;
  }

  const nowMs = Date.now();
  if (!options?.force && nowMs - lastPlayedAt < 220) {
    return false;
  }
  lastPlayedAt = nowMs;

  const ctx = ensureAudioContext();
  if (!ctx) return false;

  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => {
        renderChime(ctx, kind);
      })
      .catch(() => {});
  } else {
    renderChime(ctx, kind);
  }
  return true;
}

/**
 * Triggers both the audio confirmation chime and a floating visual toast notification.
 */
export function notifySaveSuccess(
  message: string,
  kind: SuccessSoundKind = 'save'
): void {
  const soundPlayed = playSuccessSound(kind);
  const event: SaveNotificationEvent = {
    id: notificationSeq++,
    message,
    kind,
    soundPlayed
  };
  notificationListeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // ignore
    }
  });
}
