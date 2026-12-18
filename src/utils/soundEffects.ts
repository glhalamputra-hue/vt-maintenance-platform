// Synthesized Web Audio API tactical UI sounds & save confirmations.
// Zero external audio assets needed, instant playback, respects user mute preference.

export type SuccessSoundKind = 'save' | 'edit' | 'delete';
export type UiSoundKind =
  | 'click'
  | 'tab'
  | 'shutter'
  | 'palette'
  | 'combo'
  | 'bangboo'
  | 'copy';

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
let lastUiPlayedAt = 0;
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
 * Unlocks Web Audio on the first user gesture so async saves & UI feedback
 * can play immediately without browser autoplay blocks.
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
  overtoneRatio = 0.22,
  waveType: OscillatorType = 'sine'
): void {
  const now = ctx.currentTime + startOffset;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = waveType;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + duration + 0.02);

  if (overtoneRatio > 0) {
    const harmonic = ctx.createOscillator();
    const hGain = ctx.createGain();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    hGain.gain.setValueAtTime(0.0001, now);
    hGain.gain.linearRampToValueAtTime(peakGain * overtoneRatio, now + 0.008);
    hGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.65);

    harmonic.connect(hGain);
    hGain.connect(masterGain);
    harmonic.start(now);
    harmonic.stop(now + duration * 0.7 + 0.02);
  }
}

function renderChime(ctx: AudioContext, kind: SuccessSoundKind): void {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.85, ctx.currentTime);
  master.connect(ctx.destination);

  if (kind === 'delete') {
    scheduleTone(ctx, master, 659.25, 0.0, 0.18, 0.14, 0.15);
    scheduleTone(ctx, master, 523.25, 0.075, 0.24, 0.13, 0.12);
    return;
  }

  if (kind === 'edit') {
    scheduleTone(ctx, master, 587.33, 0.0, 0.22, 0.16, 0.2);
    scheduleTone(ctx, master, 880.0, 0.08, 0.34, 0.18, 0.22);
    scheduleTone(ctx, master, 1174.66, 0.14, 0.32, 0.08, 0.1);
    return;
  }

  // Rising ZZZ arcade confirmation chord (C5 -> E5 -> G5 + C6 shimmer)
  scheduleTone(ctx, master, 523.25, 0.0, 0.22, 0.15, 0.2);
  scheduleTone(ctx, master, 659.25, 0.075, 0.26, 0.16, 0.2);
  scheduleTone(ctx, master, 783.99, 0.15, 0.38, 0.18, 0.22);
  scheduleTone(ctx, master, 1046.5, 0.16, 0.36, 0.06, 0.0);
}

function renderUiSound(
  ctx: AudioContext,
  kind: UiSoundKind,
  pitchBoost = 1
): void {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.42, ctx.currentTime);
  master.connect(ctx.destination);

  const now = ctx.currentTime;

  if (kind === 'click') {
    // Crisp tactile ZZZ mechanical key switch click (~38ms)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920 * pitchBoost, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.036);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.05);
    return;
  }

  if (kind === 'tab') {
    scheduleTone(ctx, master, 620, 0, 0.055, 0.09, 0.12, 'triangle');
    scheduleTone(ctx, master, 880, 0.028, 0.07, 0.095, 0.14, 'sine');
    return;
  }

  if (kind === 'shutter') {
    // Quick diagonal sweep + crisp lock tick
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.075);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.13);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.135);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.15);
    scheduleTone(ctx, master, 1046, 0.085, 0.06, 0.06, 0.1, 'triangle');
    return;
  }

  if (kind === 'palette') {
    scheduleTone(ctx, master, 740, 0, 0.08, 0.11, 0.16, 'triangle');
    scheduleTone(ctx, master, 1108.73, 0.045, 0.12, 0.11, 0.18, 'sine');
    return;
  }

  if (kind === 'combo') {
    const base = Math.min(1320, 560 * pitchBoost);
    scheduleTone(ctx, master, base, 0, 0.075, 0.12, 0.22, 'triangle');
    scheduleTone(ctx, master, base * 1.25, 0.04, 0.11, 0.12, 0.2, 'sine');
    return;
  }

  if (kind === 'bangboo') {
    // Cute chirpy "Ehn-na!" dual-pitch synth chirp
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const f1 = 680 * pitchBoost;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f1 * 1.48, now + 0.065);
    osc.frequency.setValueAtTime(f1 * 1.18, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(f1 * 1.65, now + 0.15);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.165);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.18);
    return;
  }

  // 'copy'
  scheduleTone(ctx, master, 880, 0, 0.06, 0.09, 0.12, 'sine');
  scheduleTone(ctx, master, 1318.5, 0.04, 0.1, 0.09, 0.1, 'sine');
}

let uiAudioAllowedBySkin = false;

export function setUiAudioSkinGate(allowed: boolean): void {
  uiAudioAllowedBySkin = allowed;
}

/**
 * Plays a crisp low-latency ZZZ tactical UI sound effect if audio is enabled and allowed by active skin.
 */
export function playUiSound(
  kind: UiSoundKind = 'click',
  options?: { pitchBoost?: number; force?: boolean }
): boolean {
  if (!options?.force && (!uiAudioAllowedBySkin || !isSoundEnabled())) return false;

  const nowMs = Date.now();
  const minGap = kind === 'click' ? 55 : 40;
  if (!options?.force && nowMs - lastUiPlayedAt < minGap) {
    return false;
  }
  lastUiPlayedAt = nowMs;

  const ctx = ensureAudioContext();
  if (!ctx) return false;

  const pitch = options?.pitchBoost ?? 1;
  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => {
        renderUiSound(ctx, kind, pitch);
      })
      .catch(() => {});
  } else {
    renderUiSound(ctx, kind, pitch);
  }
  return true;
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
