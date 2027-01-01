import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { ChatSettings, DEFAULT_SETTINGS } from './types';
import { parseSettingsFromUrl } from './utils/settingsUrl';
import { resolveSendPlatform } from './utils/platform';
import { takeLegacyYouTubeEmotes } from './utils/youtubeEmotes';
import { ChatWidget } from './components/ChatWidget';
import { useChatFeed } from './hooks/useChatFeed';

const Configurator = React.lazy(() =>
  import('./components/Configurator').then((m) => ({ default: m.Configurator }))
);

const STORAGE_KEY = 'saburyochat_settings_v1';

function normalizeStoredSettings(raw: unknown): ChatSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const params = new URLSearchParams();
  Object.entries(raw as Record<string, unknown>).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  });
  return parseSettingsFromUrl(params.toString());
}

const WidgetOnlyView: React.FC<{
  settings: ChatSettings;
  items: ReturnType<typeof useChatFeed>['items'];
  stats: ReturnType<typeof useChatFeed>['stats'];
  hypeTrain: ReturnType<typeof useChatFeed>['hypeTrain'];
  twitchPoll: ReturnType<typeof useChatFeed>['twitchPoll'];
  sbConnected: boolean;
  tikfinityConnected: boolean;
  isOverlay: boolean;
  ownNames: ReturnType<typeof useChatFeed>['ownNames'];
  sendChatMessage: ReturnType<typeof useChatFeed>['sendChatMessage'];
  removeItem: ReturnType<typeof useChatFeed>['removeItem'];
}> = React.memo(({ settings, items, stats, hypeTrain, twitchPoll, sbConnected, tikfinityConnected, isOverlay, ownNames, sendChatMessage, removeItem }) => {
  const handleSendMessage = useCallback(
    (text: string, target?: 'twitch' | 'youtube' | 'kick' | 'tiktok' | 'all') => {
      return sendChatMessage(text, target ?? resolveSendPlatform(settings));
    },
    [sendChatMessage, settings]
  );

  const effectiveSettings = isOverlay
    ? {
        ...settings,
        chatField: false,
        chatModeration: false,
        scrollbar: false,
      }
    : settings;

  return (
    <ChatWidget
      settings={effectiveSettings}
      items={items}
      stats={stats}
      hypeTrain={hypeTrain}
      twitchPoll={twitchPoll}
      sbConnected={isOverlay ? undefined : sbConnected}
      tikfinityConnected={isOverlay ? undefined : tikfinityConnected}
      isOverlay={isOverlay}
      ownNames={ownNames}
      onDeleteItem={isOverlay ? undefined : removeItem}
      onSendMessage={isOverlay ? undefined : handleSendMessage}
    />
  );
});

export const App: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const isWidgetMode = params.get('mode') === 'widget';
  const isOverlayMode = params.get('overlay') === '1';

  const [settings, setSettings] = useState<ChatSettings>(() => {
    if (isWidgetMode) {
      return parseSettingsFromUrl(window.location.search);
    }

    let base: ChatSettings = { ...DEFAULT_SETTINGS };
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        base = normalizeStoredSettings(JSON.parse(saved));
      }
    } catch {
      // ignore malformed localStorage
    }

    if (window.location.search) {
      const urlParams = new URLSearchParams(window.location.search);
      const urlSettings = parseSettingsFromUrl(window.location.search);
      (Object.keys(DEFAULT_SETTINGS) as (keyof ChatSettings)[]).forEach((key) => {
        if (urlParams.has(key)) {
          (base as any)[key] = urlSettings[key];
        }
      });
    }

    return base;
  });

  // Move emotes saved by older versions into the settings so they reach the widget URL
  useEffect(() => {
    if (isWidgetMode) return;
    const legacy = takeLegacyYouTubeEmotes();
    if (legacy) setSettings((s) => (s.youtubeEmotes ? s : { ...s, youtubeEmotes: legacy }));
  }, [isWidgetMode]);

  useEffect(() => {
    if (!isWidgetMode) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      } catch {
        // ignore storage errors
      }
    }
  }, [settings, isWidgetMode]);

  const feed = useChatFeed(settings);

  if (isWidgetMode) {
    return (
      <WidgetOnlyView
        settings={settings}
        items={feed.items}
        stats={feed.stats}
        hypeTrain={feed.hypeTrain}
        twitchPoll={feed.twitchPoll}
        sbConnected={feed.sbConnected}
        tikfinityConnected={feed.tikfinityConnected}
        isOverlay={isOverlayMode}
        ownNames={feed.ownNames}
        sendChatMessage={feed.sendChatMessage}
        removeItem={feed.removeItem}
      />
    );
  }

  return (
    <Suspense fallback={null}>
      <Configurator
        settings={settings}
        onChange={setSettings}
        items={feed.items}
        stats={feed.stats}
        hypeTrain={feed.hypeTrain}
        twitchPoll={feed.twitchPoll}
        sbConnected={feed.sbConnected}
        tikfinityConnected={feed.tikfinityConnected}
        ownNames={feed.ownNames}
        pushItem={feed.pushItem}
        sendChatMessage={feed.sendChatMessage}
        removeItem={feed.removeItem}
      />
    </Suspense>
  );
};

export default App;
