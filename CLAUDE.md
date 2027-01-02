# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Firefly is a feature-rich static blog theme built on **Astro 7** with **Svelte 5** for interactive components. It's a fork of [Fuwari](https://github.com/saicaca/fuwari) extended with extensive features. Primary language is Chinese (Simplified) with i18n for en, zh_TW, ja, ko, ru.

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Dev server at `localhost:4321` |
| `pnpm build` | Production build (LQIPs → Astro build → inline script minification → Pagefind indexing) |
| `pnpm preview` | Preview production build |
| `pnpm check` | `astro check` for type/error checking |
| `pnpm type-check` | `tsc --noEmit --isolatedDeclarations` (covers `src/` and `scripts/`) |
| `pnpm lint` | Biome lint + auto-fix |
| `pnpm format` | Biome format |
| `pnpm new-post <filename>` | Scaffold a new blog post |
| `pnpm new-dynamic` (`new-d`) | Scaffold a new dynamic (microblog) entry |
| `pnpm lqips` | Regenerate LQIP data into `src/constants/lqips.json` |

Package manager is **pnpm** (enforced). Node.js >= 24.20.0 required.

## Architecture

### Astro + Svelte Hybrid

- `.astro` components for static content and layouts
- `.svelte` components for interactive UI (search, settings, pagination, archive) — mounted with `client:load` or `client:visible`
- Swup.js handles SPA-like page transitions with multiple container targets

### Configuration-Driven

All features are toggled/configured via TypeScript files in `src/config/`, exported through the barrel at `src/config/index.ts`. Key configs:

- `siteConfig.ts` — core site settings, Meteor `themeColor.palette` / `dynamicFlow`, pagination
- `sidebarConfig.ts` — sidebar layout (left/right/both, widget ordering)
- `commentConfig.ts`, `analyticsConfig.ts`, `displaySettingsConfig.ts`, etc.
- `themePaletteConfig.ts` — six Meteor color palettes (data only; CSS mapping in `src/styles/theme-palettes.css`)

### Layout System

- `Layout.astro` — base HTML shell (head, body, theme init, analytics, Swup hooks)
- `MainGridLayout.astro` — full page grid with sidebar(s), navbar, pure theme-color background, footer

### Scroll Performance Constraints

Background wallpapers, Vercel-hosted background videos, waves, custom fonts, and the music/audio module have been removed. Full-site fonts use system font stacks only. The only supported video feature is Bilibili's official embed iframe player: inline `<bili-player>` and the opt-in `<bili-background>` layer configured in `src/config/videoConfig.ts` (see `docs/Bilibili-Video.md`). It embeds `player.bilibili.com` iframes only; do not add video proxying/fetching, unofficial iframe control protocols, or Vercel-hosted video backgrounds.

- `theme-flow.ts` — Meteor-style dynamic flow: rotates only accent tokens (HSL hue shift + 12-step lightness bisection to preserve relative luminance), quantized to 2.25° every 1 s (160 s cycle). Never rotate `--page-bg`/`--card-bg`/ink tokens or switch to per-frame rAF updates. Stops when hidden, on `prefers-reduced-motion: reduce`, while display settings are open, or while the sakura canvas is animating; neutral palettes skip redundant inline writes.
- `grid-layout-utils.ts` — `updateSidebarStickySpacing()` is the per-scroll path and **must not read layout** (`offsetHeight` etc.). The sidebar top-container visibility (`hasVisibleTop`) is cached by `refreshSidebarStickyState()`, which runs on init/navigation only.

### Content Collections

Defined in `src/content.config.ts`:
- `posts` — blog posts (`.md`/`.mdx`) with frontmatter: title, published, tags, category, draft, pinned, password, comment, etc.
- `spec` — special pages (about, guestbook)
- `dynamic` — microblog entries (`.md`) with frontmatter: published, pinned, location

### Key Directories

- `src/components/` — organized by domain: `analytics/`, `comment/`, `common/`, `controls/`, `features/`, `layout/`, `misc/`, `pages/`, `widget/`
- `src/plugins/` — custom remark/rehype plugins (Mermaid, PlantUML, KaTeX, reading time, wiki links, etc.; GitHub card component removed)
- `src/i18n/` — translation keys in `i18nKey.ts`, language files in `languages/*.ts`, lookup via `translation.ts`. In Vite builds `astro.config.mjs` swaps `translation.ts` for a minimal module that imports only the active `siteConfig.lang` locale (plus zh_CN fallback for non-Chinese locales), so don't add runtime locale switching without revisiting that plugin.
- `src/utils/` — content sorting, crypto (encrypted posts), date formatting, image processing/LQIP, TOC generation
- `src/pages/` — Astro file-based routing
- `scripts/` — build-time utilities (`generate-lqips.ts`, `minify-inline-scripts.ts`, `new-post.js`, `new-dynamic.js`)

### Path Aliases (tsconfig.json)

`@components/*`, `@assets/*`, `@constants/*`, `@utils/*`, `@i18n/*`, `@layouts/*` → `./src/<dir>/*`; `@/*` → `./src/*`

## Code Style

- **Biome** enforces: tab indentation, double quotes, recommended lint rules
- Relaxed rules for `.svelte`/`.astro`/`.vue` files (`useConst`, `useImportType`, `noUnusedVariables`, `noUnusedImports` off)
- `pnpm lint`/`pnpm format` only target `./src` — `scripts/` is type-checked (tsconfig `include`) but not linted, and currently has pre-existing Biome findings
- Commit convention: **Conventional Commits** (`feat:`, `fix:`, `chore:`, etc.)

## Build Pipeline

Multi-step: `scripts/generate-lqips.ts` → `astro build` → `scripts/minify-inline-scripts.ts` → `scripts/run-pagefind.ts`

LQIP data is generated into `src/constants/lqips.json` and committed — regenerate with `pnpm lqips`. Icon data lives in `src/constants/icons-data.json` (committed, Biome-ignored, consumed by `src/components/common/Icon.svelte`) but has no generator script in the current build.


Custom font subsetting, pio asset pruning, GitHub-card build fetching, VNDB cover fetching, and OG image generation routes have been removed along with their modules. The disabled anime-tracking pages (Bilibili / Bangumi / VNDB / MyAnimeList) were removed as well. `scripts/run-pagefind.ts` runs Pagefind after the Astro build.

图片灯箱为自研轻量实现（`src/utils/lightbox.ts` + `src/styles/lightbox.css` + `src/components/features/LightboxManager.astro`），通过事件委托在意图预热或首次点击时动态加载，不再依赖 `@fancyapps/ui`；相册/项目封面用 `data-fancybox` 分组，内容图片按页内全部图片成组。

Memos 动态仅在 `dynamicConfig.memos.enable` 为 true 时按需加载 `src/services/memos-service.ts`；其 Markdown 由 `src/utils/memos-markdown.ts` 渲染（转义 HTML、常用语法与图片提取，替代 `marked`）。Svelte 图标由 `Icon.svelte` 直接输出裁剪后的 `icons-data.json` SVG（替代 `@iconify/svelte`）；日期处理使用原生 `Date` + `date-utils`（不依赖 `dayjs`）。

Mermaid 使用 `@mermanjs/node` 0.14 的 Options JSON schema 4（主题预设为 `studio`、`prism` 等，不再有 `editor`），输出 SVG 的安全校验收敛在 `src/plugins/utils/svg-safety.mjs`，不依赖 `@mermanjs/web`。

客户端数据流分层见 `docs/Data-Flow-Architecture.md`：传输层 `src/services/http.ts`（超时、错误、304 放行、并发去重）→ 服务层 `src/services/memos-service.ts`（作用域缓存、条件请求、按原始 `memo.name` 合并的增量同步与 SWR）与 `src/services/dynamic-source.ts`（UI 唯一入口，`DynamicFeed.svelte` / `DynamicSidebar.svelte` 只调用 `loadDynamicEntries()`）→ 通用缓存 `src/cache/core.ts` 与偏好 `src/cache/settings-cache.ts`。Memos 缓存键由 `apiUrl|parent|pageSize|maxPages` 组成；新的业务缓存由对应 service 自持带独立 `keyPrefix` 的 `CacheManager`，不要在通用缓存层硬编码业务逻辑。内联脚本只使用 `window.__cache.settings` 和 `window.__cache.content`（文章密码统一存 `sessionStorage` 的 `pw:<slug>`）；`CacheInit.astro` 仅调用 `installBridge()`。不要再引入 `ContentCache`/`AssetsCache`，组件中也应避免直接 `fetch`。

## Deployment

- **Vercel** (default, `vercel.json`)
- **Cloudflare Workers** (`wrangler.jsonc`, set `CF_WORKERS` env var)
- Static output to `dist/`
