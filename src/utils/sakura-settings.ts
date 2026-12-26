import { getSettingsCache } from "@/cache/settings-cache";
import { effectsConfig } from "@/config/effectsConfig";

/** 樱花特效的用户可调参数范围 */
export const SAKURA_MIN_WIND = 1;
export const SAKURA_MAX_WIND = 100;
export const SAKURA_MIN_FALL_SPEED = 1;
export const SAKURA_MAX_FALL_SPEED = 100;
export const SAKURA_DEFAULT_WIND = 16;
export const SAKURA_DEFAULT_FALL_SPEED = 19;
export const SAKURA_DEFAULT_ENABLED = false;
export const SAKURA_SOURCE_FALL_MIN = 50;
export const SAKURA_SOURCE_FALL_MAX = 150;

/** 完整花瓣占全部粒子的比例，固定不可调 */
export const SAKURA_INTACT_RATIO = 0.35;

/** 透明模式的粒子数量，沿用原版默认值 */
export const SAKURA_PARTICLE_COUNT = 85;

/** 设置变更时在 window 上派发，事件 detail 为完整运行时设置 */
export const SAKURA_SETTINGS_EVENT = "sakura:settings-change";
/** 樱花开始/停止逐帧渲染时在 window 上派发，供动态流光让出帧预算 */
export const SAKURA_RUNNING_EVENT = "sakura:running-change";

export interface SakuraRuntimeSettings {
	enabled: boolean;
	wind: number;
	fallSpeed: number;
}

function clampInteger(value: unknown, fallback: number): number {
	const numeric = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(numeric)) return fallback;
	return Math.min(SAKURA_MAX_FALL_SPEED, Math.max(1, Math.round(numeric)));
}

/** 将档位规范到 1~100 的整数，供滑杆与缓存共用 */
export function normalizeSakuraSlider(
	value: unknown,
	fallback: number,
): number {
	return clampInteger(value, fallback);
}

/**
 * 下落速度档位 → 原版 `speed` 值。
 * 档位 1 对应 50，档位 100 对应 150，中间线性插值。
 */
export function getSourceFallSpeed(fallSpeed: number): number {
	const slider = normalizeSakuraSlider(fallSpeed, SAKURA_DEFAULT_FALL_SPEED);
	return (
		SAKURA_SOURCE_FALL_MIN +
		((slider - SAKURA_MIN_FALL_SPEED) /
			(SAKURA_MAX_FALL_SPEED - SAKURA_MIN_FALL_SPEED)) *
			(SAKURA_SOURCE_FALL_MAX - SAKURA_SOURCE_FALL_MIN)
	);
}

export function getDefaultSakuraSettings(): SakuraRuntimeSettings {
	return {
		enabled: effectsConfig.sakura.enable ?? SAKURA_DEFAULT_ENABLED,
		wind: normalizeSakuraSlider(effectsConfig.sakura.wind, SAKURA_DEFAULT_WIND),
		fallSpeed: normalizeSakuraSlider(
			effectsConfig.sakura.fallSpeed,
			SAKURA_DEFAULT_FALL_SPEED,
		),
	};
}

export function getStoredSakuraSettings(): SakuraRuntimeSettings {
	const defaults = getDefaultSakuraSettings();
	if (typeof window === "undefined") return defaults;
	const cache = getSettingsCache();
	return {
		enabled: cache.getTyped("sakuraEnabled", defaults.enabled),
		wind: normalizeSakuraSlider(
			cache.getTyped("sakuraWind", defaults.wind),
			defaults.wind,
		),
		fallSpeed: normalizeSakuraSlider(
			cache.getTyped("sakuraFallSpeed", defaults.fallSpeed),
			defaults.fallSpeed,
		),
	};
}

function emitSakuraSettings(settings: SakuraRuntimeSettings): void {
	if (typeof window === "undefined") return;
	window.dispatchEvent(
		new CustomEvent<SakuraRuntimeSettings>(SAKURA_SETTINGS_EVENT, {
			detail: settings,
		}),
	);
}

export function setSakuraEnabled(enabled: boolean): void {
	if (typeof window === "undefined") return;
	getSettingsCache().set("sakuraEnabled", String(Boolean(enabled)));
	emitSakuraSettings(getStoredSakuraSettings());
}

export function setSakuraWind(wind: number): void {
	if (typeof window === "undefined") return;
	const safe = normalizeSakuraSlider(wind, SAKURA_DEFAULT_WIND);
	getSettingsCache().set("sakuraWind", String(safe));
	emitSakuraSettings(getStoredSakuraSettings());
}

export function setSakuraFallSpeed(fallSpeed: number): void {
	if (typeof window === "undefined") return;
	const safe = normalizeSakuraSlider(fallSpeed, SAKURA_DEFAULT_FALL_SPEED);
	getSettingsCache().set("sakuraFallSpeed", String(safe));
	emitSakuraSettings(getStoredSakuraSettings());
}

export function resetSakuraSettings(): void {
	if (typeof window === "undefined") return;
	const cache = getSettingsCache();
	cache.remove("sakuraEnabled");
	cache.remove("sakuraWind");
	cache.remove("sakuraFallSpeed");
	emitSakuraSettings(getStoredSakuraSettings());
}
