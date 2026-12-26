/** 毛玻璃通透设置：状态持久化到 settings-cache，并同步到根元素的 CSS 变量。 */
import { getSettingsCache } from "@/cache/settings-cache";

export const DEFAULT_GLASS_ENABLED = true;
export const DEFAULT_GLASS_BLUR = 16;
export const DEFAULT_GLASS_CARD_OPACITY = 0.66;
export const MIN_GLASS_BLUR = 0;
export const MAX_GLASS_BLUR = 24;
export const MIN_GLASS_CARD_OPACITY = 0.3;
export const MAX_GLASS_CARD_OPACITY = 1;

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function getStoredGlassEnabled(): boolean {
	if (typeof window === "undefined") return DEFAULT_GLASS_ENABLED;
	return getSettingsCache().getTyped("glassEnabled", DEFAULT_GLASS_ENABLED);
}

export function getStoredGlassBlur(): number {
	if (typeof window === "undefined") return DEFAULT_GLASS_BLUR;
	return clamp(
		getSettingsCache().getTyped("glassBlur", DEFAULT_GLASS_BLUR),
		MIN_GLASS_BLUR,
		MAX_GLASS_BLUR,
	);
}

export function getStoredGlassCardOpacity(): number {
	if (typeof window === "undefined") return DEFAULT_GLASS_CARD_OPACITY;
	return clamp(
		getSettingsCache().getTyped("glassCardOpacity", DEFAULT_GLASS_CARD_OPACITY),
		MIN_GLASS_CARD_OPACITY,
		MAX_GLASS_CARD_OPACITY,
	);
}

export function applyGlassSettingsToDocument(
	enabled: boolean,
	blur: number,
	cardOpacity: number,
): void {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	root.dataset.glass = enabled ? "on" : "off";
	root.style.setProperty(
		"--glass-blur",
		`${clamp(blur, MIN_GLASS_BLUR, MAX_GLASS_BLUR)}px`,
	);
	root.style.setProperty(
		"--glass-card-opacity",
		String(clamp(cardOpacity, MIN_GLASS_CARD_OPACITY, MAX_GLASS_CARD_OPACITY)),
	);
}

export function setGlassEnabled(enabled: boolean): void {
	if (typeof window === "undefined") return;
	getSettingsCache().set("glassEnabled", String(enabled));
	applyGlassSettingsToDocument(
		enabled,
		getStoredGlassBlur(),
		getStoredGlassCardOpacity(),
	);
}

export function setGlassBlur(blur: number): void {
	if (typeof window === "undefined") return;
	const safe = clamp(blur, MIN_GLASS_BLUR, MAX_GLASS_BLUR);
	getSettingsCache().set("glassBlur", String(safe));
	applyGlassSettingsToDocument(
		getStoredGlassEnabled(),
		safe,
		getStoredGlassCardOpacity(),
	);
}

export function setGlassCardOpacity(opacity: number): void {
	if (typeof window === "undefined") return;
	const safe = clamp(opacity, MIN_GLASS_CARD_OPACITY, MAX_GLASS_CARD_OPACITY);
	getSettingsCache().set("glassCardOpacity", String(safe));
	applyGlassSettingsToDocument(
		getStoredGlassEnabled(),
		getStoredGlassBlur(),
		safe,
	);
}

export function resetGlassSettings(): void {
	if (typeof window === "undefined") return;
	for (const key of [
		"glassEnabled",
		"glassBlur",
		"glassCardOpacity",
	] as const) {
		getSettingsCache().remove(key);
	}
	applyGlassSettingsToDocument(
		DEFAULT_GLASS_ENABLED,
		DEFAULT_GLASS_BLUR,
		DEFAULT_GLASS_CARD_OPACITY,
	);
}
