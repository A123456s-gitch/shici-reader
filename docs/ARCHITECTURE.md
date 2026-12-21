# Architecture

Shici Reader (拾词) is a local-first English reading app. It ships as an
installable PWA and as an Android app wrapped with Capacitor. There is no
application backend: content, progress, vocabulary and settings live on the
device.

## Runtime targets

- **Web / PWA**: React 19 single-page app built by Vite. A generated service
  worker precaches the app shell, fonts, icons, dictionary and document-parsing
  chunks.
- **Android**: Capacitor 9 hosts the same production bundle in a WebView and
  adds native text-to-speech, hardware back-button handling and system-bar
  inset handling.

## Source map

| Path | Responsibility |
| --- | --- |
| `src/App.tsx` | Top-level navigation between library, reader, vocabulary and settings; global toast |
| `src/state.tsx` | App-wide store: articles, vocabulary, sentences, settings, progress, persistence, install prompt and Android back handling |
| `src/components/ReaderScreen.tsx` | Article rendering, word/sentence modes, reading-progress tracking, text-size controls |
| `src/components/LookupSheet.tsx` | Bottom sheet for word/sentence lookup, translation, playback and saving |
| `src/components/ImportSheet.tsx` | Paste and file import UI, format validation and async document parsing |
| `src/components/HomeScreen.tsx` | Library, folder stats, search, imports and deletion |
| `src/components/VocabScreen.tsx` | Saved words and sentences with search and replay |
| `src/components/SettingsScreen.tsx` | Speech, translation/AI configuration, reading and app info |
| `src/lib/articles.ts` | Text normalization, Markdown/HTML cleanup, title extraction, sentence segmentation, tokenization |
| `src/lib/documents.ts` | PDF.js text extraction and `.docx` (WordprocessingML) parsing |
| `src/lib/dictionary.ts` | Lazy-loaded ECDICT offline dictionary and inflection lookup |
| `src/lib/translate.ts` | Online/AI translation pipeline with timeouts, caches, fallback and friendly errors |
| `src/lib/speech.ts` | Platform speech adapter (Capacitor TTS / Web Speech API) and cancellation tokens |
| `src/hooks/useSpeechPlayer.ts` | Play/stop, repeat counts, slow mode and playback status |
| `src/lib/storage.ts`, `src/lib/cache.ts` | `localStorage` helpers and bounded lookup cache |
| `scripts/build-sw.mjs` | Post-build service worker and precache generation |
| `scripts/smoke.mjs` | Playwright end-to-end test and screenshot generator |
| `android/` | Capacitor Android project, resources and signing configuration hooks |

## Import pipeline

1. **Paste**: `parsePastedInput` splits multiple articles on lines containing
   `---`, removes Markdown syntax, derives a title from Markdown headings
   or a title-looking first line, and normalizes paragraphs.
2. **TXT / Markdown / HTML**: handled synchronously by `parseFileText`. HTML is
   converted to text with `DOMParser` and block-level line breaks.
3. **PDF**: `src/lib/documents.ts` dynamically imports PDF.js (legacy build) and
   its worker. Each page's `getTextContent()` items are grouped into visual
   lines, joined using horizontal gaps, and grouped into paragraphs using
   baseline spacing, line height and first-line indentation. Scanned PDFs with
   no text layer are rejected with an explanatory message.
4. **DOCX**: JSZip reads `word/document.xml`. `w:p` elements become paragraphs;
   run text (`w:t`), tabs and line breaks are collected while tracked deletions
   are ignored. Title/Heading 1 paragraphs and `docProps/core.xml` provide a
   title hint. No Microsoft Word or server-side converter is involved.

The resulting `ImportedArticleInput` objects are passed to the state store,
which assigns IDs and persists them.

## Reader pipeline

Articles are split into paragraphs, sentences and word tokens when rendered.
Sentence splitting uses `Intl.Segmenter` with a punctuation-based fallback.
Words include contractions and hyphenated forms. Clicking a word opens a lookup
request; switching to sentence mode makes whole sentences selectable.

Reading progress is computed from the reader scroll container and saved with a
short debounce. Reopening an article restores the last scroll position.

## Lookup and translation pipeline

`lookupWord`:

1. Check the bundled dictionary, including simple inflection/irregular-form
   candidates.
2. Check the local bounded cache.
3. Otherwise use the configured mode:
   - **Free**: MyMemory translation plus optional Free Dictionary API data.
   - **AI**: OpenAI-compatible `/chat/completions` request. If AI is not
     configured or fails, fall back to the free route.
4. Cache successful results in `shici.v1.lookup-cache`.

`lookupSentence` follows the same cache and fallback ideas for whole-sentence
translation. All network requests use timeouts and `AbortSignal`; stale requests
are cancelled when the lookup sheet closes or a new lookup starts.

## Speech pipeline

- On Android, `speakOnce` calls `@capacitor-community/text-to-speech`. The
  plugin resolves its promise when the utterance completes. If British English
  is unavailable it retries with US English.
- On the web, it uses `speechSynthesis` and picks an installed English voice.
- `useSpeechPlayer` protects each playback run with a monotonically increasing
  token. A new play/stop invalidates the previous run, so delayed callbacks
  cannot start audio after the user has stopped or closed the sheet.
- Playback can repeat 1, 3, 5 or infinite times; slow mode uses a lower rate.

## Persistence

`localStorage` keys use the `shici.v1.` prefix:

- `articles`, `vocab`, `sentences`, `settings`
- `lookup-cache` (bounded at 500 entries, oldest entries pruned)

The app seeds a sample article on first launch. User data can be removed through
browser site-data controls or by clearing Android app storage.

## Service worker and offline behavior

`scripts/build-sw.mjs` scans the Vite output after each build, hashes the file
list into a cache version, and writes `dist/sw.js` with a precache list. The
worker uses a cache-first strategy for same-origin GET requests and falls back
to the cached `index.html` for navigations. External API requests are not
intercepted or cached by the service worker; the app has a separate bounded
lookup cache. The service worker is registered only in production web builds,
not inside the Capacitor Android app.

## Android integration

- `capacitor.config.ts` sets the app ID, app name and `https` scheme.
- The Android project uses compile/target SDK 37, minimum SDK 26, Java 21 and
  AGP 9.4.1 / Gradle 9.8.2.
- The built-in `SystemBars` plugin handles edge-to-edge insets; `@capacitor/app`
  forwards hardware back events to a small handler stack so sheets close before
  the reader, and the reader closes before the app exits.
- Release signing reads `android/keystore.properties`. Both the keystore and the
  properties file are ignored by Git; only
  `android/keystore.properties.example` is tracked.

## Testing

- **Unit tests** (`src/**/*.test.ts`, Vitest): article parsing, title handling,
  PDF text reconstruction, dictionary inflection, translation chunking and AI
  configuration.
- **Browser smoke test** (`scripts/smoke.mjs`, Playwright): imports pasted and
  file-based articles (TXT, Markdown, PDF, DOCX), checks lookup/translation,
  repeat playback with a deterministic fake speech engine, saving, settings,
  persistence, service-worker offline mode and offline document parsing.
- **CI** runs `npm ci`, `npm test` and `npm run build` on Ubuntu with Node 24.

## Privacy and security boundaries

- No analytics, accounts, ads or developer-operated server.
- Imported documents and saved vocabulary stay in local storage.
- Optional AI credentials are stored locally and sent only to the endpoint the
  user configures.
- User-provided text is rendered through React text nodes, never through raw
  HTML insertion.
