# 数据流与缓存分层

本文档说明 Aurora 重构后的客户端数据流分层约定。目标是让每一层只做一件事：页面/组件不直接拼 `fetch`，通用缓存层不硬编码具体业务，内联脚本只通过最小桥接访问运行时能力。

## 1. 分层总览

```text
┌───────────────────────────────────────────────────────────────────────┐
│ UI 层                     Astro 页面 / Svelte 组件                   │
│  - 文章、列表：构建期读取 content collections 并直接产出静态 HTML    │
│  - 交互：订阅状态、调用服务、渲染结果；不直接 fetch、不直接读写 storage│
└──────────────────────────────┬────────────────────────────────────────┘
                               │ import
┌──────────────────────────────▼────────────────────────────────────────┐
│ 服务层（数据访问 + 领域转换）  src/services/                          │
│  - dynamic-source.ts   动态数据源统一入口（UI 只依赖它）              │
│  - memos-service.ts    Memos 拉取、条件请求、增量合并、转换为 DynamicEntry │
│  - 每个服务自行持有带命名空间的 CacheManager，并负责领域类型转换        │
└──────────────────────────────┬────────────────────────────────────────┘
                               │
┌──────────────────────────────▼────────────────────────────────────────┐
│ 传输层                         src/services/http.ts                    │
│  - request()        统一超时（默认 15s）、外部 AbortSignal、状态码放行 │
│  - fetchJson<T>()   统一 Accept 头与 JSON 解析错误                      │
│  - dedupeRequest()  同一 key 的并发请求只发一次，失败不缓存            │
└──────────────────────────────┬────────────────────────────────────────┘
                               │
┌──────────────────────────────▼────────────────────────────────────────┐
│ 缓存/偏好层                    src/cache/                              │
│  - core.ts          CacheManager：内存 → localStorage、TTL、版本淘汰    │
│  - settings-cache.ts SettingsCache：用户偏好（主题/色板/显示/效果）     │
│  - bridge.ts        window.__cache：仅供内联脚本与兼容调用              │
└──────────────────────────────┬────────────────────────────────────────┘
                               │
┌──────────────────────────────▼────────────────────────────────────────┐
│ 持久化                         localStorage / sessionStorage / 网络     │
└───────────────────────────────────────────────────────────────────────┘
```

### 各层职责

| 文件 | 职责 | 不应该做的事 |
| --- | --- | --- |
| `src/services/http.ts` | 超时、错误归一化（`HttpError`）、`allowStatuses`（如 304）、并发去重 | 不感知 Memos / 动态业务结构，不做缓存策略 |
| `src/services/memos-service.ts` | Memos API 访问、作用域缓存、ETag/Last-Modified 条件请求、增量同步、原始数据 → `DynamicEntry` 转换 | 不操作 DOM，不依赖 Svelte / Astro |
| `src/services/dynamic-source.ts` | 根据 `DynamicSourceConfig` 选择本地 JSON 或 Memos，并对外只暴露 `loadDynamicEntries()` | 不直接渲染，不重复实现 Memos 逻辑 |
| `src/cache/core.ts` | 通用键值缓存：内存 + localStorage、TTL、schema 版本淘汰、配额淘汰 | 不包含任何业务 key 或响应式框架代码 |
| `src/cache/settings-cache.ts` | 用户偏好的读写、旧 key 迁移、默认值由调用方传入 | 不在缓存层硬编码站点默认值 |
| `src/cache/bridge.ts` | 安装 `window.__cache.settings` 与 `window.__cache.content` 密码读写 | 不承载业务缓存、GitHub、资源缓存等 |
| `src/types/dynamic.ts` | 本地 JSON 与 Memos 共用的领域类型 `DynamicEntry` / `DynamicImage` / `MemosConfig` | 不包含 API 原始结构 |

## 2. 数据流路径

### 2.1 动态（本地 JSON / 第三方 JSON / Memos）

1. `DynamicFeed.svelte`（动态页）与 `DynamicSidebar.svelte`（侧栏）都只调用 `loadDynamicEntries({ source, memos })`。
2. `memos.enable !== true`：`dynamic-source` 通过 `fetchJson` 读取 `source`，校验为数组后写入按 `source` 隔离的内存短缓存（60s），并发调用由 `dedupeRequest` 合并为一次请求。
3. `memos.enable === true`：动态导入 `memos-service`（未启用时该块与自研 Markdown 不会进入首屏）。`fetchMemos()` 先读取 `CacheManager` 中的作用域缓存：
   - 缓存新鲜（10 分钟内）：直接转换返回；
   - 缓存过期：立即返回旧缓存转换结果（SWR），后台发起同步；
   - 无缓存或 `forceRefresh`：等待同步完成后返回。
4. 同步时发送 `If-None-Match` / `If-Modified-Since`；有上次同步时间时附带 `filter=update_time > "<上次同步时间>"` 做增量拉取；收到 304 复用旧数据并刷新 `syncedAt`。
5. 增量结果按原始 `memo.name`（如 `memos/3`）合并，避免转换后 `id` 与原始 `name` 不一致导致旧记录重复保留；转换时输出 `id` 为 `name` 末段。

### 2.2 用户偏好（主题、显示设置等）

- 构建输出中仍有少量内联脚本需要在首屏尽早读取偏好（避免闪烁）。这些脚本读取 `CacheBootstrap` 安装的最小 `window.__cache.settings`，格式与运行时 `SettingsCache` 一致（`ff:settings:2:{key}`，并兼容旧裸 key）。
- 模块代码（`setting-utils.ts`、`theme-flow.ts`、`DisplaySettingsIntegrated.svelte` 等）直接 `import { getSetting, setSetting, getSettingsCache } from "@/cache/settings-cache"`，不依赖全局对象。
- `CacheInit.astro` 只做一件事：`installBridge()`，用完整 `SettingsCache` 与会话密码实现替换最小桥接。

### 2.3 加密文章密码

- 统一存放于 `sessionStorage`，key 为 `pw:<slug>`（`ARTICLE_PASSWORD_PREFIX = "pw:"`）。
- `EncryptedContent.astro` 运行在浏览器模块中时，直接调用 `bridge.ts` 导出的 `getArticlePassword` / `setArticlePassword`；其他位置通过 `window.__cache.content.getPassword/setPassword`。
- 之前 Bootstrap（sessionStorage）与 CacheInit（localStorage）不一致的问题已修复；密码不再写入 localStorage。

### 2.4 文章与页面内容

- 文章、归档、标签、搜索索引等仍在构建期由 Astro content collections 与 Pagefind 处理，浏览器端不新增数据请求。
- 客户端动态数据只有两条路径：本地 `/api/dynamic.json`（静态生成）或 Memos API。

## 3. 缓存键与生命周期

| 缓存 | 存储 key 形态 | 数据 | 生命周期 |
| --- | --- | --- | --- |
| 用户偏好 | `ff:settings:2:<key>`（兼容读取旧裸 key） | 字符串值 | 永不过期；旧版本 key 启动时淘汰 |
| Memos | `ff:memos:1:<归一化 apiUrl>|<parent>|<pageSize>|<maxPages>` | `{ raw: Memo[], sync: { etag?, lastModified?, syncedAt } }` | 持久化；新鲜期 10 分钟；过期走 SWR + 增量同步 |
| 本地/第三方动态 JSON | 无持久化，模块内 `Map<source, { data, expiresAt }>` | `DynamicEntry[]` | 60 秒；并发 in-flight 合并且失败不缓存 |
| 文章密码 | `sessionStorage: pw:<slug>` | 明文字符串（仅当前标签页会话） | 关闭标签页即失效 |

`CacheManager` 的 `keyPrefix` + `version` 组成命名空间（实际存储为 `<keyPrefix><version>:<key>`）：版本升级时 `pruneStaleVersion()` 会清理旧版本条目；不同服务使用不同 `keyPrefix`（`ff:settings:`、`ff:memos:`）互不干扰。

## 4. 扩展新数据源的约定

1. 在 `src/types/<domain>.ts` 定义 UI 使用的领域类型；原始 API 结构只留在对应 service 内部。
2. 在 `src/services/<domain>-service.ts` 实现数据访问：用 `request` / `fetchJson` / `dedupeRequest`，需要持久缓存时创建自己的、带独立 `keyPrefix` 的 `CacheManager`；缓存 key 必须包含所有影响响应的参数（来源地址、过滤条件、分页参数等）。
3. 需要统一入口时新增 `src/services/<domain>-source.ts`（或扩展 `dynamic-source.ts`），UI 只 import 该入口。
4. 不要在 `src/cache/` 中添加业务逻辑，不要恢复 `ContentCache` / `AssetsCache` 这类混合职责的大类；`CacheManager` 只作为被服务复用的通用基础设施。
5. 内联脚本需要读取数据时，只使用 `window.__cache.settings` 的 `get/getTyped/set`；新增运行时能力优先由模块 import 提供，必须跨内联边界时再扩展 `bridge.ts` 并同步更新 `CacheBootstrap.astro` 与 `CacheInit.astro`。

## 5. 本次重构修复的问题

- Memos 缓存 key 未区分 `apiUrl/parent/分页参数`，不同来源会互相覆盖。
- 增量同步合并时用转换后 `id` 去匹配原始 `name`，旧记录无法被替换而重复显示。
- 条件请求的分页验证器错配：只保存第一页 ETag / Last-Modified 供后续第一页请求使用。
- `CacheManager` 内存层不检查 TTL，过期数据可能永久驻留；配额淘汰时内存 key 解析错误（去掉了错误前缀）。
- `ContentCache` 中混杂通用缓存、Memos 同步、GitHub 卡片缓存；`AssetsCache`、失败封面缓存、`fetchWithDedup` 等无调用方的死代码已删除。
- 重复的桥接实现（Bootstrap 与 CacheInit 各维护一份 GitHub/assets/content 逻辑）收敛为最小桥接 + `installBridge()`。
- 加密文章密码在 Bootstrap 与 CacheInit 分别使用 sessionStorage / localStorage 的不一致问题。
- 动态画廊 `dynamic-gallery:ready` 自定义事件无任何监听方，已删除。

## 6. 验证方式

- 静态检查：`pnpm type-check`、`pnpm check`、`pnpm exec biome check ./src ./scripts`、`pnpm build`。
- 数据层行为（可用临时 tsx 脚本 + mock `fetch/localStorage` 复现，验证后删除脚本）：
  - 不同 `parent` 生成不同缓存 key，请求带对应 `parent`；
  - 模拟页面重载后老化缓存：先返回旧缓存（SWR），后台请求带 `If-None-Match` 与 `filter=update_time > "..."`，按 `name` 合并且无重复；
  - 304 响应复用缓存、刷新 `syncedAt`，之后新鲜期内不再请求；
  - `loadDynamicEntries` 并发两次只发一次请求，短缓存命中。
- 浏览器（`astro preview` + Playwright）：动态页与侧栏正常渲染动态数据、`/api/dynamic.json` 仅一次请求、主题/显示偏好读写正常、无页面脚本错误。
