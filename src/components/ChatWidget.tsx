import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  ThumbsUp,
  Heart,
  Trash2,
  Send,
  Gift,
  Users,
  Star,
  Sparkles,
  DollarSign,
  Pin,
  Volume2,
  Reply,
  MoreHorizontal,
  X,
  Megaphone,
} from 'lucide-react';
import { ChatItem, ChatSettings, HypeTrainState, Platform, PlatformStats, TwitchPollState } from '../types';
import { TIKTOK_EMOJIS } from '../constants/tiktokEmojis';
import { speakWithSpeakerbot } from '../utils/speakerbot';
import { getEmoteUrl, loadGlobalEmotes } from '../utils/emotes';
import { parseYouTubeEmotes, splitByEmotes, YouTubeEmote } from '../utils/youtubeEmotes';

interface Props {
  settings: ChatSettings;
  items: ChatItem[];
  stats: PlatformStats;
  hypeTrain?: HypeTrainState | null;
  twitchPoll?: TwitchPollState | null;
  sbConnected?: boolean;
  tikfinityConnected?: boolean;
  isPreview?: boolean;
  isOverlay?: boolean;
  onDeleteItem?: (id: string) => void;
  ownNames?: Partial<Record<Platform, string[]>>;
  onSendMessage?: (text: string, target?: Platform | 'all') => Promise<boolean>;
}

const PLATFORM_META: Record<
  Platform,
  { label: string; color: string; pillBg: string; pillText: string; short: string; logo: string }
> = {
  twitch: {
    label: 'Twitch',
    color: '#9146ff',
    pillBg: '#a970ff',
    pillText: '#ffffff',
    short: 'TW',
    logo: './images/logo-twitch.svg',
  },
  tiktok: {
    label: 'TikTok',
    color: '#ff2c55',
    pillBg: '#18181b',
    pillText: '#ffffff',
    short: 'TT',
    logo: './images/logo-tiktok.svg',
  },
  youtube: {
    label: 'YouTube',
    color: '#ff0033',
    pillBg: '#e60000',
    pillText: '#ffffff',
    short: 'YT',
    logo: './images/logo-youtube.svg',
  },
  kick: {
    label: 'Kick',
    color: '#53fc18',
    pillBg: '#47d114',
    pillText: '#ffffff',
    short: 'KK',
    logo: './images/logo-kick.svg',
  },
};

function hexToRgba(hex: string, alpha: number) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(18, 18, 18, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatTime(ts: number, ampm: boolean) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: ampm });
}

function safeCount(val: number | undefined): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}

const BADGE_SVG_MAP: Record<string, string> = {
  BROADCASTER: './images/badges/badge-broadcaster.svg',
  MOD: './images/badges/badge-moderator.svg',
  MODERATOR: './images/badges/badge-moderator.svg',
  VIP: './images/badges/badge-vip.svg',
  SUB: './images/badges/badge-subscriber.svg',
  SUBSCRIBER: './images/badges/badge-subscriber.svg',
  FOUNDER: './images/badges/badge-founder.svg',
  OG: './images/badges/badge-og.svg',
  VERIFIED: './images/badges/badge-verified.svg',
  BOT: './images/badges/badge-bot.svg',
};

function setBoundedCache<T>(cache: Map<string, T>, key: string, value: T, limit = 200): void {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= limit) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
}

const sevenTvPaintCache = new Map<string, string | null>();
const sevenTvPaintInflight = new Map<string, Promise<string | null>>();

function rgbaIntToCss(color: number): string {
  const c = color >>> 0;
  const r = (c >>> 24) & 0xff;
  const g = (c >>> 16) & 0xff;
  const b = (c >>> 8) & 0xff;
  const a = (c & 0xff) / 255;
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

function buildSevenTvGradient(paint: any): string | null {
  const stops = Array.isArray(paint?.stops) ? paint.stops : [];
  if (stops.length < 2) return null;
  const stopStr = stops
    .map((s: any) => `${rgbaIntToCss(Number(s.color ?? 0))} ${Math.round((Number(s.at ?? 0)) * 100)}%`)
    .join(', ');
  const angle = typeof paint?.angle === 'number' ? paint.angle : 90;
  if (paint?.function === 'RADIAL_GRADIENT') {
    return `radial-gradient(circle, ${stopStr})`;
  }
  return `linear-gradient(${angle}deg, ${stopStr})`;
}

function fetchSevenTvPaint(userId: string): Promise<string | null> {
  const key = userId.trim();
  if (!key) return Promise.resolve(null);
  if (sevenTvPaintCache.has(key)) {
    return Promise.resolve(sevenTvPaintCache.get(key) ?? null);
  }
  const existing = sevenTvPaintInflight.get(key);
  if (existing) return existing;

  const req = fetch(`https://7tv.io/v3/users/twitch/${encodeURIComponent(key)}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const paint = data?.style?.paint || null;
      const css = paint ? buildSevenTvGradient(paint) : null;
      setBoundedCache(sevenTvPaintCache, key, css);
      return css;
    })
    .catch(() => {
      setBoundedCache(sevenTvPaintCache, key, null);
      return null;
    })
    .finally(() => {
      sevenTvPaintInflight.delete(key);
    });
  sevenTvPaintInflight.set(key, req);
  return req;
}

const twitchAvatarCache = new Map<string, string | null>();
const twitchAvatarInflight = new Map<string, Promise<string | null>>();

function fetchTwitchAvatar(username: string): Promise<string | null> {
  const login = username.trim().toLowerCase().replace(/^@/, '');
  if (!login) return Promise.resolve(null);
  if (twitchAvatarCache.has(login)) {
    return Promise.resolve(twitchAvatarCache.get(login) ?? null);
  }
  const existing = twitchAvatarInflight.get(login);
  if (existing) return existing;
  const req = fetch(`https://decapi.me/twitch/avatar/${encodeURIComponent(login)}`)
    .then((res) => (res.ok ? res.text() : ''))
    .then((text) => {
      const url = text.trim();
      const valid = url.startsWith('http://') || url.startsWith('https://') ? url : null;
      setBoundedCache(twitchAvatarCache, login, valid);
      return valid;
    })
    .catch(() => {
      setBoundedCache(twitchAvatarCache, login, null);
      return null;
    })
    .finally(() => {
      twitchAvatarInflight.delete(login);
    });
  twitchAvatarInflight.set(login, req);
  return req;
}

const AvatarImg: React.FC<{
  src?: string;
  username: string;
  fallbackColor: string;
  platform?: Platform;
}> = React.memo(({ src, username, fallbackColor, platform }) => {
  const [failed, setFailed] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(src);

  useEffect(() => {
    setFailed(false);
    setResolvedSrc(src);
    if (!src && platform === 'twitch' && username) {
      let active = true;
      fetchTwitchAvatar(username).then((url) => {
        if (active && url) setResolvedSrc(url);
      });
      return () => {
        active = false;
      };
    }
  }, [src, platform, username]);

  if (!resolvedSrc || failed) {
    return (
      <div className="chat-avatar chat-avatar-fallback" style={{ background: fallbackColor }}>
        {username.slice(0, 1).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={username}
      className="chat-avatar"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
});

const PlatformLogoImg: React.FC<{
  src: string;
  label: string;
  short: string;
  color: string;
  className: string;
}> = React.memo(({ label, short, className }) => {
  const key = label.toLowerCase();

  if (key === 'twitch') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`platform-squircle-svg ${className}`}
        aria-label={label}
      >
        <rect width="24" height="24" rx="6.5" fill="#A94BFF" />
        {/* Large crisp 3D black shadow + border */}
        <path
          d="M7.0 3.4L4.2 6.2v11.0h3.6v3.4l3.4-3.4h2.8l5.8-5.8V3.4H7.0z"
          fill="#000000"
        />
        {/* Crisp white speech bubble */}
        <path
          d="M7.8 4.8h10.5v7.0l-2.6 2.6h-3.1l-1.9 1.9v-1.9H7.8V4.8z"
          fill="#FFFFFF"
        />
        {/* Bold eyes */}
        <rect x="11.2" y="7.1" width="1.7" height="4.4" fill="#000000" />
        <rect x="14.9" y="7.1" width="1.7" height="4.4" fill="#000000" />
      </svg>
    );
  }

  if (key === 'youtube') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`platform-squircle-svg ${className}`}
        aria-label={label}
      >
        <rect width="24" height="24" rx="6.5" fill="#FF0000" />
        <path
          d="M19.8 8.7c-.2-.7-.8-1.3-1.5-1.5C17 6.8 12 6.8 12 6.8s-5 0-6.3.4c-.7.2-1.3.8-1.5 1.5C3.8 10 3.8 12 3.8 12s0 2 .4 3.3c.2.7.8 1.3 1.5 1.5 1.3.4 6.3.4 6.3.4s5 0 6.3-.4c.7-.2 1.3-.8 1.5-1.5.4-1.3.4-3.3.4-3.3s0-2-.4-3.3z"
          fill="#FFFFFF"
        />
        <path d="M10.4 9.6l4.2 2.4-4.2 2.4V9.6z" fill="#FF0000" />
      </svg>
    );
  }

  if (key === 'kick') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`platform-squircle-svg ${className}`}
        aria-label={label}
      >
        <rect width="24" height="24" rx="6.5" fill="#53FC18" />
        <path
          d="M6.5 5.8h4.2v3.8h1.5V7.7h1.5V5.8h3.8v4.2h-1.8v1.5h-1.5v1h1.5V14h1.8v4.2h-3.8v-1.9h-1.5v-1.9h-1.5v3.8H6.5V5.8z"
          fill="#000000"
        />
      </svg>
    );
  }

  if (key === 'tiktok') {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`platform-squircle-svg ${className}`}
        aria-label={label}
      >
        <rect width="24" height="24" rx="6.5" fill="#111114" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        <path
          d="M15.8 7.5c-.9-.6-1.5-1.5-1.7-2.6h-1.9v9.4c0 1.2-1 2.2-2.2 2.2s-2.2-1-2.2-2.2 1-2.2 2.2-2.2c.2 0 .5 0 .7.1V10c-.2 0-.5-.1-.7-.1-2.4 0-4.3 1.9-4.3 4.3s1.9 4.3 4.3 4.3 4.3-1.9 4.3-4.3V9.3c.8.6 1.8 1 2.9 1V8.3c-.5 0-1-.3-1.4-.8z"
          fill="#25F4EE"
          transform="translate(-0.7,-0.5)"
        />
        <path
          d="M15.8 7.5c-.9-.6-1.5-1.5-1.7-2.6h-1.9v9.4c0 1.2-1 2.2-2.2 2.2s-2.2-1-2.2-2.2 1-2.2 2.2-2.2c.2 0 .5 0 .7.1V10c-.2 0-.5-.1-.7-.1-2.4 0-4.3 1.9-4.3 4.3s1.9 4.3 4.3 4.3 4.3-1.9 4.3-4.3V9.3c.8.6 1.8 1 2.9 1V8.3c-.5 0-1-.3-1.4-.8z"
          fill="#FE2C55"
          transform="translate(0.7,0.5)"
        />
        <path
          d="M15.8 7.5c-.9-.6-1.5-1.5-1.7-2.6h-1.9v9.4c0 1.2-1 2.2-2.2 2.2s-2.2-1-2.2-2.2 1-2.2 2.2-2.2c.2 0 .5 0 .7.1V10c-.2 0-.5-.1-.7-.1-2.4 0-4.3 1.9-4.3 4.3s1.9 4.3 4.3 4.3 4.3-1.9 4.3-4.3V9.3c.8.6 1.8 1 2.9 1V8.3c-.5 0-1-.3-1.4-.8z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  return (
    <span className="platform-tag">
      {short}
    </span>
  );
});

const BadgeImg: React.FC<{ badge: string }> = React.memo(({ badge }) => {
  const [failed, setFailed] = useState(false);
  const svgPath = BADGE_SVG_MAP[badge.toUpperCase()];

  useEffect(() => {
    setFailed(false);
  }, [badge]);

  if (!svgPath || failed) {
    return <span className="role-badge">{badge}</span>;
  }

  return (
    <img
      src={svgPath}
      alt={badge}
      title={badge}
      className="role-badge-svg"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
});

const TikTokEmoteImg: React.FC<{ emoteKey: string; raw: string }> = React.memo(
  ({ emoteKey, raw }) => {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
      setFailed(false);
    }, [emoteKey]);

    if (failed) {
      return <>{raw}</>;
    }

    return (
      <img
        src={`./images/tiktok-emojis/${emoteKey}.png`}
        alt={raw}
        className="chat-emote"
        decoding="async"
        onError={() => setFailed(true)}
      />
    );
  }
);

function renderMessageText(
  text: string,
  platform: Platform,
  itemEmotes?: Record<string, string>,
  youtubeEmotes: YouTubeEmote[] = []
): React.ReactNode {
  if (!text) return text;

  if (platform === 'youtube' && youtubeEmotes.length > 0) {
    return splitByEmotes(text, youtubeEmotes).map((part, idx) =>
      typeof part === 'string' ? (
        <React.Fragment key={idx}>{part}</React.Fragment>
      ) : (
        <img
          key={idx}
          src={part.url}
          alt={part.code}
          title={part.code}
          className="chat-emote"
          decoding="async"
          referrerPolicy="no-referrer"
        />
      )
    );
  }

  if (platform === 'tiktok' && text.includes('[')) {
    const parts = text.split(/(\[[a-zA-Z0-9_]+\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[([a-zA-Z0-9_]+)\]$/);
      if (match) {
        const key = match[1].toLowerCase();
        if (TIKTOK_EMOJIS.has(key)) {
          return <TikTokEmoteImg key={`${key}-${idx}`} emoteKey={key} raw={part} />;
        }
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  }

  if (platform === 'twitch' || platform === 'kick') {
    const tokens = text.split(/(\s+)/);
    let hasEmote = false;
    const nodes = tokens.map((tok, idx) => {
      if (!tok || /^\s+$/.test(tok)) return <React.Fragment key={idx}>{tok}</React.Fragment>;
      const url = getEmoteUrl(tok, itemEmotes);
      if (url) {
        hasEmote = true;
        return (
          <img
            key={`${tok}-${idx}`}
            src={url}
            alt={tok}
            title={tok}
            className="chat-emote"
            decoding="async"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        );
      }
      return <React.Fragment key={idx}>{tok}</React.Fragment>;
    });
    return hasEmote ? nodes : text;
  }

  return text;
}

function extractEmbedImageUrl(
  text: string,
  allowed: boolean,
  filterEnabled: boolean,
  filterDomains: string
): string | null {
  if (!allowed || !text) return null;
  const match = text.match(/https?:\/\/[^\s]+\.(?:png|jpe?g|gif|webp)(?:\?[^\s]*)?/i);
  if (!match) return null;
  const urlStr = match[0];
  if (!filterEnabled) return urlStr;
  const domains = filterDomains
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  if (domains.length === 0) return urlStr;
  try {
    const host = new URL(urlStr).hostname.toLowerCase();
    return domains.some((d) => host === d || host.endsWith(`.${d}`)) ? urlStr : null;
  } catch {
    return null;
  }
}

const StatsBar: React.FC<{
  visiblePlatforms: Platform[];
  combineViewers: boolean;
  stats: PlatformStats;
  showStatsFor: Record<Platform, boolean>;
}> = React.memo(({ visiblePlatforms, combineViewers, stats, showStatsFor }) => {
  const statPlatforms = visiblePlatforms.filter((p) => showStatsFor[p]);
  if (statPlatforms.length === 0) return null;
  const totalViewers = statPlatforms.reduce((sum, p) => sum + safeCount(stats?.[p]), 0);

  return (
    <div className="stats-bar">
      {combineViewers ? (
        <>
          {statPlatforms.map((p) => (
            <div key={p} className="stat-pill stat-pill-compact">
              <span className={`stat-icon-badge is-${p}`}>
                <PlatformLogoImg
                  src={PLATFORM_META[p].logo}
                  label={PLATFORM_META[p].label}
                  short={PLATFORM_META[p].short}
                  color={PLATFORM_META[p].color}
                  className={`stat-logo stat-logo-${p}`}
                />
              </span>
            </div>
          ))}
          <div className="stat-pill stat-pill-combined">
            <User size={12} fill="currentColor" />
            <strong>{totalViewers.toLocaleString()}</strong>
          </div>
        </>
      ) : (
        <>
          {statPlatforms.map((p) => (
            <div key={p} className="stat-pill">
              <span className={`stat-icon-badge is-${p}`}>
                <PlatformLogoImg
                  src={PLATFORM_META[p].logo}
                  label={PLATFORM_META[p].label}
                  short={PLATFORM_META[p].short}
                  color={PLATFORM_META[p].color}
                  className={`stat-logo stat-logo-${p}`}
                />
              </span>
              <strong>{safeCount(stats?.[p]).toLocaleString()}</strong>
              {p === 'youtube' && (
                <>
                  <ThumbsUp size={11} fill="currentColor" style={{ marginLeft: 3, opacity: 0.85 }} />
                  <strong>{safeCount(stats?.youtubeLikes).toLocaleString()}</strong>
                </>
              )}
              {p === 'tiktok' && (
                <>
                  <Heart size={11} fill="currentColor" style={{ marginLeft: 3, opacity: 0.85 }} />
                  <strong>{safeCount(stats?.tiktokLikes).toLocaleString()}</strong>
                </>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
});

interface EventStyleMeta {
  tag: string;
  color: string;
  badge?: string;
  icon: 'raid' | 'gift' | 'money' | 'sub' | 'follow' | 'spark';
}

function classifyEvent(eventTitle?: string, text?: string, fallbackColor = '#eab308'): EventStyleMeta {
  const title = (eventTitle || '').trim();
  const body = (text || '').trim();
  const combined = `${title} ${body}`.toLowerCase();

  if (combined.includes('raid')) {
    const m = title.match(/(\d+\s*viewers?)/i);
    return { tag: 'RAID', color: '#22c55e', badge: m?.[1], icon: 'raid' };
  }
  if (combined.includes('superchat') || combined.includes('super chat') || combined.includes('super sticker')) {
    const m = title.match(/([$€£₽]\s*[\d.,]+|\d+[\d.,]*\s*(?:usd|eur|rub|₽|\$))/i);
    return {
      tag: combined.includes('sticker') ? 'SUPER STICKER' : 'SUPERCHAT',
      color: '#f97316',
      badge: m?.[1],
      icon: 'money',
    };
  }
  if (
    combined.includes('donat') ||
    combined.includes('tip') ||
    combined.includes('pledg') ||
    combined.includes('cheer') ||
    combined.includes('bits') ||
    combined.includes('jewel')
  ) {
    const m = title.match(/([$€£₽]\s*[\d.,]+|\d+\s*(?:bits|jewels?)|\d+[\d.,]*\s*(?:usd|eur|rub|₽|\$))/i);
    return {
      tag: combined.includes('bits') || combined.includes('cheer') ? 'CHEER' : 'DONATION',
      color: '#f97316',
      badge: m?.[1],
      icon: 'money',
    };
  }
  if (combined.includes('gifted') && (combined.includes('sub') || combined.includes('membership'))) {
    const m = title.match(/(\d+\s*(?:subs?|memberships?))/i);
    return { tag: 'GIFT SUBS', color: '#a855f7', badge: m?.[1], icon: 'gift' };
  }
  if (combined.includes('gift') || combined.includes('kicks')) {
    const m =
      body.match(/(\d+x\s+[^\uD800-\uDFFF\n]+)/i) ||
      title.match(/(\d+\s*kicks?)/i);
    return { tag: 'GIFT', color: '#f43f5e', badge: m?.[1]?.trim(), icon: 'gift' };
  }
  if (combined.includes('follow')) {
    return { tag: 'NEW FOLLOWER', color: '#ec4899', icon: 'follow' };
  }
  if (combined.includes('resub') || combined.includes('sub') || combined.includes('member') || combined.includes('sponsor')) {
    const m = title.match(/(\d+\s*mo(?:nths?)?)/i) || body.match(/(\d+\s*mo(?:nths?)?)/i);
    return {
      tag: combined.includes('resub') ? 'RESUB' : 'SUBSCRIPTION',
      color: '#a855f7',
      badge: m?.[1],
      icon: 'sub',
    };
  }
  if (combined.includes('like')) {
    const m = title.match(/(\d+x)/i);
    return { tag: 'LIKE', color: '#f43f5e', badge: m?.[1], icon: 'follow' };
  }
  return { tag: 'EVENT', color: fallbackColor, icon: 'spark' };
}

function EventKindIcon({ kind }: { kind: EventStyleMeta['icon'] }) {
  switch (kind) {
    case 'raid':
      return <Users size={12} />;
    case 'gift':
      return <Gift size={12} />;
    case 'money':
      return <DollarSign size={12} />;
    case 'sub':
      return <Star size={12} />;
    case 'follow':
      return <Heart size={12} />;
    default:
      return <Sparkles size={12} />;
  }
}

/** Whole-name match that also works for names with non-Latin letters. */
function buildMentionPattern(names: string[]): RegExp | null {
  const unique = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
  if (unique.length === 0) return null;
  const escaped = unique.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return new RegExp(`(?:^|[^\\p{L}\\p{N}_])(?:${escaped})(?![\\p{L}\\p{N}_])`, 'iu');
}

const ChatItemRow: React.FC<{
  item: ChatItem;
  isGrouped: boolean;
  animation: ChatSettings['animation'];
  enablePowerUp: boolean;
  showAvatars: boolean;
  showTimestamps: boolean;
  ampm: boolean;
  showPlatformIcons: boolean;
  showBadges: boolean;
  showTwitchPronouns: boolean;
  showTwitchSevenTVPaint: boolean;
  showYouTubeSuperStickerGif: boolean;
  embedImagesAllowed: boolean;
  imageEmbeddingFilter: boolean;
  imageEmbeddingFilterDomains: string;
  tiktokFanClubTag: string;
  chatModeration: boolean;
  mentionPattern: RegExp | null;
  youtubeEmotes: YouTubeEmote[];
  lang: string;
  onDeleteItem?: (id: string) => void;
  onOpenMenu?: (item: ChatItem) => void;
}> = React.memo(
  ({
    item,
    isGrouped,
    animation,
    enablePowerUp,
    showAvatars,
    showTimestamps,
    ampm,
    showPlatformIcons,
    showBadges,
    showTwitchPronouns,
    showTwitchSevenTVPaint,
    showYouTubeSuperStickerGif,
    embedImagesAllowed,
    imageEmbeddingFilter,
    imageEmbeddingFilterDomains,
    tiktokFanClubTag,
    chatModeration,
    mentionPattern,
    youtubeEmotes,
    lang,
    onDeleteItem,
    onOpenMenu,
  }) => {
    const meta = PLATFORM_META[item.platform];
    const isHighlighted =
      item.kind === 'message' && mentionPattern !== null && mentionPattern.test(item.text);
    const [paintCss, setPaintCss] = useState<string | null>(null);

    useEffect(() => {
      if (!showTwitchSevenTVPaint || item.platform !== 'twitch' || !item.userId) {
        setPaintCss(null);
        return;
      }
      let active = true;
      fetchSevenTvPaint(item.userId).then((css) => {
        if (active) setPaintCss(css);
      });
      return () => {
        active = false;
      };
    }, [showTwitchSevenTVPaint, item.platform, item.userId]);

    const embedImg =
      item.kind === 'message'
        ? item.imageUrl ||
          extractEmbedImageUrl(
            item.text,
            embedImagesAllowed,
            imageEmbeddingFilter,
            imageEmbeddingFilterDomains
          )
        : null;
    const fanTag =
      item.platform === 'tiktok' &&
      item.fanClubTag &&
      (!tiktokFanClubTag.trim() ||
        item.fanClubTag.toLowerCase() === tiktokFanClubTag.trim().toLowerCase())
        ? item.fanClubTag
        : null;

    const eventMeta =
      item.kind === 'event' ? classifyEvent(item.eventTitle, item.text, meta.color) : null;

    return (
      <div
        className={`chat-card platform-${item.platform} ${item.kind === 'event' ? 'is-event' : ''} ${
          isGrouped ? 'is-grouped' : ''
        } ${isHighlighted ? 'is-highlighted' : ''} ${
          enablePowerUp && item.platform === 'twitch' && item.kind === 'event'
            ? 'powerup-effect'
            : ''
        } anim-${animation}`}
        style={
          {
            '--accent': meta.color,
            ...(eventMeta ? { '--event-color': eventMeta.color } : {}),
          } as React.CSSProperties
        }
      >
        {item.kind === 'event' && eventMeta ? (
          <div className="event-banner">
            <div className="event-banner-top">
              <span className="event-kind-label">
                <EventKindIcon kind={eventMeta.icon} />
                {eventMeta.tag}
              </span>
              {eventMeta.badge && <span className="event-pill-badge">{eventMeta.badge}</span>}
            </div>
            <div className="event-row">
              {showAvatars && (
                <div className="event-avatar-col">
                  <AvatarImg
                    platform={item.platform}
                    src={item.avatar}
                    username={item.username}
                    fallbackColor={item.color || eventMeta.color}
                  />
                </div>
              )}
              <div className="event-card-body">
                <div className="event-header-line">
                  {showPlatformIcons && (
                    <PlatformLogoImg
                      src={meta.logo}
                      label={meta.label}
                      short={meta.short}
                      color={meta.color}
                      className={`chat-platform-logo chat-platform-logo-${item.platform}`}
                    />
                  )}
                  <strong className="event-user" style={{ color: eventMeta.color }}>
                    {item.username}
                  </strong>
                  {item.eventTitle && <span className="event-title-text">{item.eventTitle}</span>}
                </div>
                {item.text && <div className="event-message-text">{item.text}</div>}
                {showYouTubeSuperStickerGif && item.stickerUrl && (
                  <img
                    src={item.stickerUrl}
                    alt={item.eventTitle || 'Super Sticker'}
                    className="chat-sticker-img"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="chat-row">
            {showAvatars && (
              <div className="chat-avatar-col">
                {!isGrouped && (
                  <AvatarImg
                    platform={item.platform}
                    src={item.avatar}
                    username={item.username}
                    fallbackColor={item.color || meta.color}
                  />
                )}
              </div>
            )}

            <div className="chat-content">
              {!isGrouped && (
                <div className="chat-header-line">
                  {showTimestamps && (
                    <span className="chat-time">{formatTime(item.timestamp, ampm)}</span>
                  )}

                  {showPlatformIcons && (
                    <PlatformLogoImg
                      src={meta.logo}
                      label={meta.label}
                      short={meta.short}
                      color={meta.color}
                      className={`chat-platform-logo chat-platform-logo-${item.platform}`}
                    />
                  )}

                  {showBadges &&
                    item.badges?.map((b, bIdx) => (
                      <BadgeImg key={`${b}-${bIdx}`} badge={b} />
                    ))}

                  {fanTag && <span className="fan-club-tag">{fanTag}</span>}

                  {item.isFirstMessage && (
                    <span className="first-msg-badge" title={'First message'}>
                      1st
                    </span>
                  )}

                  <span
                    className={`chat-user ${paintCss ? 'chat-user-painted' : ''}`}
                    style={
                      paintCss
                        ? { backgroundImage: paintCss }
                        : { color: item.color || meta.color }
                    }
                  >
                    {item.username}
                  </span>

                  {showTwitchPronouns && item.pronouns && (
                    <span className="pronouns-tag">{item.pronouns}</span>
                  )}
                </div>
              )}

              <div className="chat-text">{renderMessageText(item.text, item.platform, item.emotes, youtubeEmotes)}</div>
              {embedImg && (
                <img
                  src={embedImg}
                  alt=""
                  className="chat-embed-img"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                />
              )}
            </div>

            {onOpenMenu && (
              <button
                type="button"
                className="mod-btn card-menu-btn"
                title="Message actions"
                onClick={() => onOpenMenu(item)}
              >
                <MoreHorizontal size={13} />
              </button>
            )}
            {chatModeration && onDeleteItem && (
              <button
                type="button"
                className="mod-btn"
                title={'Delete message'}
                onClick={() => onDeleteItem(item.id)}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
);

type SendTarget = Platform | 'all';

const ChatInputBar: React.FC<{
  replyDraft: string;
  onConsumeReply: () => void;
  onSendMessage?: (text: string, target?: SendTarget) => Promise<boolean>;
}> = React.memo(({ replyDraft, onConsumeReply, onSendMessage }) => {
  const [draft, setDraft] = useState('');
  const [target, setTarget] = useState<SendTarget>('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!replyDraft) return;
    setDraft((prev) => (prev.startsWith(replyDraft) ? prev : `${replyDraft}${prev}`));
    onConsumeReply();
    inputRef.current?.focus();
  }, [replyDraft, onConsumeReply]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending || !onSendMessage) return;
    setSending(true);
    setSendFailed(false);
    const submitted = draft;
    const ok = await onSendMessage(trimmed, target).catch(() => false);
    setSending(false);
    if (ok) {
      // Keep anything typed while the request was in flight
      setDraft((prev) => (prev === submitted ? '' : prev));
    } else {
      setSendFailed(true);
    }
  };

  const targetOptions: { id: SendTarget; label: string; color: string }[] = [
    { id: 'all', label: 'All Chats', color: '#e2b949' },
    { id: 'twitch', label: 'Twitch', color: '#9146ff' },
    { id: 'youtube', label: 'YouTube', color: '#ff0033' },
    { id: 'kick', label: 'Kick', color: '#53fc18' },
    { id: 'tiktok', label: 'TikTok', color: '#ff2c55' },
  ];

  const currentTarget = targetOptions.find((t) => t.id === target) ?? targetOptions[0];

  return (
    <form className="chat-input-bar" onSubmit={handleSubmit}>
      {sendFailed && (
        <div className="chat-send-error" role="alert">
          Not sent. Check that Streamer.bot is connected and its actions are imported.
        </div>
      )}
      <div className="target-picker-wrap">
        <button
          type="button"
          className="target-picker-btn"
          title={`Send to: ${currentTarget.label}`}
          onClick={() => setPickerOpen((v) => !v)}
          style={{ borderColor: currentTarget.color }}
        >
          {target === 'all' ? (
            <Megaphone size={14} style={{ color: currentTarget.color }} />
          ) : (
            <span className={`stat-icon-badge is-${target}`}>
              <PlatformLogoImg
                src={PLATFORM_META[target].logo}
                label={PLATFORM_META[target].label}
                short={PLATFORM_META[target].short}
                color={PLATFORM_META[target].color}
                className="target-picker-logo"
              />
            </span>
          )}
        </button>

        {pickerOpen && (
          <div className="target-picker-menu">
            <div className="target-picker-title">Send to chat</div>
            {targetOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`target-picker-item ${target === opt.id ? 'is-active' : ''}`}
                onClick={() => {
                  setTarget(opt.id);
                  setPickerOpen(false);
                }}
              >
                {opt.id === 'all' ? (
                  <Megaphone size={14} style={{ color: opt.color }} />
                ) : (
                  <span className={`stat-icon-badge is-${opt.id}`}>
                    <PlatformLogoImg
                      src={PLATFORM_META[opt.id].logo}
                      label={PLATFORM_META[opt.id].label}
                      short={PLATFORM_META[opt.id].short}
                      color={PLATFORM_META[opt.id].color}
                      className="target-picker-logo"
                    />
                  </span>
                )}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="text"
        className="chat-input-field"
        placeholder={`Message to ${currentTarget.label}...`}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setSendFailed(false);
        }}
      />
      <button type="submit" className="chat-send-btn" title={'Send'} disabled={sending}>
        <Send size={14} />
      </button>
    </form>
  );
});

export const ChatWidget: React.FC<Props> = React.memo(
  ({
    settings,
    items,
    stats,
    hypeTrain,
    twitchPoll,
    sbConnected,
    tikfinityConnected,
    isPreview,
    isOverlay,
    onDeleteItem,
    ownNames,
    onSendMessage,
  }) => {
    const feedRef = useRef<HTMLDivElement>(null);
    const isAtBottomRef = useRef(true);
    const [hasNewMessages, setHasNewMessages] = useState(false);
    const [pinnedItem, setPinnedItem] = useState<ChatItem | null>(null);
    const [menuItem, setMenuItem] = useState<ChatItem | null>(null);
    const [replyDraft, setReplyDraft] = useState('');
    const [dismissedPollId, setDismissedPollId] = useState<string | null>(null);

    useEffect(() => {
      loadGlobalEmotes();
    }, []);

    const youtubeEmotes = useMemo(
      () => parseYouTubeEmotes(settings.youtubeEmotes),
      [settings.youtubeEmotes]
    );
    const mentionPattern = useMemo(
      () =>
        settings.highlightMessages
          ? buildMentionPattern([settings.streamerName, ...Object.values(ownNames ?? {}).flat()])
          : null,
      [settings.highlightMessages, settings.streamerName, ownNames]
    );

    const handleConsumeReply = useCallback(() => {
      setReplyDraft('');
    }, []);

    const handleSpeakSingle = useCallback(
      (item: ChatItem) => {
        const line = `${item.username}: ${item.text || item.eventTitle || ''}`.trim();
        if (!line) return;
        if (settings.showSpeakerbot) {
          speakWithSpeakerbot(
            { ...settings, speakerChatRead: true, speakerEventRead: true },
            item
          );
          return;
        }
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(line);
            window.speechSynthesis.speak(utter);
          } catch {
            // ignore TTS errors
          }
        }
      },
      [settings]
    );

    const handleFeedScroll = useCallback(() => {
      const el = feedRef.current;
      if (!el) return;
      const atBottom =
        settings.newMessagesFrom === 'ttb'
          ? el.scrollTop <= 150
          : el.scrollHeight - el.scrollTop - el.clientHeight <= 150;
      isAtBottomRef.current = atBottom;
      if (atBottom) setHasNewMessages(false);
    }, [settings.newMessagesFrom]);

    const scrollToLatest = useCallback(() => {
      const el = feedRef.current;
      if (!el) return;
      isAtBottomRef.current = true;
      setHasNewMessages(false);
      el.scrollTop = settings.newMessagesFrom === 'ttb' ? 0 : el.scrollHeight;
    }, [settings.newMessagesFrom]);

    const lastItemId = items.length > 0 ? items[items.length - 1].id : '';
    const firstItemId = items.length > 0 ? items[0].id : '';

    useEffect(() => {
      const el = feedRef.current;
      if (!el || settings.layout === 'horizontal') return;
      if (!isAtBottomRef.current) {
        if (items.length > 0) setHasNewMessages(true);
        return;
      }
      const syncScroll = () => {
        if (!isAtBottomRef.current) return;
        if (settings.newMessagesFrom === 'ttb') {
          el.scrollTop = 0;
        } else {
          el.scrollTop = el.scrollHeight;
        }
      };
      const raf = requestAnimationFrame(syncScroll);
      const timer = setTimeout(syncScroll, 60);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      };
    }, [items.length, lastItemId, firstItemId, settings.layout, settings.newMessagesFrom]);

    const visiblePlatforms = useMemo<Platform[]>(
      () =>
        (['twitch', 'youtube', 'kick', 'tiktok'] as Platform[]).filter((p) => {
          if (p === 'twitch') return settings.showTwitch;
          if (p === 'tiktok') return settings.showTikTok;
          if (p === 'youtube') return settings.showYouTube;
          return settings.showKick;
        }),
      [settings.showTwitch, settings.showTikTok, settings.showYouTube, settings.showKick]
    );

    const showStatsFor = useMemo(
      () => ({
        twitch: settings.showTwitchViewers,
        youtube: settings.showYouTubeStatistics,
        kick: settings.showKickViewers,
        tiktok: settings.showTikTokStatistics,
      }),
      [
        settings.showTwitchViewers,
        settings.showYouTubeStatistics,
        settings.showKickViewers,
        settings.showTikTokStatistics,
      ]
    );

    const rootStyle = useMemo(
      () =>
        ({
          fontSize: `${settings.fontSize}rem`,
          fontFamily: settings.fontFamily || 'DM Sans, sans-serif',
          '--chat-bg-opacity': settings.chatBackgroundOpacity,
          '--chat-bg-rgba': hexToRgba(settings.chatBackground, settings.chatBackgroundOpacity),
        }) as React.CSSProperties,
      [settings.fontSize, settings.fontFamily, settings.chatBackground, settings.chatBackgroundOpacity]
    );

    return (
      <div
        className={`widget-root skin-${settings.skin} layout-${settings.layout} align-${settings.textAlignment} dir-${settings.newMessagesFrom} ${
          settings.textOutline ? 'has-outline' : ''
        } ${isPreview ? 'is-preview' : ''} ${isOverlay ? 'is-overlay' : ''}`}
        style={rootStyle}
      >
        {!isOverlay && typeof sbConnected === 'boolean' && (
          <div className="conn-status-pill" aria-label="Connection status">
            <span
              className={`conn-status-item ${sbConnected ? 'is-ok' : 'is-off'}`}
              title={`Streamer.bot: ${sbConnected ? 'Connected' : 'Disconnected'}`}
            >
              <span className="conn-dot" />
              SB
            </span>
            {settings.showTikTok && settings.tikfinityDirect && typeof tikfinityConnected === 'boolean' && (
              <span
                className={`conn-status-item ${tikfinityConnected ? 'is-ok' : 'is-off'}`}
                title={`TikFinity: ${tikfinityConnected ? 'Connected' : 'Disconnected'}`}
              >
                <span className="conn-dot" />
                TF
              </span>
            )}
          </div>
        )}

        {settings.showStatsBar && (
          <StatsBar
            visiblePlatforms={visiblePlatforms}
            combineViewers={settings.combineViewers}
            stats={stats}
            showStatsFor={showStatsFor}
          />
        )}

        {settings.showTwitch && settings.showTwitchHypeTrainBar && hypeTrain?.active && (
          <div className="twitch-progress-stack">
            <div className="twitch-progress-bar is-hype">
              <div className="twitch-progress-meta">
                <span>Hype Train Lvl {hypeTrain.level}</span>
                <span>{Math.min(100, Math.round((hypeTrain.progress / hypeTrain.goal) * 100))}%</span>
              </div>
              <div className="twitch-progress-track">
                <div
                  className="twitch-progress-fill"
                  style={{
                    width: `${Math.min(100, Math.max(4, Math.round((hypeTrain.progress / hypeTrain.goal) * 100)))}%`,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {settings.showTwitch && twitchPoll && dismissedPollId !== twitchPoll.id && (
          <div className="poll-card">
            <div className="poll-card-header">
              <span className="poll-card-badge">
                <PlatformLogoImg
                  src={PLATFORM_META.twitch.logo}
                  label={PLATFORM_META.twitch.label}
                  short={PLATFORM_META.twitch.short}
                  color={PLATFORM_META.twitch.color}
                  className="poll-logo"
                />
                {twitchPoll.active ? 'Poll' : 'Poll Ended'}
              </span>
              {!isOverlay && (
                <button
                  type="button"
                  className="pinned-banner-close"
                  title="Dismiss poll"
                  onClick={() => setDismissedPollId(twitchPoll.id)}
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <div className="poll-card-title">{twitchPoll.title}</div>
            <div className="poll-choices">
              {twitchPoll.choices.map((c) => {
                const pct =
                  twitchPoll.totalVotes > 0
                    ? Math.round((c.votes / twitchPoll.totalVotes) * 100)
                    : 0;
                return (
                  <div key={c.id} className="poll-choice">
                    <div className="poll-choice-meta">
                      <span className="poll-choice-pct">{pct}%</span>
                      <span className="poll-choice-title">{c.title}</span>
                      <span className="poll-choice-votes">{c.votes}</span>
                    </div>
                    <div className="poll-choice-track">
                      <div className="poll-choice-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="poll-card-footer">{twitchPoll.totalVotes} votes</div>
          </div>
        )}

        {!isOverlay && pinnedItem && (
          <div className="pinned-banner">
            <div className="pinned-banner-content">
              <span className="pinned-banner-label">
                <Pin size={12} /> Pinned
              </span>
              <span className="pinned-banner-text">
                <strong>{pinnedItem.username}:</strong> {pinnedItem.text || pinnedItem.eventTitle}
              </span>
            </div>
            <button
              type="button"
              className="pinned-banner-close"
              title="Unpin message"
              onClick={() => setPinnedItem(null)}
            >
              <X size={13} />
            </button>
          </div>
        )}

        <div
          ref={feedRef}
          onScroll={handleFeedScroll}
          className={`chat-feed layout-${settings.layout} ${settings.scrollbar ? 'has-scrollbar' : ''}`}
        >
          {items.map((item, idx) => {
            const prev = idx > 0 ? items[idx - 1] : null;
            const isGrouped =
              settings.groupMessages &&
              item.kind === 'message' &&
              prev !== null &&
              prev.kind === 'message' &&
              prev.platform === item.platform &&
              prev.username.toLowerCase() === item.username.toLowerCase();
            const embedImagesAllowed =
              item.platform === 'twitch'
                ? settings.showTwitchEmbedImages
                : item.platform === 'youtube'
                ? settings.showYouTubeEmbedImages
                : item.platform === 'kick'
                ? settings.showKickEmbedImages
                : false;

            return (
              <ChatItemRow
                key={item.id}
                item={item}
                isGrouped={isGrouped}
                animation={settings.animation}
                enablePowerUp={settings.enableTwitchPowerUpEffects}
                showAvatars={settings.showAvatars}
                showTimestamps={settings.showTimestamps}
                ampm={settings.ampm}
                showPlatformIcons={settings.showPlatformIcons}
                showBadges={settings.showBadges}
                showTwitchPronouns={settings.showTwitchPronouns}
                showTwitchSevenTVPaint={settings.showTwitchSevenTVPaint}
                showYouTubeSuperStickerGif={settings.showYouTubeSuperStickerGif}
                embedImagesAllowed={embedImagesAllowed}
                imageEmbeddingFilter={settings.imageEmbeddingFilter}
                imageEmbeddingFilterDomains={settings.imageEmbeddingFilterDomains}
                tiktokFanClubTag={settings.tiktokFanClubTag}
                chatModeration={settings.chatModeration}
                mentionPattern={mentionPattern}
                youtubeEmotes={youtubeEmotes}
                lang={settings.lang}
                onDeleteItem={onDeleteItem}
                onOpenMenu={!isOverlay ? setMenuItem : undefined}
              />
            );
          })}
        </div>

        {!isOverlay && hasNewMessages && settings.layout !== 'horizontal' && (
          <button
            type="button"
            className="scroll-bottom-btn"
            onClick={scrollToLatest}
          >
            {settings.newMessagesFrom === 'ttb'
              ? '↑ New messages'
              : '↓ New messages'}
          </button>
        )}

        {!isOverlay && menuItem && (
          <div className="msg-menu-backdrop" onClick={() => setMenuItem(null)}>
            <div className="msg-menu-card" onClick={(e) => e.stopPropagation()}>
              <div className="msg-menu-header">
                <div className="msg-menu-user">
                  <AvatarImg
                    platform={menuItem.platform}
                    src={menuItem.avatar}
                    username={menuItem.username}
                    fallbackColor={menuItem.color || PLATFORM_META[menuItem.platform].color}
                  />
                  <div>
                    <div
                      className="msg-menu-name"
                      style={{ color: menuItem.color || PLATFORM_META[menuItem.platform].color }}
                    >
                      {menuItem.username}
                    </div>
                    <div className="msg-menu-platform">
                      {PLATFORM_META[menuItem.platform].label}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="msg-menu-close"
                  onClick={() => setMenuItem(null)}
                >
                  <X size={15} />
                </button>
              </div>

              <div className="msg-menu-actions">
                {settings.chatField && (
                  <button
                    type="button"
                    className="msg-menu-btn"
                    onClick={() => {
                      setReplyDraft(`@${menuItem.username} `);
                      setMenuItem(null);
                    }}
                  >
                    <Reply size={14} /> Reply to @{menuItem.username}
                  </button>
                )}
                <button
                  type="button"
                  className="msg-menu-btn"
                  onClick={() => {
                    setPinnedItem((prev) => (prev?.id === menuItem.id ? null : menuItem));
                    setMenuItem(null);
                  }}
                >
                  <Pin size={14} />{' '}
                  {pinnedItem?.id === menuItem.id ? 'Unpin message' : 'Pin message'}
                </button>
                <button
                  type="button"
                  className="msg-menu-btn"
                  onClick={() => {
                    handleSpeakSingle(menuItem);
                    setMenuItem(null);
                  }}
                >
                  <Volume2 size={14} /> Speak message (TTS)
                </button>
                {onDeleteItem && (
                  <button
                    type="button"
                    className="msg-menu-btn is-danger"
                    onClick={() => {
                      if (pinnedItem?.id === menuItem.id) setPinnedItem(null);
                      onDeleteItem(menuItem.id);
                      setMenuItem(null);
                    }}
                  >
                    <Trash2 size={14} /> Hide / Delete message
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {settings.chatField && (
          <ChatInputBar
            replyDraft={replyDraft}
            onConsumeReply={handleConsumeReply}
            onSendMessage={onSendMessage}
          />
        )}

        {isPreview && settings.demoMode && (
          <div className="demo-badge">
            <span className="pulse-dot" /> {'Demo Mode: Active'}
          </div>
        )}
      </div>
    );
  }
);
