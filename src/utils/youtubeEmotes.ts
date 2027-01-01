export interface YouTubeEmote {
  code: string;
  url: string;
}

const LEGACY_STORAGE_KEY = 'saburyochat_yt_emotes';

/** Emotes are kept as a JSON string so they travel in the widget URL like any other setting. */
export function parseYouTubeEmotes(raw: string): YouTubeEmote[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is YouTubeEmote =>
        typeof e?.code === 'string' &&
        e.code.trim() !== '' &&
        typeof e?.url === 'string' &&
        /^https?:\/\//i.test(e.url)
    );
  } catch {
    return [];
  }
}

export function stringifyYouTubeEmotes(emotes: YouTubeEmote[]): string {
  return emotes.length > 0
    ? JSON.stringify(emotes.map(({ code, url }) => ({ code, url })))
    : '';
}

/** Older versions stored emotes under a separate localStorage key. */
export function takeLegacyYouTubeEmotes(): string {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return '';
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    return stringifyYouTubeEmotes(parseYouTubeEmotes(raw));
  } catch {
    return '';
  }
}

/** Splits text on emote codes. YouTube may send codes back to back, without spaces. */
export function splitByEmotes(
  text: string,
  emotes: YouTubeEmote[]
): Array<string | YouTubeEmote> {
  if (emotes.length === 0) return [text];
  const byCode = new Map(emotes.map((e) => [e.code, e]));
  const pattern = [...byCode.keys()]
    .sort((a, b) => b.length - a.length)
    .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  return text
    .split(new RegExp(`(${pattern})`, 'g'))
    .filter((part) => part !== '')
    .map((part) => byCode.get(part) ?? part);
}
