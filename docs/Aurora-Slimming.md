# Aurora 精简与高流量加载说明

本文记录本次对 Aurora（基于 Firefly）做的精简、Meteor 纯主题色与动态流光改造、问题修复，以及“还有哪些部分会消耗较多流量”的完整盘点。

## 1. 已移除的模块与部署体积变化

`public/` 目录（会被原样复制到部署产物）从约 **61 MB 降到约 0.66 MB**（仅剩 21 个必要文件：头像、favicon、导航 Logo、正文用到的图片、打赏二维码和备用小图）。

| 模块 | 原占用 / 流量特征 | 处理方式 |
| --- | --- | --- |
| 背景壁纸（桌面 8 张 + 移动 7 张 + 示例图 + public 副本） | 首屏随机大图、5.5 秒轮播切换并空闲预取下一张；优化产物约 5 MiB，源图与 public 重复副本十余 MB | 配置、`WallpaperSection`、轮播/打字机/滚动指示组件、工具函数、CSS、源图、LQIP 与缓存 key 全部删除 |
| 背景视频（`mihoyo-girls.mp4`、`mihoyo-video-*.mp4`） | 共 **21.62 MB** 随站点部署；播放器 `<video preload="auto">` 一点击即整段下载约 8.57 MB | 视频文件、`BackgroundPlayer`、导航栏播放按钮与 `playerEnable` 全部删除 |
| 音频 / 音乐播放器（按你的后续指令整体移除） | 本地 MP3 + 封面约 **8.1 MB**；原逻辑即使不播放也会在 idle 初始化歌单并随机下载一张 134–394 KiB 封面；悬浮歌词常驻 DOM | 本地 MP3/封面、`musicConfig`、管理器/视图/悬浮歌词/侧栏音乐 widget、导航入口、`__fireflyMusic`、i18n 键全部删除；后台音乐同步与侧栏入口移除 |
| 自定义字体（按你的后续指令整体移除） | 主字体虽选 `system`，横幅字体与代码字体仍加载 Zen Maru Gothic / Inter / JetBrains Mono 多个字重，本地 `GreatVibes` 与 `subset-font` 构建脚本也在链路上 | `fontConfig`、`FontSetup`、Astro Font API `fonts` 配置、`fontHelper`、`subset-fonts.ts` 与 `subset-font` 依赖全部删除，正文与代码统一使用系统默认字体栈 |
| 看板娘 Live2D / Spine | `public/pio` 约 **7.5 MB**，原本只靠构建后 `prune-pio-assets` 脚本删除 | 资源、组件、`pioConfig`、`l2d-widget` 依赖与 prune 脚本彻底删除 |
| OG 大图渲染 | 每篇文章构建时渲染 1200×630 PNG（拖慢构建、增大部署体积，本身不消耗普通访客流量） | 删除 `src/pages/og/` 路由、`takumi-js` 与 CJK 字体包依赖；OG 回退到文章封面或站点 Logo |
| GitHub 卡片构建拉取 | 每次构建请求 GitHub API 并写回 `github-card-data.json`（当前缓存 `{}` 且正文无 `::github` 用法），全站每页还注入管理器脚本 | 删除插件、管理器、缓存 JSON 与构建步骤，`rehype-components` 依赖移除 |
| 逐篇 KaTeX 样式 | 原来每篇文章页都引入 `katex.min.css` 并可能按需拉 KaTeX 字体 | 改为构建期检测正文 LaTeX 标记，只有含公式的文章页才引入 KaTeX CSS |
| 双重统计脚本 | 无条件挂载 `@vercel/analytics`（`/_vercel/insights`）+ 同时加载 Umami | 删除 Vercel Analytics 挂载与依赖，只保留已配置 Umami |

## 2. 其他加载需要大量流量的部分（现状与建议）

按“何时消耗访客流量”分类：

### A. 每页会自动加载 / 后台预取的（本次已处理或压低）

- **Swup 页面预取**：原来 `preload: { hover: true, visible: true }` 会在链接进入视口时自动抓取整页 HTML（站点单页 HTML 可达数百 KB）。现已改为 `preload: false`，只按需加载用户真正点击的页面。
- **Waline 评论**：原来首屏立即拉取 unpkg 上的 CSS（阻塞渲染）和 JS（数百 KB 外链）并初始化。现在改为 IntersectionObserver 在评论接近视口（提前 400px）时才注入 CSS 与加载 JS，支持暗色模式 `dark: 'html.dark'`，并清理了无效主题监听。客户端已升级并锁定为 `@waline/client@3.18.0`，由其随站点构建输出的 `/_astro/waline.*.js` 与 `/_astro/waline.*.css` 提供，不再请求 unpkg；QQ 表情自托管于 `public/waline/emojis/qq`（来源 `@waline/emojis@1.4.0`），仅在打开表情面板时加载。评论数据仍请求自建服务 `luoliloli.ccwu.cc`。
- **第三方统计 Umami**：保留了你配置的 Umami（`cloud.umami.is/script.js`，单个小脚本请求 + 访问上报），已去掉重复的 Vercel Analytics 与未启用的 51la 录屏隐患（`screenRecord` 强制改为 `false`）。

### B. 只有用户真正使用或访问特定页时才产生的流量

- **文章封面与正文图片**：现有 4 张实际引用的内容图片已压缩为 WebP 并迁移到外置仓库 `JunRutey/aurora-media`，站点通过 `media:` 引用与 `PUBLIC_MEDIA_BASE_URL` 解析（默认走自建 EdgeOne GitHub 加速代理，也可用 `PUBLIC_MEDIA_BASE_URL` 覆盖为 GitHub raw / jsDelivr 等）；头像、logo、favicon、打赏码、广告图保留本地。`coverImageConfig.randomCoverImage` 随机图 API 已保持 `false`（不会请求外部随机图接口）。
- **灯箱**：Fancybox 已替换为自研轻量灯箱（见 §7），按需加载、交互时才加载原图，不再预下载相邻图片。真正的多图流量只在点开相册/动态大图时出现（当前 `galleryConfig.albums` 为空，相册页无图片流量）。
- **书签导航 favicon**：`/booknav/` 页约 10 个未写 `icon` 的书签会通过 `https://a.favicon.im/{domain}` 逐个请求小图标。每个很小（几 KB），但请求数多且是外部第三方域名；若想彻底零外链可在 `booknavConfig.ts` 给每项补 `fa7-*` 图标或设 `favicon.enabled: false`。
- **友链头像与评论者头像**：友链页外部头像（weavatar 等）与 Waline 评论者头像（`avatar: "mp"`）只在访问对应页面/评论区时请求，属于功能本身的资源；QQ 表情已自托管到站点本地 `/waline/emojis/qq`。

### C. 构建/部署成本，不吃访客页面加载流量

- **RSS / Atom 订阅**：`siteConfig.feed.contentMode` 已改为 `"summary"`，RSS 2.0 与 Atom 1.0 均只输出摘要（文章未填 `description` 时自动取正文前 180 字纯文本，加密文章不泄漏正文），并输出分类/标签、语言、版权、`self` 链接等标准元数据。首页 `<head>` 自动发现、`<head>` 标题、头像下方 RSS/Atom 图标与页脚 Atom 链接均已补齐，`/rss/` 与 `/atom/` 页面的订阅地址在子路径部署下也可正确拼接。
- **七国语言 i18n 打包**：已在 §6.1 改为构建期仅打包当前站点语言（当前 `translation` 块约 15.8 KB），类型检查与配置加载仍读取完整源文件，`PUBLIC_SITE_LANG` 切换语言的能力保留。
- **`siteConfig.post.generateOgImages`**：已随 OG 路由移除。`astro build` 中原有的 `--force` 强制全量重跑也已去掉，常规部署构建会复用缓存，速度更快。

## 3. 背景方案：Meteor 六套纯色主题 + 动态流光

### 配色来源

Meteor 是 Android Compose 项目（不是网页主题）。本次直接移植了其 `MeteorPalettes.kt` 的六套求解配色（亮色 + 暗色成对，原始对比度经 WCAG AA/AAA 校验）：

| ID | 名称 | 浅色主色 / 辅色 / 点缀色 | 页面纯色底（亮 / 暗） |
| --- | --- | --- | --- |
| `mist-blue`（默认） | 晨雾蓝 | `#3B589B` / `#307E79` / `#9F5738` | `#FAFBFC` / `#0F141C` |
| `coral-dawn` | 珊瑚晨 | `#A24739` / `#96642C` / `#337E7C` | `#FCFBFA` / `#1C140F` |
| `forest` | 森屿 | `#397F5A` / `#347B89` / `#956A2B` | `#FBFCFB` / `#0F1C14` |
| `dusk-violet` | 暮紫 | `#61409C` / `#347B89` / `#9C4066` | `#FBFAFC` / `#130F1C` |
| `ocean` | 海岸 | `#307891` / `#307F6F` / `#9F6138` | `#FAFBFC` / `#0F181C` |
| `pure-white` | 纯白 | `#1F1F1F` / `#3D3D3D` / `#595959` | `#FFFFFF` / `#0D0D0D` |

背景以各套配色的 `background` 作为 `--page-bg`，并叠加一层纯 CSS 的柔和主题色晕（无壁纸、视频、canvas、水波纹）；卡片、导航栏与浮动面板使用半透明 `surface` + `backdrop-filter` 毛玻璃，可在显示设置中开关并调节模糊与通透度。全站字体统一为系统默认无衬线/等宽字体栈。

### 动态流光算法（移植自 `DynamicFlow.kt`）

- 文件：`src/utils/theme-flow.ts`、`src/utils/palette-utils.ts`。
- 周期 **160 秒**一圈色相轮，步进量化 **2.25°**，即每 **1 秒（1 Hz）** 最多更新一次，只在跨过台阶时写 CSS 变量；改色由定时器驱动，不用 `requestAnimationFrame` 逐帧插值。
- 对每个参与流转的颜色：转 HSL → 若饱和度 `< 0.06` 判为中性色原样不动 → 加色相偏移 → 对 HSL 明度做 **12 步二分查找**恢复原始 **WCAG 相对亮度**。
- 只旋转强调角色并同步到 `--primary`、`--on-primary`、`--btn-content`、`--btn-regular-bg`、`--secondary`、`--tertiary` 与兼容 `--hue`；**页面背景、卡片底色、正文墨色不流动**。
- 性能门控：设置面板「动态流光」开关关闭即停止并恢复静态色板；浏览器标签页隐藏（`document.hidden`）、系统开启 `prefers-reduced-motion: reduce`、打开显示设置面板或樱花逐帧动画运行时暂停计时器并撤掉内联色值，关闭后自动恢复。改色的那一帧会短暂屏蔽颜色过渡并在两帧后恢复；纯白等中性色板旋转后色值不变，不写内联变量、不触发整页样式重算。
- 默认值在 `src/config/siteConfig.ts` 的 `themeColor.palette` 与 `themeColor.dynamicFlow` 修改；访客可在右上角「显示设置」面板切换六套色板和开关流光，选择持久化在本地。

### 对比度实测（全 160 步周期枚举验证）

对六套色板 × 亮/暗 × 全部 160 个色相步进（0°~357.75°）逐一计算：

- 旋转后 `primary` 对卡片 `surface` 最低对比度：**4.76:1**（WCAG AA 要求 ≥ 4.5:1）
- 实心按钮 `onPrimary` 对旋转后 `primary` 最低对比度：**4.76:1**
- 胶囊按钮 `--btn-content`（`onPrimaryContainer`）对 `--btn-regular-bg`（`primaryContainer`）最低对比度：**6.90:1**

同时用 CSS 规则 `.bg-\(--primary\).text-white { color: var(--on-primary) !important }` 统一修正了 Firefly 原来“暗色浅色 `--primary` 底上写死 `text-white`”的低对比问题，`.btn-regular` 也改为直接使用 `--btn-content`（`onPrimaryContainer`）。

## 4. 已修复的代码问题与混乱

1. **`package.json` 重复键与版本冲突**：11 组重复依赖键（如 `mdx` 同时写 `^7.0.8` 和 `^8.1.6`、`@astrojs/svelte` 写 `9.0.1` 和 `9.1.6`、`cloudflare` 两个范围、`sanitize-html` 两个范围）已去重，并清理了依赖安装与锁文件。
2. **设置缓存硬编码覆盖站点配置（严重）**：`settings-cache.ts` 的 `DEFAULTS` 把 `wallpaperMode` 默认成非法值 `"normal"`、`theme` 默认成非法值 `"auto"`、`hue` 写死 `250`、卡片边框默认 `true`，导致首次访问覆盖配置并把主题按钮图标都隐藏。现在未设置一律返回 `null` 让 `getTyped(key, fallback)` 的站点配置生效，`"auto"` 迁移为 `"system"`，缓存版本升到 2 自动清理旧脏数据，并清理所有已删功能的 localStorage 裸 key。
3. **`remove` / `resetAll` 清除不彻底**：原来只删带前缀 key 而保留裸 key，读取回退后旧值立刻“复活”；现已同时删除两者。
4. **SSR 色相被 `$effect` 覆盖**：原设置面板挂载时 `$effect` 无条件把 `hue` 写回 `getHue()`（SSR 固定 250）。新面板只在用户点击时调用 setter，绝不在挂载时写回。
5. **Swup 切页后 `system` 暗色变亮色**：`swup-transitions.ts` 原代码只认 `"system"` 而默认存的是 `"auto"`，切页后代码块主题可能切错；现复用统一 `resolveTheme` 逻辑。
6. **同一篇文章调用两次 `render(entry)`**：`posts/[...slug].astro` 改为一次解构出 `Content / headings / remarkPluginFrontmatter`。
7. **首页分页脚本错误与多余监听**：删除带未插值 `${siteConfig...}` 字面量和 `any` 的 `DOMContentLoaded` 设备分类脚本，改用纯 CSS `@media` 控制分页字号。
8. **子路径（`/Aurora/`）下的 URL 错误**：
   - RSS/Atom `<link>` 由字符串拼接 `${Astro.site}rss.xml`（拼出 `.../Auroraatom.xml`）改为 `new URL("rss.xml", siteBaseUrl)`。
   - `schema-image.ts` 对 Astro 已带 base 的 `img.src` 再调 `url()` 导致 `/Aurora/Aurora/_astro/...`，现已判断避免重复拼接。
   - `getCanonicalUrl` 与 sitemap 过滤现在先剥离 `basePath` 再匹配 `/archive/`、`/search/`、`/dynamic/` 等路径；`astro.config.mjs` 的 `site` 与 `siteConfig.site_url` 统一，并支持 `PUBLIC_SITE_URL` 环境变量覆盖，非 GitHub Pages/Vercel 默认对齐 README 的 `https://aurora-go.ccwu.cc`。
9. **配置与样式细节**：MAL `clientId` 前导制表符清除；三处使用了从未定义的 CSS 变量（`--text-secondary`、`--bg-secondary`、`--bg-hover`）已替换为有效主题变量；删除硬编码粉蓝渐变覆盖样式 `custom-gradient.css`，标签/分页/分类恢复跟随当前 Meteor 主题色；`LightDarkSwitch` 补上媒体查询监听器清理并迁移到 Svelte 5.63 推荐的 `class` 对象写法。
10. **后台工具防误写**：`admin-server/server.js` 的 `syncWallpaperToTS`（原正则误改 JSDoc 示例 `desktop:` 而非真实配置）和 `syncMusicToTS` 已改为不再改写已删文件的空操作，后台侧栏与友链页的壁纸/视频/音乐入口已移除；`node --check` 通过。
11. **过期类型、全局声明与 i18n**：删除 `global.d.ts` 对已删 `types/waves`、Spine、水波纹、音乐管理器的声明，清理 48 个零引用的壁纸/音乐/樱花/视频 i18n 键（`tsc` 与 `astro check` 0 hint）。

## 5. 依赖更新与本地验证边界

### 依赖更新

- 按兼容矩阵成组升级：`astro ^7.5.3`、`@astrojs/cloudflare ^15.0.0`、`@astrojs/mdx ^8.2.1`、`@astrojs/markdown-remark ^7.4.0`、`@astrojs/markdown-satteri ^0.5.1` + `satteri ^0.12.0`（`mdx 8.2` peer 要求 Astro ≥7.5 和 satteri ≥0.5）、`@astrojs/svelte ^9.1.7`、`svelte ^5.63.0`、`@biomejs/biome 2.6.12`、`wrangler ^4.177.0`、`@playwright/test ^1.66.1`、`postcss-import ^17.0.1`、`expressive-code-collapsible ^1.1.0`、`expressive-code-language-badge ^2.0.0` 等。
- 保留 `typescript ^6.0.3`（未升 7.x，因为 `@astrojs/check` / Svelte 工具链尚未声明支持 TS 7）。
- 移除依赖：`l2d-widget`、`takumi-js`、`@fontsource-variable/noto-sans-sc`、`@vercel/analytics`、`rehype-components`、`subset-font`。
- 构建脚本中的 `npx tsx` 改为直接 `tsx`（避免额外 npm 子进程与在线查找），并去掉 `astro build --force` 与已删步骤。

### 验证说明（遵守“不在本机跑构建”）

本次**没有在本地执行 `pnpm build`、`astro build` 或资源生成脚本**。本地完成的验证均为静态检查或纯函数计算：

- `pnpm type-check`（`tsc --noEmit --isolatedDeclarations`）：通过，0 错误。
- `pnpm check`（`astro check`）：233 个文件，0 errors / 0 warnings / 0 hints。
- CI 同款 `pnpm exec biome ci ./src`：277 个文件，通过（exit 0）。`biome.json` `$schema` 已同步 2.6.12。
- Svelte 组件 `svelte/compiler` 内存编译语法检查通过；修改过的 `.astro` 内联 `<script is:inline>` 用 `new Function` 做语法检查通过；`variables.styl` Stylus 编译语法检查通过；`astro.config.mjs` 与 `admin-server/server.js` `node --check` 通过。
- 动态流光全周期数值测试（160 步 × 6 色板 × 亮/暗）验证相对亮度保持与 WCAG AA 对比度达标。

建议在 CI 或你自己的构建环境里执行一次 `pnpm install --frozen-lockfile && pnpm build` 做最终产物与浏览器实测（重点看右上角调色板与动态流光切换、亮暗切换、移动端导航抽屉和文章页代码块/图片显示）。

---

## 6. 第二轮精简（2026-01-01）：按需加载与死代码清理

本轮不改技术栈（Astro + Svelte + TypeScript 仍是静态博客最合适的选择），重点是把“已经决定不用或默认关闭”的代码从访客实际加载的链路中彻底拿掉，并补一个零额外依赖的搜索快捷键。

### 6.1 客户端体积变化（`dist/_astro` 原始体积）

| 项目 | 之前 | 之后 | 说明 |
| --- | --- | --- | --- |
| 翻译共享块 `translation.*.js` | **136.3 KB** | **15.8 KB** | `astro.config.mjs` 新增 Vite 转换插件：构建时把 `src/i18n/translation.ts` 换成只引入当前 `siteConfig.lang` 的最小模块；非中文站点附带 `zh_CN` 兜底。类型检查与配置加载仍读原文件，`PUBLIC_SITE_LANG` 切换能力保留 |
| 服务层 `services.*.js`（含 `marked`） | **67.0 KB**（首页/动态页共享） | 默认不加载 | Memos 服务改为仅在 `dynamicConfig.memos.enable` 为 true 时动态 `import()`；默认关闭时不再把 `marked` 与 Memos 适配代码打进首屏。`memos-service.*.js` 为 65.6 KB，仅启用时加载 |
| Fancybox `dist.*.js` + `fancybox.*.css` | 107.3 KB + 31.9 KB（有图页面加载后即请求） | 0（未交互时） | 本轮改为事件委托按需加载（第三轮已进一步替换为自研灯箱，见 §7） |
| 截取 i18n 键 | 397 个键 | 229 个键 | 删除 168 个全站无引用的键（含已删追番功能的约 140 个），7 套语言文件与 `i18nKey.ts` 同步裁剪 |

### 6.2 源码与构建精简

- **删除已关闭的追番类页面**：`/bilibili/`、`/bangumi/`、`/vndb/`、`/myanimelist/` 四个页面及其 12 个 Svelte 组件、3 个接口服务、3 个工具模块、5 个类型、NSFW 工具与 `media-grid.css`、`GridSkeleton.svelte`、`FilterControls.svelte`、`TabNav.svelte` 一并移除；对应的页面开关、`siteConfig` 配置块、导航预设、`llms.txt` 页面列表、sitemap 过滤和 `siteConfig.pages` 类型同步清理。构建页数由 **28 → 24**（此前 4 个关闭页面只会输出 404 重定向存根）。
- **构建链减负**：移除 `scripts/generate-vndb-covers.ts` 与 `pnpm build` 中的对应步骤，构建链变为 `generate-lqips → astro build → minify-inline-scripts → pagefind`。
- **清理遗留死文件**：`src/utils/github-card-utils.ts`、`src/utils/memos-adapter.ts`（已合并进 `memos-service`）、`src/services/index.ts` 桶文件、`src/plugins/plantuml-render-script.js`（已被 `plantuml-theme-switch.js` 取代）。
- **文档同步**：`src/components/README.md`、`AGENTS.md`、`CLAUDE.md` 已更新，移除已删组件与 VNDB 构建描述。被删功能需要恢复时可直接从 git 历史取回。

### 6.3 新功能：搜索快捷键

- `Ctrl + K` / `⌘ + K`：任意页面聚焦桌面搜索框；手机/平板宽度下自动打开搜索面板并聚焦面板内输入框。
- `/`：非输入状态（焦点不在 input/textarea/select/contenteditable）时快速聚焦搜索，与常见文档站一致。
- 桌面搜索框右侧新增 `Ctrl K` / `⌘K` 键帽提示，聚焦时自动淡出；实现全部在现有 `Search.svelte` 中，无新增依赖。

### 6.4 本轮验证

- `pnpm type-check`：通过，0 错误。
- `pnpm check`（`astro check`）：223 个文件，0 errors / 0 warnings / 0 hints。
- `pnpm build`：完整构建成功，24 页；Pagefind 索引 9 个页面、1650 词。
- `pnpm exec biome check`（改动文件）：通过（仅 1 条建议级 info）。
- Playwright（headless Chromium，`astro preview`）实测：
  - 首页空闲时未请求 Fancybox JS/CSS，也未请求 `memos-service`；
  - 文章页（含正文图片）空闲时仅加载 Fancybox 管理器小脚本，悬停后预热、点击后灯箱可见且 URL 未跳转；
  - 首页按 `/` 与 `Ctrl+K` 均聚焦 `#search-input-desktop`，键帽提示显示 `Ctrl K`；
  - 页面脚本错误 0（仅主动中断的 `pagefind.js` 请求属正常预览行为）。

> 备注：本轮在本地实际执行了完整 `pnpm build` 与浏览器验证；`src/constants/lqips.json` 构建后产生的无关格式变化已还原，未纳入改动。

---

## 7. 第三轮（2026-01-01 晚）：底层重构、自研替代与依赖升级

目标：继续用更小的自研模块替换大依赖、同步升级可安全升级的依赖、清理冗余直接依赖，并保持零回归。

### 7.1 大依赖 → 自研小模块

| 原依赖 | 替换实现 | 体积变化（`dist/_astro` 原始） |
| --- | --- | --- |
| `@fancyapps/ui`（Fancybox 6） | `src/utils/lightbox.ts` + `src/styles/lightbox.css` + `LightboxManager.astro`（事件委托、意图预热、分组浏览、键盘左右/ESC、点击或按键缩放、缩放后拖动平移、触摸滑动、焦点恢复、滚动锁、Swup 换页自动关闭） | 107.3 KB JS + 31.9 KB CSS → 灯箱块 4.65 KB（含样式）+ 管理器 1.84 KB，**按需加载** |
| `marked` | `src/utils/memos-markdown.ts`（自研安全 Markdown 渲染：标题、段落/换行、粗斜体、删除线、行内代码、围栏代码块、引用、有序/无序列表、链接/自动链接、图片提取；全部文本先做 HTML 转义，链接/图片协议白名单校验） | Memos 服务块 65.6 KB → **4.12 KB** |
| `@iconify/svelte` + `@iconify/types` + `@iconify/utils` | `Icon.svelte` 直接读取 `icons-data.json` 输出 `<svg>`；`icons-data.json` 从 30 个图标裁剪为 Svelte 实际用到的 11 个（14.5 KB → 5.1 KB） | Icon 客户端块 22.1 KB → **6.12 KB** |
| `dayjs` + `dayjs/plugin/utc` | 文章页“上次编辑时间”改用原生 `Date` + 已有 `formatDateToYYYYMMDD`（按站点时区输出日期） | 移除整包 |
| `@mermanjs/web`（仅用于一个 SVG 安全断言，约 23 MB 安装体积） | `src/plugins/utils/svg-safety.mjs`：校验完整 `<svg>` 根元素，拒绝 script/iframe/object/embed/form/img 等危险元素、`on*` 事件属性、`javascript:`/`vbscript:`/`data:text/html`、外部 `href`/`xlink:href`、外部 `url()`、`@import`、`src`/`srcdoc` | 移除 23.3 MB 构建依赖 |

### 7.2 Merman 0.14 升级适配（重要）

- Merman 0.13.1 升级到 0.14.0 后，Options JSON schema 由 3 升为 4，主题预设表也变化（旧的 `editor`、`ayu`、`one-dark` 等已不存在）。原插件仍写 `version: 3`，且默认主题 `editor` 在新版不可用——**只有含 Mermaid 图表的文章才会暴露错误**，当前内容无 Mermaid 块所以构建不会报错。
- 已修正 `src/plugins/rehype-mermaid.mjs` 为 `version: 4`；`src/config/mermaidConfig.ts` 与 `src/types/mermaidConfig.ts` 同步为 0.14 的主题预设（默认 `lightTheme: "studio"`、`darkTheme: "studio"`，可选列表见配置注释）。
- 已用 `@mermanjs/node` 0.14 实际渲染 `flowchart` 的 light/dark SVG，验证本地校验器通过，并验证 11 类恶意 SVG 输入全部被拒绝。

### 7.3 依赖变更

- **移除 10 个直接依赖**：`@fancyapps/ui`、`marked`、`dayjs`、`@iconify/svelte`、`@iconify/types`、`@iconify/utils`、`@mermanjs/web`、`@astrojs/markdown-satteri`、`satteri`、`@napi-rs/wasm-runtime`。
- **升级 10 个包**：`astro 7.5.3 → 7.5.5`、`@astrojs/cloudflare 15.0.0 → 15.0.1`、`svelte 5.63.0 → 5.64.0`、`katex 0.19.1 → 0.19.6`、`glob 13.0.7 → 15.0.20`、`@mermanjs/node 0.13.1 → 0.14.0`、`@mermanjs/web 0.13.1 → 0.14.0`（随后已移除）、`tsx 4.23.16 → 4.23.18`、`rehype-code-group 2.0.1 → 2.2.0`、`@iconify-json/simple-icons 1.2.107 → 1.2.108`。
- **有意保留**：`typescript 6.0.3`（TS 7 尚未确认与 `@astrojs/check` / Svelte 工具链兼容）；`@mermanjs/node`（Mermaid 构建期渲染仍需要）；`qrcode`（海报二维码）；`sanitize-html`（RSS 内容清理）。
- `pnpm peers check` 仅剩既有 `@expressive-code/core` 版本冲突（`ec-lang-logo` 要求 `^0.41.3`，另外两个插件要求 `^0.44.1`），与本次改动无关且不阻塞构建。
- `src/astro-modules.d.ts` 补充 `declare module "*.svelte"`，让纯 `tsc` 的 `pnpm type-check` 在移除 `@iconify/svelte` 后仍能为 `.ts` barrel 中的 Svelte 导入提供兜底类型。

### 7.4 体积与验证

- `dist/_astro` JS+CSS 总原始体积：**836.2 KB → 616.1 KB**（约 −26%）；本轮主要减少：Fancybox −139.2 KB、marked 服务块 −61.5 KB、Icon −16 KB。
- `pnpm type-check`：通过，0 错误。
- `pnpm check`（`astro check`）：223 个文件，0 errors / 0 warnings / 0 hints。
- `pnpm exec biome check ./src ./scripts`：260 个文件，0 问题。
- `pnpm build`：完整构建成功（24 页；Pagefind 索引 9 页 / 1650 词）。
- 自研模块单测（临时脚本）：Memos Markdown 12 项断言通过（含 XSS 转义、javascript: 拒绝、图片相对地址补全）；SVG 安全校验 11 类恶意输入全部拒绝，Merman schema 4 的 light/dark 渲染均通过。
- Playwright（headless Chromium，`astro preview`）实测：
  - 首页/文章页/动态页空闲时 `lightbox` 模块请求数为 0；图标渲染 8 个、无 `Icon not found`；
  - 文章页悬停图片才请求 `lightbox.*.js`，点击打开且 URL 不变；点击图片缩放 `scale(2)` / 再点还原；
  - 注入双图 `data-fancybox` 分组：计数 1/2 → 右方向键 2/2 → 上一张按钮 1/2；缩放后拖动仍保持打开；ESC 关闭并恢复滚动；
  - 项目封面 `[data-fancybox="project-cover"]` 正常打开/关闭；
  - 桌面 `/` 和 `Ctrl+K` 聚焦搜索；移动端 `Ctrl+K` 打开面板并聚焦面板输入框；
  - 页面脚本错误 0。

> 本轮同样在本地执行了完整构建与浏览器验证；`dist` 与临时验证脚本、日志均已清理，`src/constants/lqips.json` 的构建格式变化已还原。

---

## 8. 第四轮（2026-01-02 凌晨）：数据流与缓存分层重构

目标：将客户端数据流整理为「UI → 服务层 → 传输层 → 缓存/偏好层」，移除混合职责的 `ContentCache` / `AssetsCache` 与残留死代码，修复缓存作用域、增量合并等正确性问题。完整约定见 [Data-Flow-Architecture.md](./Data-Flow-Architecture.md)。

### 8.1 新分层

| 层 | 文件 | 职责 |
| --- | --- | --- |
| UI | `DynamicFeed.svelte`、`DynamicSidebar.svelte` 等 | 只调用 `loadDynamicEntries()` 或读取设置接口，不直接拼 `fetch`、不直接读写 storage |
| 服务入口 | `src/services/dynamic-source.ts` | 统一本地 JSON / 第三方 JSON / Memos 三种数据源；60s 内存短缓存 + 并发去重；仅在 Memos 启用时动态导入服务块 |
| 数据访问 | `src/services/memos-service.ts` | Memos API 拉取、作用域缓存、条件请求、增量合并、SWR、原始数据 → `DynamicEntry` 转换；自持 `ff:memos:` 命名空间的 `CacheManager` |
| 传输 | `src/services/http.ts` | 统一 15s 超时与外部取消信号、`HttpError`、`allowStatuses`（304 放行）、`fetchJson`、`dedupeRequest` |
| 缓存核心 | `src/cache/core.ts` | 通用内存 + localStorage 缓存：TTL、schema 版本淘汰、配额淘汰；不包含业务逻辑 |
| 偏好 | `src/cache/settings-cache.ts` | 仅用户偏好（主题、色板、显示、效果等），默认值由调用方提供 |
| 桥接 | `src/cache/bridge.ts` + `CacheBootstrap.astro` + `CacheInit.astro` | 内联脚本最小入口：`window.__cache.settings` 与 `window.__cache.content` 密码；`CacheInit` 仅执行 `installBridge()` |
| 领域类型 | `src/types/dynamic.ts` | 本地 JSON 与 Memos 共用的 `DynamicEntry` / `DynamicImage` / `MemosConfig`；`types/dynamicConfig.ts` 复用 `MemosConfig`，旧拼写 `DynamicMemocsConfig` 保留为 deprecated alias |

关键缓存键：
- 用户偏好：`ff:settings:2:<key>`（双写旧裸 key 供首屏内联脚本读取，启动时兼容迁移）。
- Memos：`ff:memos:1:<归一化 apiUrl>|<parent>|<pageSize>|<maxPages>`，存 `{ raw, sync: { etag?, lastModified?, syncedAt } }`；新鲜期 10 分钟，过期走 SWR + 增量 `filter=update_time > "last"`，按原始 `memo.name` 合并。
- 本地/第三方 JSON：按 `source` 隔离的内存缓存，TTL 60s，in-flight 请求合并，失败不缓存。
- 加密文章密码：`sessionStorage` 的 `pw:<slug>`，仅当前标签页有效。

### 8.2 修复与清理

- Memos 缓存 key 增加 `apiUrl / parent / pageSize / maxPages` 隔离，修复不同来源或不同用户动态互相覆盖。
- 增量合并改用原始 `memo.name` 作为身份，修复旧记录无法替换、重复追加；分页同步只保留第一页的 ETag / Last-Modified 作为后续条件请求验证器。
- `CacheManager.get()` 内存命中同样检查 TTL；配额淘汰时正确从存储 key 中解析出内存 key（`ff:<version>:` / `<keyPrefix><version>:`）。
- 删除 `src/cache/content-cache.ts`（通用缓存 + Memos + GitHub 卡片混合）、`src/cache/assets-cache.ts`（无调用方）、`src/utils/failed-covers.ts`、`src/utils/fetch-dedup.ts`、`MemosApi` 相关旧缓存类型与 `_version` 字段。
- `CacheBootstrap.astro` 从含 GitHub / assets / 失败封面 / 密码 / 设置的大段内联逻辑精简为 settings + 会话密码的最小实现；`CacheInit.astro` 从 40 余行缩减为 `installBridge()`。
- 加密文章密码统一使用 `sessionStorage` 的 `pw:<slug>`，修复 Bootstrap（sessionStorage）与 CacheInit（localStorage）不一致。
- `dynamic-gallery.ts` 删除无人监听的 `dynamic-gallery:ready` 事件派发；`CacheEvents` 删除从未派发的 `sync` 事件类型。
- 修复内联桥接与运行时缓存对密码读写位置不一致的问题；`CacheInit` 不再重建 GitHub / 资源缓存。

### 8.3 体积与验证

- `dist/_astro` JS+CSS 原始总大小：**616.1 KB → 612.2 KB**（53 个文件）。主要变化：`DynamicFeed` 15.0 KB → 14.51 KB；`memos-service` 4.12 KB → 5.67 KB（现在自持 `CacheManager` 与传输逻辑，不再依赖独立的 `ContentCache` 块）；`CacheInit` 桥接块 0.37 KB。
- `pnpm type-check`：通过，0 错误。
- `pnpm check`（`astro check`）：222 个文件，0 errors / 0 warnings / 0 hints。
- `pnpm exec biome check ./src ./scripts`：259 个文件，0 问题。
- `pnpm build`：成功，24 页；Pagefind 索引 9 页 / 1650 词。
- Mock 数据层测试（临时 tsx 脚本，mock `fetch/localStorage`）：不同 `parent` 缓存 key 隔离；模拟重载后老化缓存走 SWR，后台请求带 `If-None-Match` 与 `filter=update_time > "..."`，按 `name` 合并得到 `1,3`（更新 1、新增 3）无重复；304 复用缓存并在新鲜期内不再请求；`loadDynamicEntries` 并发两次仅发一次请求且 60s 内命中内存缓存。
- Playwright（headless Chromium，`astro preview`）实测：
  - 首页动态侧栏渲染 2 条链接，`/api/dynamic.json` 仅 1 次请求；未启用 Memos 时未加载 `memos-service` 块；
  - `window.__cache` 具备 `settings.get/set/getTyped` 与 `content.getPassword/setPassword`；设置写入同时落 `ff:settings:2:<key>`（CacheEntry）与裸 key，`getTyped` 正确回读与回退；
  - 主题菜单切换到深色后 `<html>` 带 `dark`，`theme` 偏好写入 `dark`；
  - 文章密码仅出现在 `sessionStorage: pw:<slug>`，`localStorage` 无该 key；刷新仍在、新标签页读取为 `null`；
  - `/dynamic/` 渲染 4 条动态、6 条侧栏链接，`/api/dynamic.json` 仍仅 1 次请求；页面脚本错误 0。

> 备注：`dist` 为构建产物（已被 git 忽略）；临时验证脚本与日志（`.verify-data-layer.mts`、`.verify-data-flow.mjs`、`*.log`）已清理。`src/constants/lqips.json` 仅随 `pnpm build` 重新生成，移除了一个已不存在的旧 `public:assets/images/4222454_bg-*.jpg` 占位条目。
