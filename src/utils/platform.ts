import { ChatSettings, Platform } from '../types';

export function resolveSendPlatform(settings: ChatSettings): Platform {
  if (settings.showTwitch) return 'twitch';
  if (settings.showYouTube) return 'youtube';
  if (settings.showKick) return 'kick';
  if (settings.showTikTok) return 'tiktok';
  return 'twitch';
}
