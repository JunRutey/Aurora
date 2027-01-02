# Repository Guidelines

## Project Structure & Module Organization

Firefly is an Astro 7 site with Svelte islands and TypeScript configuration. Main source code lives in `src/`: routes in `src/pages`, layouts in `src/layouts`, reusable UI in `src/components`, styles in `src/styles`, content in `src/content`, helpers in `src/utils`, and Markdown/HTML plugins in `src/plugins`. Site configuration is split across `src/config` with matching type definitions in `src/types`; prefer imports from `@/config` when available. Static files served directly belong in `public`, source-managed images in `src/assets`, docs in `docs` and `Firefly-Docs`, and automation in `scripts`.

## Build, Test, and Development Commands

Use `pnpm`; the `preinstall` script enforces it.

- `pnpm dev` or `pnpm start`: run the local Astro dev server.
- `pnpm check`: run Astro diagnostics.
- `pnpm type-check`: run TypeScript with `--noEmit`.
- `pnpm format`: format `src` with Biome.
- `pnpm lint`: run Biome checks and safe fixes on `src`.
 - `pnpm build`: generate LQIPs, run the Astro build, minify inline scripts, and generate Pagefind search output in `dist`.
- `pnpm preview`: preview the production build locally.
- `pnpm new-post`: scaffold a new content post.

## Current Simplified Theme Constraints

- Background wallpapers, Vercel-hosted background videos, waves, custom fonts (use system font stacks), the audio/music player, OG image generation, GitHub-card fetching, and Live2D/Spine widgets have been **removed** — do not reintroduce them without an explicit request. The only supported video feature is Bilibili's official embed iframe player (`<bili-player>` inline and the opt-in `<bili-background>` layer via `src/config/videoConfig.ts`, documented in `docs/Bilibili-Video.md`): embed `player.bilibili.com` iframes only — no video proxying/fetching, no unofficial iframe control protocols, and no Vercel-hosted video backgrounds.
- The disabled anime-tracking pages (Bilibili / Bangumi / VNDB / MyAnimeList) and their components, services, types and NSFW helpers have been **removed** — restore them from git history if needed. `src/services/` holds the client data-access layer: `http.ts` (transport), `dynamic-source.ts` (unified dynamic entry for UI), and the on-demand `memos-service.ts`.
- Client data flow is layered (see `docs/Data-Flow-Architecture.md`): UI → `src/services/*` → `src/services/http.ts`; domain caches live in the service that owns the data and use a namespaced `CacheManager` from `src/cache/core.ts`; `src/cache/settings-cache.ts` stores only user preferences; `src/cache/bridge.ts` + Bootstrap expose only `window.__cache.settings` and the session-scoped article password (`pw:<slug>`) for inline scripts. Do not reintroduce `ContentCache`/`AssetsCache` or add direct `fetch` calls in components.
- `src/i18n/translation.ts` is transformed at build time to bundle only the active `siteConfig.lang` locale; keep locale files complete for all languages, but unused keys should be deleted from every locale and `i18nKey.ts` together.
- Large dependencies were replaced with self-developed small modules: `@fancyapps/ui` → `src/utils/lightbox.ts` + `LightboxManager.astro`; `marked` → `src/utils/memos-markdown.ts`; `@iconify/svelte` → direct SVG rendering in `Icon.svelte`; `dayjs` → native `Date` + `date-utils`; Mermaid SVG safety checking → `src/plugins/utils/svg-safety.mjs` (no `@mermanjs/web`). Do not reintroduce these dependencies without an explicit reason.
- Background is a pure theme color (`--page-bg` in `src/styles/theme-palettes.css`) driven by six Meteor palettes in `src/config/themePaletteConfig.ts`. Dynamic flow in `src/utils/theme-flow.ts` rotates accent hues only, preserves relative luminance, and stays quantized at 2.25° per 1 s (160 s cycle; never per-frame rAF). It pauses when hidden, on reduced motion, while the display settings panel is open, or while the sakura effect is animating. Sakura is pure-code transparent Canvas 2D and is disabled by default (`src/config/effectsConfig.ts`).
- `siteConfig.site_url` supports the `PUBLIC_SITE_URL` override and already resolves Vercel, GitHub Pages (`/Aurora`), and root-domain deployments.

## Coding Style & Naming Conventions

Biome is the formatter and linter. It uses tabs for indentation and double quotes for JavaScript/TypeScript strings. Keep Astro and Svelte components in `PascalCase` (`PostCard.astro`, `Search.svelte`), config modules in `camelCase` ending with `Config.ts`, and utilities in descriptive kebab case such as `date-utils.ts`. Keep `src/types` aligned with `src/config`. Avoid unrelated formatting churn.

## Testing Guidelines

There is no dedicated unit-test framework configured. Before submitting changes, run `pnpm check`, `pnpm type-check`, and `pnpm build` for rendering, content, or generated asset work. For visual or interactive changes, verify with `pnpm dev` or `pnpm preview` and include screenshots in the PR. Name future tests near the feature they cover, using the local file name as the stem.

## Commit & Pull Request Guidelines

Use Conventional Commits, matching the current history: `feat: ...`, `fix: ...`, and `chore: ...`. Keep commits and PRs focused on one concern. PRs should include a concise summary, linked issues when relevant, validation commands run, and screenshots for UI changes. Discuss major features or design changes in an issue or discussion before implementation.

## Security & Configuration Tips

Do not commit secrets, tokens, or service keys in config files. Keep deployment-specific settings in the target platform environment, and review generated files such as `dist`, `src/constants/lqips.json`, and `src/constants/icons.ts` before committing them.
