import {
  ChatSettings,
  DEFAULT_SETTINGS,
  Skin,
  LayoutMode,
  AnimationMode,
  TextAlignment,
  NewMessagesFrom,
} from '../types';

const VALID_SKINS: readonly Skin[] = [
  'neon-glass',
  'minimal',
  'bubbles',
  'cyber',
  'retrowave',
  'comic',
  'kimballs',
  'nutting',
  'star-wars',
];
const VALID_LAYOUTS: readonly LayoutMode[] = ['vertical', 'one-line', 'horizontal'];
const VALID_ANIMATIONS: readonly AnimationMode[] = ['none', 'slideUp', 'fadeIn', 'popIn'];
const VALID_ALIGNMENTS: readonly TextAlignment[] = ['ltr', 'rtl', 'cc'];
const VALID_DIRECTIONS: readonly NewMessagesFrom[] = ['btt', 'ttb', 'twitch-chat'];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function clampNumericSetting(key: keyof ChatSettings, n: number): number {
  switch (key) {
    case 'playSoundVolume':
    case 'chatBackgroundOpacity':
      return clamp(n, 0, 1);
    case 'fontSize':
      return clamp(n, 0.5, 3);
    case 'hideAfterSec':
      return Math.max(0, n);
    case 'sbPort':
    case 'tikfinityPort':
    case 'speakerPort':
      return clamp(Math.round(n), 1, 65535);
    default:
      return n;
  }
}

function pickEnum<T extends string>(raw: string | null, allowed: readonly T[], fallback: T): T {
  return raw && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}

export function serializeSettingsToUrl(settings: ChatSettings, baseUrl?: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
  const url = baseUrl
    ? new URL(baseUrl, origin)
    : new URL(typeof window !== 'undefined' ? window.location.href : origin);
  url.search = '';
  url.searchParams.set('mode', 'widget');

  (Object.keys(DEFAULT_SETTINGS) as (keyof ChatSettings)[]).forEach((key) => {
    const val = settings[key];
    if (val !== DEFAULT_SETTINGS[key]) {
      url.searchParams.set(key, String(val));
    }
  });

  // Always explicitly include demoMode=false if disabled so OBS widget doesn't run demo
  if (!settings.demoMode) {
    url.searchParams.set('demoMode', 'false');
  }

  return url.toString();
}

export function parseSettingsFromUrl(search: string): ChatSettings {
  const params = new URLSearchParams(search);
  const s: ChatSettings = { ...DEFAULT_SETTINGS };

  (Object.keys(DEFAULT_SETTINGS) as (keyof ChatSettings)[]).forEach((key) => {
    if (!params.has(key)) return;
    const raw = params.get(key)!;
    const def = DEFAULT_SETTINGS[key];
    if (typeof def === 'boolean') {
      (s as any)[key] = raw === 'true';
    } else if (typeof def === 'number') {
      if (raw.trim() === '') return;
      const n = Number(raw);
      if (Number.isFinite(n)) {
        (s as any)[key] = clampNumericSetting(key, n);
      }
    } else {
      (s as any)[key] = raw;
    }
  });

  s.skin = pickEnum(params.get('skin'), VALID_SKINS, DEFAULT_SETTINGS.skin);
  s.layout = pickEnum(params.get('layout'), VALID_LAYOUTS, DEFAULT_SETTINGS.layout);
  s.animation = pickEnum(params.get('animation'), VALID_ANIMATIONS, DEFAULT_SETTINGS.animation);
  s.textAlignment = pickEnum(
    params.get('textAlignment'),
    VALID_ALIGNMENTS,
    DEFAULT_SETTINGS.textAlignment
  );
  s.newMessagesFrom = pickEnum(
    params.get('newMessagesFrom'),
    VALID_DIRECTIONS,
    DEFAULT_SETTINGS.newMessagesFrom
  );

  return s;
}
