import { useEffect, useState, useCallback, useRef } from 'react';
import { StreamerbotClient } from '@streamerbot/client';
import { ChatItem, ChatSettings, Platform, PlatformStats } from '../types';
import { playNotificationSound } from '../utils/sound';
import { speakWithSpeakerbot } from '../utils/speakerbot';

const DEMO_SAMPLES: Omit<ChatItem, 'id' | 'timestamp'>[] = [
  {
    kind: 'message',
    platform: 'twitch',
    username: 'KiraMod',
    color: '#a970ff',
    badges: ['MOD'],
    text: 'Hey everyone! Saburyochat looks super clean 🔥',
  },
  {
    kind: 'event',
    platform: 'tiktok',
    username: '@alex_live',
    color: '#ff2c55',
    eventTitle: 'TikTok Gift',
    text: 'sent 5x Rose 🌹',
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
    text: 'Checking in from Kick, stream looks awesome 👍',
  },
  {
    kind: 'event',
    platform: 'twitch',
    username: 'StreamFan99',
    color: '#9146ff',
    eventTitle: 'New Subscription',
    text: 'Subscribed at Tier 1 (3 months) 🎉',
  },
  {
    kind: 'message',
    platform: 'tiktok',
    username: '@mira_gg',
    color: '#25f4ee',
    badges: ['FAN'],
    text: 'What are we playing today? 👀',
  },
];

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

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const demoIndex = useRef(0);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const pushItem = useCallback(
    (item: Omit<ChatItem, 'id' | 'timestamp'>) => {
      const current = settingsRef.current;
      const enabled: Record<Platform, boolean> = {
        twitch: current.showTwitch,
        tiktok: current.showTikTok,
        youtube: current.showYouTube,
        kick: current.showKick,
      };
      if (!enabled[item.platform]) return;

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

      setItems((prev) => [...prev.slice(-49), full]);
      playNotificationSound(current, full.kind === 'event');
      speakWithSpeakerbot(current, full);

      if (current.hideAfterSec > 0) {
        setTimeout(() => {
          setItems((prev) => prev.filter((x) => x.id !== full.id));
        }, current.hideAfterSec * 1000);
      }
    },
    []
  );

  // Demo mode generator
  useEffect(() => {
    if (!settings.demoMode) return;

    // Seed initial 3 items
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
      pushItem(sample);
    }, 3200);

    return () => clearInterval(timer);
  }, [settings.demoMode, pushItem]);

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

      client.on('Twitch.ChatMessage', (payload: any) => {
        const d = payload?.data;
        const msg = d?.message && typeof d.message === 'object' ? d.message : d;
        if (!msg) return;
        const text =
          typeof msg.message === 'string'
            ? msg.message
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
          avatar: d?.user?.profileImageUrl || msg.avatar || undefined,
          color: msg.color || d?.user?.color || '#a970ff',
          badges: msg.role >= 3 ? ['MOD'] : msg.subscriber ? ['SUB'] : [],
          text,
        });
      });

      client.on('YouTube.Message', (payload: any) => {
        const d = payload?.data;
        if (!d) return;
        pushItem({
          kind: 'message',
          platform: 'youtube',
          username: d.user?.name || d.author?.name || 'YouTubeUser',
          color: '#ff4e45',
          badges: d.user?.isSponsor ? ['MEMBER'] : [],
          text: d.message || d.text || '',
        });
      });

      client.on('Kick.ChatMessage', (payload: any) => {
        const d = payload?.data;
        if (!d) return;
        pushItem({
          kind: 'message',
          platform: 'kick',
          username: d.user?.name || d.sender?.username || 'KickUser',
          color: '#53fc18',
          text: d.text || d.message || d.content || '',
        });
      });

      // Twitch Events
      client.on('Twitch.Follow', (payload: any) => {
        if (!settingsRef.current.showTwitchFollows) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user_name || d?.user?.name || 'Follower',
          eventTitle: 'followed the channel',
          text: '',
        });
      });

      client.on('Twitch.Sub', (payload: any) => {
        if (!settingsRef.current.showTwitchSubs) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.name || d?.displayName || 'Subscriber',
          eventTitle: 'subscribed',
          text: d?.message?.message || '',
        });
      });

      client.on('Twitch.ReSub', (payload: any) => {
        if (!settingsRef.current.showTwitchSubs) return;
        const d = payload?.data;
        const months = d?.cumulativeMonths || d?.months || 1;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.name || d?.displayName || 'Subscriber',
          eventTitle: `resubscribed (${months} mo)`,
          text: d?.message?.message || '',
        });
      });

      client.on('Twitch.GiftSub', (payload: any) => {
        if (!settingsRef.current.showTwitchGiftedSubs) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.name || 'Gifter',
          eventTitle: `gifted a sub to ${d?.recipient?.name || 'a viewer'}`,
          text: '',
        });
      });

      client.on('Twitch.Cheer', (payload: any) => {
        if (!settingsRef.current.showTwitchBits) return;
        const d = payload?.data;
        const bits = d?.bits || d?.message?.bits || 0;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.user?.name || d?.message?.displayName || 'Cheerer',
          eventTitle: `cheered with ${bits} bits`,
          text: d?.message?.message || '',
        });
      });

      client.on('Twitch.Raid', (payload: any) => {
        if (!settingsRef.current.showTwitchRaids) return;
        const d = payload?.data;
        const viewers = d?.viewers || 0;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.from_broadcaster_user_name || d?.user?.name || 'Raider',
          eventTitle: `raided with ${viewers} viewers`,
          text: '',
        });
      });

      // YouTube Events
      client.on('YouTube.SuperChat', (payload: any) => {
        if (!settingsRef.current.showYouTubeSuperChats) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'youtube',
          username: d?.user?.name || 'Supporter',
          eventTitle: `superchatted ${d?.amount || ''}`.trim(),
          text: d?.message || '',
        });
      });

      client.on('YouTube.NewSponsor', (payload: any) => {
        if (!settingsRef.current.showYouTubeMemberships) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'youtube',
          username: d?.user?.name || 'Member',
          eventTitle: 'became a member',
          text: '',
        });
      });

      client.on('YouTube.NewSubscriber', (payload: any) => {
        if (!settingsRef.current.showYouTubeNewSubscriber) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'youtube',
          username: d?.user?.name || 'Subscriber',
          eventTitle: 'subscribed on YouTube',
          text: '',
        });
      });

      // Kick Events
      client.on('Kick.Follow', (payload: any) => {
        if (!settingsRef.current.showKickFollows) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'kick',
          username: d?.user?.name || 'Follower',
          eventTitle: 'followed on Kick',
          text: '',
        });
      });

      client.on('Kick.Subscription', (payload: any) => {
        if (!settingsRef.current.showKickSubs) return;
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'kick',
          username: d?.user?.name || 'Subscriber',
          eventTitle: 'subscribed on Kick',
          text: '',
        });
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
        if (!settingsRef.current.showStreamelements || !settingsRef.current.showStreamElementsTips) {
          return;
        }
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.username || 'Donor',
          eventTitle: `tipped ${d?.amount || ''} ${d?.currency || ''}`.trim(),
          text: d?.message || '',
        });
      });

      client.on('Streamlabs.Donation', (payload: any) => {
        if (!settingsRef.current.showStreamlabs || !settingsRef.current.showStreamlabsDonations) {
          return;
        }
        const d = payload?.data;
        pushItem({
          kind: 'event',
          platform: 'twitch',
          username: d?.from || 'Donor',
          eventTitle: `donated ${d?.formattedAmount || d?.amount || ''}`.trim(),
          text: d?.message || '',
        });
      });
    } catch {
      setSbConnected(false);
    }

    return () => {
      client?.disconnect();
      setSbConnected(false);
    };
  }, [settings.demoMode, settings.sbHost, settings.sbPort, settings.sbWss, pushItem]);

  // Direct TikFinity WebSocket connection (optional bridge for TikTok)
  useEffect(() => {
    if (!settings.tikfinityDirect || !settings.showTikTok) {
      setTikfinityConnected(false);
      return;
    }

    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`ws://localhost:${settings.tikfinityPort}`);
      ws.onopen = () => setTikfinityConnected(true);
      ws.onclose = () => setTikfinityConnected(false);
      ws.onerror = () => setTikfinityConnected(false);
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed.event === 'chat' && parsed.data) {
            pushItem({
              kind: 'message',
              platform: 'tiktok',
              username: parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser',
              color: '#25f4ee',
              text: parsed.data.comment || '',
            });
          } else if (parsed.event === 'gift' && parsed.data) {
            pushItem({
              kind: 'event',
              platform: 'tiktok',
              username: parsed.data.nickname || parsed.data.uniqueId || 'TikTokUser',
              color: '#ff2c55',
              eventTitle: 'Подарок TikTok',
              text: `отправил ${parsed.data.repeatCount || 1}x ${parsed.data.giftName || 'Gift'} 🎁`,
            });
          } else if (parsed.event === 'roomUser' && typeof parsed.data?.viewerCount === 'number') {
            setStats((prev) => ({ ...prev, tiktok: parsed.data.viewerCount }));
          } else if (parsed.event === 'like' && typeof parsed.data?.totalLikeCount === 'number') {
            setStats((prev) => ({ ...prev, tiktokLikes: parsed.data.totalLikeCount }));
          }
        } catch {
          // ignore malformed frames
        }
      };
    } catch {
      setTikfinityConnected(false);
    }

    return () => {
      ws?.close();
      setTikfinityConnected(false);
    };
  }, [settings.demoMode, settings.tikfinityDirect, settings.tikfinityPort, settings.showTikTok, pushItem]);

  return { items, sbConnected, tikfinityConnected, stats, pushItem, removeItem };
}
