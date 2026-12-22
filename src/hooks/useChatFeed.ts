import { useEffect, useState, useCallback, useRef } from 'react';
import { StreamerbotClient } from '@streamerbot/client';
import { ChatItem, ChatSettings, HypeTrainState, Platform, PlatformStats, TwitchGoalState } from '../types';
import { playNotificationSound } from '../utils/sound';
import { speakWithSpeakerbot, disconnectSpeakerbot } from '../utils/speakerbot';
import { tr } from '../utils/i18n';

const MAX_ITEMS = 50;
const DEDUP_WINDOW_MS = 5000;
const MAX_DEDUP_ENTRIES = 500;

const DEMO_SAMPLES: Omit<ChatItem, 'id' | 'timestamp'>[] = [
  {
    kind: 'message',
    platform: 'twitch',
    username: 'KiraMod',
    color: '#a970ff',
    badges: ['MOD'],
    text: 'Hey everyone! Saburyochat looks super clean \uD83D\uDD25',
  },
  {
    kind: 'event',
    platform: 'tiktok',
    username: '@alex_live',
    color: '#ff2c55',
    eventTitle: 'TikTok Gift',
    text: 'sent 5x Rose \uD83C\uDF39',
  },
  {
    kind: 'message',
    platform: 'youtube',
    username: 'MaxDev',
    color: '#ff4e45',
    badges: ['MEMBER'],
    text: 'Zero lag on the overlay, typography is crisp!',
  },
  {
    kind: 'message',
    platform: 'kick',
    username: 'NeonVibe',
    color: '#53fc18',
    badges: ['VIP'],
    text: 'Checking in from Kick, stream looks awesome \uD83D\uDC4D',
  },
  {
    kind: 'event',
    platform: 'twitch',
    username: 'StreamFan99',
    color: '#9146ff',
    eventTitle: 'New Subscription',
    text: 'Subscribed at Tier 1 (3 months) \uD83C\uDF89',
  },
  {
    kind: 'message',
    platform: 'tiktok',
    username: '@mira_gg',
    color: '#25f4ee',
    badges: ['FAN'],
    text: 'What are we playing today? \uD83D\uDC40',
  },
];

function extractTwitchBadges(msg: any, d: any): string[] {
  const badges = new Set<string>();
  const role = Number(msg?.role ?? d?.user?.role ?? 0);
  if (role >= 4) badges.add('BROADCASTER');
  else if (role >= 3) badges.add('MOD');
  if (msg?.vip || d?.user?.vip || d?.user?.isVip) badges.add('VIP');
  if (msg?.founder || d?.user?.founder) badges.add('FOUNDER');
  if (msg?.subscriber || d?.user?.subscriber || d?.user?.isSubscribed) badges.add('SUB');

  const rawList = Array.isArray(msg?.badges)
    ? msg.badges
    : Array.isArray(d?.user?.badges)
    ? d.user.badges
    : [];
  for (const b of rawList) {
    const name = typeof b === 'string' ? b : b?.name || b?.id;
    if (name && typeof name === 'string') {
      badges.add(name.toUpperCase());
    }
  }
  return Array.from(badges);
}

function resolveDonationPlatform(raw: unknown, settings: ChatSettings): Platform {
  if (typeof raw === 'string') {
    const lower = raw.toLowerCase();
    if (lower === 'twitch' || lower === 'youtube' || lower === 'kick' || lower === 'tiktok') {
      return lower;
    }
  }
  if (settings.showTwitch) return 'twitch';
  if (settings.showYouTube) return 'youtube';
  if (settings.showKick) return 'kick';
  if (settings.showTikTok) return 'tiktok';
  return 'twitch';
}

export function useChatFeed(settings: ChatSettings) {
  const [items, setItems] = useState<ChatItem[]>([]);
  const [sbConnected, setSbConnected] = useState(false);
  const [tikfinityConnected, setTikfinityConnected] = useState(false);
  const [stats, setStats] = useState<PlatformStats>({
    twitch: 0,
    tiktok: 0,
    youtube: 0,
    kick: 0,
    youtubeLikes: 0,
    tiktokLikes: 0,
  });
  const [hypeTrain, setHypeTrain] = useState<HypeTrainState | null>(null);
  const [twitchGoals, setTwitchGoals] = useState<TwitchGoalState[]>([]);

  const demoIndex = useRef(0);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sbClientRef = useRef<StreamerbotClient | null>(null);

  const hideTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const recentEventsRef = useRef<Map<string, number>>(new Map());
  const wasDemoRef = useRef(settings.demoMode);

  const clearAllHideTimers = useCallback(() => {
    hideTimersRef.current.forEach((timer) => clearTimeout(timer));
    hideTimersRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      clearAllHideTimers();
      disconnectSpeakerbot();
    };
  }, [clearAllHideTimers]);

  useEffect(() => {
    if (!settings.showSpeakerbot) {
      disconnectSpeakerbot();
    }
  }, [settings.showSpeakerbot]);

  const removeItem = useCallback((id: string) => {
    const timer = hideTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      hideTimersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const seenTikTokLikeUsersRef = useRef<Set<string>>(new Set());

  const isDuplicateEvent = useCallback((key: string): boolean => {
    const now = Date.now();
    // Prune expired keys
    recentEventsRef.current.forEach((ts, k) => {
      if (now - ts > DEDUP_WINDOW_MS) {
        recentEventsRef.current.delete(k);
      }
    });
    const prev = recentEventsRef.current.get(key);
    if (prev !== undefined && now - prev < DEDUP_WINDOW_MS) {
      return true;
    }
    if (recentEventsRef.current.size >= MAX_DEDUP_ENTRIES) {
      const oldestKey = recentEventsRef.current.keys().next().value;
      if (oldestKey !== undefined) {
        recentEventsRef.current.delete(oldestKey);
      }
    }
    recentEventsRef.current.delete(key);
    recentEventsRef.current.set(key, now);
    return false;
  }, []);

  const pushItem = useCallback(
    (item: Omit<ChatItem, 'id' | 'timestamp'>, options?: { isDemo?: boolean; force?: boolean }) => {
      const current = settingsRef.current;
      const isDemo = Boolean(options?.isDemo);
      const force = Boolean(options?.force);

      // Keep demo feed and live events separated unless explicitly forced (e.g. local send/test)
      if (!force) {
        if (current.demoMode && !isDemo) return;
        if (!current.demoMode && isDemo) return;
      }

      const enabled: Record<Platform, boolean> = {
        twitch: current.showTwitch,
        tiktok: current.showTikTok,
        youtube: current.showYouTube,
        kick: current.showKick,
      };
      if (!force && !enabled[item.platform]) return;

      if (current.ignoreCommands && item.kind === 'message' && item.text.trim().startsWith('!')) {
        return;
      }

      if (current.ignoreChatters.trim()) {
        const blocked = current.ignoreChatters
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        if (blocked.includes(item.username.trim().toLowerCase())) {
          return;
        }
      }

      const full: ChatItem = {
        ...item,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
      };

      setItems((prev) => [...prev.slice(-(MAX_ITEMS - 1)), full]);
      playNotificationSound(current, full.kind === 'event');
      speakWithSpeakerbot(current, full);

      if (current.hideAfterSec > 0) {
        const timer = setTimeout(() => {
          hideTimersRef.current.delete(full.id);
          setItems((prev) => prev.filter((x) => x.id !== full.id));
        }, current.hideAfterSec * 1000);
        hideTimersRef.current.set(full.id, timer);
      }
    },
    []
  );

  // Demo mode generator
  useEffect(() => {
    if (!settings.demoMode) {
      if (wasDemoRef.current) {
        wasDemoRef.current = false;
        clearAllHideTimers();
        setItems([]);
      }
      return;
    }

    wasDemoRef.current = true;
    clearAllHideTimers();
    setItems([]);
    const seed = DEMO_SAMPLES.slice(0, 3).map((sample, i) => ({
      ...sample,
      id: `seed-${i}-${Date.now()}`,
      timestamp: Date.now() - (3 - i) * 4000,
    }));
    setItems(seed);
    demoIndex.current = 3;

    const timer = setInterval(() => {
      const sample = DEMO_SAMPLES[demoIndex.current % DEMO_SAMPLES.length];
      demoIndex.current += 1;
      pushItem(sample, { isDemo: true });
    }, 3200);

    return () => {
      clearInterval(timer);
      clearAllHideTimers();
    };
  }, [settings.demoMode, pushItem, clearAllHideTimers]);

  // Streamer.bot WebSocket connection
  useEffect(() => {
    let client: StreamerbotClient | null = null;
    try {
      client = new StreamerbotClient({
        host: settings.sbHost,
        port: settings.sbPort,
        scheme: settings.sbWss ? 'wss' : 'ws',
        onConnect: () => setSbConnected(true),
        onDisconnect: () => setSbConnected(false),
      });
      sbClientRef.current = client;

      client.on('Twitch.ChatMessage', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showTwitchMessages) return;
        const d = payload?.data;
        if (d?.isSharedChat && !cur.showTwitchSharedChat) return;
        const msg = d?.message && typeof d.message === 'object' ? d.message : d;
        if (!msg) return;
        const text =
          typeof msg.message === 'string'
            ? msg.message
            : typeof d?.message === 'string'
            ? d.message
            : typeof d?.text === 'string'
            ? d.text
            : '';
        pushItem({
          kind: 'message',
          platform: 'twitch',
          username:
            msg.displayName ||
            msg.username ||
            d?.user?.name ||
            d?.user?.login ||
            'TwitchUser',
          userId: String(msg.userId || d?.user?.id || '').trim() || undefined,
          messageId: String(msg.msgId || msg.id || d?.msgId || '').trim() || undefined,
          avatar: d?.user?.profileImageUrl || msg.avatar || undefined,
          color: msg.color || d?.user?.color || '#a970ff',
          badges: extractTwitchBadges(msg, d),
          isFirstMessage: Boolean(msg.firstMessage || d?.firstMessage),
          pronouns: typeof d?.user?.pronouns === 'string' ? d.user.pronouns : undefined,
          text,
        });
      });

      client.on('YouTube.Message', (payload: any) => {
        if (!settingsRef.current.showYouTubeMessages) return;
        const d = payload?.data;
        if (!d) return;
        pushItem({
          kind: 'message',
          platform: 'youtube',
          username: d.user?.name || d.author?.name || 'YouTubeUser',
          userId: String(d.user?.id || d.author?.id || '').trim() || undefined,
          messageId: String(d.eventId || d.id || '').trim() || undefined,
          avatar: d.user?.profileImageUrl || d.author?.profileImageUrl || undefined,
          color: '#ff4e45',
          badges: d.user?.isSponsor ? ['MEMBER'] : [],
          text: d.message || d.text || d.comment || '',
        });
      });

      client.on('Kick.ChatMessage', (payload: any) => {
        if (!settingsRef.current.showKickMessages) return;
        const d = payload?.data;
        if (!d) return;
        pushItem({
          kind: 'message',
          platform: 'kick',
          username: d.user?.name || d.sender?.username || 'KickUser',
          userId: String(d.user?.id || d.sender?.id || '').trim() || undefined,
          messageId: String(d.messageId || d.id || '').trim() || undefined,
          avatar: d.user?.profileImageUrl || d.sender?.profile_pic || d.user?.profilePic || undefined,
          color: '#53fc18',
          text: d.text || d.message || d.content || '',
        });
      });

      // Twitch Events
      client.on('Twitch.Follow', (payload: any) => {
        if (!settingsRef.current.showTwitchFollows) return;
        const d = payload?.data;
        const cur = settingsRef.current;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user_name || d?.user?.displayName || d?.user?.name || d?.userName || d?.username || d?.displayName || 'Follower',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, 'followed the channel', 'подписался(ась) на канал'),
          text: '',
        });
      });

      client.on('Twitch.Sub', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showTwitchSubs) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.displayName || d?.user?.name || d?.user_name || d?.displayName || 'Subscriber',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, 'subscribed', 'оформил(а) подписку'),
          text: d?.message?.message || '',
        });
      });

      client.on('Twitch.ReSub', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showTwitchSubs) return;
        const d = payload?.data;
        const months = d?.cumulativeMonths || d?.months || 1;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.displayName || d?.user?.name || d?.user_name || d?.displayName || 'Subscriber',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `resubscribed (${months} mo)`, `продлил(а) подписку (${months} мес.)`),
          text: d?.message?.message || '',
        });
      });

      client.on('Twitch.GiftSub', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showTwitchGiftedSubs) return;
        const d = payload?.data;
        const recipient = d?.recipient?.displayName || d?.recipient?.name || 'a viewer';
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.displayName || d?.user?.name || d?.user_name || 'Gifter',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `gifted a sub to ${recipient}`, `подарил(а) подписку ${recipient}`),
          text: '',
        });
      });

      client.on('Twitch.GiftBomb', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showTwitchMassGiftedSubs) return;
        const d = payload?.data;
        const count = d?.total || d?.gifts || 1;
        const recipients =
          cur.showTwitchGiftedSubsUserTrain && Array.isArray(d?.recipients)
            ? d.recipients.map((r: any) => r?.displayName || r?.name || r).filter(Boolean).join(', ')
            : '';
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.displayName || d?.user?.name || d?.user_name || 'Gifter',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `gifted ${count} subs`, `подарил(а) ${count} подписок`),
          text: recipients,
        });
      });

      client.on('Twitch.Announcement', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showTwitchAnnouncements) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.name || d?.displayName || 'Announcement',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, 'Announcement', 'Объявление'),
          text: d?.message?.message || d?.text || '',
        });
      });

      client.on('Twitch.RewardRedemption', (payload: any) => {
        const cur = settingsRef.current;
        const d = payload?.data;
        const isPowerUp = Boolean(d?.reward?.isPowerUp || d?.isPowerUp);
        if (isPowerUp && (!cur.showTwitchPowerUpRedemptions || !cur.enableTwitchPowerUpNotifications)) {
          return;
        }
        if (!isPowerUp && !cur.showTwitchRewardRedemptions) return;
        const rewardTitle = d?.reward?.title || tr(cur.lang, 'Reward', 'награду');
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user_name || d?.user?.name || 'Viewer',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `redeemed ${rewardTitle}`, `активировал(а) ${rewardTitle}`),
          text: d?.user_input || '',
        });
      });

      client.on('Twitch.Cheer', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showTwitchBits) return;
        const d = payload?.data;
        const bits = d?.bits || d?.message?.bits || 0;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.name || d?.message?.displayName || 'Cheerer',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `cheered with ${bits} bits`, `отправил(а) ${bits} bits`),
          text: d?.message?.message || '',
        });
      });

      client.on('Twitch.Raid', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showTwitchRaids) return;
        const d = payload?.data;
        const viewers = d?.viewers || 0;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.from_broadcaster_user_name || d?.user?.name || 'Raider',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `raided with ${viewers} viewers`, `рейд с ${viewers} зрителями`),
          text: '',
        });
      });

      (client as any).on('Twitch.WatchStreak', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showTwitchWatchStreak) return;
        const d = payload?.data;
        const streak = d?.watchStreak ?? d?.streak ?? d?.count ?? 1;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.name || d?.displayName || 'Viewer',
          eventTitle: tr(cur.lang, `watch streak: ${streak} streams`, `серия просмотров: ${streak}`),
          text: d?.message || '',
        });
      });

      (client as any).on('Twitch.HypeTrainStart', (payload: any) => {
        const cur = settingsRef.current;
        const d = payload?.data;
        setHypeTrain({
          active: true,
          level: Number(d?.level ?? 1) || 1,
          progress: Number(d?.progress ?? 0) || 0,
          goal: Math.max(1, Number(d?.goal ?? 100) || 100),
        });
        if (!cur.showTwitchHypeTrain) return;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: 'Twitch',
          eventTitle: tr(cur.lang, 'Hype Train started!', 'Начался хайповоз (Hype Train)!'),
          text: '',
        });
      });

      (client as any).on('Twitch.HypeTrainProgress', (payload: any) => {
        const d = payload?.data;
        setHypeTrain({
          active: true,
          level: Number(d?.level ?? 1) || 1,
          progress: Number(d?.progress ?? 0) || 0,
          goal: Math.max(1, Number(d?.goal ?? 100) || 100),
        });
      });

      (client as any).on('Twitch.HypeTrainEnd', (payload: any) => {
        const cur = settingsRef.current;
        setHypeTrain(null);
        if (!cur.showTwitchHypeTrain) return;
        const level = payload?.data?.level ?? 1;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: 'Twitch',
          eventTitle: tr(cur.lang, `Hype Train ended (lvl ${level})`, `Хайповоз завершён (ур. ${level})`),
          text: '',
        });
      });

      (client as any).on('Twitch.GoalBegin', (payload: any) => {
        const cur = settingsRef.current;
        const d = payload?.data;
        const id = String(d?.id || d?.type || 'goal');
        const title = String(d?.description || d?.type || 'Goal');
        setTwitchGoals((prev) => [
          ...prev.filter((g) => g.id !== id).slice(-4),
          {
            id,
            title,
            current: Number(d?.currentAmount ?? d?.current ?? 0) || 0,
            target: Math.max(1, Number(d?.targetAmount ?? d?.target ?? 100) || 100),
          },
        ]);
        if (!cur.showTwitchGoals) return;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: 'Twitch',
          eventTitle: tr(cur.lang, `Goal started: ${d?.description || d?.type || ''}`, `Новая цель: ${d?.description || d?.type || ''}`),
          text: '',
        });
      });

      (client as any).on('Twitch.GoalProgress', (payload: any) => {
        const d = payload?.data;
        const id = String(d?.id || d?.type || 'goal');
        const title = String(d?.description || d?.type || 'Goal');
        setTwitchGoals((prev) => {
          const exists = prev.some((g) => g.id === id);
          const nextGoal: TwitchGoalState = {
            id,
            title,
            current: Number(d?.currentAmount ?? d?.current ?? 0) || 0,
            target: Math.max(1, Number(d?.targetAmount ?? d?.target ?? 100) || 100),
          };
          return exists
            ? prev.map((g) => (g.id === id ? nextGoal : g))
            : [...prev.slice(-4), nextGoal];
        });
      });

      (client as any).on('Twitch.GoalEnd', (payload: any) => {
        const cur = settingsRef.current;
        const d = payload?.data;
        const id = String(d?.id || d?.type || 'goal');
        setTwitchGoals((prev) => prev.filter((g) => g.id !== id));
        if (!cur.showTwitchGoals) return;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: 'Twitch',
          eventTitle: tr(cur.lang, `Goal ended: ${d?.description || d?.type || ''}`, `Цель завершена: ${d?.description || d?.type || ''}`),
          text: '',
        });
      });

      // YouTube Events
      client.on('YouTube.SuperChat', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showYouTubeSuperChats) return;
        const d = payload?.data;
        const amt = d?.amount || '';
        pushItem({
          kind: 'event',
          platform: 'youtube',
          username: d?.user?.name || 'Supporter',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `superchatted ${amt}`, `суперчат ${amt}`).trim(),
          text: d?.message || '',
        });
      });

      client.on('YouTube.NewSponsor', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showYouTubeMemberships) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'youtube',
          username: d?.user?.name || 'Member',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, 'became a member', 'стал(а) спонсором'),
          text: '',
        });
      });

      client.on('YouTube.SuperSticker', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showYouTubeSuperStickers) return;
        const d = payload?.data;
        const amt = d?.amount || '';
        pushItem({
          kind: 'event',
          platform: 'youtube',
          username: d?.user?.name || 'Supporter',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          stickerUrl: d?.sticker?.imageUrl || d?.imageUrl || undefined,
          eventTitle: tr(cur.lang, `sent a Super Sticker ${amt}`, `отправил(а) суперстикер ${amt}`).trim(),
          text: '',
        });
      });

      client.on('YouTube.MembershipGift', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showYouTubeGiftMemberships) return;
        const d = payload?.data;
        const count = d?.count || 1;
        const recipients =
          cur.showYouTubeMembershipsTrain && Array.isArray(d?.recipients)
            ? d.recipients.map((r: any) => r?.name || r).filter(Boolean).join(', ')
            : '';
        pushItem({
          kind: 'event',
          platform: 'youtube',
          username: d?.user?.name || 'Member',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `gifted ${count} memberships`, `подарил(а) ${count} спонсорств`),
          text: recipients,
        });
      });

      (client as any).on('YouTube.JewelsGift', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showYouTubeJewels) return;
        const d = payload?.data;
        const count = d?.jewels || d?.amount || 1;
        pushItem({
          kind: 'event',
          platform: 'youtube',
          username: d?.user?.name || 'Supporter',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `sent ${count} jewels`, `отправил(а) ${count} jewels`),
          text: d?.message || '',
        });
      });

      client.on('YouTube.NewSubscriber', (payload: any) => {
        if (!settingsRef.current.showYouTubeNewSubscriber) return;
        const d = payload?.data;
        const cur = settingsRef.current;
        pushItem({
          kind: 'event',
          platform: 'youtube',
          username: d?.user?.name || d?.user?.displayName || d?.userName || d?.username || d?.displayName || d?.name || 'Subscriber',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, 'subscribed on YouTube', 'подписался(ась) на YouTube'),
          text: '',
        });
      });

      // Kick Events
      client.on('Kick.Follow', (payload: any) => {
        if (!settingsRef.current.showKickFollows) return;
        const d = payload?.data;
        const cur = settingsRef.current;
        pushItem({
          kind: 'event',
          platform: 'kick',
          username: d?.user?.name || d?.user?.displayName || d?.userName || d?.username || d?.displayName || d?.name || 'Follower',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, 'followed on Kick', 'подписался(ась) на Kick'),
          text: '',
        });
      });

      client.on('Kick.Subscription', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showKickSubs) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'kick',
          username: d?.user?.name || 'Subscriber',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, 'subscribed on Kick', 'оформил(а) подписку на Kick'),
          text: '',
        });
      });

      (client as any).on('Kick.GiftedSubscriptions', (payload: any) => {
        const cur = settingsRef.current;
        const d = payload?.data;
        const count = d?.gifted_usernames?.length || d?.count || 1;
        const isMass = count > 1;
        if (isMass && !cur.showKickMassGiftedSubs) return;
        if (!isMass && !cur.showKickGiftedSubs) return;
        const recipients =
          cur.showKickGiftedSubsUserTrain && Array.isArray(d?.gifted_usernames)
            ? d.gifted_usernames.filter(Boolean).join(', ')
            : '';
        pushItem({
          kind: 'event',
          platform: 'kick',
          username: d?.gifter_username || d?.user?.name || 'Gifter',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `gifted ${count} Kick subs`, `подарил(а) ${count} подписок на Kick`),
          text: recipients,
        });
      });

      (client as any).on('Kick.KicksGifted', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showKickKicks) return;
        const d = payload?.data;
        const amount = d?.amount || d?.kicks || 1;
        pushItem({
          kind: 'event',
          platform: 'kick',
          username: d?.user?.name || d?.sender?.username || 'Supporter',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `sent ${amount} Kicks`, `отправил(а) ${amount} Kicks`),
          text: d?.message || '',
        });
      });

      (client as any).on('Kick.RewardRedemption', (payload: any) => {
        const cur = settingsRef.current;
        if (!cur.showKickRewardRedemptions) return;
        const d = payload?.data;
        const title = d?.reward_title || tr(cur.lang, 'Reward', 'награду');
        pushItem({
          kind: 'event',
          platform: 'kick',
          username: d?.username || d?.user?.name || 'Viewer',
          avatar: d?.user?.profileImageUrl || d?.profileImageUrl || undefined,
          eventTitle: tr(cur.lang, `redeemed ${title}`, `активировал(а) ${title}`),
          text: d?.user_input || '',
        });
      });

      // Real-time Moderation Sync (ChatMessageDeleted, ChatCleared, UserBanned, UserTimedOut)
      const deleteByMessageId = (platform: Platform, msgId: unknown) => {
        const id = String(msgId || '').trim();
        if (!id) return;
        setItems((prev) => prev.filter((x) => !(x.platform === platform && x.messageId === id)));
      };

      const deleteByUser = (platform: Platform, userId: unknown, username: unknown) => {
        const uid = String(userId || '').trim();
        const uname = String(username || '').trim().toLowerCase();
        if (!uid && !uname) return;
        setItems((prev) =>
          prev.filter((x) => {
            if (x.platform !== platform || x.kind !== 'message') return true;
            if (uid && x.userId === uid) return false;
            if (uname && x.username.toLowerCase() === uname) return false;
            return true;
          })
        );
      };

      const clearPlatformMessages = (platform: Platform) => {
        setItems((prev) => prev.filter((x) => !(x.platform === platform && x.kind === 'message')));
      };

      (client as any).on('Twitch.ChatMessageDeleted', (payload: any) => {
        deleteByMessageId('twitch', payload?.data?.targetMessageId || payload?.data?.messageId);
      });
      (client as any).on('Twitch.ChatCleared', () => clearPlatformMessages('twitch'));
      (client as any).on('Twitch.UserBanned', (payload: any) => {
        const d = payload?.data;
        deleteByUser('twitch', d?.user_id || d?.user?.id, d?.user_name || d?.user?.name);
      });
      (client as any).on('Twitch.UserTimedOut', (payload: any) => {
        const d = payload?.data;
        deleteByUser('twitch', d?.user_id || d?.user?.id, d?.user_name || d?.user?.name);
      });
      (client as any).on('YouTube.MessageDeleted', (payload: any) => {
        deleteByMessageId('youtube', payload?.data?.eventId || payload?.data?.messageId);
      });
      (client as any).on('Kick.ChatMessageDeleted', (payload: any) => {
        deleteByMessageId('kick', payload?.data?.messageId || payload?.data?.id);
      });
      (client as any).on('Kick.ChatCleared', () => clearPlatformMessages('kick'));
      (client as any).on('Kick.UserBanned', (payload: any) => {
        const d = payload?.data;
        deleteByUser('kick', d?.user?.id, d?.user?.name || d?.username);
      });
      (client as any).on('Kick.UserTimedOut', (payload: any) => {
        const d = payload?.data;
        deleteByUser('kick', d?.user?.id, d?.user?.name || d?.username);
      });

      // Real-time Viewer & Like Counters
      (client as any).on('Twitch.ViewerCountUpdate', (payload: any) => {
        const viewers = Number(payload?.data?.viewers ?? payload?.data?.viewerCount);
        if (Number.isFinite(viewers)) {
          setStats((prev) => ({ ...prev, twitch: viewers }));
        }
      });

      (client as any).on('YouTube.StatisticsUpdated', (payload: any) => {
        const d = payload?.data;
        if (!d) return;
        const viewers = Number(d.concurrentViewers ?? d.viewers);
        const likes = Number(d.likeCount ?? d.likes);
        setStats((prev) => ({
          ...prev,
          youtube: Number.isFinite(viewers) ? viewers : prev.youtube,
          youtubeLikes: Number.isFinite(likes) ? likes : prev.youtubeLikes,
        }));
      });

      (client as any).on('Kick.ViewerCountUpdate', (payload: any) => {
        const viewers = Number(payload?.data?.viewers ?? payload?.data?.viewerCount);
        if (Number.isFinite(viewers)) {
          setStats((prev) => ({ ...prev, kick: viewers }));
        }
      });

      // Donation Services
      client.on('StreamElements.Tip', (payload: any) => {
        const current = settingsRef.current;
        if (!current.showStreamelements || !current.showStreamElementsTips) return;
        const d = payload?.data;
        const username = d?.username || 'Donor';
        const amount = d?.amount ?? '';
        const currency = d?.currency || '';
        const message = d?.message || '';
        const eventId = d?.eventId || d?.transactionId || d?.id || d?._id;
        const dedupKey = eventId
          ? `se:id:${eventId}`
          : `se:${username}:${amount}:${message}`;
        if (isDuplicateEvent(dedupKey)) return;

        pushItem({
          kind: 'event',
          platform: resolveDonationPlatform(d?.provider || d?.platform, current),
          username,
          eventTitle: tr(current.lang, `tipped ${amount} ${currency}`, `донат ${amount} ${currency}`).trim(),
          text: message,
        });
      });

      client.on('Streamlabs.Donation', (payload: any) => {
        const current = settingsRef.current;
        if (!current.showStreamlabs || !current.showStreamlabsDonations) return;
        const d = payload?.data;
        const username = d?.from || 'Donor';
        const amount = d?.formattedAmount || d?.amount || '';
        const message = d?.message || '';
        const eventId = d?.eventId || d?.transactionId || d?.id || d?._id;
        const dedupKey = eventId
          ? `sl:id:${eventId}`
          : `sl:${username}:${amount}:${message}`;
        if (isDuplicateEvent(dedupKey)) return;

        pushItem({
          kind: 'event',
          platform: resolveDonationPlatform(d?.provider || d?.platform, current),
          username,
          eventTitle: tr(current.lang, `donated ${amount}`, `донат ${amount}`).trim(),
          text: message,
        });
      });

      // Additional ChatRD support platforms (Patreon, TipeeeStream, Ko-Fi, Fourthwall)
      (client as any).on('Patreon.PledgeCreated', (payload: any) => {
        const cur = settingsRef.current;
        const d = payload?.data;
        const username = d?.attributes?.full_name || d?.user?.name || 'Patron';
        pushItem({
          kind: 'event',
          platform: resolveDonationPlatform(d?.platform, cur),
          username,
          eventTitle: tr(cur.lang, 'supported on Patreon', 'поддержал(а) на Patreon'),
          text: d?.message || '',
        });
      });

      (client as any).on('TipeeeStream.Donation', (payload: any) => {
        const cur = settingsRef.current;
        const d = payload?.data;
        const amount = d?.formattedAmount || `${d?.amount || ''} ${d?.currency || ''}`.trim();
        pushItem({
          kind: 'event',
          platform: resolveDonationPlatform(d?.platform, cur),
          username: d?.username || 'Supporter',
          eventTitle: tr(cur.lang, `donated ${amount} (TipeeeStream)`, `донат ${amount} (TipeeeStream)`).trim(),
          text: d?.message || '',
        });
      });

      (client as any).on('Kofi.Donation', (payload: any) => {
        const cur = settingsRef.current;
        const d = payload?.data;
        const amount = `${d?.amount || ''} ${d?.currency || ''}`.trim();
        pushItem({
          kind: 'event',
          platform: resolveDonationPlatform(d?.platform, cur),
          username: d?.from || 'Supporter',
          eventTitle: tr(cur.lang, `bought a Ko-Fi (${amount})`, `поддержал(а) на Ko-Fi (${amount})`).trim(),
          text: d?.message || '',
        });
      });

      (client as any).on('Fourthwall.Donation', (payload: any) => {
        const cur = settingsRef.current;
        const d = payload?.data;
        const amount = `${d?.amount?.value || d?.amount || ''} ${d?.amount?.currency || ''}`.trim();
        pushItem({
          kind: 'event',
          platform: resolveDonationPlatform(d?.platform, cur),
          username: d?.username || 'Supporter',
          eventTitle: tr(cur.lang, `donated ${amount} (Fourthwall)`, `донат ${amount} (Fourthwall)`).trim(),
          text: d?.message || '',
        });
      });
    } catch {
      setSbConnected(false);
    }

    return () => {
      sbClientRef.current = null;
      client?.disconnect();
      setSbConnected(false);
    };
  }, [settings.sbHost, settings.sbPort, settings.sbWss, pushItem, isDuplicateEvent]);

  // Direct TikFinity WebSocket connection with exponential backoff
  useEffect(() => {
    if (!settings.tikfinityDirect || !settings.showTikTok) {
      setTikfinityConnected(false);
      return;
    }

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;

      // In strict HTTPS contexts without localhost exception, ws:// may throw SecurityError
      try {
        ws = new WebSocket(`ws://localhost:${settings.tikfinityPort}`);
      } catch {
        setTikfinityConnected(false);
        return;
      }

      ws.onopen = () => {
        attempt = 0;
        setTikfinityConnected(true);
      };

      ws.onclose = () => {
        setTikfinityConnected(false);
        if (disposed) return;
        const delay = Math.min(30000, 1000 * Math.pow(2, attempt));
        attempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        setTikfinityConnected(false);
      };

      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed.event === 'chat' && parsed.data) {
            if (!settingsRef.current.showTikTokMessages) return;
            pushItem({
              kind: 'message',
              platform: 'tiktok',
              username: parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser',
              avatar: parsed.data.profilePictureUrl || parsed.data.avatarUrl || undefined,
              color: '#25f4ee',
              text: parsed.data.comment || parsed.data.message || '',
            });
          } else if (parsed.event === 'member' && parsed.data) {
            const cur = settingsRef.current;
            if (!cur.showTikTokJoins) return;
            const username = parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser';
            if (isDuplicateEvent(`tt:member:${String(parsed.data.uniqueId || username).toLowerCase()}`)) return;
            pushItem({
              kind: 'event',
              platform: 'tiktok',
              username,
              avatar: parsed.data.profilePictureUrl || parsed.data.avatarUrl || undefined,
              color: '#25f4ee',
              eventTitle: tr(cur.lang, 'joined the stream', 'зашёл(а) на стрим'),
              text: '',
            });
          } else if (parsed.event === 'gift' && parsed.data) {
            const cur = settingsRef.current;
            if (!cur.showTikTokGifts) return;
            // For streakable TikTok gifts (giftType === 1), skip intermediate updates and wait for repeatEnd
            if (parsed.data.giftType === 1 && parsed.data.repeatEnd === false) return;
            const username = parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser';
            const repeat = parsed.data.repeatCount || 1;
            const gift = parsed.data.giftName || tr(cur.lang, 'Gift', 'подарок');
            const giftKey = parsed.data.msgId || parsed.data.groupId
              ? `tt:gift:id:${parsed.data.msgId || parsed.data.groupId}`
              : `tt:gift:${String(parsed.data.uniqueId || username).toLowerCase()}:${gift}:${repeat}`;
            if (isDuplicateEvent(giftKey)) return;
            pushItem({
              kind: 'event',
              platform: 'tiktok',
              username,
              avatar: parsed.data.profilePictureUrl || parsed.data.avatarUrl || undefined,
              color: '#ff2c55',
              eventTitle: tr(cur.lang, 'TikTok Gift', 'Подарок TikTok'),
              text: tr(cur.lang, `sent ${repeat}x ${gift} \uD83C\uDF81`, `отправил(а) ${repeat}x ${gift} \uD83C\uDF81`),
            });
          } else if (parsed.event === 'roomUser' && typeof parsed.data?.viewerCount === 'number') {
            setStats((prev) => ({ ...prev, tiktok: parsed.data.viewerCount }));
          } else if (parsed.event === 'like' && parsed.data) {
            if (typeof parsed.data.totalLikeCount === 'number') {
              setStats((prev) => ({ ...prev, tiktokLikes: parsed.data.totalLikeCount }));
            }
            const cur = settingsRef.current;
            if (!cur.showTikTokLikes) return;
            const username = parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser';
            const likeUserKey = String(parsed.data.uniqueId || username).toLowerCase();
            if (seenTikTokLikeUsersRef.current.has(likeUserKey)) return;
            if (seenTikTokLikeUsersRef.current.size >= 500) {
              const oldest = seenTikTokLikeUsersRef.current.values().next().value;
              if (oldest !== undefined) seenTikTokLikeUsersRef.current.delete(oldest);
            }
            seenTikTokLikeUsersRef.current.add(likeUserKey);
            const count = parsed.data.likeCount || 1;
            pushItem({
              kind: 'event',
              platform: 'tiktok',
              username,
              avatar: parsed.data.profilePictureUrl || parsed.data.avatarUrl || undefined,
              color: '#ff2c55',
              eventTitle: tr(cur.lang, `liked the stream (${count}x) ❤️`, `поставил(а) лайк (${count}x) ❤️`),
              text: '',
            });
          } else if (parsed.event === 'share' && parsed.data) {
            const cur = settingsRef.current;
            if (!cur.showTikTokShares) return;
            const username = parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser';
            if (isDuplicateEvent(`tt:share:${String(parsed.data.uniqueId || username).toLowerCase()}`)) return;
            pushItem({
              kind: 'event',
              platform: 'tiktok',
              username,
              avatar: parsed.data.profilePictureUrl || parsed.data.avatarUrl || undefined,
              color: '#ff2c55',
              eventTitle: tr(cur.lang, 'shared the stream', 'поделился(ась) стримом'),
              text: '',
            });
          } else if (parsed.event === 'follow' && parsed.data) {
            const cur = settingsRef.current;
            if (!cur.showTikTokFollows) return;
            const username = parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser';
            if (isDuplicateEvent(`tt:follow:${String(parsed.data.uniqueId || username).toLowerCase()}`)) return;
            pushItem({
              kind: 'event',
              platform: 'tiktok',
              username,
              avatar: parsed.data.profilePictureUrl || parsed.data.avatarUrl || undefined,
              color: '#ff2c55',
              eventTitle: tr(cur.lang, 'followed on TikTok', 'подписался(ась) на TikTok'),
              text: '',
            });
          } else if (parsed.event === 'social' && parsed.data) {
            const cur = settingsRef.current;
            const action = String(parsed.data.displayType || parsed.data.label || '').toLowerCase();
            const isShare = action.includes('share');
            if (isShare && !cur.showTikTokShares) return;
            if (!isShare && !cur.showTikTokFollows) return;
            const username = parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser';
            const dedupKey = `tt:${isShare ? 'share' : 'follow'}:${String(parsed.data.uniqueId || username).toLowerCase()}`;
            if (isDuplicateEvent(dedupKey)) return;
            pushItem({
              kind: 'event',
              platform: 'tiktok',
              username,
              avatar: parsed.data.profilePictureUrl || parsed.data.avatarUrl || undefined,
              color: '#ff2c55',
              eventTitle: isShare
                ? tr(cur.lang, 'shared the stream', 'поделился(ась) стримом')
                : tr(cur.lang, 'followed on TikTok', 'подписался(ась) на TikTok'),
              text: '',
            });
          } else if (parsed.event === 'subscribe' && parsed.data) {
            const cur = settingsRef.current;
            if (!cur.showTikTokSubs) return;
            const username = parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser';
            if (isDuplicateEvent(`tt:sub:${String(parsed.data.uniqueId || username).toLowerCase()}`)) return;
            pushItem({
              kind: 'event',
              platform: 'tiktok',
              username,
              avatar: parsed.data.profilePictureUrl || parsed.data.avatarUrl || undefined,
              color: '#ff2c55',
              eventTitle: tr(cur.lang, 'subscribed on TikTok', 'оформил(а) подписку на TikTok'),
              text: '',
            });
          }
        } catch {
          // ignore malformed frames
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
      setTikfinityConnected(false);
    };
  }, [settings.tikfinityDirect, settings.tikfinityPort, settings.showTikTok, pushItem, isDuplicateEvent]);

  const pushForcedItem = useCallback(
    (item: Omit<ChatItem, 'id' | 'timestamp'>) => pushItem(item, { force: true }),
    [pushItem]
  );

  const sendChatMessage = useCallback(
    (text: string, platform: Platform) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const client = sbClientRef.current as any;
      if (client && sbConnected) {
        try {
          if (typeof client.doAction === 'function') {
            client
              .doAction({ name: '[Twitch][YouTube][Kick] Msgs/Cmds' }, { message: trimmed, platform })
              .catch(() => {});
          }
        } catch {
          // ignore send errors
        }
      }

      pushItem(
        {
          kind: 'message',
          platform,
          username: 'SaburYO',
          color: '#e2b949',
          badges: ['BROADCASTER'],
          text: trimmed,
        },
        { force: true }
      );
    },
    [pushItem, sbConnected]
  );

  return {
    items,
    sbConnected,
    tikfinityConnected,
    stats,
    hypeTrain,
    twitchGoals,
    pushItem: pushForcedItem,
    sendChatMessage,
    removeItem,
  };
}
