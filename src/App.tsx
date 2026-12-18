import React, { useEffect, useState } from 'react';
import { ChatSettings, DEFAULT_SETTINGS, Platform } from './types';
import { parseSettingsFromUrl } from './utils/settingsUrl';
import { Configurator } from './components/Configurator';
import { ChatWidget } from './components/ChatWidget';
import { StreamerbotToast } from './components/StreamerbotToast';
import { useChatFeed } from './hooks/useChatFeed';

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

function resolveSendPlatform(settings: ChatSettings): Platform {
  if (settings.showTwitch) return 'twitch';
  if (settings.showYouTube) return 'youtube';
  if (settings.showKick) return 'kick';
  if (settings.showTikTok) return 'tiktok';
  return 'twitch';
}

const WidgetOnlyView: React.FC<{
  settings: ChatSettings;
  items: ReturnType<typeof useChatFeed>['items'];
  stats: ReturnType<typeof useChatFeed>['stats'];
  sbConnected: boolean;
  tikfinityConnected: boolean;
  pushItem: ReturnType<typeof useChatFeed>['pushItem'];
  removeItem: ReturnType<typeof useChatFeed>['removeItem'];
}> = ({ settings, items, stats, sbConnected, tikfinityConnected, pushItem, removeItem }) => {
  return (
    <>
      <ChatWidget
        settings={settings}
        items={items}
        stats={stats}
        onDeleteItem={removeItem}
        onSendMessage={(text) =>
          pushItem({
            kind: 'message',
            platform: resolveSendPlatform(settings),
            username: 'SaburYO',
            color: '#e2b949',
            badges: ['BROADCASTER'],
            text,
          })
        }
      />
      <div className="toast-stack">
        <StreamerbotToast sbConnected={sbConnected} />
        {settings.showTikTok && settings.tikfinityDirect && (
          <StreamerbotToast
            sbConnected={tikfinityConnected}
            serviceName="TikFinity"
            errorText="Error connecting to TikFinity."
          />
        )}
      </div>
    </>
  );
};

export const App: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const isWidgetMode = params.get('mode') === 'widget';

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
        sbConnected={feed.sbConnected}
        tikfinityConnected={feed.tikfinityConnected}
        pushItem={feed.pushItem}
        removeItem={feed.removeItem}
      />
    );
  }

  return (
    <Configurator
      settings={settings}
      onChange={setSettings}
      items={feed.items}
      stats={feed.stats}
      sbConnected={feed.sbConnected}
      tikfinityConnected={feed.tikfinityConnected}
      pushItem={feed.pushItem}
      removeItem={feed.removeItem}
    />
  );
};

export default App;
