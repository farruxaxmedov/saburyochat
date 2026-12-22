import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { ChatSettings, DEFAULT_SETTINGS } from './types';
import { parseSettingsFromUrl } from './utils/settingsUrl';
import { resolveSendPlatform } from './utils/platform';
import { ChatWidget } from './components/ChatWidget';
import { StreamerbotToast } from './components/StreamerbotToast';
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
  twitchGoals: ReturnType<typeof useChatFeed>['twitchGoals'];
  sbConnected: boolean;
  tikfinityConnected: boolean;
  sendChatMessage: ReturnType<typeof useChatFeed>['sendChatMessage'];
  removeItem: ReturnType<typeof useChatFeed>['removeItem'];
}> = React.memo(({ settings, items, stats, hypeTrain, twitchGoals, sbConnected, tikfinityConnected, sendChatMessage, removeItem }) => {
  const handleSendMessage = useCallback(
    (text: string) => {
      sendChatMessage(text, resolveSendPlatform(settings));
    },
    [sendChatMessage, settings]
  );

  return (
    <>
      <ChatWidget
        settings={settings}
        items={items}
        stats={stats}
        hypeTrain={hypeTrain}
        twitchGoals={twitchGoals}
        onDeleteItem={removeItem}
        onSendMessage={handleSendMessage}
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
});

export const App: React.FC = () => {
  const isWidgetMode = new URLSearchParams(window.location.search).get('mode') === 'widget';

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
        hypeTrain={feed.hypeTrain}
        twitchGoals={feed.twitchGoals}
        sbConnected={feed.sbConnected}
        tikfinityConnected={feed.tikfinityConnected}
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
        twitchGoals={feed.twitchGoals}
        sbConnected={feed.sbConnected}
        tikfinityConnected={feed.tikfinityConnected}
        pushItem={feed.pushItem}
        sendChatMessage={feed.sendChatMessage}
        removeItem={feed.removeItem}
      />
    </Suspense>
  );
};

export default App;
