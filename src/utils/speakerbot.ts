import { ChatItem, ChatSettings } from '../types';

const MAX_TTS_LENGTH = 240;
const MAX_QUEUE_SIZE = 20;

let activeWs: WebSocket | null = null;
let activeUrl = '';
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempt = 0;
const pendingQueue: string[] = [];

function normalizeTtsText(raw: string): string {
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= MAX_TTS_LENGTH) return collapsed;
  return `${collapsed.slice(0, MAX_TTS_LENGTH - 1)}…`;
}

function flushQueue(ws: WebSocket): void {
  while (pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
    const payload = pendingQueue.shift();
    if (payload) {
      ws.send(payload);
    }
  }
}

function ensureConnection(url: string): WebSocket | null {
  if (activeWs && activeUrl === url) {
    if (activeWs.readyState === WebSocket.OPEN || activeWs.readyState === WebSocket.CONNECTING) {
      return activeWs;
    }
  }

  if (activeWs && activeUrl !== url) {
    if (activeWs.readyState === WebSocket.OPEN || activeWs.readyState === WebSocket.CONNECTING) {
      activeWs.close();
    }
    activeWs = null;
  }

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  activeUrl = url;

  try {
    const ws = new WebSocket(url);
    activeWs = ws;

    ws.onopen = () => {
      reconnectAttempt = 0;
      flushQueue(ws);
    };

    ws.onerror = () => {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    };

    ws.onclose = () => {
      if (activeWs === ws) {
        activeWs = null;
      }
      if (pendingQueue.length > 0 && !reconnectTimer) {
        const delay = Math.min(30000, 1000 * Math.pow(2, reconnectAttempt));
        reconnectAttempt += 1;
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          ensureConnection(activeUrl);
        }, delay);
      }
    };

    return ws;
  } catch {
    // Ignore SecurityError (e.g. ws:// blocked in strict HTTPS context) or invalid URL
    activeWs = null;
    return null;
  }
}

export function speakWithSpeakerbot(
  settings: ChatSettings,
  item: Pick<ChatItem, 'kind' | 'username' | 'text' | 'eventTitle'>
): void {
  if (!settings.showSpeakerbot) return;
  if (item.kind === 'message' && !settings.speakerChatRead) return;
  if (item.kind === 'event' && !settings.speakerEventRead) return;

  const template = settings.speakerChatTemplate || '{user} said {message}';
  const rawText =
    item.kind === 'event'
      ? `${item.username} ${item.eventTitle || ''} ${item.text || ''}`
      : template.replace(/\{user\}/g, item.username).replace(/\{message\}/g, item.text);

  const text = normalizeTtsText(rawText);
  if (!text) return;

  const payload = JSON.stringify({
    request: 'Speak',
    voice: settings.speakerVoiceAlias || undefined,
    message: text,
  });

  const url = `ws://${settings.speakerHost}:${settings.speakerPort}/`;
  const ws = ensureConnection(url);
  if (!ws) return;

  if (ws.readyState === WebSocket.OPEN) {
    ws.send(payload);
  } else {
    if (pendingQueue.length >= MAX_QUEUE_SIZE) {
      pendingQueue.shift();
    }
    pendingQueue.push(payload);
  }
}

export function disconnectSpeakerbot(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  pendingQueue.length = 0;
  reconnectAttempt = 0;
  if (activeWs) {
    const ws = activeWs;
    activeWs = null;
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
      ws.close();
    }
  }
}
