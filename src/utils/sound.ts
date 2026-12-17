import { ChatSettings } from '../types';

let lastPlayedAt = 0;

export function playNotificationSound(settings: ChatSettings, isEvent: boolean): void {
  if (!settings.playSound) return;
  if (isEvent && !settings.playSoundOnEvents) return;
  if (!isEvent && !settings.playSoundOnChat) return;

  const now = Date.now();
  const silenceMs = Math.max(0, settings.playMsgSilence) * 1000;
  if (silenceMs > 0 && now - lastPlayedAt < silenceMs) return;

  lastPlayedAt = now;
  const file = settings.playSoundFile || 'beep-digital-short';
  const audio = new Audio(`./sounds/${file}.mp3`);
  audio.volume = Math.min(1, Math.max(0, settings.playSoundVolume));
  audio.play().catch(() => {
    // Ignore autoplay restrictions before user interaction
  });
}
