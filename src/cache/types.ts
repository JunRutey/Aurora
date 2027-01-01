/** 客户端缓存系统 — 类型定义 */

/** 持久化条目的包装结构 */
export interface CacheEntry<T> {
	/** 实际数据 */
	data: T;
	/** 写入时间 (unix ms) */
	fetchedAt: number;
	/** 缓存 schema 版本，升级时自动淘汰旧数据 */
	version: number;
	/** 写入时指定的存活时长 (ms)，0 表示永不过期；缺省时由读取方决定 */
	ttl?: number;
}

export interface CacheConfig {
	/** 缓存 schema 版本号，结构变更时递增以自动淘汰旧数据 */
	version: number;
	/** localStorage 前缀，避免与其他库冲突 */
	keyPrefix: string;
	/** 默认 TTL (ms)，0 = 永不过期 */
	defaultTTL: number;
}

export interface SettingsCacheConfig extends CacheConfig {
	/** 单个设置项的最大 key 数量（防止滥用） */
	maxKeys: number;
}

/** 已知的用户偏好 key 集合 */
export type SettingsKey =
	| "theme"
	| "palette"
	| "flowEnabled"
	| "glassEnabled"
	| "glassBlur"
	| "glassCardOpacity"
	| "cardBorderEnabled"
	| "cardFollowThemeEnabled"
	| "sakuraEnabled"
	| "sakuraWind"
	| "sakuraFallSpeed"
	| "postListLayout"
	| (string & {}); // 允许扩展

export interface CacheEvents {
	/** 缓存命中（含来源层级） */
	hit: { key: string; layer: "memory" | "storage" | "network" };
	/** 缓存写入 */
	set: { key: string; size: number };
	/** 缓存淘汰 */
	evict: { key: string; reason: "ttl" | "version" | "quota" | "manual" };
	/** 缓存错误 */
	error: { key: string; error: unknown };
}
