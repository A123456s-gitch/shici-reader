# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Open-source repository documentation: MIT license, third-party notices,
  contributing guide, code of conduct, security policy, privacy statement and
  architecture notes.
- GitHub issue and pull request templates, CI workflow and Dependabot config.
- English README.
- Cross-platform Android build helper and configurable browser channel for
  Playwright scripts.

### Changed

- Release signing material is excluded from the public repository; see
  `android/keystore.properties.example`.

## [1.1.0] - 2026-12-21

### Added

- PDF import with text-layer extraction, multi-page support (up to 100 pages /
  25 MB) and layout-based paragraph reconstruction.
- Word `.docx` import using JSZip and the WordprocessingML text content.
- Validation and user-facing error messages for scanned PDFs, encrypted PDFs,
  legacy `.doc` files, empty documents and oversized files.
- Unit tests for document extraction and extracted-text title handling.
- Browser smoke coverage for PDF/Word import and offline document parsing.

### Changed

- Import dialog supports multiple PDF and Word files alongside TXT, Markdown and
  HTML.
- PWA precache now includes the PDF.js worker and document-parsing chunks.
- Android version bumped to `1.1.0` (`versionCode` 2).

## [1.0.0] - 2026-12-21

### Added

- First public build of Shici Reader for Android and PWA.
- Article library with paste/import, search, deletion and reading progress.
- Tap-to-pronounce word mode with offline ECDICT dictionary lookup, online
  fallback definitions and AI translation option.
- Sentence mode with online Chinese translation and sentence saving.
- Repeated listening with `x1`, `x3`, `x5` and infinite loops, normal/slow speed,
  accent selection and auto-speak controls.
- Vocabulary and sentence collection with search and replay.
- Service-worker-based offline PWA shell.
