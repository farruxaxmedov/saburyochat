import React, { useEffect, useState } from 'react';
import { ChatSettings } from './types';
import { parseSettingsFromUrl } from './utils/settingsUrl';
import { Configurator } from './components/Configurator';
import { ChatWidget } from './components/ChatWidget';
import { StreamerbotToast } from './components/StreamerbotToast';
import { useChatFeed } from './hooks/useChatFeed';

const STORAGE_KEY = 'saburyochat_settings_v1';

const WidgetOnlyView: React.FC<{ settings: ChatSettings }> = ({ settings }) => {
  const { items, stats, sbConnected, tikfinityConnected, pushItem, removeItem } =
    useChatFeed(settings);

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
            platform: 'twitch',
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
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...parseSettingsFromUrl(''), ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return parseSettingsFromUrl(window.location.search);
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

  if (isWidgetMode) {
    return <WidgetOnlyView settings={settings} />;
  }

  return <Configurator settings={settings} onChange={setSettings} />;
};

export default App;
