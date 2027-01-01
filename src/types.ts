export type Platform = 'twitch' | 'tiktok' | 'youtube' | 'kick';

export type Skin = 'neon-glass' | 'minimal' | 'bubbles' | 'cyber' | 'retrowave' | 'comic' | 'kimballs' | 'nutting' | 'star-wars';
export type LayoutMode = 'vertical' | 'one-line' | 'horizontal';
export type AnimationMode = 'none' | 'slideUp' | 'fadeIn' | 'popIn';
export type TextAlignment = 'ltr' | 'rtl' | 'cc';
export type NewMessagesFrom = 'btt' | 'ttb' | 'twitch-chat';

export interface ChatSettings {
  // Connection
  sbHost: string;
  sbPort: number;
  sbWss: boolean;
  tikfinityDirect: boolean;
  tikfinityPort: number;

  // Speaker.bot
  showSpeakerbot: boolean;
  speakerHost: string;
  speakerPort: number;
  speakerChatRead: boolean;
  speakerEventRead: boolean;
  speakerVoiceAlias: string;
  speakerChatTemplate: string;

  // Mode & Global
  demoMode: boolean;
  lang: string;
  scrollbar: boolean;
  playSound: boolean;
  playSoundOnChat: boolean;
  playSoundOnEvents: boolean;
  playSoundFile: string;
  playSoundVolume: number; // 0.0 to 1.0
  playMsgBatch: number;
  playMsgSilence: number;
  highlightMessages: boolean;
  streamerName: string; // empty = use the account names from Streamer.bot
  groupMessages: boolean;
  showAvatars: boolean;
  ampm: boolean;
  ignoreCommands: boolean;
  ignoreChatters: string;
  combineViewers: boolean;
  chatModeration: boolean;
  chatField: boolean;
  imageEmbeddingFilter: boolean;
  imageEmbeddingFilterDomains: string;

  // Platforms
  showTwitch: boolean;
  showTwitchMessages: boolean;
  showTwitchFollows: boolean;
  showTwitchBits: boolean;
  showTwitchAnnouncements: boolean;
  showTwitchWatchStreak: boolean;
  showTwitchSubs: boolean;
  showTwitchGiftedSubs: boolean;
  showTwitchMassGiftedSubs: boolean;
  showTwitchGiftedSubsUserTrain: boolean;
  showTwitchRewardRedemptions: boolean;
  showTwitchPowerUpRedemptions: boolean;
  enableTwitchPowerUpEffects: boolean;
  enableTwitchPowerUpNotifications: boolean;
  showTwitchRaids: boolean;
  showTwitchSharedChat: boolean;
  showTwitchPronouns: boolean;
  showTwitchViewers: boolean;
  showTwitchHypeTrain: boolean;
  showTwitchHypeTrainBar: boolean;
  showTwitchGoals: boolean;
  showTwitchGoalsBars: boolean;
  showTwitchSevenTVPaint: boolean;
  showTwitchEmbedImages: boolean;
  showTikTok: boolean;
  showTikTokMessages: boolean;
  showTikTokFollows: boolean;
  showTikTokLikes: boolean;
  showTikTokJoins: boolean;
  showTikTokShares: boolean;
  showTikTokGifts: boolean;
  showTikTokSubs: boolean;
  tiktokFanClubTag: string;
  showTikTokStatistics: boolean;
  showStreamelements: boolean;
  showStreamElementsTips: boolean;
  showStreamlabs: boolean;
  showStreamlabsDonations: boolean;
  showYouTube: boolean;
  showYouTubeMessages: boolean;
  showYouTubeNewSubscriber: boolean;
  showYouTubeSuperChats: boolean;
  showYouTubeSuperStickers: boolean;
  showYouTubeSuperStickerGif: boolean;
  showYouTubeMemberships: boolean;
  showYouTubeGiftMemberships: boolean;
  showYouTubeMembershipsTrain: boolean;
  showYouTubeJewels: boolean;
  showYouTubeStatistics: boolean;
  showYouTubeEmbedImages: boolean;
  youtubeEmotes: string; // JSON array of { code, url }
  showKick: boolean;
  showKickMessages: boolean;
  showKickFollows: boolean;
  showKickKicks: boolean;
  showKickSubs: boolean;
  showKickGiftedSubs: boolean;
  showKickMassGiftedSubs: boolean;
  showKickGiftedSubsUserTrain: boolean;
  showKickRewardRedemptions: boolean;
  showKickViewers: boolean;
  showKickEmbedImages: boolean;

  // Visuals
  skin: Skin;
  fontFamily: string;
  layout: LayoutMode;
  animation: AnimationMode;
  fontSize: number; // 0.7 to 2.0
  textOutline: boolean;
  chatBackground: string;
  chatBackgroundOpacity: number;
  textAlignment: TextAlignment;
  newMessagesFrom: NewMessagesFrom;
  showTimestamps: boolean;
  showPlatformIcons: boolean;
  showBadges: boolean;
  showStatsBar: boolean;
  hideAfterSec: number; // 0 = never
}

export const DEFAULT_SETTINGS: ChatSettings = {
  sbHost: '127.0.0.1',
  sbPort: 8080,
  sbWss: false,
  tikfinityDirect: true,
  tikfinityPort: 21213,
  showSpeakerbot: false,
  speakerHost: '127.0.0.1',
  speakerPort: 7580,
  speakerChatRead: false,
  speakerEventRead: false,
  speakerVoiceAlias: '',
  speakerChatTemplate: '{user} said {message}',
  demoMode: false,
  lang: 'en',
  scrollbar: false,
  playSound: false,
  playSoundOnChat: true,
  playSoundOnEvents: true,
  playSoundFile: 'beep-digital-short',
  playSoundVolume: 0.5,
  playMsgBatch: 1,
  playMsgSilence: 1,
  highlightMessages: true,
  streamerName: '',
  groupMessages: false,
  showAvatars: true,
  ampm: false,
  ignoreCommands: true,
  ignoreChatters: 'streamlabs,streamelements',
  combineViewers: false,
  chatModeration: false,
  chatField: false,
  imageEmbeddingFilter: false,
  imageEmbeddingFilterDomains: '',
  showTwitch: false,
  showTwitchMessages: true,
  showTwitchFollows: true,
  showTwitchBits: true,
  showTwitchAnnouncements: true,
  showTwitchWatchStreak: false,
  showTwitchSubs: true,
  showTwitchGiftedSubs: true,
  showTwitchMassGiftedSubs: true,
  showTwitchGiftedSubsUserTrain: true,
  showTwitchRewardRedemptions: true,
  showTwitchPowerUpRedemptions: true,
  enableTwitchPowerUpEffects: false,
  enableTwitchPowerUpNotifications: true,
  showTwitchRaids: true,
  showTwitchSharedChat: true,
  showTwitchPronouns: false,
  showTwitchViewers: true,
  showTwitchHypeTrain: false,
  showTwitchHypeTrainBar: false,
  showTwitchGoals: false,
  showTwitchGoalsBars: false,
  showTwitchSevenTVPaint: false,
  showTwitchEmbedImages: false,
  showTikTok: false,
  showTikTokMessages: true,
  showTikTokFollows: true,
  showTikTokLikes: true,
  showTikTokJoins: false,
  showTikTokShares: false,
  showTikTokGifts: true,
  showTikTokSubs: true,
  tiktokFanClubTag: '',
  showTikTokStatistics: true,
  showStreamelements: false,
  showStreamElementsTips: true,
  showStreamlabs: false,
  showStreamlabsDonations: true,
  showYouTube: false,
  showYouTubeMessages: true,
  showYouTubeNewSubscriber: true,
  showYouTubeSuperChats: true,
  showYouTubeSuperStickers: true,
  showYouTubeSuperStickerGif: true,
  showYouTubeMemberships: true,
  showYouTubeGiftMemberships: true,
  showYouTubeMembershipsTrain: true,
  showYouTubeJewels: true,
  showYouTubeStatistics: true,
  showYouTubeEmbedImages: false,
  youtubeEmotes: '',
  showKick: false,
  showKickMessages: true,
  showKickFollows: true,
  showKickKicks: true,
  showKickSubs: true,
  showKickGiftedSubs: true,
  showKickMassGiftedSubs: true,
  showKickGiftedSubsUserTrain: true,
  showKickRewardRedemptions: true,
  showKickViewers: true,
  showKickEmbedImages: false,
  skin: 'neon-glass',
  fontFamily: 'DM Sans',
  layout: 'vertical',
  animation: 'slideUp',
  fontSize: 1,
  textOutline: false,
  chatBackground: '#1c1e24',
  chatBackgroundOpacity: 1,
  textAlignment: 'ltr',
  newMessagesFrom: 'btt',
  showTimestamps: true,
  showPlatformIcons: true,
  showBadges: true,
  showStatsBar: true,
  hideAfterSec: 0,
};

export interface ChatItem {
  id: string;
  kind: 'message' | 'event';
  platform: Platform;
  username: string;
  userId?: string;
  messageId?: string;
  avatar?: string;
  color?: string;
  badges?: string[];
  text: string;
  eventTitle?: string;
  imageUrl?: string;
  stickerUrl?: string;
  isFirstMessage?: boolean;
  pronouns?: string;
  fanClubTag?: string;
  emotes?: Record<string, string>;
  timestamp: number;
}

export interface PlatformStats {
  twitch: number;
  tiktok: number;
  youtube: number;
  kick: number;
  youtubeLikes: number;
  tiktokLikes: number;
}

export interface HypeTrainState {
  active: boolean;
  level: number;
  progress: number;
  goal: number;
}

export interface TwitchPollChoice {
  id: string;
  title: string;
  votes: number;
}

export interface TwitchPollState {
  id: string;
  title: string;
  choices: TwitchPollChoice[];
  totalVotes: number;
  active: boolean;
}
