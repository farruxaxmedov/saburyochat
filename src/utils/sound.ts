import { ChatSettings } from '../types';

const DEFAULT_SOUND = 'beep-digital-short';
const MAX_AUDIO_CACHE = 24;

let lastChatPlayedAt = 0;
let lastEventPlayedAt = 0;
let chatMessageCount = 0;

const audioCache = new Map<string, HTMLAudioElement>();

function normalizeSoundName(raw: string | undefined): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/\.\./g, '')
    .replace(/[/\\]/g, '')
    .replace(/\.mp3$/i, '');
  return cleaned || DEFAULT_SOUND;
}

function getAudioElement(soundName: string): HTMLAudioElement {
  let base = audioCache.get(soundName);
  if (!base) {
    if (audioCache.size >= MAX_AUDIO_CACHE) {
      const oldest = audioCache.keys().next().value;
      if (oldest !== undefined) audioCache.delete(oldest);
    }
    base = new Audio(`./sounds/${soundName}.mp3`);
    base.preload = 'auto';
    audioCache.set(soundName, base);
  }
  const instance = base.cloneNode(true) as HTMLAudioElement;
  instance.currentTime = 0;
  return instance;
}

export function playNotificationSound(settings: ChatSettings, isEvent: boolean): void {
  if (!settings.playSound) return;
  if (isEvent && !settings.playSoundOnEvents) return;
  if (!isEvent && !settings.playSoundOnChat) return;

  if (!isEvent) {
    const batch = Math.max(1, Math.round(settings.playMsgBatch || 1));
    chatMessageCount += 1;
    if (chatMessageCount < batch) return;
    chatMessageCount = 0;
  }

  const now = Date.now();
  const silenceMs = Math.max(0, settings.playMsgSilence) * 1000;
  const lastPlayedAt = isEvent ? lastEventPlayedAt : lastChatPlayedAt;

  if (silenceMs > 0 && now - lastPlayedAt < silenceMs) return;

  if (isEvent) {
    lastEventPlayedAt = now;
  } else {
    lastChatPlayedAt = now;
  }

  const volume = Math.min(1, Math.max(0, settings.playSoundVolume));
  const soundName = normalizeSoundName(settings.playSoundFile);
  const audio = getAudioElement(soundName);
  audio.volume = volume;

  audio.play().catch(() => {
    if (soundName !== DEFAULT_SOUND) {
      const fallback = getAudioElement(DEFAULT_SOUND);
      fallback.volume = volume;
      fallback.play().catch(() => {
        // Ignore autoplay restrictions before user interaction
      });
    }
  });
}
