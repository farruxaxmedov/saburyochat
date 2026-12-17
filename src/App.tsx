import React, { useEffect, useState } from 'react';
import { Ban, AlertTriangle, X } from 'lucide-react';
import { ChatSettings } from './types';
import { parseSettingsFromUrl } from './utils/settingsUrl';
import { Configurator } from './components/Configurator';
import { ChatWidget } from './components/ChatWidget';
import { useChatFeed } from './hooks/useChatFeed';

const STORAGE_KEY = 'saburyochat_settings_v1';

const WidgetOnlyView: React.FC<{ settings: ChatSettings }> = ({ settings }) => {
  const { items, stats, sbConnected, pushItem, removeItem } = useChatFeed(settings);
  const [sbErrorDismissed, setSbErrorDismissed] = useState(false);

  useEffect(() => {
    if (sbConnected) {
      setSbErrorDismissed(false);
      return;
    }
    const timer = setTimeout(() => setSbErrorDismissed(true), 5000);
    return () => clearTimeout(timer);
  }, [sbConnected]);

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
      {!sbConnected && !sbErrorDismissed && (
        <div className="sb-error-toast" role="alert">
          <Ban size={22} className="sb-toast-icon" />
          <div className="sb-toast-body">
            <div className="sb-toast-title">
              <strong>SaburyoChat</strong>
              <AlertTriangle size={14} className="sb-toast-warn" />
              <strong>Streamer.bot</strong>
            </div>
            <div className="sb-toast-desc">Error connecting to Streamer.bot.</div>
          </div>
          <button
            type="button"
            className="sb-toast-close"
            aria-label="Close"
            onClick={() => setSbErrorDismissed(true)}
          >
            <X size={14} />
          </button>
        </div>
      )}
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
