# B 站视频：内联点播与背景播放层

本站只通过 B 站**官方外链播放器 iframe**（`https://player.bilibili.com/player.html`）嵌入视频：视频流由访客浏览器直接向 B 站请求，站点服务器（Vercel / Cloudflare 等）只托管静态页面，不承载视频流量，也不做视频代理。

- 只使用官方文档列出的参数：`bvid`、`p`、`autoplay`、`muted`、`t`、`danmaku`、`poster`。
- 不调用非公开接口、不提取 DASH 直链、不伪造 `Referer`/Cookie、不使用任何未公开的 `postMessage` 控制协议。
- 不引入 Vercel 托管视频、音乐播放器、全站壁纸或自定义字体。

## 一、内联点播

### 1. Markdown 指令

在 `.md` 文章的正文中插入（指令与结束行各占一行）：

```markdown
:::bili-player{bvid="BV1B7411m7LV" page=1 title="演示视频" poster="/assets/images/cover.webp"}
:::
```

| 参数 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `bvid` | 是 | — | B 站 BV 号（`BV` + 10 位字母或数字） |
| `page` | 否 | `1` | 分 P，正整数 |
| `title` | 否 | `视频` | 底栏标题与无障碍标签 |
| `poster` | 否 | 无（渐变占位） | 封面图地址：`http(s)://...`、站内绝对路径 `/...`，或外置图片仓库的 `media:images/<hash>.webp`（由媒体基址解析，默认走 EdgeOne 代理，可用 `PUBLIC_MEDIA_BASE_URL` 覆盖，见 `docs/External-Media.md`） |
| `start-time` | 否 | `0` | 起始秒数，非负整数 |
| `danmaku` | 否 | `videoConfig.bilibili.danmaku` | `1`/`true` 开启，`0`/`false` 关闭 |

`bvid` 不合法、`page`/`start-time` 不是要求的整数、`poster` 不是 http(s) 或站内绝对路径时，构建会直接失败并在错误中给出文件路径。指令不允许携带子内容。

### 2. MDX / Astro 组件

```mdx
import BiliPlayer from "@components/features/BiliPlayer.astro";

<BiliPlayer bvid="BV1B7411m7LV" page={1} title="演示视频" poster="/assets/images/cover.webp" startTime={0} />
```

组件 props：`bvid`（必填）、`page`（默认 `1`）、`title`、`poster`（`http(s)`、`/...` 或 `media:...`）、`startTime`（默认 `0`）。校验规则与指令一致；非法值会在构建/渲染时抛错。

### 3. 行为

- 初始只显示 16:9 占位（或无封面时的主题渐变）以及“播放”按钮，**不创建 iframe、不请求 B 站**。
- 点击“播放”或大播放按钮后才创建官方 iframe；点击“停止”销毁 iframe（再次播放从头开始）。
- 同一页面内多个播放器互斥：任一实例开始播放会派发 `bili-player:play`，其它实例收到后停止自身。
- 通过 Swup 切到其它页面、组件被移除时，`disconnectedCallback` 自动销毁 iframe，避免声音继续播放；`bvid`/`page` 等属性变化会停止并重置。
- 从用户点击到 iframe 内播放仍受浏览器自动播放策略约束；若未自动播放，B 站播放器自带的播放按钮仍可在 iframe 内手动点击。
- 播放时 B 站官方控件条保留在 iframe 内；本项目没有、也不会实现“隐藏官方控件”的跨域 hack。

## 二、背景播放层（可选，默认关闭）

背景层把同一个官方 iframe 固定铺满视口、置于页面正文之下，作为可开关的动态背景。它是**显式 opt-in**：默认不启用；即使启用，访客不点击“开启背景”也不会加载任何 B 站资源。

### 1. 配置

在 `src/config/videoConfig.ts` 中设置：

```ts
export const videoConfig = {
	bilibili: {
		enable: true,
		danmaku: false,
	},
	background: {
		enable: true,
		bvid: "BV1B7411m7LV",
		page: 1,
		title: "我的背景视频",
		startTime: 0,
		opacity: 0.35,
		defaultMuted: true,
	},
};
```

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `bilibili.enable` | `true` | 总开关；为 `false` 时不加载任何播放器脚本，页面中的 `<bili-player>` / `<bili-background>` 不会初始化 |
| `bilibili.danmaku` | `false` | 是否默认开启弹幕 |
| `background.enable` | `false` | 是否渲染背景层入口（还需要 `bilibili.enable` 与合法 `bvid`） |
| `background.bvid` | `""` | 视频 BV 号；为空或不合法时不渲染背景层 |
| `background.page` | `1` | 分 P，从 1 开始 |
| `background.title` | `""`（显示为 `背景视频`） | 控制条中的标题 |
| `background.startTime` | `0` | 开启、重播、静音切换重载时的起始秒数 |
| `background.opacity` | `0.35` | 视频层不透明度 0–1，越低越淡（中央另叠加基于 `--page-bg` 的可读性遮罩） |
| `background.defaultMuted` | `true` | 每次点击“开启背景”是否静音；`true` 更容易通过浏览器自动播放策略 |

### 2. 控件映射（URL 参数级）

官方外链播放器没有公开的控制 API；跨域 iframe 的 DOM 不可访问，网上流传的 `postMessage` 控制格式没有稳定保证。本项目只实现**能够由博客可靠控制的 URL 参数级映射**：

| 控制条按钮 | 实际行为 | 备注 |
| --- | --- | --- |
| 开启背景 | 创建官方 iframe：`autoplay=1`、`muted=1`（若 `defaultMuted`）、`t=startTime`、`danmaku=0`、`poster=0` | 用户点击后才发请求；同时会停止页面内联播放器 |
| 停止背景 | 清空 `src` 并移除 iframe，恢复页面原背景 | 再次开启从头开始（重置为默认静音） |
| 重播 | 用当前静音状态与 `t=startTime` 重建 iframe | 会重新缓冲；无法从暂停处续播 |
| 取消静音 / 静音 | 用 `muted=0` / `muted=1` 重建 iframe（从 `startTime` 重新开始） | 不是实时音量开关；非静音自动播放可能被浏览器拦截，此时提示用户点击“重播” |

**不做、也做不到**：原地暂停后继续播放、实时进度条/拖动、实时音量调节、倍速、清晰度切换、自动循环、隐藏 B 站水印/控件/片尾推荐。这些都需要官方未公开的控制能力。背景模式下 B 站播放器自带的控件条可能被裁切或自动隐藏，但标题、水印、片尾推荐等仍由 B 站页面自行决定。

页面界面文案不显示平台名称或外部跳转链接：内联播放器仅保留标题与“播放/停止”按钮，背景控制条仅保留标题、状态与“开启背景/停止背景/取消静音/静音/重播”等控制；未填写 `title` 时分别使用“视频”和“背景视频”作为中性标题。iframe 内由官方播放器自行渲染的内容（控件、水印、片尾推荐等）不受本站控制。

### 3. 行为与实现细节

- 挂载位置：`src/layouts/MainGridLayout.astro` 中 `#content-panel` 之后、自由浮动控件之前，**不在任何 Swup 容器内**，站内切页时不会重建；离开站点或刷新页面才结束。访客可随时手动“停止背景”。
- 层级：背景舞台 `position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden`；正文 `#content-panel` 为 `z-30`，导航、卡片、评论区都在视频之上并可正常交互；控制条固定在左下角 `z-index: 1000`（避开右侧的浮动按钮）。
- 播放画面铺满视口并居中裁切：`width: max(100vw, 177.78vh); height: max(100vh, 56.25vw)`；iframe 设置 `pointer-events: none`、`tabindex="-1"`、`aria-hidden="true"`，不抢键盘焦点或滚动/点击。
- 遮罩：舞台底色为 `--page-bg`，视频层按 `opacity` 叠加，中央再叠一层基于 `--page-bg` 的径向渐变，保证正文/卡片区域可读；跟随亮/暗主题色板变化。
- 互斥：背景层与内联 `<bili-player>` 共用 `bili-player:play` 事件，任一开启时另一个自动停止。
- 无障碍：控制按钮使用原生 `<button>` 与中文标签、`aria-pressed`，状态提示使用 `role="status"`；尊重 `prefers-reduced-motion`（从未自动播放，且禁用过渡动画）。
- 失败处理：不合法 BVID 时不渲染或禁用入口；iframe 超过 20 秒没有触发 load 时在控制条上方提示可点击“重播”；取消静音后提示浏览器自动播放策略的可能影响。
- 加载失败或视频被 UP 主删除、关闭外链、设为不可外播时，只有该播放器受影响，页面其它功能不受影响。

## 三、实现位置

| 文件 | 作用 |
| --- | --- |
| `src/config/videoConfig.ts`、`src/types/videoConfig.ts` | 配置与类型（经 `src/config/index.ts` 导出） |
| `src/utils/bilibili-utils.ts` | BVID 校验、分 P/时间/不透明度规整、官方播放器链接构造、互斥事件名 |
| `src/utils/bili-player.ts` | 内联 `<bili-player>` 自定义元素（Shadow DOM）与幂等注册函数 |
| `src/utils/bili-background.ts` | 背景 `<bili-background>` 自定义元素（Shadow DOM、控制条、遮罩、互斥） |
| `src/components/features/BiliPlayer.astro` | MDX / Astro 使用的内联播放器组件 |
| `src/components/features/BiliBackground.astro` | 按配置渲染背景层元素 |
| `src/plugins/remark-bili-player.mjs` | Markdown `:::bili-player` 指令校验与转换（注册在 `remarkDirective` 之后、`parseDirectiveNode` 之前） |
| `src/utils/layout-init.ts` | 仅在 `videoConfig.bilibili.enable` 时动态导入并注册自定义元素 |
| `src/layouts/MainGridLayout.astro` | 挂载 `<BiliBackground />`（位于 Swup 容器之外） |

## 四、本地验证

- 代码检查：`pnpm check`、`pnpm type-check`、`pnpm build`。
- 浏览器验证（Playwright 或手动）：
  1. 内联：点击前页面没有 `player.bilibili.com` 请求；点击播放后 iframe 的 `src` 含正确的 `bvid/p/autoplay/muted/danmaku/poster`；停止后 iframe 移除；同页两个播放器互斥；Swup 跳转后旧播放器被销毁。
  2. 背景（临时将 `background.enable` 设为 `true` 并填入 BVID）：初始无 B 站请求；点击“开启背景”后出现固定定位 iframe；正文与按钮可点击；停止后 iframe 移除；重播/静音重建后的 `src` 参数符合上表；站内切页后背景 iframe 保留；移动端宽度下正常显示控制条；亮/暗主题正文可读。
  3. 构建期给临时文章写入非法 `bvid`、`page`、`poster`，确认构建失败且报错包含文件路径；验证后删除临时内容并恢复配置。
- 注意：背景模式会向 B 站发起真实请求，测试请使用允许外链播放的公开视频，并遵守 B 站的使用条款。
