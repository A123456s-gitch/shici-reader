# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| 1.1.x | Yes |
| < 1.1 | No |

## Reporting a Vulnerability

Please **do not** open a public issue for security vulnerabilities.

Use GitHub's private vulnerability reporting:

1. Open the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Include the affected version, a description of the issue, reproduction steps,
   and the impact you expect.

If private reporting is not available in the repository, contact a maintainer
privately on GitHub. A minimal public issue asking for a private channel is fine,
but do not include vulnerability details in it.

Reports are handled on a best-effort basis. Please allow time for triage and a
fix before disclosing the issue publicly.

## Scope

In scope:

- The web app and PWA source in `src/` and `public/`
- Article/PDF/Word parsing and generated HTML/text handling
- Local storage of articles, vocabulary, settings and API keys
- The Capacitor Android wrapper and release scripts
- The service worker and build scripts

Out of scope:

- Vulnerabilities in third-party services (MyMemory, Free Dictionary API at
  dictionaryapi.dev, or an AI endpoint you configure) — report those to the
  respective provider
- Issues that require a compromised device, browser extension, or modified app
  package
- Social engineering or physical access attacks

## Security Notes

- Shici Reader has no account system and no developer-operated server. Imported
  documents and generated vocabulary are stored on the device.
- An optional AI API key is stored in the browser/WebView's local storage and is
  only sent to the endpoint the user configures. Do not use this feature on a
  shared device with a key you cannot rotate.
- Release signing material is intentionally not part of this repository. See
  `android/keystore.properties.example`.
- Never paste real API keys, tokens or private documents into an issue or pull
  request.
