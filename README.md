<p align="center"><img src="web/icons/icon-192.png" width="88" alt="Clipmint"></p>

<h1 align="center">Clipmint</h1>
<p align="center"><b>A free, open-source AI video clipper.</b><br>Long video in. Captioned, reframed, vertical clips out.<br>Runs on your own computer — your video never gets uploaded.</p>

<p align="center">
  <a href="https://bennettc1213.github.io/clipmint-app/"><b>▶ Open Clipmint in your browser</b></a> ·
  <a href="https://github.com/bennettc1213/clipmint-app/releases/latest"><b>⬇ Download the app</b></a>
</p>

---

## Get Clipmint

| Your device | Easiest way | Also works |
| --- | --- | --- |
| **Windows 10 / 11** | [Web app](https://bennettc1213.github.io/clipmint-app/) | Installer `Clipmint-…-win-x64.exe` (or `arm64`), or the no-install `Clipmint-…-windows-portable.exe` from [Releases](https://github.com/bennettc1213/clipmint-app/releases/latest) |
| **macOS** (Intel and Apple silicon) | [Web app](https://bennettc1213.github.io/clipmint-app/) | `Clipmint-…-mac-universal.dmg` from [Releases](https://github.com/bennettc1213/clipmint-app/releases/latest) |
| **Linux** | [Web app](https://bennettc1213.github.io/clipmint-app/) | `.AppImage` (x64 and arm64) or `.deb` from [Releases](https://github.com/bennettc1213/clipmint-app/releases/latest) |
| **ChromeOS / Chromebook** | [Web app](https://bennettc1213.github.io/clipmint-app/), then Install (see below) | Linux `.deb` in the Linux container |
| **Android** | [Web app](https://bennettc1213.github.io/clipmint-app/) in Chrome, then Install | — |
| **iPhone / iPad** | [Web app](https://bennettc1213.github.io/clipmint-app/) in Safari, then Share → Add to Home Screen | — |
| **Anything with a modern browser** | [Web app](https://bennettc1213.github.io/clipmint-app/) | Download `Clipmint-web-….zip` and run it locally (below) |

### Install it like an app (no app store)
- **Chrome / Edge (Windows, Mac, Linux, ChromeOS, Android):** open the web app, then click the install icon in the address bar (or menu → *Install Clipmint*).
- **Safari (iPhone, iPad, Mac):** Share → *Add to Home Screen* / *Add to Dock*.

After the first run, Clipmint and its AI models are cached, so it opens even without internet (AI clip picking needs internet).

### Run it locally from the zip
Download `Clipmint-web-….zip` from [Releases](https://github.com/bennettc1213/clipmint-app/releases/latest), unzip, then:
- **Windows:** double-click `scripts/start-windows.bat` (nothing to install).
- **macOS:** double-click `scripts/start-mac.command` (uses Python 3 or Node.js if you have one).
- **Linux:** run `scripts/start-linux.sh`.

It opens `http://localhost:8080`. Opening `index.html` directly from a folder won't work, because browsers block the AI models on `file://` pages.

### First-launch warnings (the apps aren't code-signed yet)
- **Windows:** "Windows protected your PC" → *More info* → *Run anyway*.
- **macOS:** right-click the app → *Open* → *Open*. If macOS says it's damaged, run `xattr -cr /Applications/Clipmint.app` in Terminal.

---

## What it does

- **Finds the best moments** — transcribes the whole video, then picks standalone clips that start on a hook and end on a payoff.
- **Virality score** — 0–99 per clip, broken into hook, flow, value and trend.
- **Auto reframe** — face tracking keeps the speaker in a 9:16, 1:1 or 16:9 frame; two speakers switch to split screen.
- **9 animated caption styles** — AI keyword highlights, emojis, edit any word, translate captions into 10 languages.
- **Smart edits** — pause removal (jump cuts), punch-in zooms, subtle sound effects, hook title, progress bar.
- **Transcript studio** — search everything that was said, highlight a passage, and turn it into a clip.
- **AI coach** — tips, 3 hook-title variants, a better start/end, and post copy for TikTok, Reels, Shorts, LinkedIn and X.
- **Brand kits** — logo watermark, end-card call to action, unlimited saved brands.
- **Audio** — voice enhance and background music that ducks under speech.
- **Timeline editor** — CapCut-style: split (S), delete pieces, drag to trim, per-piece speed (0.5x–3x) and volume, undo/redo.
- **Elements** — titles, text, label pills, highlighter, lower thirds, number badges, part labels, arrows, circles, underlines, boxes, TikTok-style comment replies, subscribe and follow buttons, emoji stickers. Drag them on the preview, time them on the timeline.
- **B-roll** — drop in your own images or video as full-screen cutaways or picture-in-picture, with a slow Ken Burns zoom.
- **Look** — 8 color presets, brightness, contrast, saturation, vignette, film grain, cinematic bars, and transitions at your cuts (zoom punch, flash, whip, glitch, dip to black).
- **Export** — 1080p MP4 (or WebM), export all clips at once, cover images, SRT captions.
- **Nothing expires** — transcripts are saved on your device, so re-opening a video is instant.

## AI for clip picking (optional, free options)

Clipmint works fully offline with a built-in scorer. For much better picks and the AI coach, click the badge at the top right and connect a provider. Your key is stored only in your browser and sent only to that provider.

| Provider | Cost | Get a key |
| --- | --- | --- |
| Groq | Free tier | [console.groq.com/keys](https://console.groq.com/keys) |
| Google Gemini | Free tier | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| Claude API (Anthropic) | Paid per use | [console.anthropic.com](https://console.anthropic.com/settings/keys) |
| OpenAI | Paid per use | [platform.openai.com](https://platform.openai.com/api-keys) |
| OpenRouter | Some free models | [openrouter.ai/keys](https://openrouter.ai/keys) |

Click **Connect** after pasting a key; Clipmint lists the models your key can use and picks a sensible one.

## Privacy

Transcription, face tracking, editing and rendering all run on your device. Your video is never uploaded. If you connect an AI provider, only the transcript text is sent to it.

## Requirements

- A recent Chrome, Edge, Firefox, Safari, Brave, Arc or Opera (2023 or newer). Chrome and Edge give the smoothest export.
- 8 GB of RAM recommended for videos over an hour.
- Export runs in real time: a 60-second clip takes about 60 seconds. Keep the tab visible while it renders.

## Build from source

```bash
# web app: any static server
cd web && python3 -m http.server 8080

# desktop app
cd desktop && npm install && npm start      # run
npx electron-builder --publish never        # build for your OS
```

Pushing a tag like `v1.0.1` builds the Windows, macOS and Linux apps on GitHub Actions and attaches them to a release. Pushing to `main` redeploys the web app to GitHub Pages.

## Credits

Made by [BencStudio](https://www.youtube.com/@BencStudio). Built with Claude. Third-party components and their licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

MIT License.
