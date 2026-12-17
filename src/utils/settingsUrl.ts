import { ChatSettings, DEFAULT_SETTINGS, Skin, LayoutMode, AnimationMode } from '../types';

export function serializeSettingsToUrl(settings: ChatSettings, baseUrl?: string): string {
  const url = new URL(baseUrl || window.location.href);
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
      const n = Number(raw);
      if (Number.isFinite(n)) (s as any)[key] = n;
    } else {
      (s as any)[key] = raw;
    }
  });

  const skin = params.get('skin') as Skin | null;
  if (
    skin &&
    ['neon-glass', 'minimal', 'bubbles', 'cyber', 'kimballs', 'nutting', 'star-wars'].includes(skin)
  ) {
    s.skin = skin;
  } else {
    s.skin = DEFAULT_SETTINGS.skin;
  }

  const layout = params.get('layout') as LayoutMode | null;
  if (layout && ['vertical', 'one-line', 'horizontal'].includes(layout)) {
    s.layout = layout;
  } else {
    s.layout = DEFAULT_SETTINGS.layout;
  }

  const animation = params.get('animation') as AnimationMode | null;
  if (animation && ['none', 'slideUp', 'fadeIn', 'popIn'].includes(animation)) {
    s.animation = animation;
  } else {
    s.animation = DEFAULT_SETTINGS.animation;
  }

  const align = params.get('textAlignment') as ChatSettings['textAlignment'] | null;
  if (align && ['ltr', 'rtl', 'cc'].includes(align)) {
    s.textAlignment = align;
  } else {
    s.textAlignment = DEFAULT_SETTINGS.textAlignment;
  }

  const dir = params.get('newMessagesFrom') as ChatSettings['newMessagesFrom'] | null;
  if (dir && ['btt', 'ttb', 'twitch-chat'].includes(dir)) {
    s.newMessagesFrom = dir;
  } else {
    s.newMessagesFrom = DEFAULT_SETTINGS.newMessagesFrom;
  }

  return s;
}
