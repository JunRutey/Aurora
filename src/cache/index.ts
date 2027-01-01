/**
 * 客户端缓存/偏好层统一入口
 *
 * - CacheManager：带命名空间、版本淘汰与 TTL 的 localStorage 缓存核心
 * - settings-cache：用户偏好（主题、色板、显示设置等）
 * - bridge：window.__cache 兼容桥接（内联脚本用）
 *
 * 说明：Memos 等业务数据缓存由对应 service 自己持有 CacheManager 实例，
 * 不在通用缓存层里硬编码业务逻辑。
 */

export type { CacheBridge } from "./bridge";
export {
	ARTICLE_PASSWORD_PREFIX,
	getArticlePassword,
	installBridge,
	setArticlePassword,
} from "./bridge";
export { CacheManager, DEFAULT_CONFIG } from "./core";
export {
	getSetting,
	getSettingsCache,
	SettingsCache,
	setSetting,
} from "./settings-cache";
export type {
	CacheConfig,
	CacheEntry,
	CacheEvents,
	SettingsCacheConfig,
	SettingsKey,
} from "./types";
