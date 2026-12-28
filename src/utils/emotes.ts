const globalEmoteMap = new Map<string, string>();
const channelEmoteMap = new Map<string, string>();
let globalLoaded = false;
let loadedBroadcasterId = '';

export function loadGlobalEmotes(): void {
  if (globalLoaded) return;
  globalLoaded = true;

  // 7TV global emotes
  fetch('https://7tv.io/v3/emote-sets/global')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const emotes = Array.isArray(data?.emotes) ? data.emotes : [];
      for (const e of emotes) {
        if (e?.name && e?.id) {
          globalEmoteMap.set(e.name, `https://cdn.7tv.app/emote/${e.id}/2x.webp`);
        }
      }
    })
    .catch(() => {});

  // BTTV global emotes
  fetch('https://api.betterttv.net/3/cached/emotes/global')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const emotes = Array.isArray(data) ? data : [];
      for (const e of emotes) {
        if (e?.code && e?.id && !globalEmoteMap.has(e.code)) {
          globalEmoteMap.set(e.code, `https://cdn.betterttv.net/emote/${e.id}/2x`);
        }
      }
    })
    .catch(() => {});

  // FFZ global emotes
  fetch('https://api.frankerfacez.com/v1/set/global')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const sets = data?.sets && typeof data.sets === 'object' ? Object.values(data.sets) : [];
      for (const set of sets as any[]) {
        const emoticons = Array.isArray(set?.emoticons) ? set.emoticons : [];
        for (const e of emoticons) {
          const url = e?.urls?.['2'] || e?.urls?.['1'];
          if (e?.name && url && !globalEmoteMap.has(e.name)) {
            globalEmoteMap.set(e.name, url.startsWith('//') ? `https:${url}` : url);
          }
        }
      }
    })
    .catch(() => {});
}

export function loadChannelEmotes(broadcasterId: string): void {
  const id = broadcasterId.trim();
  if (!id || id === loadedBroadcasterId) return;
  loadedBroadcasterId = id;

  // 7TV channel emotes
  fetch(`https://7tv.io/v3/users/twitch/${encodeURIComponent(id)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const emotes = Array.isArray(data?.emote_set?.emotes) ? data.emote_set.emotes : [];
      for (const e of emotes) {
        if (e?.name && e?.id) {
          channelEmoteMap.set(e.name, `https://cdn.7tv.app/emote/${e.id}/2x.webp`);
        }
      }
    })
    .catch(() => {});

  // BTTV channel + shared emotes
  fetch(`https://api.betterttv.net/3/cached/users/twitch/${encodeURIComponent(id)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const all = [
        ...(Array.isArray(data?.channelEmotes) ? data.channelEmotes : []),
        ...(Array.isArray(data?.sharedEmotes) ? data.sharedEmotes : []),
      ];
      for (const e of all) {
        if (e?.code && e?.id && !channelEmoteMap.has(e.code)) {
          channelEmoteMap.set(e.code, `https://cdn.betterttv.net/emote/${e.id}/2x`);
        }
      }
    })
    .catch(() => {});

  // FFZ channel emotes
  fetch(`https://api.frankerfacez.com/v1/room/id/${encodeURIComponent(id)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const sets = data?.sets && typeof data.sets === 'object' ? Object.values(data.sets) : [];
      for (const set of sets as any[]) {
        const emoticons = Array.isArray(set?.emoticons) ? set.emoticons : [];
        for (const e of emoticons) {
          const url = e?.urls?.['2'] || e?.urls?.['1'];
          if (e?.name && url && !channelEmoteMap.has(e.name)) {
            channelEmoteMap.set(e.name, url.startsWith('//') ? `https:${url}` : url);
          }
        }
      }
    })
    .catch(() => {});
}

export function getEmoteUrl(word: string, itemEmotes?: Record<string, string>): string | undefined {
  if (itemEmotes && itemEmotes[word]) return itemEmotes[word];
  return channelEmoteMap.get(word) || globalEmoteMap.get(word);
}
