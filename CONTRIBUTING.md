# Contributing to Shici Reader

Thanks for considering a contribution! Shici Reader is a small, privacy-first
English reading app for Android and the web. Bug reports, documentation,
translations, accessibility improvements and focused code changes are all
welcome.

Please read this guide and the [Code of Conduct](CODE_OF_CONDUCT.md) before
participating. For security issues, follow [SECURITY.md](SECURITY.md) instead of
opening a public issue.

## Ways to help

- Report bugs with the issue template, including device/browser details and
  reproduction steps.
- Propose features that fit the local-first, distraction-free reading experience.
- Improve documentation, screenshots, translations or accessibility.
- Fix bugs or implement agreed features with a focused pull request.

For larger changes, open an issue first so we can agree on the approach. Small
typos and documentation fixes can go straight to a pull request.

## Development setup

Requirements:

- Node.js 24 or newer (see `.nvmrc`)
- npm 10 or newer
- For Android builds: JDK 21 and Android SDK Platform `android-37.0` with
  Build-Tools `37.0.0`
- For the browser smoke test: Microsoft Edge (default) or Chrome; set
  `BROWSER_CHANNEL=chrome` if you do not have Edge.

```powershell
npm ci
npm run dev        # Vite development server
npm test           # unit tests (Vitest)
npm run build      # type-check, production bundle, service worker
```

The browser end-to-end test needs a production preview server and network access
for the online-translation step:

```powershell
npm run preview -- --host 127.0.0.1 --port 4173
# in another terminal
npm run smoke
```

`npm run smoke` regenerates the screenshots in `screenshots/`. Review the diff
before committing if your change affects the UI.

## Code guidelines

- Use TypeScript in strict mode and avoid `any` unless a third-party API forces
  it.
- Keep browser-only and Capacitor-native behavior behind the helpers in
  `src/lib/` where practical. In particular, use `src/lib/speech.ts` for TTS and
  do not call platform APIs directly from components.
- Keep user-facing copy in Simplified Chinese, concise and actionable. Update the
  English README when feature behavior changes.
- Prefer small, focused components and pure functions. Parsing, translation and
  dictionary helpers should stay testable without a browser.
- Do not use `dangerouslySetInnerHTML`; imported content is untrusted user input.
- If you add or change storage keys, keep the `shici.v1.` prefix and handle old
  data gracefully.
- Do not commit API keys, keystores, `keystore.properties`, generated `dist/`
  files, `node_modules/` or Android build intermediates. `.gitignore` already
  excludes these.

## Tests and checks

Before opening a pull request:

1. Add or update unit tests for pure logic (parsing, dictionary lookup,
   translation fallback, formatting).
2. Run `npm test`.
3. Run `npm run build`.
4. If you changed reader, import, lookup, playback, or storage flows, run
   `npm run smoke` and update any affected screenshots.
5. For dependency changes, run `npm run notices` and include the updated
   `THIRD_PARTY_NOTICES.md` if the license list changes.

The Android build is optional for web-only contributions. If you changed native
configuration, run `npm run apk:debug` and mention the result in your PR.

## Pull requests

- Keep each pull request focused on one problem.
- Explain **what** changed and **why**, and link the related issue if there is one.
- Include screenshots or a short screen recording for visible UI changes.
- Note the platforms you tested (for example, Windows + Edge, Android 14).
- Update `CHANGELOG.md` under `[Unreleased]` when the change is user-visible or
  affects packaging.
- Make sure no secrets or personal data are included in commits, logs or
  screenshots.

Commit messages do not have a strict format, but short imperative subjects are
appreciated, for example:

```text
feat: add .docx import
fix: restore reading progress after reopening an article
docs: explain the AI translation fallback
```

## Licensing

By contributing, you agree that your contributions are licensed under the
project's [MIT License](LICENSE). Please only submit code or assets you have the
right to license this way. If you add a dependency, check that its license is
compatible and mention it in the pull request so `THIRD_PARTY_NOTICES.md` can be
updated.

## Questions

Open a GitHub issue for usage or development questions. For private or sensitive
matters, use the private reporting route described in [SECURITY.md](SECURITY.md).
