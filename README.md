
<img width="259" height="63" alt="image" src="https://github.com/user-attachments/assets/7782b6e0-0298-4dbf-9327-31bbe2a55d23" />




**A multistream chat & events widget/overlay for Twitch, YouTube, Kick, TikTok, StreamElements & Streamlabs.**


<img width="1919" height="905" alt="image" src="https://github.com/user-attachments/assets/1ca52b2f-d972-4eb4-bf8f-b53d2af790ac" />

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
> To display tips and donations from **StreamElements** or **Streamlabs**, link those services to your Streamer.bot account using the tutorial links inside each platform's section in the [Configurator](https://farruxaxmedov.github.io/saburyochat/).

> **Tip for Donation Alerts:**  
> To display tips and donations from **StreamElements** or **Streamlabs**, link those services to your Streamer.bot account using the tutorial links inside each platform's section in the [Configurator](https://farruxaxmedov.github.io/saburyochat/).
>
> 
## рџ”Љ Setting TTS with Speaker.bot

Want SaburyoChat to read incoming messages and events out loud? Connect **Speaker.bot** in a few quick steps:

1. **Enable WebSocket Server**  
   In Speaker.bot, open `Settings в†’ WebSocket Server`, click **Start Server**, and check **Auto-Start** so it launches automatically next time.
2. **Enter Connection Details**  
   Copy the **IP** and **Port** from Speaker.bot into the **Speaker.bot** section in SaburyoChat.
3. **Configure a Speech Engine**  
   Go to `Settings в†’ Speech Engine` in Speaker.bot and add your preferred TTS provider (Windows `Sapi5` works out of the box).
4. **Create a Voice Alias**  
   Open `Settings в†’ Voice Aliases`, enter a name for your voice, and click **Add**.
5. **Assign a Voice**  
   Select the newly created alias in the left panel, pick your desired voice under **Speak!** (for example, *Microsoft Zira Desktop* on Sapi5), and click **Add**.
6. **Link the Alias**  
   Type that exact alias name into the **Voice Alias** field in SaburyoChat, enable **Chat Read** / **Events Read**, and you're ready to go!

## рџ’¬ Replying to TikTok Chat

To send messages to **TikTok** directly from the SaburyoChat **Chat Field**, link TikFinity to Streamer.bot:

1. **Sign In to TikTok**  
   Open **TikFinity**, go to `Setup в†’ TikTok Login`, and click **Login to TikTok** if your account isn't connected yet.
2. **Connect to Streamer.bot**  
   Navigate to `Setup в†’ Streamer.Bot Connection`, enter the **Address** (`127.0.0.1`) and **Port** (`8080`) of your Streamer.bot WebSocket server, and click **Test Connection**.
   
<img width="835" height="396" alt="image" src="https://github.com/user-attachments/assets/8c84ee0f-8ace-4c2a-aa84-5fda26adb601" />

3. **Allow Outgoing Messages**  
   Go to `Chatbot в†’ Streamer.Bot Messages` in TikFinity and check **Allow Streamer.Bot to push messages to TikFinity**.

<img width="833" height="203" alt="image" src="https://github.com/user-attachments/assets/099657ce-ec45-4eef-a996-856925bf703d" />

   ## рџ’» Chat Field Commands

When **Chat Field** is enabled in Global Settings, you can run moderation and stream commands directly from the input box:

### Twitch
- `/me <message>` вЂ” Send an action message
- `/clip` вЂ” Create a stream clip
- `/announce <message>` вЂ” Send an announcement (`/announceblue`, `/announcegreen`, `/announceorange`, `/announcepurple`)
- `/clear` вЂ” Clear chat
- `/slow <seconds>` / `/slowoff` вЂ” Toggle slow mode
- `/emoteonly` / `/emoteonlyoff` вЂ” Toggle emote-only mode
- `/subscribers` / `/subscribersoff` вЂ” Toggle subscribers-only mode
- `/commercial <seconds>` вЂ” Run an ad break
- `/timeout <user> <seconds> [reason]` / `/untimeout <user>` вЂ” Timeout or untimeout a user
- `/ban <user> [reason]` / `/unban <user>` вЂ” Ban or unban a user
- `/mod <user>` / `/unmod <user>` вЂ” Grant or remove moderator role
- `/vip <user>` / `/unvip <user>` вЂ” Grant or remove VIP role
- `/shoutout <user>` вЂ” Shoutout a streamer
- `/raid <user>` / `/unraid` вЂ” Start or cancel a raid
- `/settitle <title>` вЂ” Update stream title
- `/setgame <game>` вЂ” Update stream category

### YouTube
- `/yt/title <title>` вЂ” Update stream title
- `/yt/timeout <userID> <seconds>` вЂ” Timeout a user
- `/yt/ban <userID>` вЂ” Ban a user

### Kick
- `/kick/title <title>` вЂ” Update stream title
- `/kick/category <category>` вЂ” Update stream category
- `/kick/timeout <user> <seconds>` / `/kick/untimeout <user>` вЂ” Timeout or untimeout a user
- `/kick/ban <user> [reason]` / `/kick/unban <user>` вЂ” Ban or unban a user

> **Note:** TikTok chat commands are not supported.

## вќ“ Frequently Asked Questions

- **Can I use SaburyoChat just to read my chat?**  
  Yes! You can open the generated URL in any web browser, add it as a transparent **Browser Source** overlay on your stream, or dock it inside OBS using **Custom Browser Docks**.

- **Why aren't YouTube Members-Only emotes showing up automatically?**  
  YouTube's API does not pass membership emotes to Streamer.bot. To use them, add your emote codes and image URLs manually under the **Members Only Emotes** section in the YouTube settings panel.

- **Can I choose specific events for TTS (Speaker.bot)?**  
  SaburyoChat lets you toggle **Chat Read** and **Events Read** independently (or enable both), rather than filtering individual event types.

- **TikTok messages or gifts stopped appearing вЂ” what should I check?**  
  Make sure **TikFinity Desktop App** is running on the same PC, logged in to your TikTok account, and that your stream is currently live.

- **My Twitch viewer count isn't updating.**  
  Occasionally Streamer.bot stops relaying viewer count updates. Restarting **Streamer.bot** usually fixes this right away.

- **Kick events are delayed or missing.**  
  During peak hours, Kick's API can take up to 30вЂ“60 seconds to relay events to Streamer.bot. This is a limitation on Kick's side rather than SaburyoChat.

- **Can I customize the look beyond the built-in skins?**  
  Yes! You can override any styles using the **Custom CSS** field in your OBS Browser Source properties. (Note: custom code modifications are not officially supported.)
