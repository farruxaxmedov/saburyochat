import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Upload,
  RotateCcw,
  Sliders,
  Settings,
  AlignJustify,
  List,
  Columns3,
  ChevronRight,
  Link2,
  MessageSquare,
  Gift,
  Bell,
  Zap,
} from 'lucide-react';
import {
  ChatItem,
  ChatSettings,
  DEFAULT_SETTINGS,
  HypeTrainState,
  Platform,
  PlatformStats,
  Skin,
  LayoutMode,
  AnimationMode,
  TwitchGoalState,
} from '../types';
import { serializeSettingsToUrl, parseSettingsFromUrl } from '../utils/settingsUrl';
import { resolveSendPlatform } from '../utils/platform';
import { playNotificationSound } from '../utils/sound';
import { tr } from '../utils/i18n';
import { ChatWidget } from './ChatWidget';
import { StreamerbotToast } from './StreamerbotToast';
import {
  StreamerbotIcon,
  SpeakerbotIcon,
  TwitchIcon,
  YouTubeIcon,
  KickIcon,
  TikTokIcon,
  StreamElementsIcon,
  StreamlabsIcon,
} from './PlatformIcons';

interface Props {
  settings: ChatSettings;
  onChange: (next: ChatSettings) => void;
  items: ChatItem[];
  stats: PlatformStats;
  hypeTrain?: HypeTrainState | null;
  twitchGoals?: TwitchGoalState[];
  sbConnected: boolean;
  tikfinityConnected: boolean;
  pushItem: (item: Omit<ChatItem, 'id' | 'timestamp'>) => void;
  sendChatMessage: (text: string, platform: Platform) => void;
  removeItem: (id: string) => void;
}

export const Configurator: React.FC<Props> = ({
  settings,
  onChange,
  items,
  stats,
  hypeTrain,
  twitchGoals,
  sbConnected,
  tikfinityConnected,
  pushItem,
  sendChatMessage,
  removeItem,
}) => {
  const [ytEmotes, setYtEmotes] = useState<Array<{ code: string; url: string }>>(() => {
    try {
      const raw = localStorage.getItem('saburyochat_yt_emotes');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const handleAddYtEmote = () => {
    const code = window.prompt('Emote code (e.g. :pog:):')?.trim();
    if (!code) return;
    const url = window.prompt('Emote image URL (https://...):')?.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      alert('Please enter a valid http:// or https:// image URL.');
      return;
    }
    const next = [...ytEmotes, { code, url }];
    setYtEmotes(next);
    try {
      localStorage.setItem('saburyochat_yt_emotes', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleRemoveYtEmote = (index: number) => {
    const next = ytEmotes.filter((_, i) => i !== index);
    setYtEmotes(next);
    try {
      localStorage.setItem('saburyochat_yt_emotes', JSON.stringify(next));
    } catch {
      // ignore
    }
  };
  const [copied, setCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);
  const [availableFonts, setAvailableFonts] = useState<string[]>([
    'DM Sans',
    'Inter',
    'Roboto',
    'Montserrat',
    'Poppins',
    'Open Sans',
    'Fira Code',
    'JetBrains Mono',
    'Segoe UI',
    'Arial',
  ]);
  const [fontsLoaded, setFontsLoaded] = useState(false);

  const handleLoadSystemFonts = async () => {
    try {
      const q = (window as unknown as { queryLocalFonts?: () => Promise<Array<{ family: string }>> })
        .queryLocalFonts;
      if (typeof q === 'function') {
        const local = await q();
        const unique = Array.from(new Set(local.map((f) => f.family))).sort((a, b) =>
          a.localeCompare(b)
        );
        if (unique.length > 0) {
          setAvailableFonts(unique);
          setFontsLoaded(true);
          return;
        }
      }
    } catch {
      // Fallback to default curated list if permission denied or unsupported
    }
    setFontsLoaded(true);
  };

  const set = <K extends keyof ChatSettings>(key: K, value: ChatSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const handleCopyUrl = async () => {
    const url = serializeSettingsToUrl(settings);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this URL:', url);
    }
  };

  const handleSendMessage = useCallback(
    (text: string) => {
      sendChatMessage(text, resolveSendPlatform(settings));
    },
    [sendChatMessage, settings]
  );

  const handleReset = () => {
    if (!window.confirm('Reset all settings to factory defaults?')) return;
    try {
      localStorage.removeItem('saburyochat_settings_v1');
      localStorage.removeItem('saburyochat_yt_emotes');
    } catch {
      // ignore
    }
    setYtEmotes([]);
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    onChange({ ...DEFAULT_SETTINGS });
  };

  const handleImport = () => {
    try {
      const parsedUrl = new URL(importText.trim());
      onChange(parseSettingsFromUrl(parsedUrl.search));
      setImportOpen(false);
      setImportText('');
    } catch {
      alert('Please paste a valid Saburyochat URL');
    }
  };

  const platforms = [
    { key: 'showTwitch' as const, label: 'Twitch', color: '#9146ff', icon: <TwitchIcon /> },
    { key: 'showYouTube' as const, label: 'YouTube', color: '#ff0033', icon: <YouTubeIcon /> },
    { key: 'showKick' as const, label: 'Kick', color: '#53fc18', icon: <KickIcon /> },
    { key: 'showTikTok' as const, label: 'TikTok', color: '#ff2c55', icon: <TikTokIcon /> },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-header-centered">
          <div className="brand-pill">
            SaburYO<span>chat</span>
          </div>
          <p className="brand-subtitle">
            {tr(
              settings.lang,
              'Multistream chat & events widget for OBS',
              'Мультистрим-виджет чата и событий для OBS'
            )}
          </p>
          <div className="lang-quick-switch">
            <button
              type="button"
              className={settings.lang === 'en' ? 'active' : ''}
              onClick={() => set('lang', 'en')}
            >
              EN
            </button>
            <button
              type="button"
              className={settings.lang === 'ru' ? 'active' : ''}
              onClick={() => set('lang', 'ru')}
            >
              RU
            </button>
          </div>
        </div>

        <div className="sidebar-scroll">
          <div className="section-label">
            <span>{tr(settings.lang, 'INTEGRATIONS', 'ИНТЕГРАЦИИ')}</span>
          </div>

          {/* Streamer.bot */}
          <details className="panel" open>
            <summary className="panel-title">
              <span className="title-left">
                <StreamerbotIcon />
                <span className="title-meta">
                  <span className="title-name">Streamer.bot</span>
                  <span className={`title-status ${sbConnected ? 'is-on' : 'is-off'}`}>
                    <span className={`status-dot-sm ${sbConnected ? 'ok' : 'off'}`} />
                    {sbConnected
                      ? tr(settings.lang, 'Connected', 'Подключено')
                      : tr(settings.lang, 'Disconnected', 'Отключено')}
                  </span>
                </span>
              </span>
              <span className="title-right">
                <ChevronRight size={16} className="chev" />
              </span>
            </summary>

            <div className="panel-body">
              <div className="field-row">
                <label>{tr(settings.lang, 'Server IP', 'IP сервера')}</label>
                <input
                  value={settings.sbHost}
                  onChange={(e) => set('sbHost', e.target.value)}
                  placeholder="127.0.0.1"
                />
              </div>
              <div className="field-row">
                <label>{tr(settings.lang, 'Port', 'Порт')}</label>
                <input
                  type="number"
                  value={settings.sbPort}
                  onChange={(e) => set('sbPort', Number(e.target.value))}
                />
              </div>
              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Secure Connection (WSS)', 'Защищённое соединение (WSS)')}</label>
                  <small>
                    {tr(
                      settings.lang,
                      'Enable only if Streamer.bot is on a remote HTTPS/TLS server.',
                      'Включайте только если Streamer.bot запущен на удалённом HTTPS/TLS-сервере.'
                    )}
                  </small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.sbWss}
                    onChange={(e) => set('sbWss', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>
            </div>
          </details>

          {/* Speaker.bot */}
          <details className="panel">
            <summary className="panel-title">
              <span className="title-left">
                <SpeakerbotIcon />
                <span className="title-meta">
                  <span className="title-name">Speaker.bot</span>
                  <span className={`title-status ${settings.showSpeakerbot ? 'is-on' : 'is-off'}`}>
                    <span className={`status-dot-sm ${settings.showSpeakerbot ? 'ok' : 'off'}`} />
                    {settings.showSpeakerbot
                      ? tr(settings.lang, 'Enabled', 'Вкл.')
                      : tr(settings.lang, 'Disabled', 'Выкл.')}
                  </span>
                </span>
              </span>
              <span className="title-right" onClick={(e) => e.stopPropagation()}>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showSpeakerbot}
                    onChange={(e) => set('showSpeakerbot', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
                <ChevronRight size={16} className="chev" />
              </span>
            </summary>
            <div className="panel-body">
              <div className="field-row">
                <label>Status</label>
                <span className="status-dot off" title="Disconnected" />
              </div>

              <div className="field-row">
                <label>Server IP</label>
                <input
                  value={settings.speakerHost}
                  onChange={(e) => set('speakerHost', e.target.value)}
                  placeholder="127.0.0.1"
                />
              </div>

              <div className="field-row">
                <label>Port</label>
                <input
                  type="number"
                  value={settings.speakerPort}
                  onChange={(e) => set('speakerPort', Number(e.target.value))}
                />
              </div>

              <div className="field-row">
                <label>Enable Chat Read</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.speakerChatRead}
                    onChange={(e) => set('speakerChatRead', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <label>Enable Events Read</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.speakerEventRead}
                    onChange={(e) => set('speakerEventRead', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>Voice Alias</label>
                  <small>
                    Set in <em>Settings -&gt; Voice Alias</em> on Speaker.bot
                  </small>
                </div>
                <input
                  value={settings.speakerVoiceAlias}
                  onChange={(e) => set('speakerVoiceAlias', e.target.value)}
                  placeholder="For example, Maria"
                />
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>Chat Message Template</label>
                  <small>
                    Variables are <em>{'{user}'}</em> and <em>{'{message}'}</em>
                  </small>
                </div>
                <input
                  value={settings.speakerChatTemplate}
                  onChange={(e) => set('speakerChatTemplate', e.target.value)}
                  placeholder="{user} said {message}"
                />
              </div>

              <div className="callout">
                <span className="callout-icon">i</span>
                <span>
                  Speaker.bot&apos;s WebSocket need to be activated and running.{' '}
                  <a href="https://speaker.bot/api/websocket" target="_blank" rel="noreferrer">
                    Follow the tutorial
                  </a>
                  .
                </span>
              </div>

              <div className="callout">
                <span className="callout-icon">i</span>
                <span>
                  You need to set a Speech Engine and a Voice Alias on Speaker.bot.{' '}
                  <a
                    href="https://speaker.bot/get-started/speech-engines"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Follow the tutorial
                  </a>
                  .
                </span>
              </div>
            </div>
          </details>

          <div className="section-label">
            <span>{tr(settings.lang, 'SETTINGS & CUSTOMIZATION', 'НАСТРОЙКИ И ОФОРМЛЕНИЕ')}</span>
          </div>

          {/* Global Settings */}
          <details className="panel">
            <summary className="panel-title">
              <span className="title-left">
                <Settings size={22} className="icon-gear" />
                <span className="title-meta">
                  <span className="title-name">{tr(settings.lang, 'Global Settings', 'Общие настройки')}</span>
                  <span className="title-sub">{tr(settings.lang, 'General, Events & Filters', 'Основные, события и фильтры')}</span>
                </span>
              </span>
              <span className="title-right">
                <ChevronRight size={16} className="chev" />
              </span>
            </summary>
            <div className="panel-body" style={{ '--switch-color': '#eab308' } as React.CSSProperties}>
              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Demonstration Mode', 'Демо-режим')}</label>
                  <small>
                    {tr(
                      settings.lang,
                      'Starts Saburyochat in test mode, throwing random messages and events',
                      'Запускает тестовые сообщения и события в предпросмотре'
                    )}
                  </small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.demoMode}
                    onChange={(e) => set('demoMode', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="divider" />

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Language', 'Язык интерфейса')}</label>
                  <small>{tr(settings.lang, "Set Saburyochat's language.", 'Выберите язык SaburyoChat.')}</small>
                </div>
                <select value={settings.lang} onChange={(e) => set('lang', e.target.value)}>
                  <option value="en">English</option>
                  <option value="ru">Русский</option>
                  <option value="de">Deutsch</option>
                  <option value="es-ES">Español</option>
                  <option value="fr-FR">Français</option>
                  <option value="pt-BR">Português (Brasil)</option>
                </select>
              </div>

              <div className="divider" />

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Scroll Bar', 'Полоса прокрутки')}</label>
                  <small>{tr(settings.lang, 'Adds a Scrollbar', 'Показывать скроллбар в ленте')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.scrollbar}
                    onChange={(e) => set('scrollbar', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="divider" />

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Sound Notifications', 'Звуковые уведомления')}</label>
                  <small>
                    {tr(
                      settings.lang,
                      'Plays an audio notification for each new message.',
                      'Проигрывает звук при каждом новом сообщении.'
                    )}
                  </small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.playSound}
                    onChange={(e) => set('playSound', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <label className="sub-label">{tr(settings.lang, '↳ Play on Chat Messages', '↳ При сообщениях чата')}</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.playSoundOnChat}
                    onChange={(e) => set('playSoundOnChat', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <label className="sub-label">{tr(settings.lang, '↳ Play on Events', '↳ При событиях')}</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.playSoundOnEvents}
                    onChange={(e) => set('playSoundOnEvents', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Sound List', 'Звук уведомления')}</label>
                  <small>{tr(settings.lang, 'Select the sound you want to play.', 'Выберите звук для воспроизведения.')}</small>
                </div>
                <select
                  value={settings.playSoundFile}
                  onChange={(e) => set('playSoundFile', e.target.value)}
                >
                  <option value="beep-digital-short">Beep Digital Short</option>
                  <option value="bubble-pop">Bubble Pop</option>
                  <option value="alert-marimba-bubble">Alert Marimba Bubble</option>
                  <option value="flight-announcement">Flight Announcement</option>
                  <option value="notification-bell-alert">Notification Bell Alert</option>
                  <option value="notification-digital-chime">Notification Digital Chime</option>
                  <option value="organic-pop">Organic Pop</option>
                  <option value="pop-bottle-opening">Pop Bottle Opening</option>
                  <option value="positive-notification-digital-beep">Positive Digital Beep</option>
                  <option value="retro-game">Retro Game</option>
                  <option value="ui-alert-synth-beep">UI Alert Synth Beep</option>
                  <option value="ui-ding">UI Ding</option>
                </select>
              </div>

              <div className="field-row">
                <label>{tr(settings.lang, 'Volume', 'Громкость')}</label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.playSoundVolume}
                  onChange={(e) => set('playSoundVolume', Number(e.target.value))}
                />
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Group Every', 'Группировать каждые')}</label>
                  <small>{tr(settings.lang, 'Plays the notification again if several messages arrive in a row without a pause.', 'Повторяет звук, если несколько сообщений приходят подряд без паузы.')}</small>
                </div>
                <input
                  type="number"
                  min={1}
                  value={settings.playMsgBatch}
                  onChange={(e) => set('playMsgBatch', Number(e.target.value))}
                />
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Silence Interval', 'Интервал тишины')}</label>
                  <small>{tr(settings.lang, 'Time without new messages before a pending notification plays.', 'Пауза без новых сообщений перед следующим звуковым уведомлением.')}</small>
                </div>
                <input
                  type="number"
                  min={0}
                  value={settings.playMsgSilence}
                  onChange={(e) => set('playMsgSilence', Number(e.target.value))}
                />
              </div>

              <button
                type="button"
                className="btn-secondary btn-full"
                onClick={() => {
                  playNotificationSound(
                    { ...settings, playSound: true, playSoundOnEvents: true, playMsgSilence: 0 },
                    true
                  );
                  pushItem({
                    platform: 'twitch',
                    kind: 'event',
                    eventTitle: tr(settings.lang, 'Test Notification', 'Тестовое уведомление'),
                    username: 'SaburyoChat',
                    color: '#7c3aed',
                    badges: ['MOD'],
                    text: tr(settings.lang, 'Notification sound & preview test!', 'Проверка звука и уведомления!'),
                  });
                }}
              >
                {tr(settings.lang, 'Test Notification', 'Проверить уведомление')}
              </button>

              <div className="divider" />

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Highlight Messages', 'Подсвечивать упоминания')}</label>
                  <small>{tr(settings.lang, 'Highlight messages that mentions you.', 'Выделяет сообщения, в которых вас упоминают.')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.highlightMessages}
                    onChange={(e) => set('highlightMessages', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Group Chat Messages', 'Группировать сообщения')}</label>
                  <small>{tr(settings.lang, 'Consecutive messages from the same user will be grouped', 'Подряд идущие сообщения от одного пользователя будут объединяться')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.groupMessages}
                    onChange={(e) => set('groupMessages', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <label>{tr(settings.lang, 'Avatars', 'Аватары')}</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showAvatars}
                    onChange={(e) => set('showAvatars', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <label>{tr(settings.lang, 'Timestamps', 'Время сообщений')}</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showTimestamps}
                    onChange={(e) => set('showTimestamps', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <label className="sub-label">↳ AM/PM</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.ampm}
                    onChange={(e) => set('ampm', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <label>{tr(settings.lang, 'Badges', 'Значки (бейджи)')}</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showBadges}
                    onChange={(e) => set('showBadges', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Ignore Commands', 'Игнорировать команды')}</label>
                  <small>{tr(settings.lang, 'Ignores texts starting with "!"', 'Скрывает сообщения, начинающиеся с «!»')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.ignoreCommands}
                    onChange={(e) => set('ignoreCommands', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Ignore Chatters', 'Игнорировать пользователей')}</label>
                  <small>{tr(settings.lang, 'Separate the usernames by commas. eg.: Streamlabs,Streamelements', 'Ники через запятую, например: streamlabs,streamelements')}</small>
                </div>
                <input
                  value={settings.ignoreChatters}
                  onChange={(e) => set('ignoreChatters', e.target.value)}
                />
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Hide Messages', 'Скрывать сообщения (сек)')}</label>
                  <small>{tr(settings.lang, 'Hides messages and events after a certain amount of seconds. Setting at zero disables it', 'Скрывает сообщения и события через указанное число секунд (0 — отключено)')}</small>
                </div>
                <input
                  type="number"
                  min={0}
                  value={settings.hideAfterSec}
                  onChange={(e) => set('hideAfterSec', Number(e.target.value))}
                />
              </div>

              <div className="divider" />

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Platform', 'Иконки платформ')}</label>
                  <small>{tr(settings.lang, 'Shows the platforms logos.', 'Показывать логотипы платформ.')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showPlatformIcons}
                    onChange={(e) => set('showPlatformIcons', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Platform Statistics', 'Статистика платформ')}</label>
                  <small>{tr(settings.lang, 'Shows all platform statistics.', 'Показывать счётчики зрителей и лайков.')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showStatsBar}
                    onChange={(e) => set('showStatsBar', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label className="sub-label">{tr(settings.lang, '↳ Combine Platform Viewers', '↳ Объединить зрителей')}</label>
                  <small>{tr(settings.lang, 'Combine the viewer counts from all enabled platforms.', 'Суммирует зрителей со всех включённых платформ.')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.combineViewers}
                    onChange={(e) => set('combineViewers', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="divider" />

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Moderation Buttons', 'Кнопки модерации')}</label>
                  <small>{tr(settings.lang, 'Adds buttons for moderator actions.', 'Добавляет кнопки удаления сообщений.')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.chatModeration}
                    onChange={(e) => set('chatModeration', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Chat Field', 'Поле ввода в чате')}</label>
                  <small>{tr(settings.lang, 'Adds a chat field for you to type in your chat.', 'Добавляет строку ввода прямо в виджет.')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.chatField}
                    onChange={(e) => set('chatField', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="callout">
                <span className="callout-icon">i</span>
                <span>
                  {tr(settings.lang, 'The Chat Field also accepts', 'Поле ввода также поддерживает')}{' '}
                  <strong>/commands</strong>.
                </span>
              </div>

              <div className="divider" />

              <div className="field-row">
                <label>{tr(settings.lang, 'Image Embedding Filter', 'Фильтр доменов картинок')}</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.imageEmbeddingFilter}
                    onChange={(e) => set('imageEmbeddingFilter', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-info" style={{ maxWidth: '100%' }}>
                <small>
                  {tr(
                    settings.lang,
                    'If enabled, only images from the domains below are allowed to be embedded images. Separate them by commas.',
                    'Если включено, встраиваются картинки только с указанных ниже доменов (через запятую).'
                  )}{' '}
                  <strong>{tr(settings.lang, 'e.g:', 'Напр.:')} <em>imgur.com,tenor.com,giphy.com</em></strong>
                </small>
              </div>

              <input
                className="full-input"
                value={settings.imageEmbeddingFilterDomains}
                onChange={(e) => set('imageEmbeddingFilterDomains', e.target.value)}
                placeholder="imgur.com,tenor.com,giphy.com"
              />
            </div>
          </details>

          {/* Visual Styles */}
          <details className="panel">
            <summary className="panel-title">
              <span className="title-left">
                <Sliders size={22} className="icon-style" />
                <span className="title-meta">
                  <span className="title-name">{tr(settings.lang, 'Visual Styles', 'Внешний вид')}</span>
                  <span className="title-sub">
                    {tr(settings.lang, 'Theme: Black & Gold', 'Тема: Black & Gold')} • {tr(settings.lang, 'Skin', 'Скин')}: {settings.skin}
                  </span>
                </span>
              </span>
              <span className="title-right">
                <ChevronRight size={16} className="chev" />
              </span>
            </summary>
            <div className="panel-body" style={{ '--switch-color': '#fb714c' } as React.CSSProperties}>
              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Skins', 'Скины')}</label>
                  <small>{tr(settings.lang, 'Changes Saburyochat visuals using "SKINS"', 'Меняет оформление чата')}</small>
                </div>
                <select
                  value={settings.skin}
                  onChange={(e) => set('skin', e.target.value as Skin)}
                >
                  <option value="neon-glass">Neon Glass</option>
                  <option value="minimal">Minimal</option>
                  <option value="bubbles">Bubbles</option>
                  <option value="cyber">Cyber</option>
                  <option value="kimballs">Kimballs</option>
                  <option value="nutting">Nutting</option>
                  <option value="star-wars">Star Wars</option>
                </select>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Font Family', 'Шрифт')}</label>
                  <small>{tr(settings.lang, "Changes Saburyochat's font", 'Меняет шрифт сообщений')}</small>
                </div>
                <input
                  list="font-family-list"
                  value={settings.fontFamily}
                  onChange={(e) => set('fontFamily', e.target.value)}
                  placeholder="DM Sans"
                />
                <datalist id="font-family-list">
                  {availableFonts.map((font) => (
                    <option key={font} value={font} />
                  ))}
                </datalist>
              </div>

              <button
                type="button"
                className="btn-secondary btn-full"
                onClick={handleLoadSystemFonts}
              >
                {fontsLoaded
                  ? tr(settings.lang, `A Loaded ${availableFonts.length} Fonts`, `A Загружено шрифтов: ${availableFonts.length}`)
                  : tr(settings.lang, 'A Load System Fonts', 'A Загрузить системные шрифты')}
              </button>

              <div className="divider" />

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Size', 'Размер')} ({Math.round(settings.fontSize * 100)}%)</label>
                  <small>{tr(settings.lang, "Changes Saburyochat's size", 'Меняет масштаб текста в чате')}</small>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.8}
                  step={0.05}
                  value={settings.fontSize}
                  onChange={(e) => set('fontSize', Number(e.target.value))}
                />
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Text Outline', 'Обводка текста')}</label>
                  <small>{tr(settings.lang, 'Adds a text outline to messages for better visibility', 'Добавляет контур тексту для лучшей читаемости')}</small>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.textOutline}
                    onChange={(e) => set('textOutline', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label>{tr(settings.lang, 'Background Color', 'Цвет фона')}</label>
                  <small>{tr(settings.lang, "Changes Saburyochat's background color", 'Меняет цвет подложки чата')}</small>
                </div>
                <input
                  type="color"
                  value={settings.chatBackground}
                  onChange={(e) => set('chatBackground', e.target.value)}
                />
              </div>

              <div className="field-row">
                <div className="field-info">
                  <label className="sub-label">{tr(settings.lang, '↳ Background Opacity', '↳ Прозрачность фона')}</label>
                  <small>{tr(settings.lang, "Changes Saburyochat's background color opacity", 'Меняет прозрачность подложки')}</small>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.chatBackgroundOpacity}
                  onChange={(e) => set('chatBackgroundOpacity', Number(e.target.value))}
                />
              </div>

              <div className="divider" />

              <div className="field-row">
                <label>{tr(settings.lang, 'Layout', 'Макет')}</label>
                <div className="segmented">
                  {(
                    [
                      ['vertical', <AlignJustify size={14} />, tr(settings.lang, 'Vertical', 'Вертикальный')],
                      ['one-line', <List size={14} />, tr(settings.lang, 'One Line', 'В одну строку')],
                      ['horizontal', <Columns3 size={14} />, tr(settings.lang, 'Horizontal', 'Горизонтальный')],
                    ] as [LayoutMode, React.ReactNode, string][]
                  ).map(([mode, icon, title]) => (
                    <button
                      key={mode}
                      type="button"
                      title={title}
                      className={settings.layout === mode ? 'active' : ''}
                      onClick={() => set('layout', mode)}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-row">
                <label>{tr(settings.lang, 'Animation', 'Анимация')}</label>
                <select
                  value={settings.animation}
                  onChange={(e) => set('animation', e.target.value as AnimationMode)}
                >
                  <option value="slideUp">{tr(settings.lang, 'Slide Up', 'Сдвиг вверх')}</option>
                  <option value="fadeIn">{tr(settings.lang, 'Fade In', 'Плавное появление')}</option>
                  <option value="popIn">{tr(settings.lang, 'Pop In', 'Выскакивание')}</option>
                  <option value="none">{tr(settings.lang, 'No Animations', 'Без анимации')}</option>
                </select>
              </div>

              <div className="field-row">
                <label>{tr(settings.lang, 'Orientation', 'Ориентация')}</label>
              </div>

              <div className="field-row">
                <label className="sub-label">{tr(settings.lang, '↳ Text Alignment', '↳ Выравнивание текста')}</label>
                <select
                  value={settings.textAlignment}
                  onChange={(e) =>
                    set('textAlignment', e.target.value as 'ltr' | 'rtl' | 'cc')
                  }
                >
                  <option value="ltr">{tr(settings.lang, 'Left to Right', 'Слева направо')}</option>
                  <option value="rtl">{tr(settings.lang, 'Right to Left', 'Справа налево')}</option>
                  <option value="cc">{tr(settings.lang, 'Centered', 'По центру')}</option>
                </select>
              </div>

              <div className="field-row">
                <label className="sub-label">{tr(settings.lang, '↳ New Messages', '↳ Новые сообщения')}</label>
                <select
                  value={settings.newMessagesFrom}
                  onChange={(e) =>
                    set('newMessagesFrom', e.target.value as 'btt' | 'ttb' | 'twitch-chat')
                  }
                >
                  <option value="btt">{tr(settings.lang, 'Bottom to Top', 'Снизу вверх')}</option>
                  <option value="ttb">{tr(settings.lang, 'Top to Bottom', 'Сверху вниз')}</option>
                  <option value="twitch-chat">{tr(settings.lang, 'Same as Twitch chat', 'Как в чате Twitch')}</option>
                </select>
              </div>

              <div className="callout">
                <span className="callout-icon">i</span>
                <span>
                  {tr(settings.lang, 'Chat Orientation', 'Ориентация чата')}{' '}
                  <strong>
                    {tr(
                      settings.lang,
                      'will not work if Chat Layout is set to',
                      'не работает, если выбран макет'
                    )}{' '}
                    <u>{tr(settings.lang, 'Horizontal', 'Горизонтальный')}</u>
                  </strong>.
                </span>
              </div>
            </div>
          </details>

          <div className="section-label">
            <span>{tr(settings.lang, 'STREAMING PLATFORMS', 'СТРИМИНГ-ПЛАТФОРМЫ')}</span>
          </div>

          {/* Platforms */}
          <div className="panel-grid-2">
          {platforms.map((p) => (
            <details key={p.key} className="panel panel-compact">
              <summary className="panel-title">
                <span className="title-left">
                  {p.icon}
                  <span className="title-meta">
                    <span className="title-name">{p.label}</span>
                    <span className={`title-status ${settings[p.key] ? 'is-on' : 'is-off'}`}>
                      <span className={`status-dot-sm ${settings[p.key] ? 'ok' : 'off'}`} />
                      {settings[p.key] ? tr(settings.lang, 'Enabled', 'Вкл') : tr(settings.lang, 'Off', 'Выкл')}
                    </span>
                  </span>
                </span>
                <span className="title-right" onClick={(e) => e.stopPropagation()}>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={settings[p.key]}
                      onChange={(e) => set(p.key, e.target.checked)}
                    />
                    <span className="slider" />
                  </label>
                  <ChevronRight size={15} className="chev" />
                </span>
              </summary>

              <div className="panel-body" style={{ '--switch-color': p.color } as React.CSSProperties}>
                {p.key === 'showTwitch' ? (
                  <>
                    {(
                      [
                        ['showTwitchMessages', tr(settings.lang, 'Chat', 'Чат'), ''],
                        ['showTwitchFollows', tr(settings.lang, 'Followers', 'Подписчики (фоллоу)'), ''],
                        ['showTwitchBits', tr(settings.lang, 'Bits', 'Битсы (Bits)'), ''],
                        ['showTwitchAnnouncements', tr(settings.lang, 'Announcements', 'Объявления'), ''],
                        ['showTwitchWatchStreak', tr(settings.lang, 'Watch Streaks', 'Серии просмотров'), ''],
                        ['showTwitchSubs', tr(settings.lang, 'Subscriptions', 'Подписки'), ''],
                        ['showTwitchGiftedSubs', tr(settings.lang, '↳ Gifted Subs', '↳ Подарочные подписки'), ''],
                        ['showTwitchMassGiftedSubs', tr(settings.lang, '↳ Gifted Bomb', '↳ Массовые подарки'), tr(settings.lang, 'Shows when a user gifted subs massively.', 'Показывает, когда зритель дарит много подписок.')],
                        ['showTwitchGiftedSubsUserTrain', tr(settings.lang, '↳ Gifted Bomb Train', '↳ Список получателей'), tr(settings.lang, 'Shows the list of users gifted by the gifted bomb.', 'Показывает список получивших подарочные подписки.')],
                        ['showTwitchRewardRedemptions', tr(settings.lang, 'Channel Point Rewards', 'Награды за баллы канала'), ''],
                        ['showTwitchPowerUpRedemptions', tr(settings.lang, 'Power-up Redemptions', 'Активация Power-up'), ''],
                        ['enableTwitchPowerUpEffects', tr(settings.lang, '↳ Enable Power-up Effects', '↳ Эффекты Power-up'), ''],
                        ['enableTwitchPowerUpNotifications', tr(settings.lang, '↳ Enable Power-up Notifications', '↳ Уведомления Power-up'), tr(settings.lang, 'Disable this if you want the effects only, with no event notifications', 'Отключите, если нужны только эффекты без уведомлений')],
                        ['showTwitchRaids', tr(settings.lang, 'Raids', 'Рейды'), ''],
                        ['showTwitchSharedChat', tr(settings.lang, 'Shared Chat', 'Общий чат (Shared Chat)'), ''],
                        ['showTwitchPronouns', tr(settings.lang, 'Pronouns', 'Местоимения'), tr(settings.lang, 'Shows Pronouns to those whom enabled them on Twitch chat.', 'Показывает местоимения, если они включены у зрителя в Twitch.')],
                        ['showTwitchViewers', tr(settings.lang, 'Statistics', 'Статистика'), tr(settings.lang, 'Shows Twitch Viewers.', 'Показывает число зрителей Twitch.')],
                      ] as const
                    ).map(([k, lbl, hint]) => (
                      <div key={k} className="field-row">
                        <div className="field-info">
                          <label>{lbl}</label>
                          {hint && <small>{hint}</small>}
                        </div>
                        <label className="switch">
                          <input
                            type="checkbox"
                            checked={settings[k]}
                            onChange={(e) => set(k, e.target.checked)}
                          />
                          <span className="slider" />
                        </label>
                      </div>
                    ))}

                    <div className="divider" />
                    <div className="field-row"><label>{tr(settings.lang, 'Hype Train', 'Хайповоз (Hype Train)')}</label></div>
                    <div className="field-row">
                      <div className="field-info">
                        <label className="sub-label">{tr(settings.lang, '↳ Hype Train Event', '↳ События хайповоза')}</label>
                        <small>{tr(settings.lang, 'Shows when a Hype Train event starts, levels up and ends.', 'Показывает старт, уровни и завершение хайповоза.')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showTwitchHypeTrain}
                          onChange={(e) => set('showTwitchHypeTrain', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>
                    <div className="field-row">
                      <div className="field-info">
                        <label className="sub-label">{tr(settings.lang, '↳ Hype Train Bar', '↳ Полоса хайповоза')}</label>
                        <small>{tr(settings.lang, 'Show the Hype Train Bar under the Statistics.', 'Показывать прогресс хайповоза под статистикой.')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showTwitchHypeTrainBar}
                          onChange={(e) => set('showTwitchHypeTrainBar', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>

                    <div className="field-row"><label>{tr(settings.lang, 'Goals', 'Цели (Goals)')}</label></div>
                    <div className="field-row">
                      <div className="field-info">
                        <label className="sub-label">{tr(settings.lang, '↳ Goal Event', '↳ События целей')}</label>
                        <small>{tr(settings.lang, 'Shows when a Goal event starts, progress and completes.', 'Показывает старт, прогресс и выполнение цели.')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showTwitchGoals}
                          onChange={(e) => set('showTwitchGoals', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>
                    <div className="field-row">
                      <div className="field-info">
                        <label className="sub-label">{tr(settings.lang, '↳ Goal Bars', '↳ Полосы целей')}</label>
                        <small>{tr(settings.lang, 'Show a Goal Bar for each goal under the Statistics.', 'Показывать прогресс каждой цели под статистикой.')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showTwitchGoalsBars}
                          onChange={(e) => set('showTwitchGoalsBars', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>

                    <div className="divider" />
                    <div className="field-row">
                      <div className="field-info">
                        <label>{tr(settings.lang, '7TV Paints', 'Градиенты ников 7TV')}</label>
                        <small>{tr(settings.lang, 'Transforms the username with 7TV Paint.', 'Раскрашивает никнеймы стилями 7TV Paint.')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showTwitchSevenTVPaint}
                          onChange={(e) => set('showTwitchSevenTVPaint', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>
                    <div className="callout">
                      <span className="callout-icon">i</span>
                      <span>{tr(settings.lang, 'The user needs to have a 7TV Sub and Nametag Paint Enabled.', 'У зрителя должна быть подписка 7TV и включён Paint.')}</span>
                    </div>

                    <div className="divider" />
                    <div className="field-row">
                      <div className="field-info">
                        <label>{tr(settings.lang, 'Twitch Embedded Images', 'Картинки по ссылкам (Twitch)')}</label>
                        <small>{tr(settings.lang, 'Turn image links into embedded images in Saburyochat', 'Превращает ссылки на изображения в картинки в чате')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showTwitchEmbedImages}
                          onChange={(e) => set('showTwitchEmbedImages', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>
                  </>
                ) : p.key === 'showYouTube' ? (
                  <>
                    <div className="field-row">
                      <label>{tr(settings.lang, 'Chat', 'Чат')}</label>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showYouTubeMessages}
                          onChange={(e) => set('showYouTubeMessages', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>

                    <div className="field-row">
                      <div className="field-info">
                        <label>{tr(settings.lang, 'New Subscriber', 'Новый подписчик')}</label>
                        <small>{tr(settings.lang, 'Streamer.bot polls your YouTube channel for new subscribers every 5 seconds and sends the data to Saburyochat.', 'Streamer.bot проверяет новых подписчиков YouTube каждые 5 секунд и передаёт их в SaburyoChat.')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showYouTubeNewSubscriber}
                          onChange={(e) => set('showYouTubeNewSubscriber', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>

                    <div className="callout">
                      <span className="callout-icon">i</span>
                      <span>
                        {tr(
                          settings.lang,
                          'You will not receive a New Subscriber event for users that have their Subscriptions Private, and/or if the Google account does not have a YouTube Channel created.',
                          'Событие нового подписчика не приходит, если у пользователя скрыты подписки или нет канала YouTube.'
                        )}
                      </span>
                    </div>

                    {(
                      [
                        ['showYouTubeSuperChats', tr(settings.lang, 'Super Chat', 'Суперчат (Super Chat)'), ''],
                        ['showYouTubeSuperStickers', tr(settings.lang, 'Super Sticker', 'Суперстикер (Super Sticker)'), ''],
                        ['showYouTubeSuperStickerGif', tr(settings.lang, '↳ Enable Super Sticker Image', '↳ Картинка суперстикера'), ''],
                        ['showYouTubeMemberships', tr(settings.lang, 'Membership', 'Спонсорство (Membership)'), ''],
                        ['showYouTubeGiftMemberships', tr(settings.lang, '↳ Gifted Memberships', '↳ Подарочное спонсорство'), ''],
                        ['showYouTubeMembershipsTrain', tr(settings.lang, '↳ Gifted Membership Train', '↳ Список получателей'), tr(settings.lang, 'Shows the list of users gifted by the gifted bomb.', 'Показывает список получивших подарочное спонсорство.')],
                        ['showYouTubeJewels', tr(settings.lang, 'Jewels', 'Драгоценности (Jewels)'), ''],
                        ['showYouTubeStatistics', tr(settings.lang, 'Statistics', 'Статистика'), tr(settings.lang, 'Shows YouTube Viewers and Likes', 'Показывает зрителей и лайки YouTube')],
                      ] as const
                    ).map(([k, lbl, hint]) => (
                      <div key={k} className="field-row">
                        <div className="field-info">
                          <label>{lbl}</label>
                          {hint && <small>{hint}</small>}
                        </div>
                        <label className="switch">
                          <input
                            type="checkbox"
                            checked={settings[k]}
                            onChange={(e) => set(k, e.target.checked)}
                          />
                          <span className="slider" />
                        </label>
                      </div>
                    ))}

                    <div className="field-info" style={{ maxWidth: '100%' }}>
                      <label>{tr(settings.lang, 'Members Only Emotes', 'Эмодзи только для спонсоров')}</label>
                      <small>{tr(settings.lang, "You have to add member emotes manually because YouTube's API doesn't relay them to Streamer.bot.", 'Эмодзи спонсоров нужно добавлять вручную, так как API YouTube не передаёт их в Streamer.bot.')}</small>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      {ytEmotes.map((em, idx) => (
                        <button
                          key={`${em.code}-${idx}`}
                          type="button"
                          className="btn-secondary"
                          title={tr(settings.lang, `Remove ${em.code}`, `Удалить ${em.code}`)}
                          onClick={() => handleRemoveYtEmote(idx)}
                          style={{ padding: '4px 8px', fontSize: 12 }}
                        >
                          <img
                            src={em.url}
                            alt={em.code}
                            style={{ width: 18, height: 18, objectFit: 'contain' }}
                          />
                          <span>{em.code}</span>
                          <span>×</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        className="emote-add-btn"
                        title={tr(settings.lang, 'Add YouTube Member Emote', 'Добавить эмодзи спонсора YouTube')}
                        onClick={handleAddYtEmote}
                      >
                        +
                      </button>
                    </div>

                    <div className="callout">
                      <span className="callout-icon">i</span>
                      <span>
                        <strong>{tr(settings.lang, "Don't use Discord, Imgur or any temporary image hosting platforms to host your emotes.", 'Не используйте Discord, Imgur или временные хостинги картинок для эмодзи.')}</strong>{' '}
                        {tr(settings.lang, 'You could right click on the emote image on YouTube and copy the image URL.', 'Нажмите правой кнопкой по эмодзи на YouTube и скопируйте URL картинки.')}
                      </span>
                    </div>

                    <div className="divider" />

                    <div className="field-row">
                      <div className="field-info">
                        <label>{tr(settings.lang, 'YouTube Embedded Images', 'Картинки по ссылкам (YouTube)')}</label>
                        <small>{tr(settings.lang, 'Turn image links into embedded images in Saburyochat', 'Превращает ссылки на изображения в картинки в чате')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showYouTubeEmbedImages}
                          onChange={(e) => set('showYouTubeEmbedImages', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>
                  </>
                ) : p.key === 'showKick' ? (
                  <>
                    <div className="callout">
                      <span className="callout-icon">i</span>
                      <span>
                        {tr(settings.lang, 'During peak usage,', 'Во время высокой нагрузки')}{' '}
                        <strong>{tr(settings.lang, "Kick's API becomes unstable", 'API Kick работает нестабильно')}</strong>{' '}
                        {tr(settings.lang, 'and takes longer to relay events. This is not an issue with Streamer.bot or Saburyochat.', 'и передаёт события с задержкой. Это не ошибка Streamer.bot или SaburyoChat.')}
                      </span>
                    </div>

                    {(
                      [
                        ['showKickMessages', tr(settings.lang, 'Chat', 'Чат'), ''],
                        ['showKickFollows', tr(settings.lang, 'Followers', 'Подписчики (фоллоу)'), ''],
                        ['showKickKicks', tr(settings.lang, 'Kicks Gift', 'Подарки Kicks'), ''],
                        ['showKickSubs', tr(settings.lang, 'Subscriptions', 'Подписки'), ''],
                        ['showKickGiftedSubs', tr(settings.lang, '↳ Gifted Subs', '↳ Подарочные подписки'), ''],
                        ['showKickMassGiftedSubs', tr(settings.lang, '↳ Gifted Bomb', '↳ Массовые подарки'), tr(settings.lang, 'Shows when a user gifted subs massively.', 'Показывает, когда зритель дарит много подписок.')],
                        ['showKickGiftedSubsUserTrain', tr(settings.lang, '↳ Gifted Bomb Train', '↳ Список получателей'), tr(settings.lang, 'Shows the list of users gifted by the gifted bomb.', 'Показывает список получивших подарочные подписки.')],
                        ['showKickRewardRedemptions', tr(settings.lang, 'Channel Point Rewards', 'Награды за баллы канала'), ''],
                        ['showKickViewers', tr(settings.lang, 'Statistics', 'Статистика'), tr(settings.lang, 'Shows Kick Viewers', 'Показывает число зрителей Kick')],
                      ] as const
                    ).map(([k, lbl, hint]) => (
                      <div key={k} className="field-row">
                        <div className="field-info">
                          <label>{lbl}</label>
                          {hint && <small>{hint}</small>}
                        </div>
                        <label className="switch">
                          <input
                            type="checkbox"
                            checked={settings[k]}
                            onChange={(e) => set(k, e.target.checked)}
                          />
                          <span className="slider" />
                        </label>
                      </div>
                    ))}

                    <div className="divider" />

                    <div className="field-row">
                      <div className="field-info">
                        <label>{tr(settings.lang, 'Kick Embedded Images', 'Картинки по ссылкам (Kick)')}</label>
                        <small>{tr(settings.lang, 'Turn image links into embedded images in Saburyochat', 'Превращает ссылки на изображения в картинки в чате')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showKickEmbedImages}
                          onChange={(e) => set('showKickEmbedImages', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>
                  </>
                ) : p.key === 'showTikTok' ? (
                  <>
                    {(
                      [
                        ['showTikTokMessages', tr(settings.lang, 'Chat', 'Чат'), ''],
                        ['showTikTokFollows', tr(settings.lang, 'Followers', 'Подписчики (фоллоу)'), ''],
                        ['showTikTokLikes', tr(settings.lang, 'Likes', 'Лайки'), ''],
                        ['showTikTokJoins', tr(settings.lang, 'Joins', 'Входы на стрим'), ''],
                        ['showTikTokShares', tr(settings.lang, 'Shares', 'Репосты'), ''],
                        ['showTikTokGifts', tr(settings.lang, 'Gifts', 'Подарки'), ''],
                        ['showTikTokSubs', tr(settings.lang, 'SuperFans/Subscribers', 'SuperFans / Подписчики'), ''],
                      ] as const
                    ).map(([k, lbl, hint]) => (
                      <div key={k} className="field-row">
                        <div className="field-info">
                          <label>{lbl}</label>
                          {hint && <small>{hint}</small>}
                        </div>
                        <label className="switch">
                          <input
                            type="checkbox"
                            checked={settings[k]}
                            onChange={(e) => set(k, e.target.checked)}
                          />
                          <span className="slider" />
                        </label>
                      </div>
                    ))}

                    <div className="field-row">
                      <label className="sub-label">{tr(settings.lang, '↳ Fan Club Tag', '↳ Тег фан-клуба')}</label>
                      <input
                        value={settings.tiktokFanClubTag}
                        onChange={(e) => set('tiktokFanClubTag', e.target.value)}
                      />
                    </div>

                    <div className="field-row">
                      <div className="field-info">
                        <label>{tr(settings.lang, 'Statistics', 'Статистика')}</label>
                        <small>{tr(settings.lang, 'Shows TikTok Viewers and Likes', 'Показывает зрителей и лайки TikTok')}</small>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.showTikTokStatistics}
                          onChange={(e) => set('showTikTokStatistics', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>

                    <div className="divider" />

                    <div className="field-row">
                      <label>{tr(settings.lang, 'TikFinity Direct WS', 'Прямой WS TikFinity')}</label>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.tikfinityDirect}
                          onChange={(e) => set('tikfinityDirect', e.target.checked)}
                        />
                        <span className="slider" />
                      </label>
                    </div>
                    {settings.tikfinityDirect && (
                      <div className="field-row">
                        <label>
                          {tr(settings.lang, 'TikFinity Port', 'Порт TikFinity')} (
                          {tikfinityConnected ? tr(settings.lang, 'Online', 'В сети') : tr(settings.lang, 'Offline', 'Офлайн')})
                        </label>
                        <input
                          type="number"
                          value={settings.tikfinityPort}
                          onChange={(e) => set('tikfinityPort', Number(e.target.value))}
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <div className="field-info">
                    <small>Events and chat messages are received via Streamer.bot WebSocket.</small>
                  </div>
                )}
              </div>
            </details>
          ))}
          </div>

          <div className="section-label">
            <span>{tr(settings.lang, 'ALERTS & SERVICES', 'ДОНАТЫ И СЕРВИСЫ')}</span>
          </div>

          <div className="panel-grid-2">
          {/* Streamelements */}
          <details className="panel panel-compact">
            <summary className="panel-title">
              <span className="title-left">
                <StreamElementsIcon />
                <span className="title-meta">
                  <span className="title-name">StreamElements</span>
                  <span className={`title-status ${settings.showStreamelements ? 'is-on' : 'is-off'}`}>
                    <span className={`status-dot-sm ${settings.showStreamelements ? 'ok' : 'off'}`} />
                    {settings.showStreamelements ? tr(settings.lang, 'Enabled', 'Вкл') : tr(settings.lang, 'Off', 'Выкл')}
                  </span>
                </span>
              </span>
              <span className="title-right" onClick={(e) => e.stopPropagation()}>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showStreamelements}
                    onChange={(e) => set('showStreamelements', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
                <ChevronRight size={15} className="chev" />
              </span>
            </summary>

            <div className="panel-body" style={{ '--switch-color': '#2563eb' } as React.CSSProperties}>
              <div className="field-row">
                <label>{tr(settings.lang, 'Tips', 'Донаты (Tips)')}</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showStreamElementsTips}
                    onChange={(e) => set('showStreamElementsTips', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="callout">
                <span className="callout-icon">i</span>
                <span>
                  {tr(
                    settings.lang,
                    'You need to connect Streamelements to Streamer.Bot.',
                    'Нужно подключить StreamElements к Streamer.Bot.'
                  )}{' '}
                  <a
                    href="https://docs.streamer.bot/guide/integrations/streamelements"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {tr(settings.lang, 'Follow the tutorial', 'Инструкция')}
                  </a>
                  .
                </span>
              </div>
            </div>
          </details>

          {/* Streamlabs */}
          <details className="panel panel-compact">
            <summary className="panel-title">
              <span className="title-left">
                <StreamlabsIcon />
                <span className="title-meta">
                  <span className="title-name">Streamlabs</span>
                  <span className={`title-status ${settings.showStreamlabs ? 'is-on' : 'is-off'}`}>
                    <span className={`status-dot-sm ${settings.showStreamlabs ? 'ok' : 'off'}`} />
                    {settings.showStreamlabs ? tr(settings.lang, 'Enabled', 'Вкл') : tr(settings.lang, 'Off', 'Выкл')}
                  </span>
                </span>
              </span>
              <span className="title-right" onClick={(e) => e.stopPropagation()}>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showStreamlabs}
                    onChange={(e) => set('showStreamlabs', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
                <ChevronRight size={15} className="chev" />
              </span>
            </summary>

            <div className="panel-body" style={{ '--switch-color': '#5eead4' } as React.CSSProperties}>
              <div className="field-row">
                <label>{tr(settings.lang, 'Donations', 'Донаты')}</label>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={settings.showStreamlabsDonations}
                    onChange={(e) => set('showStreamlabsDonations', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              <div className="callout">
                <span className="callout-icon">i</span>
                <span>
                  {tr(
                    settings.lang,
                    'You need to connect Streamlabs to Streamer.Bot.',
                    'Нужно подключить Streamlabs к Streamer.Bot.'
                  )}{' '}
                  <a
                    href="https://docs.streamer.bot/guide/integrations/streamlabs"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {tr(settings.lang, 'Follow the tutorial', 'Инструкция')}
                  </a>
                  .
                </span>
              </div>
            </div>
          </details>
          </div>

          <div className="section-label">
            <span>{tr(settings.lang, 'TEST EVENTS', 'ТЕСТОВЫЕ СОБЫТИЯ')}</span>
          </div>

          <div className="test-events-row">
            <button
              type="button"
              className="test-event-btn"
              onClick={() =>
                pushItem({
                  kind: 'message',
                  platform: resolveSendPlatform(settings),
                  username: 'SaburYO',
                  color: '#e2b949',
                  badges: ['BROADCASTER'],
                  text: tr(
                    settings.lang,
                    'Test message from SaburYO Chat! \uD83D\uDD25',
                    'Тестовое сообщение в SaburYO Chat! \uD83D\uDD25'
                  ),
                })
              }
            >
              <MessageSquare size={14} /> {tr(settings.lang, 'Test Msg', 'Тест сообщ.')}
            </button>
            <button
              type="button"
              className="test-event-btn"
              onClick={() =>
                pushItem({
                  kind: 'event',
                  platform: 'tiktok',
                  username: '@alex_live',
                  eventTitle: tr(settings.lang, 'TikTok Gift', 'Подарок TikTok'),
                  text: tr(settings.lang, 'sent 5x Rose \uD83C\uDF39', 'отправил(а) 5x Rose \uD83C\uDF39'),
                })
              }
            >
              <Gift size={14} /> {tr(settings.lang, 'Test Gift', 'Тест подарка')}
            </button>
            <button
              type="button"
              className="test-event-btn"
              onClick={() =>
                pushItem({
                  kind: 'event',
                  platform: resolveSendPlatform(settings),
                  username: 'NewViewer',
                  eventTitle: tr(settings.lang, 'followed the channel', 'подписался(ась) на канал'),
                  text: '',
                })
              }
            >
              <Bell size={14} /> {tr(settings.lang, 'Test Follow', 'Тест фоллоу')}
            </button>
            <button
              type="button"
              className="test-event-btn"
              onClick={() =>
                pushItem({
                  kind: 'event',
                  platform: 'twitch',
                  username: 'StreamFan99',
                  eventTitle: tr(settings.lang, 'New Subscription', 'Новая подписка'),
                  text: tr(
                    settings.lang,
                    'Subscribed at Tier 1 (3 months) \uD83C\uDF89',
                    'Подписка Tier 1 (3 мес.) \uD83C\uDF89'
                  ),
                })
              }
            >
              <Zap size={14} /> {tr(settings.lang, 'Test Sub', 'Тест саба')}
            </button>
          </div>
        </div>
        <div className="sidebar-footer">
          <div className="sidebar-footer-actions">
            <button className="btn-gold" onClick={handleCopyUrl}>
              <span className="btn-gold-main">
                {copied ? <Check size={16} /> : <Link2 size={16} />}
                {copied
                  ? tr(settings.lang, 'COPIED!', 'СКОПИРОВАНО!')
                  : tr(settings.lang, 'COPY WIDGET URL', 'ССЫЛКА ДЛЯ OBS')}
              </span>
              <span className="btn-gold-sub">
                {tr(settings.lang, 'Copy to OBS Browser Source', 'Вставить в Browser Source OBS')}
              </span>
            </button>
            <button className="btn-secondary" onClick={() => setImportOpen(true)}>
              <Upload size={15} /> {tr(settings.lang, 'Import Settings', 'Импорт')}
            </button>
            <button
              className="btn-secondary"
              title={tr(settings.lang, 'Reset Settings', 'Сбросить настройки')}
              onClick={handleReset}
            >
              <RotateCcw size={15} />
            </button>
          </div>
          <div className="sidebar-copyright">
            <span>
              Made with <span className="heart">❤️</span> by <strong>SaburYO</strong>
            </span>
            <div className="social-links">
              <a href="https://www.twitch.tv/sabury0" target="_blank" rel="noreferrer" title="Twitch">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.285 0L1 3.428v15.429h5.143V24l3.428-5.143h2.572L21 10.286V0H4.285zm14.572 9.429l-3.428 3.428h-3.429l-3 3v-3H5.143V2.571h13.714v6.858zM15.429 5.143h1.714v5.143h-1.714V5.143zm-4.286 0h1.714v5.143h-1.714V5.143z"/></svg>
              </a>
              <a href="https://www.youtube.com/@saburio" target="_blank" rel="noreferrer" title="YouTube">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
              </a>
              <a href="https://www.tiktok.com/@saburau" target="_blank" rel="noreferrer" title="TikTok">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/></svg>
              </a>
              <a href="https://x.com/saburauplay" target="_blank" rel="noreferrer" title="X">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
              </a>
              <a href="https://github.com/farruxaxmedov" target="_blank" rel="noreferrer" title="GitHub">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>
              </a>
            </div>
          </div>
        </div>
      </aside>

      <main className="preview-stage">
        <ChatWidget
          settings={settings}
          items={items}
          stats={stats}
          hypeTrain={hypeTrain}
          twitchGoals={twitchGoals}
          isPreview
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
      </main>

      {importOpen && (
        <div className="modal-backdrop" onClick={() => setImportOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>{tr(settings.lang, 'Import Settings', 'Импорт настроек')}</h3>
            <input
              className="modal-input"
              placeholder={tr(
                settings.lang,
                'Paste your Saburyochat URL here...',
                'Вставьте ссылку SaburyoChat...'
              )}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setImportOpen(false)}>
                {tr(settings.lang, 'Cancel', 'Отмена')}
              </button>
              <button className="btn-primary" onClick={handleImport}>
                {tr(settings.lang, 'Import', 'Импортировать')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
