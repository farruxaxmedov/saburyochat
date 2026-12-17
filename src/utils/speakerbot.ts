import { ChatItem, ChatSettings } from '../types';

export function speakWithSpeakerbot(
  settings: ChatSettings,
  item: Pick<ChatItem, 'kind' | 'username' | 'text' | 'eventTitle'>
): void {
  if (!settings.showSpeakerbot) return;
  if (item.kind === 'message' && !settings.speakerChatRead) return;
  if (item.kind === 'event' && !settings.speakerEventRead) return;

  const template = settings.speakerChatTemplate || '{user} said {message}';
  const text =
    item.kind === 'event'
      ? `${item.username} ${item.eventTitle || ''} ${item.text || ''}`.trim()
      : template.replace(/\{user\}/g, item.username).replace(/\{message\}/g, item.text);

  if (!text) return;

  try {
    const ws = new WebSocket(`ws://${settings.speakerHost}:${settings.speakerPort}/`);
    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          request: 'Speak',
          voice: settings.speakerVoiceAlias || undefined,
          message: text,
        })
      );
      ws.close();
    };
    ws.onerror = () => {
      ws.close();
    };
  } catch {
    // Ignore connection errors when Speaker.bot is not running
  }
}
