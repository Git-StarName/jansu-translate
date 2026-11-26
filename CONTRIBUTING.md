# Contributing

Thanks for improving Jansu Translate.

## Development

```bash
pnpm install
pnpm dev
```

Run these before opening a pull request:

```bash
pnpm type-check
SKIP_FREE_API=true pnpm test
pnpm build
```

## Code style

- Keep changes small and consistent with the surrounding code.
- User-visible strings belong in `src/locales/*.yml`.
- Do not add official servers, login, telemetry, cloud sync or vendor referral links.

## License

By contributing, you agree that your contribution is licensed under the GNU General Public License v3.0, the license of this repository. See `LICENSE`.
