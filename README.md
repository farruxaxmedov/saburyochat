<img width="282" height="87" alt="image" src="https://github.com/user-attachments/assets/d935634e-6478-49ce-b3d3-3bf5f3cbabe7" />




A chat & events overlay/tool for Twitch, YouTube, TikTok, Kick, Streamlabs, StreamElements

<img width="1916" height="909" alt="image" src="https://github.com/user-attachments/assets/6c9d9ef8-02fa-4d27-9f28-03a1af6e4129" />





## 🚀 Setup Guide

Before you begin, make sure you have the following tools installed and running **on the same PC** as OBS:

- **[Streamer.bot](https://streamer.bot/)** — required for **Twitch**, **YouTube**, and **Kick** (connect your platform accounts inside Streamer.bot).
- **[TikFinity Desktop App](https://tikfinity.zerody.one/app/)** — required for **TikTok** chat & gifts (log in to your TikTok account in the app).

### Step-by-Step Instructions

1. **Import Actions into Streamer.bot**  
   Download and import [saburyochat.sb](https://github.com/farruxaxmedov/saburyochat/blob/main/saburyochat.sb) into your Streamer.bot client.
2. **Start the WebSocket Server**  
   In Streamer.bot, navigate to `Servers/Clients → WebSocket Server` and make sure the server is active.
3. **Configure Your Widget**  
   Open the [SaburyoChat Configurator](https://farruxaxmedov.github.io/saburyochat/) in your browser and customize the visual style, fonts, platforms, and sound alerts.
4. **Copy Your Overlay Link**  
   Click **Copy URL** at the bottom of the sidebar.
5. **Add to OBS**  
   Paste the copied link into a **Browser Source** (or **Custom Browser Dock**) in OBS Studio — or keep it open in any browser to read your multistream chat. ✨

> **Tip for Donation Alerts:**  
> > **Tip for Donation Alerts:**  
> For Streamlabs, StreamElements, Patreon, TipeeeStream, Ko-Fi and Fourthwall, you need to connect them to your Streamer.Bot account to their website. Follow the tutorial links in each section presented in the [Settings Page](https://farruxaxmedov.github.io/saburyochat/).
>

## 🔊 Setting TTS with Speaker.bot

Want SaburyoChat to read incoming messages and events out loud? Connect **Speaker.bot** in a few quick steps:

1. **Enable WebSocket Server**  
   In Speaker.bot, open `Settings → WebSocket Server`, click **Start Server**, and check **Auto-Start** so it launches automatically next time.
2. **Enter Connection Details**  
   Copy the **IP** and **Port** from Speaker.bot into the **Speaker.bot** section in SaburyoChat.
3. **Configure a Speech Engine**  
   Go to `Settings → Speech Engine` in Speaker.bot and add your preferred TTS provider (Windows `Sapi5` works out of the box).
4. **Create a Voice Alias**  
   Open `Settings → Voice Aliases`, enter a name for your voice, and click **Add**.
5. **Assign a Voice**  
   Select the newly created alias in the left panel, pick your desired voice under **Speak!** (for example, *Microsoft Zira Desktop* on Sapi5), and click **Add**.
6. **Link the Alias**  
   Type that exact alias name into the **Voice Alias** field in SaburyoChat, enable **Chat Read** / **Events Read**, and you're ready to go!

## 💬 Sending Messages to TikTok

To send messages to **TikTok** directly from the SaburyoChat **Chat Field**, link TikFinity to Streamer.bot:

1. **Sign In to TikTok**  
   Open **TikFinity**, go to `Setup → TikTok Login`, and click **Login to TikTok** if your account isn't connected yet.
2. **Connect to Streamer.bot**  
   Navigate to `Setup → Streamer.Bot Connection`, enter the **Address** (`127.0.0.1`) and **Port** (`8080`) of your Streamer.bot WebSocket server, and click **Test Connection**.

   <img width="1007" height="478" alt="image" src="https://github.com/user-attachments/assets/0b2d9ad6-b6fa-41c1-a58f-df3a3c5a520b" />

3. **Allow Outgoing Messages**  
   Go to `Chatbot → Streamer.Bot Messages` in TikFinity and check **Allow Streamer.Bot to push messages to TikFinity**.

   <img width="1012" height="245" alt="image" src="https://github.com/user-attachments/assets/0d5fdd4e-7400-4a9d-9381-ac9fa242f6c9" />

## 💻 Chat Field Commands

When **Chat Field** is enabled in Global Settings, you can run moderation and stream commands directly from the input box:

### Twitch
- `/me <message>` — Send an action message
- `/clip` — Create a stream clip
- `/announce <message>` — Send an announcement (`/announceblue`, `/announcegreen`, `/announceorange`, `/announcepurple`)
- `/clear` — Clear chat
- `/slow <seconds>` / `/slowoff` — Toggle slow mode
- `/emoteonly` / `/emoteonlyoff` — Toggle emote-only mode
- `/subscribers` / `/subscribersoff` — Toggle subscribers-only mode
- `/commercial <seconds>` — Run an ad break
- `/timeout <user> <seconds> [reason]` / `/untimeout <user>` — Timeout or untimeout a user
- `/ban <user> [reason]` / `/unban <user>` — Ban or unban a user
- `/mod <user>` / `/unmod <user>` — Grant or remove moderator role
- `/vip <user>` / `/unvip <user>` — Grant or remove VIP role
- `/shoutout <user>` — Shoutout a streamer
- `/raid <user>` / `/unraid` — Start or cancel a raid
- `/settitle <title>` — Update stream title
- `/setgame <game>` — Update stream category

### YouTube
- `/yt/title <title>` — Update stream title
- `/yt/timeout <userID> <seconds>` — Timeout a user
- `/yt/ban <userID>` — Ban a user

### Kick
- `/kick/title <title>` — Update stream title
- `/kick/category <category>` — Update stream category
- `/kick/timeout <user> <seconds>` / `/kick/untimeout <user>` — Timeout or untimeout a user
- `/kick/ban <user> [reason]` / `/kick/unban <user>` — Ban or unban a user

> **Note:** TikTok chat commands are not supported.
>

> ## ❓ Frequently Asked Questions

- **Can I use SaburyoChat just to read my chat?**  
  Yes! You can open the generated URL in any web browser, add it as a transparent **Browser Source** overlay on your stream, or dock it inside OBS using **Custom Browser Docks**.

- **Why aren't YouTube Members-Only emotes showing up automatically?**  
  YouTube's API does not pass membership emotes to Streamer.bot. To use them, add your emote codes and image URLs manually under the **Members Only Emotes** section in the YouTube settings panel.

- **Can I choose specific events for TTS (Speaker.bot)?**  
  SaburyoChat lets you toggle **Chat Read** and **Events Read** independently (or enable both), rather than filtering individual event types.

- **TikTok messages or gifts stopped appearing — what should I check?**  
  Make sure **TikFinity Desktop App** is running on the same PC, logged in to your TikTok account, and that your stream is currently live.

- **My Twitch viewer count isn't updating.**  
  Occasionally Streamer.bot stops relaying viewer count updates. Restarting **Streamer.bot** usually fixes this right away.

- **Kick events are delayed or missing.**  
  During peak hours, Kick's API can take up to 30–60 seconds to relay events to Streamer.bot. This is a limitation on Kick's side rather than SaburyoChat.

- **Can I customize the look beyond the built-in skins?**  
  Yes! You can override any styles using the **Custom CSS** field in your OBS Browser Source properties. (Note: custom code modifications are not officially supported.)

   
