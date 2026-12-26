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
- **Waline 评论**：原来首屏立即拉取 unpkg 上的 CSS（阻塞渲染）和 JS（数百 KB 外链）并初始化。现在改为 IntersectionObserver 在评论接近视口（提前 400px）时才注入 CSS 与加载 JS，支持暗色模式 `dark: 'html.dark'`，并清理了无效主题监听。若要进一步省流量，可将 `commentConfig.type` 改为 `"none"` 或把 Waline 自托管/锁定精确版本（目前是 `@v3` 浮动版本）。
- **第三方统计 Umami**：保留了你配置的 Umami（`cloud.umami.is/script.js`，单个小脚本请求 + 访问上报），已去掉重复的 Vercel Analytics 与未启用的 51la 录屏隐患（`screenRecord` 强制改为 `false`）。

### B. 只有用户真正使用或访问特定页时才产生的流量

- **文章封面与正文图片**：当前正文/封面图是最主要的真实内容流量（例如 `hello-world` 的 PNG 源图约 1.78 MB，正文构建期会生成 WebP，但 OG/结构化数据若直接引用原图需注意）。建议后续把超大 PNG 手动压成 WebP 替换原图。`coverImageConfig.randomCoverImage` 随机图 API 已保持 `false`（不会请求外部随机图接口）。
- **灯箱 Fancybox**：原打开图片即预下载相邻 3 张原图，已降为 `preload: 1`（只预取 1 张）。真正的多图流量只在点开相册/动态大图时出现（当前 `galleryConfig.albums` 为空，相册页无图片流量）。
- **书签导航 favicon**：`/booknav/` 页约 10 个未写 `icon` 的书签会通过 `https://a.favicon.im/{domain}` 逐个请求小图标。每个很小（几 KB），但请求数多且是外部第三方域名；若想彻底零外链可在 `booknavConfig.ts` 给每项补 `fa7-*` 图标或设 `favicon.enabled: false`。
- **友链头像与评论头像/表情包**：友链页外部头像（weavatar 等）与 Waline 头像/QQ 表情包只在访问对应页面/评论区时请求，属于功能本身的资源。

### C. 构建/部署成本，不吃访客页面加载流量

- **RSS 全文输出**：`siteConfig.feed.contentMode` 为 `"full"`，会让订阅源 XML 较大（仅阅读器拉取）。想减小 RSS 传输可改为 `"summary"`。
- **七国语言 i18n 打包**：`translation.ts` 将 7 种语言映射打进共享 JS（约 150 KB raw / 38 KB gzip，带缓存）。当前保留多语言切换能力；如果确定只用 `zh_CN`，后续可以按构建语言裁剪。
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
