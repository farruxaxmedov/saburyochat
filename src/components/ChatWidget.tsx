import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User, ThumbsUp, Heart, Trash2, Send, Gift, Users, Star, Sparkles, DollarSign } from 'lucide-react';
import { ChatItem, ChatSettings, HypeTrainState, Platform, PlatformStats } from '../types';
import { TIKTOK_EMOJIS } from '../constants/tiktokEmojis';

interface Props {
  settings: ChatSettings;
  items: ChatItem[];
  stats: PlatformStats;
  hypeTrain?: HypeTrainState | null;
  sbConnected?: boolean;
  tikfinityConnected?: boolean;
  isPreview?: boolean;
  isOverlay?: boolean;
  onDeleteItem?: (id: string) => void;
  onSendMessage?: (text: string) => void;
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
}> = React.memo(({ src, label, short, color, className }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <span className="platform-tag" style={{ background: color }}>
        {short}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={label}
      className={className}
      decoding="async"
      onError={() => setFailed(true)}
    />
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

function renderMessageText(text: string, platform: Platform): React.ReactNode {
  if (platform !== 'tiktok' || !text.includes('[')) return text;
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

  return (
    <div className="stats-bar">
      {combineViewers ? (
        <>
          {statPlatforms.map((p) => (
            <div
              key={p}
              className="stat-pill stat-pill-compact"
              style={{
                background: PLATFORM_META[p].pillBg,
                color: PLATFORM_META[p].pillText,
              }}
            >
              <PlatformLogoImg
                src={PLATFORM_META[p].logo}
                label={PLATFORM_META[p].label}
                short={PLATFORM_META[p].short}
                color={PLATFORM_META[p].color}
                className={`stat-logo stat-logo-${p}`}
              />
            </div>
          ))}
          <div className="stat-pill stat-pill-combined">
            <User size={12} fill="currentColor" />
            <strong>{statPlatforms.reduce((sum, p) => sum + safeCount(stats?.[p]), 0)}</strong>
          </div>
        </>
      ) : (
        statPlatforms.map((p) => (
          <div
            key={p}
            className="stat-pill"
            style={{
              background: PLATFORM_META[p].pillBg,
              color: PLATFORM_META[p].pillText,
            }}
          >
            <PlatformLogoImg
              src={PLATFORM_META[p].logo}
              label={PLATFORM_META[p].label}
              short={PLATFORM_META[p].short}
              color={PLATFORM_META[p].color}
              className={`stat-logo stat-logo-${p}`}
            />
            <User size={12} fill="currentColor" />
            <strong>{safeCount(stats?.[p])}</strong>
            {p === 'youtube' && (
              <>
                <ThumbsUp size={12} fill="currentColor" style={{ marginLeft: 3 }} />
                <strong>{safeCount(stats?.youtubeLikes)}</strong>
              </>
            )}
            {p === 'tiktok' && (
              <>
                <Heart size={12} fill="currentColor" style={{ marginLeft: 3 }} />
                <strong>{safeCount(stats?.tiktokLikes)}</strong>
              </>
            )}
          </div>
        ))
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
  highlightMessages: boolean;
  lang: string;
  onDeleteItem?: (id: string) => void;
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
    highlightMessages,
    lang,
    onDeleteItem,
  }) => {
    const meta = PLATFORM_META[item.platform];
    const isHighlighted =
      highlightMessages && item.kind === 'message' && /\bsaburyo\b/i.test(item.text);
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

              <div className="chat-text">{renderMessageText(item.text, item.platform)}</div>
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

const ChatInputBar: React.FC<{ lang: string; onSendMessage?: (text: string) => void }> =
  React.memo(({ lang, onSendMessage }) => {
    const [draft, setDraft] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = draft.trim();
      if (!trimmed) return;
      onSendMessage?.(trimmed);
      setDraft('');
    };

    return (
      <form className="chat-input-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          className="chat-input-field"
          placeholder={'Send a message...'}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="chat-send-btn" title={'Send'}>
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
    sbConnected,
    tikfinityConnected,
    isPreview,
    isOverlay,
    onDeleteItem,
    onSendMessage,
  }) => {
    const feedRef = useRef<HTMLDivElement>(null);
    const isAtBottomRef = useRef(true);
    const [hasNewMessages, setHasNewMessages] = useState(false);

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
                highlightMessages={settings.highlightMessages}
                lang={settings.lang}
                onDeleteItem={onDeleteItem}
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

        {settings.chatField && <ChatInputBar lang={settings.lang} onSendMessage={onSendMessage} />}

        {isPreview && settings.demoMode && (
          <div className="demo-badge">
            <span className="pulse-dot" /> {'Demo Mode: Active'}
          </div>
        )}
      </div>
    );
  }
);
