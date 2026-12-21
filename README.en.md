# Shici Reader (拾词)

**English** | [简体中文](README.md)

[![License: MIT](https://img.shields.io/badge/license-MIT-1E4D40.svg)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Android%208%2B%20%7C%20PWA-1E4D40)
![Node](https://img.shields.io/badge/node-24%2B-339933)
[![CI](https://github.com/A123456s-gitch/shici-reader/actions/workflows/ci.yml/badge.svg)](https://github.com/A123456s-gitch/shici-reader/actions/workflows/ci.yml)

> Turn English articles into listening practice: tap to hear a word, translate
> a sentence, repeat audio and keep a personal vocabulary notebook.

Shici Reader is a **local-first** English intensive-reading app for Android and
installable PWA. It has no accounts and no developer-operated server: imported
articles, saved vocabulary, reading progress and settings stay on your device.

[Download Android APK](https://github.com/A123456s-gitch/shici-reader/raw/refs/heads/main/release/shici-reader-v1.1.0.apk) · [Web bundle](release/shici-reader-web-v1.1.0.zip) · [SHA-256](release/SHA256SUMS.txt)

<p>
  <img src="screenshots/01-home.png" width="250" alt="Library screen" />
  <img src="screenshots/02-reader.png" width="250" alt="Reader screen" />
  <img src="screenshots/03-word-lookup.png" width="250" alt="Word lookup sheet" />
  <img src="screenshots/12-import-documents.png" width="250" alt="PDF and Word import" />
</p>

## Highlights

- **Flexible import**: paste one or more articles, or pick PDF, Word (`.docx`),
  TXT, Markdown and HTML files. Separate pasted articles with a line containing
  only `---`.
- **PDF and Word support**: PDF.js extracts the text layer and rebuilds
  paragraphs from layout spacing; `.docx` files are read directly with JSZip.
  Scanned PDFs (no text layer) and legacy `.doc` files are rejected with a clear
  message.
- **Tap a word to hear it**: pronunciation, phonetic spelling, Chinese
  translation, English definitions and examples. Common inflected forms are
  resolved to their base words.
- **Tap a sentence to study it**: switch to sentence mode, hear the full
  sentence and read its Chinese translation.
- **Repeat listening**: `x1`, `x3`, `x5` and infinite loops, normal/slow speed,
  auto-speak toggle, US/UK accent selection.
- **Offline dictionary**: 20,000 high-frequency entries from ECDICT. A network
  connection is only needed for online translation, English definitions and
  optional AI translation.
- **Vocabulary notebook**: save words and sentences, search, remove and replay
  them later.
- **Reading progress**: scroll position is restored when you return to an
  article; font size and auto-speak can be changed while reading.
- **Native Android experience**: system TTS, hardware back-button handling,
  edge-to-edge insets, custom launcher icon and splash screen.
- **Offline-capable PWA**: a generated service worker precaches the app shell,
  fonts, icons, dictionary and PDF/Word parsing chunks.

## Supported formats

| Format | Details |
| --- | --- |
| PDF (`.pdf`) | Text-layer extraction with paragraph reconstruction; up to 100 pages / 25 MB; no OCR for scanned files |
| Word (`.docx`) | Headings, paragraphs, lists and table text; up to 25 MB |
| Plain text (`.txt`) | Paragraphs separated by blank lines; up to 1.5 MB |
| Markdown (`.md`, `.markdown`) | Headings, emphasis, links and other Markdown is cleaned before import |
| HTML (`.html`, `.htm`) | Body text, headings and block-level paragraphs |
| Legacy Word (`.doc`) | Not supported; save as `.docx` or PDF first |
| Encrypted / scanned PDFs | Not supported; remove the password or use a text-based PDF |

## Download and install

### Android

Version **1.1.0** is available in this repository:

- [`release/shici-reader-v1.1.0.apk`](release/shici-reader-v1.1.0.apk)
- [`release/shici-reader-web-v1.1.0.zip`](release/shici-reader-web-v1.1.0.zip)
  (static PWA bundle)

1. Copy the APK to an Android phone.
2. Open it and allow installation from unknown apps when prompted.
3. Launch **拾词** (Shici Reader).

Notes:

- Minimum Android version: Android 8.0 (API 26). This is a self-signed release
  build distributed outside app stores; later builds are published on GitHub
  Releases.
- The app requests only the network permission. It does not read contacts,
  messages or the photo library.
- Speech uses the device's system TTS engine. Install an English voice in the
  system settings if reading aloud fails.
- Online translation needs a network connection. Offline dictionary lookup and
  previously cached results still work.

### PWA

Unzip [`release/shici-reader-web-v1.1.0.zip`](release/shici-reader-web-v1.1.0.zip)
and serve it from any HTTPS static host (GitHub Pages, Cloudflare Pages,
Vercel, Nginx, etc.). Do not open `index.html` directly as a file; the app
needs HTTP(S) for modules and the service worker.

In mobile Chrome, use the browser menu to install the app or add it to the home
screen.

### From source

Clone the repository or download its ZIP, then run from the project root:

```powershell
git clone https://github.com/A123456s-gitch/shici-reader.git
cd shici-reader
npm ci
npm run dev
```

You need Node.js 24 or newer.

## Usage

1. **Import**: on the library screen select **导入文章**. When pasting, leave
   the title empty to use the first line of the article; separate multiple
   articles with `---`. In the file tab, each file becomes one article.
2. **Read**: switch between **点词** (word mode) and **整句** (sentence mode) at
   the top of the reader. Tap a word in word mode or a sentence in sentence
   mode.
3. **Repeat**: in the lookup sheet, **播放** plays with the current repeat count;
   **重复 ×3** cycles through repeat counts; `∞` loops until you press **停止**;
   **常速 / 慢速** changes the speed.
4. **Save**: use **加入生词本 / 收藏这句话** at the bottom of the lookup sheet.
   Saved items can be found under **生词本**.
5. **AI translation**: go to Settings → Translation → AI translation, enter a
   base URL, model and API key, then test the connection. The endpoint must
   allow cross-origin requests (CORS).

## AI translation

- DeepSeek: base URL `https://api.deepseek.com`, model `deepseek-chat`
- OpenAI: base URL `https://api.openai.com/v1`, model `gpt-4o-mini` or another
  available model
- Other compatible APIs: base URL ending in `/v1`; the app appends
  `/chat/completions`

Common words use the bundled offline dictionary first. AI is used for whole
sentences and words not found in the offline dictionary. If AI is not fully
configured or fails, the app falls back to the free online translator.

The API key is stored only in local app storage and is sent only to the endpoint
you configure. Do not enter keys on shared devices.

## Privacy and security

- No login, analytics or ads.
- Articles, vocabulary, sentences, progress and settings remain local.
- Text is sent to third-party services only when the corresponding online
  translation, definition or AI feature is used.
- See [PRIVACY.md](PRIVACY.md) for details.
- Report security issues privately as described in [SECURITY.md](SECURITY.md).

## Tech stack

React 19, TypeScript, Vite, Capacitor 9, PDF.js, JSZip, ECDICT, Service Worker,
Web Speech API / Android system TTS.

## Development

### Requirements

- Node.js 24+ (see `.nvmrc`)
- JDK 21 and Android SDK Platform `android-37.0`, Build-Tools `37.0.0` and
  Platform-Tools (Android builds only)
- A browser for end-to-end tests: Microsoft Edge by default, or Chrome via
  `BROWSER_CHANNEL`

### Commands

```powershell
npm ci                 # install dependencies
npm run dev            # development server
npm test               # 33 unit tests (Vitest)
npm run build          # type-check, production build, generate dist/sw.js
npm run preview        # serve dist locally
npm run smoke          # browser end-to-end test (start preview first)
npm run notices        # regenerate THIRD_PARTY_NOTICES.md
npm run apk:debug      # build a debug APK
npm run apk:release    # build a release APK (needs local signing config)
npm run icons          # regenerate PWA icons
npm run android:assets # regenerate Android splash/launcher assets
```

### End-to-end test

```powershell
npm run preview -- --host 127.0.0.1 --port 4173
# in another terminal
npm run smoke
```

`scripts/smoke.mjs` drives a headless browser through multi-article paste
import, TXT/Markdown/PDF/Word imports, word lookup, online sentence translation,
repeat playback, saving, settings, offline reload, offline lookup and offline
document parsing. It also updates the screenshots in `screenshots/`.

The default browser channel is Edge. To use Chrome:

```powershell
$env:BROWSER_CHANNEL = "chrome"
npm run smoke
```

The online-translation step needs network access. Icon generation scripts honor
the same `BROWSER_CHANNEL` variable.

### Android build

Set JDK and Android SDK paths on your machine, then run:

```powershell
$env:JAVA_HOME = "C:\path\to\jdk-21"
$env:ANDROID_HOME = "C:\path\to\android-sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
npm run apk:debug
# or, with release signing configured:
npm run apk:release
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`.
`scripts/build-android.mjs` uses `gradlew.bat` on Windows and `sh gradlew` on
macOS/Linux. The Gradle wrapper downloads the official Gradle distribution; if
that is slow, temporarily point `distributionUrl` in
`android/gradle/wrapper/gradle-wrapper.properties` at the Tencent mirror.

### Release signing

No release keystore or password is checked into this repository. Create your own
keystore and `android/keystore.properties` (see
`android/keystore.properties.example`). Both files are ignored by Git. Keep the
same key for every update of the app.

Release minification is disabled in `android/app/build.gradle` so Capacitor
plugins are not accidentally stripped by R8.

### Dependencies and licenses

Run `npm run notices` after changing dependencies to regenerate
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). Check that new dependencies
are compatible with MIT. The ECDICT notice in `public/data/ECDICT-LICENSE.md` is
bundled with the app.

## Project layout

```text
.
├─ src/                 React app, parsing, dictionary, translation, speech, state
├─ public/              PWA icons, manifest, offline dictionary and licenses
├─ scripts/             Build, notices, icons, Android build, smoke test
├─ fixtures/            PDF/Word import fixtures and generator
├─ android/             Capacitor Android project
├─ docs/                Architecture and publishing guides
├─ .github/             CI, Dependabot, issue and PR templates
├─ release/             APK, PWA bundle and checksums
├─ screenshots/         Phone-viewport screenshots
├─ THIRD_PARTY_NOTICES.md
├─ LICENSE
└─ README.md / README.en.md
```

## Architecture

- Sentence and token generation: `Intl.Segmenter` plus a punctuation fallback;
  contractions, hyphens and possessives stay in one word token.
- Document parsing: `src/lib/documents.ts` dynamically loads PDF.js and JSZip.
  Nothing is uploaded to a server.
- Dictionary: 20,000-entry MIT-licensed ECDICT subset with inflected-form lookup.
- Translation: dictionary → cache → online AI/free translator, with timeouts,
  cancellation, fallback and Chinese error messages.
- Speech: Capacitor TTS on Android, Web Speech API in browsers; repeat and stop
  logic lives in one hook.
- PWA: custom post-build service worker with a content-fingerprint cache version.
- See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the module map and data
  flows. The publishing guide
  ([`docs/PUBLISHING.md`](docs/PUBLISHING.md)) is currently in Chinese.

## Known limitations

- No OCR for scanned PDFs and no support for legacy `.doc`.
- No native iOS app yet (Android + PWA only).
- No accounts or cross-device sync; data is local to the device.
- Free online translation relies on MyMemory / Free Dictionary API availability
  and quotas.
- System TTS voice quality depends on the installed speech engine and voice data.
- Not yet listed on app stores; distribution is through source, GitHub Releases
  and static hosting.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md),
follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and report security issues
privately according to [SECURITY.md](SECURITY.md). Changes are tracked in
[CHANGELOG.md](CHANGELOG.md).

## License and acknowledgements

Code in this project is released under the [MIT License](LICENSE). Third-party
components, dictionary data, fonts and icons are listed with their license texts
in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Thanks to ECDICT and FluentRead for the offline dictionary data, and to PDF.js,
JSZip, Lora, Lucide, Capacitor, React and all other open-source projects that
make this app possible.

## Third-party services

MyMemory, Free Dictionary API and any user-configured AI endpoint are
independent third-party services and are not affiliated with this project. They
may have their own quotas, network requirements, privacy policies and terms.
Articles are supplied by users; this project does not host or provide article
content.
