# AGENTS.md

## Testing Notes

- `src/utils/host/translate/api/__tests__/free-api.test.ts` depends on live external translation services.
- When running tests locally as an AI agent, set `SKIP_FREE_API=true`.
- With `SKIP_FREE_API=true`, treat `free-api.test.ts` as intentionally skipped during local validation.

## Project Notes

- Jansu Translate is a standalone fork of Read Frog, licensed under GPLv3. See `LICENSE` and `NOTICE.md`.
- Do not add official hosted AI, accounts, subscriptions, telemetry, cloud sync, note/review features or vendor referral links.
- Bundled site rules live in `src/utils/site-rules/built-in/rules.json`.
