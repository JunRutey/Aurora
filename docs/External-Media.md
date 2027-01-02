# 外置图片仓库与 GitHub 同步（Aurora）

本站图片外置方案：内容图片（正文图、文章封面、项目封面、视频海报）存放在独立的公开 GitHub 仓库 [`JunRutey/aurora-media`](https://github.com/JunRutey/aurora-media)，博客仓库只保存 `media:` 引用；构建时按 `PUBLIC_MEDIA_BASE_URL` 解析为远程 URL。

- 已迁移当前内容实际引用的 4 张本地图片（两篇文章封面、一张正文插图、Firefly 项目封面），旧的已迁移文件已从博客仓库移除；博客头像、logo、favicon、打赏码、广告图等站点资源保留本地，不迁移；
- 默认通过自建的 EdgeOne GitHub 加速代理访问（`JunRutey/edgeone-github-proxy`，线上 `https://gh.lolicute.ccwu.cc/`），也可切换官方 GitHub raw / jsDelivr / 其他自建节点；不部署也不代理视频；
- Aurora 仓库不自带加速节点代码，代理项目独立维护；任何自建节点只需保持 `<base>/images/<hash>.webp` 的路径约定，例如把 `https://gh.lolicute.ccwu.cc/raw/JunRutey/aurora-media/main/images/<hash>.webp` 映射到 `https://raw.githubusercontent.com/JunRutey/aurora-media/main/images/<hash>.webp`（或 jsDelivr 等价地址）。

## 1. 仓库结构

```text
JunRutey/aurora-media (public)
├── README.md
├── images/
│   ├── .gitkeep
│   └── <sha256 前 16 位>.webp
└── ...
```

- 文件名取自**最终 WebP 字节**的 SHA-256 前 16 位十六进制，内容寻址、天然去重；相同内容生成相同文件名，URL 永久不变，适合长缓存；
- 图片仓库是公开的，不要上传隐私照片、带敏感 EXIF 的原图或未公开素材（上传脚本会转为 WebP 且默认不保留 EXIF）；
- 不要覆盖已提交的 `<hash>.webp`（内容不一致时脚本会拒绝覆盖）。

## 2. 首次准备

本机需要已有 `git` 与可用的 GitHub 凭证（SSH 或 HTTPS 凭证助手均可）。克隆图片仓库：

```bash
git clone https://github.com/JunRutey/aurora-media.git
```

在终端中把 `MEDIA_REPO_DIR` 指向克隆目录（PowerShell 示例）：

```powershell
$env:MEDIA_REPO_DIR = "D:\path\to\aurora-media"
```

脚本会校验：`MEDIA_REPO_DIR` 已设置、目录存在、是 git 仓库且指向仓库根目录。

## 3. 上传图片：`pnpm media:upload`

```bash
pnpm media:upload <图片文件> [--max-width 1920] [--quality 82] [--push]
```

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `<图片文件>` | 必填 | 待上传的本地图片 |
| `--max-width` | `1920` | 最大宽度（像素，16–16384）；只缩小不放大，自动按 EXIF 旋转 |
| `--quality` | `82` | WebP 质量（1–100） |
| `--push` | 关闭 | 在图片仓库内执行 `git add`、`git commit`、`git push` |

默认行为：

1. 用现有 `sharp` 依赖读取图片，自动旋转 EXIF，限制最大宽度，转换为 WebP（质量默认 82）；
2. 按最终 WebP 字节的 SHA-256 前 16 位命名，写入 `<MEDIA_REPO_DIR>/images/<hash16>.webp`；
3. 重复上传相同结果只复用已有文件，不重复写入；
4. 输出可直接复制的引用路径与 Markdown 片段：

```text
引用路径：media:images/0123456789abcdef.webp
Markdown：![原文件名](media:images/0123456789abcdef.webp)
```

默认**不会**提交或推送；确认无误后加 `--push`（或自己在图片仓库中提交推送）。`--push` 只复用本机已有 git 凭证，不读取、不写入任何令牌。

格式限制：

- 支持静态 JPEG、PNG、WebP、AVIF、TIFF、HEIF；
- **GIF、SVG 等不做转换，直接拒绝并提示**，不会静默改格式；动图/多帧图片同样拒绝；
- 失败时以非零状态退出并输出明确错误。

### 已迁移的现有内容图片

| 原文件（已从博客仓库移除） | 新引用 | 输出尺寸 / 大小 |
| --- | --- | --- |
| `src/assets/images/screenshot-1787944318570-1787946586144.png`（Hello world! 封面） | `media:images/d63fb93f1dd68ab3.webp` | 1874×950 / 122.5 KiB |
| `src/assets/images/4222454_bg-1787951423830.jpg`（天又快亮了，命真苦 封面） | `media:images/25e096c7d1c85f94.webp` | 1200×600 / 127.6 KiB |
| `public/assets/images/img_20260829_050952-1787951945079.jpg`（天又快亮了，命真苦 正文图；`src/assets` 下重复文件一并移除） | `media:images/7dfe987751ba2c1f.webp` | 720×405 / 30.1 KiB |
| `src/content/projects/images/firefly.avif`（Firefly 项目封面） | `media:images/794672b10367391e.webp` | 1920×1080 / 113.4 KiB |

博客头像（`src/assets/images/avatar.*`、`public/assets/images/avatar.*`）、站点 logo、favicon、打赏二维码与广告图仍是站点资源，保留在本地；`src/content/posts/images/` 下未被任何文章引用的示例 AVIF 也保留未动。

## 4. 在内容中使用 `media:`

### 文章正文（Markdown / MDX）

```markdown
![配图说明](media:images/0123456789abcdef.webp)
```

引用式图片同样支持（`definition` 中的 `media:` 会被解析）：

```markdown
![配图说明][pic]

[pic]: media:images/0123456789abcdef.webp
```

构建时 remark 插件会把 `media:` 改写为 `PUBLIC_MEDIA_BASE_URL` 下的普通 https 远程图片，因此：

- 不进入 Astro 本地图片优化管线，也不生成 LQIP/AVIF 多尺寸（占位使用 `var(--muted)`）；
- 仍会经过 `rehypeFigure`、`rehypeImageReferrerPolicy` 与自研灯箱的文档级图片处理，可点击放大和左右切换；
- 原始 Markdown 保留 `media:` 写法，切换基址只需改环境变量并重建；
- 暂不处理手写 HTML `<img src="media:...">`；请使用 Markdown 图片语法、Astro 组件或完整 URL。

### 文章/项目封面（frontmatter）

```yaml
image: "media:images/0123456789abcdef.webp"
```

文章封面（列表卡片、详情页封面、OG/结构化数据、分享海报）与项目封面都会解析 `media:`；远程封面走现有 `<img data-remote>` 分支，没有本地 LQIP。

### 视频海报（`bili-player`）

Markdown 指令：

```markdown
:::bili-player{bvid="BV1B7411m7LV" title="演示视频" poster="media:images/0123456789abcdef.webp"}
:::
```

MDX 组件：

```mdx
<BiliPlayer bvid="BV1B7411m7LV" title="演示视频" poster="media:images/0123456789abcdef.webp" />
```

`poster` 同样允许 `https://...` 与站内绝对路径 `/...`；未填写时使用主题渐变占位。

## 5. 配置 `PUBLIC_MEDIA_BASE_URL`（可选覆盖）

默认无需配置：未设置或为空时自动使用自建的 EdgeOne GitHub 加速代理基址 `https://gh.lolicute.ccwu.cc/raw/JunRutey/aurora-media/main`，本地 `pnpm dev` / `pnpm check` / `pnpm build` 与各平台部署开箱可用。

需要切换回 GitHub raw、jsDelivr 或其他加速节点时，在构建环境（Vercel / EdgeOne Pages / Cloudflare 项目环境变量、CI 或本地终端）设置：

```powershell
# PowerShell（本地，示例：切回 GitHub raw 直连）
$env:PUBLIC_MEDIA_BASE_URL = "https://raw.githubusercontent.com/JunRutey/aurora-media/main"
pnpm build
```

```bash
# bash / zsh / CI（示例：切回 GitHub raw 直连）
PUBLIC_MEDIA_BASE_URL=https://raw.githubusercontent.com/JunRutey/aurora-media/main pnpm build
```

规则：

- 未设置/为空时使用默认 EdgeOne 代理地址；一旦显式设置，只接受 `http(s)://` 开头的绝对地址，末尾斜杠会自动去掉，不允许查询串或片段；
- 基址非法（非 http(s)、不是合法 URL 等）时，解析 `media:` 会抛错并带上具体原因；
- 修改基址后需要重新构建/重新部署，博客仓库中的 `media:` 写法不用改。

平台配置：默认代理地址已可直接使用；若要切回 GitHub raw、jsDelivr 或其他节点，在对应平台（Vercel：Project → Settings → Environment Variables；EdgeOne Pages / Cloudflare：项目环境变量）添加/修改 `PUBLIC_MEDIA_BASE_URL`（Production 与需要的 Preview 环境），然后重新部署即可。

### 可切换的访问基址示例

| 访问方式 | `PUBLIC_MEDIA_BASE_URL` 示例 | 说明 |
| --- | --- | --- |
| EdgeOne GitHub 加速代理（默认） | `https://gh.lolicute.ccwu.cc/raw/JunRutey/aurora-media/main` | 自建代理（`JunRutey/edgeone-github-proxy`），`/raw/<owner>/<repo>/<ref>/<path>` 映射到 GitHub 单文件 |
| GitHub raw 直连 | `https://raw.githubusercontent.com/JunRutey/aurora-media/main` | 零成本；国内直连经常不稳定 |
| jsDelivr | `https://cdn.jsdelivr.net/gh/JunRutey/aurora-media@main` | 第三方 CDN，缓存延迟与策略风险；只作为可选加速 |
| 其他自建加速节点 | `https://img.你的域名` | 节点由你自行搭建，需把 `<base>/images/<hash>.webp` 映射到上述 GitHub raw/jsDelivr 路径 |
| 以后切换对象存储 / CDN | `https://img.你的域名` | 只要把 `<base>/images/<hash>.webp` 同步到新存储，改环境变量并重建即可 |

站点现有的 `siteConfig.imageOptimization.noReferrerDomains` 仍会对匹配域名的远程图添加 `referrerpolicy="no-referrer"`；如使用自建节点且开启了 Referer 校验，请按需配置白名单而不是关闭校验。

## 6. 注意事项与边界

- **不要把图片仓库当无限 CDN**：GitHub 仓库单文件超过 50 MiB 会警告、超过 100 MiB 被拒，官方建议仓库尽量小（<1 GB，强烈建议 <5 GB）；个人博客压缩后的 WebP 通常够用；
- **国内访问**：默认的 EdgeOne GitHub 加速代理走境外加速节点，仍可能受跨境链路影响；`raw.githubusercontent.com` 直连经常不可达，jsDelivr 或其他自建节点也只是可选方案，均不保证中国大陆速度；如遇图片偶发加载失败，可切换基址并重建；
- **没有构建期 LQIP/AVIF 多尺寸**：外链图只有上传时生成的单一 WebP，由脚本控制尺寸与质量；
- **外部托管不可达时**图片不显示，不会自动回退到本地文件；更换基址并重建即可；
- **后续新增/替换内容图片**继续用 `pnpm media:upload` 上传并把引用改为 `media:images/<hash>.webp`；不要手动覆盖或删除图片仓库里的内容寻址文件；
- 本仓库**不包含**加速代理代码（代理在独立仓库 `JunRutey/edgeone-github-proxy` 维护），也不包含 OSS/COS 同步；如以后接入，只需保持 `<base>/images/<hash>.webp` 的路径约定；
- Memos / 动态内容不在此方案范围内。

## 7. 实现位置

| 文件 | 作用 |
| --- | --- |
| `src/types/imageHostConfig.ts`、`src/config/imageHostConfig.ts` | `imageHostConfig.baseUrl` 优先读取 `PUBLIC_MEDIA_BASE_URL`，未设置/为空时默认指向 EdgeOne GitHub 加速代理（经 `src/config/index.ts`、`src/types/config.ts` 导出） |
| `src/utils/media-url.mjs`（+ `.d.mts`） | 共享的 `isMediaRef` / `resolveMediaUrl` 校验与解析逻辑，remark 插件、组件与脚本共用 |
| `src/plugins/remark-media.mjs` | 在 remark 阶段把 Markdown/MDX 图片（含引用定义）的 `media:` 改写为绝对 URL |
| `src/plugins/remark-bili-player.mjs`、`src/components/features/BiliPlayer.astro` | 解析 `bili-player` 海报中的 `media:` 引用 |
| `src/utils/image-utils.ts` | `processCoverImageSync` 解析文章封面的 `media:` |
| `src/components/common/ImageWrapper.astro`、`CoverImage.astro` | 入参 `src` 为 `media:` 时先解析为远程 URL |
| `src/utils/projects-utils.ts`、`src/utils/schema-image.ts`、`src/plugins/remark-wiki-link.js` | 项目封面、结构化数据/OG、Wiki 链接内嵌卡片封面解析 `media:` |
| `scripts/upload-media.ts`、`package.json` 的 `media:upload` | 压缩 WebP、内容寻址命名、去重与可选 `--push` |
