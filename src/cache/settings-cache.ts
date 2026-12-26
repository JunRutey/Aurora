/**
 * 客户端缓存系统 — 用户偏好缓存
 *
 * 统一管理用户偏好读写。未设置时 get() 返回 null，由调用方通过
 * getTyped(key, fallback) 传入当前站点配置默认值，不再在缓存层硬编码默认值。
 */

import { CacheManager } from "./core";
import type { SettingsCacheConfig, SettingsKey } from "./types";

const DEFAULT_SETTINGS_CONFIG: SettingsCacheConfig = {
	version: 2,
	keyPrefix: "ff:settings:",
	defaultTTL: 0,
	maxKeys: 50,
};

/** 当前支持的已知偏好 key（用于 getAll 快照与一次性迁移） */
const KNOWN_SETTING_KEYS = [
	"theme",
	"palette",
	"flowEnabled",
	"glassEnabled",
	"glassBlur",
	"glassCardOpacity",
	"cardBorderEnabled",
	"cardFollowThemeEnabled",
	"sakuraEnabled",
	"sakuraWind",
	"sakuraFallSpeed",
	"postListLayout",
] as const;

/** 已移除功能留下的旧 key，首次启动时从裸 localStorage 清掉 */
const REMOVED_LEGACY_KEYS = [
	"hue",
	"wallpaperMode",
	"fullscreenLayout",
	"overlayOpacity",
	"overlayBlur",
	"overlayCardOpacity",
	"wavesEnabled",
	"gradientEnabled",
	"bannerTitleEnabled",
	"bannerCarouselEnabled",
] as const;

export class SettingsCache {
	private manager: CacheManager;
	private config: SettingsCacheConfig;

	constructor(config?: Partial<SettingsCacheConfig>) {
		this.config = { ...DEFAULT_SETTINGS_CONFIG, ...config };
		this.manager = new CacheManager(this.config);
		this.migrateLegacyKeys();
	}

	/** 优先读新格式（ff:settings:2:{key}），兼容回退裸 key；未设置返回 null。 */
	get(key: SettingsKey): string | null {
		const newValue = this.manager.get<string>(key);
		if (newValue !== null) return newValue;

		if (typeof localStorage !== "undefined") {
			try {
				return localStorage.getItem(key);
			} catch {
				return null;
			}
		}
		return null;
	}

	getTyped<T>(key: SettingsKey, fallback: T): T {
		const raw = this.get(key);
		if (raw === null) return fallback;

		if (typeof fallback === "boolean") {
			return (raw === "true") as T;
		}
		if (typeof fallback === "number") {
			const n = Number.parseFloat(raw);
			return (Number.isFinite(n) ? n : fallback) as T;
		}
		return raw as T;
	}

	/** 写入新格式并双写裸 key（head/body 的内联防闪烁脚本直接读裸 key）。 */
	set(key: SettingsKey, value: unknown): void {
		const strValue = String(value);
		this.manager.set(key, strValue);
		if (typeof localStorage !== "undefined") {
			try {
				localStorage.setItem(key, strValue);
			} catch {
				/* 配额不足时静默忽略 */
			}
		}
	}

	setAll(entries: Partial<Record<SettingsKey, unknown>>): void {
		for (const [k, v] of Object.entries(entries)) {
			this.set(k, v);
		}
	}

	remove(key: SettingsKey): void {
		this.manager.remove(key);
		if (typeof localStorage !== "undefined") {
			try {
				localStorage.removeItem(key);
			} catch {
				/* 静默 */
			}
		}
	}

	getAll(): Record<string, string | null> {
		const result: Record<string, string | null> = {};
		for (const key of KNOWN_SETTING_KEYS) {
			result[key] = this.get(key);
		}
		return result;
	}

	resetAll(): void {
		this.manager.clear();
		for (const key of KNOWN_SETTING_KEYS) {
			this.remove(key);
		}
	}

	private migrateLegacyKeys(): void {
		if (typeof localStorage === "undefined") return;
		const migrated = this.manager.get<boolean>("__migrated__");
		if (migrated) return;

		try {
			for (const key of KNOWN_SETTING_KEYS) {
				const legacyValue = localStorage.getItem(key);
				if (legacyValue !== null && this.manager.get(key) === null) {
					// 旧版本把 "auto" 当默认主题值，统一迁移为合法的 system
					const normalized =
						key === "theme" && legacyValue === "auto" ? "system" : legacyValue;
					this.manager.set(key, normalized);
					if (normalized !== legacyValue) {
						localStorage.setItem(key, normalized);
					}
				}
			}
			for (const key of REMOVED_LEGACY_KEYS) {
				localStorage.removeItem(key);
			}
		} catch {
			// localStorage 不可用时静默降级
		}

		this.manager.set("__migrated__", true);
	}
}

let _instance: SettingsCache | null = null;

export function getSettingsCache(): SettingsCache {
	if (!_instance) {
		_instance = new SettingsCache();
	}
	return _instance;
}

export function getSetting<T>(key: SettingsKey, fallback: T): T {
	return getSettingsCache().getTyped(key, fallback);
}

export function setSetting(key: SettingsKey, value: unknown): void {
	getSettingsCache().set(key, value);
}
