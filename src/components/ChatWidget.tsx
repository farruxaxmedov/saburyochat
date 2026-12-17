import React, { useState } from 'react';
import { User, ThumbsUp, Heart, Trash2, Send } from 'lucide-react';
import { ChatItem, ChatSettings, Platform, PlatformStats } from '../types';

interface Props {
  settings: ChatSettings;
  items: ChatItem[];
  stats: PlatformStats;
  isPreview?: boolean;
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

const TIKTOK_EMOJIS = new Set([
  'congrat', 'heart', 'hi', 'jolliekissingface', 'jolliesatisfied',
  'jolliespeechless', 'jolliewow', 'laugh', 'laughcry', 'rockycool',
  'rockyloveit', 'rockyproud', 'rockyserious', 'rosieawkward', 'rosiecute',
  'rosiedislike', 'rosiekisskiss', 'sageclever', 'sagefulfilled', 'sagemoney',
  'sagethink', 'thanks', 'thumb', 'wow',
]);

function renderMessageText(text: string, platform: Platform): React.ReactNode {
  if (platform !== 'tiktok' || !text.includes('[')) return text;
  const parts = text.split(/(\[[a-zA-Z0-9_]+\])/g);
  return parts.map((part, idx) => {
    const match = part.match(/^\[([a-zA-Z0-9_]+)\]$/);
    if (match) {
      const key = match[1].toLowerCase();
      if (TIKTOK_EMOJIS.has(key)) {
        return (
          <img
            key={idx}
            src={`./images/tiktok-emojis/${key}.png`}
            alt={part}
            className="chat-emote"
          />
        );
      }
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const ChatWidget: React.FC<Props> = ({
  settings,
  items,
  stats,
  isPreview,
  onDeleteItem,
  onSendMessage,
}) => {
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage?.(trimmed);
    setDraft('');
  };
  const visiblePlatforms: Platform[] = (['twitch', 'youtube', 'kick', 'tiktok'] as Platform[]).filter((p) => {
    if (p === 'twitch') return settings.showTwitch;
    if (p === 'tiktok') return settings.showTikTok;
    if (p === 'youtube') return settings.showYouTube;
    return settings.showKick;
  });

  return (
    <div
      className={`widget-root skin-${settings.skin} layout-${settings.layout} align-${settings.textAlignment} dir-${settings.newMessagesFrom} ${
        settings.textOutline ? 'has-outline' : ''
      } ${isPreview ? 'is-preview' : ''}`}
      style={{
        fontSize: `${settings.fontSize}rem`,
        fontFamily: settings.fontFamily || 'DM Sans, sans-serif',
        backgroundColor: hexToRgba(settings.chatBackground, settings.chatBackgroundOpacity),
      }}
    >
      {settings.showStatsBar && visiblePlatforms.length > 0 && (
        <div className="stats-bar">
          {settings.combineViewers ? (
            <>
              {visiblePlatforms.map((p) => (
                <div
                  key={p}
                  className="stat-pill stat-pill-compact"
                  style={{
                    background: PLATFORM_META[p].pillBg,
                    color: PLATFORM_META[p].pillText,
                  }}
                >
                  <img
                    src={PLATFORM_META[p].logo}
                    alt={PLATFORM_META[p].label}
                    className={`stat-logo stat-logo-${p}`}
                  />
                </div>
              ))}
              <div className="stat-pill stat-pill-combined">
                <User size={12} fill="currentColor" />
                <strong>{visiblePlatforms.reduce((sum, p) => sum + (stats[p] || 0), 0)}</strong>
              </div>
            </>
          ) : (
            visiblePlatforms.map((p) => (
              <div
                key={p}
                className="stat-pill"
                style={{
                  background: PLATFORM_META[p].pillBg,
                  color: PLATFORM_META[p].pillText,
                }}
              >
                <img
                  src={PLATFORM_META[p].logo}
                  alt={PLATFORM_META[p].label}
                  className={`stat-logo stat-logo-${p}`}
                />
                <User size={12} fill="currentColor" />
                <strong>{stats[p]}</strong>
                {p === 'youtube' && (
                  <>
                    <ThumbsUp size={12} fill="currentColor" style={{ marginLeft: 3 }} />
                    <strong>{stats.youtubeLikes}</strong>
                  </>
                )}
                {p === 'tiktok' && (
                  <>
                    <Heart size={12} fill="currentColor" style={{ marginLeft: 3 }} />
                    <strong>{stats.tiktokLikes}</strong>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <div className={`chat-feed layout-${settings.layout}`}>
        {items.map((item, idx) => {
          const meta = PLATFORM_META[item.platform];
          const prev = idx > 0 ? items[idx - 1] : null;
          const isGrouped =
            settings.groupMessages &&
            item.kind === 'message' &&
            prev !== null &&
            prev.kind === 'message' &&
            prev.platform === item.platform &&
            prev.username.toLowerCase() === item.username.toLowerCase();

          return (
            <div
              key={item.id}
              className={`chat-card ${item.kind === 'event' ? 'is-event' : ''} ${
                isGrouped ? 'is-grouped' : ''
              } ${
                settings.enableTwitchPowerUpEffects &&
                item.platform === 'twitch' &&
                item.kind === 'event'
                  ? 'powerup-effect'
                  : ''
              } anim-${settings.animation}`}
              style={
                {
                  '--accent': meta.color,
                  ...(item.kind === 'event' ? { background: meta.pillBg } : {}),
                } as React.CSSProperties
              }
            >
              {item.kind === 'event' ? (
                <div className="event-card-body">
                  <div className="event-header-line">
                    {settings.showPlatformIcons && (
                      <img src={meta.logo} alt={meta.label} className="chat-platform-logo" />
                    )}
                    <strong className="event-user">{item.username}</strong>
                    {item.eventTitle && <span className="event-title-text">{item.eventTitle}</span>}
                  </div>
                  {item.text && <div className="event-message-text">{item.text}</div>}
                </div>
              ) : (
                <div className="chat-row">
                {settings.showAvatars && (
                  <div className="chat-avatar-col">
                    {!isGrouped &&
                      (item.avatar ? (
                        <img src={item.avatar} alt={item.username} className="chat-avatar" />
                      ) : (
                        <div
                          className="chat-avatar chat-avatar-fallback"
                          style={{ background: item.color || meta.color }}
                        >
                          {item.username.slice(0, 1).toUpperCase()}
                        </div>
                      ))}
                  </div>
                )}

                <div className="chat-content">
                  {!isGrouped && (
                    <div className="chat-header-line">
                      {settings.showTimestamps && (
                        <span className="chat-time">{formatTime(item.timestamp, settings.ampm)}</span>
                      )}

                      {settings.showPlatformIcons && (
                        <img
                          src={meta.logo}
                          alt={meta.label}
                          className={`chat-platform-logo chat-platform-logo-${item.platform}`}
                        />
                      )}

                      {settings.showBadges &&
                        item.badges?.map((b) => {
                          const svgPath = BADGE_SVG_MAP[b.toUpperCase()];
                          return svgPath ? (
                            <img
                              key={b}
                              src={svgPath}
                              alt={b}
                              title={b}
                              className="role-badge-svg"
                            />
                          ) : (
                            <span key={b} className="role-badge">
                              {b}
                            </span>
                          );
                        })}

                      <span className="chat-user" style={{ color: item.color || meta.color }}>
                        {item.username}
                      </span>

                      {settings.chatModeration && onDeleteItem && (
                        <button
                          type="button"
                          className="mod-btn"
                          title="Delete message"
                          onClick={() => onDeleteItem(item.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  )}

                  <div className="chat-text">{renderMessageText(item.text, item.platform)}</div>
                </div>
              </div>
              )}
            </div>
          );
        })}
      </div>

      {settings.chatField && (
        <form className="chat-input-bar" onSubmit={handleSubmit}>
          <input
            type="text"
            className="chat-input-field"
            placeholder="Send a message..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="chat-send-btn" title="Send">
            <Send size={14} />
          </button>
        </form>
      )}

      {isPreview && settings.demoMode && (
        <div className="demo-badge">
          <span className="pulse-dot" /> Demo Mode: Active
        </div>
      )}
    </div>
  );
};
