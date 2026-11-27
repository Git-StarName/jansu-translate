# Changelog

## 2.1.3

Fixes LLM translation (and the AI page summary) failing in every build since 2.1.0 with "Translation Error / Status Code:500 / window is not defined".

- The background is an MV3 service worker, where the platform forbids a runtime `import()`. The providers and `api/ai` had been loaded on demand for bundle size, so every LLM request failed before it reached the provider.
- Import the provider SDKs and `api/ai` statically instead.
- Report a failed dependency import on `globalThis` rather than `window`, so the real error reaches the log and the reader instead of being replaced by "window is not defined".
- Show `Status Code` only for an error that carries a numeric status; a non-HTTP failure no longer displays a fabricated 500.
- Add a test that walks the background's static import graph, so a reintroduced lazy import fails in CI rather than in a translation request.

Background startup now parses the provider SDKs with the worker (about 4.15 MiB of module graph instead of 2.35 MiB). That is the cost of the service worker's no-`import()` rule.

## 2.0.0

Jansu Translate / 简数翻译 is a standalone fork of Read Frog.

- Rebranded the extension, UI, storage keys, DOM attributes, message sources and internal CSS prefixes.
- Removed account, login, subscription, hosted AI, usage/quota, pricing, note-base, review and telemetry features.
- Removed Google Drive configuration and glossary sync.
- Removed the official remote site-rule update channel; the extension now ships and uses only bundled rules.
- Removed all official contact links, community links, blog, survey and store-review prompts.
- Defaults to free Google / Microsoft translation on a fresh install, with no account required.
- Keeps user-configured third-party translation and LLM providers, custom AI actions, glossary, TTS, input translation, selection translation and video subtitles.
- Added a local-only help and diagnostics page.
- Added a new icon set and product branding.
- Licensed under GPLv3; see `LICENSE` and `NOTICE.md`.
