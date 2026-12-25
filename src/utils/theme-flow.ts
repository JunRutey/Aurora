/**
 * 动态流光：移植自 Meteor 的 DynamicFlow.kt
 *
 * 与 Meteor 一致的原则：
 * 1. 只旋转强调色角色，页面背景、卡片、正文墨色不动；
 * 2. 保持相对亮度（WCAG relative luminance）不变，因此色板求解好的对比度不随流转失效；
 * 3. HSL 饱和度 < 0.06 的中性色不旋转；
 * 4. 40 秒一圈、每 2.25°（250ms，约 4 Hz）量化步进一次，而不是每帧刷新；
 * 5. 后台标签页（document.hidden）或系统开启“减少动态效果”时完全停止计时器。
 */
import { getSettingsCache } from "@/cache/settings-cache";
import { siteConfig } from "@/config/siteConfig";
import { getMeteorPalette } from "@/config/themePaletteConfig";
import { getStoredPalette, syncBrowserThemeColor } from "./palette-utils";

export const FLOW_CYCLE_MS = 40_000;
export const FLOW_STEP_DEGREES = 2.25;
export const FLOW_INTERVAL_MS = 250;
const NEUTRAL_SATURATION = 0.06;
const BISECTION_STEPS = 12;

type Rgb = [number, number, number];
type Hsl = [number, number, number];

const FLOWED_STYLE_PROPS = [
	"--primary",
	"--on-primary",
	"--primary-container",
	"--on-primary-container",
	"--btn-regular-bg",
	"--btn-content",
	"--secondary",
	"--tertiary",
	"--hue",
] as const;

function clampByte(value: number): number {
	return Math.min(255, Math.max(0, Math.round(value)));
}

function hexToRgb(hex: string): Rgb {
	const clean = hex.replace("#", "").trim();
	const n = Number.parseInt(clean, 16);
	if (!Number.isFinite(n) || clean.length !== 6) return [0, 0, 0];
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: Rgb): string {
	return `#${[r, g, b]
		.map((channel) => clampByte(channel).toString(16).padStart(2, "0"))
		.join("")}`.toUpperCase();
}

function rgbToHsl([r8, g8, b8]: Rgb): Hsl {
	const r = r8 / 255;
	const g = g8 / 255;
	const b = b8 / 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const delta = max - min;
	const l = (max + min) / 2;

	if (delta === 0) return [0, 0, l];

	const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
	let h: number;
	if (max === r) {
		h = (g - b) / delta + (g < b ? 6 : 0);
	} else if (max === g) {
		h = (b - r) / delta + 2;
	} else {
		h = (r - g) / delta + 4;
	}
	return [(h * 60) % 360, s, l];
}

function hueToRgbChannel(p: number, q: number, t: number): number {
	let tn = t;
	if (tn < 0) tn += 1;
	if (tn > 1) tn -= 1;
	if (tn < 1 / 6) return p + (q - p) * 6 * tn;
	if (tn < 1 / 2) return q;
	if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
	return p;
}

function hslToRgb([h, s, l]: Hsl): Rgb {
	const hNorm = (((h % 360) + 360) % 360) / 360;
	if (s === 0) {
		const grey = clampByte(l * 255);
		return [grey, grey, grey];
	}
	const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
	const p = 2 * l - q;
	return [
		clampByte(hueToRgbChannel(p, q, hNorm + 1 / 3) * 255),
		clampByte(hueToRgbChannel(p, q, hNorm) * 255),
		clampByte(hueToRgbChannel(p, q, hNorm - 1 / 3) * 255),
	];
}

function srgbToLinear(channel8: number): number {
	const c = channel8 / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance([r, g, b]: Rgb): number {
	return (
		0.2126 * srgbToLinear(r) +
		0.7152 * srgbToLinear(g) +
		0.0722 * srgbToLinear(b)
	);
}

/** 旋转色相同时二分恢复原始相对亮度；中性色（饱和度 < 0.06）保持原样。 */
export function rotateHueKeepingLuminance(
	hex: string,
	degrees: number,
): string {
	const normalizedShift = ((degrees % 360) + 360) % 360;
	if (normalizedShift === 0) return hex;

	const original = hexToRgb(hex);
	const hsl = rgbToHsl(original);
	if (hsl[1] < NEUTRAL_SATURATION) return hex;

	const targetLuminance = relativeLuminance(original);
	const nextHue = (hsl[0] + normalizedShift) % 360;

	let low = 0;
	let high = 1;
	let candidate: Rgb = hslToRgb([nextHue, hsl[1], hsl[2]]);
	for (let i = 0; i < BISECTION_STEPS; i++) {
		const mid = (low + high) / 2;
		candidate = hslToRgb([nextHue, hsl[1], mid]);
		if (relativeLuminance(candidate) < targetLuminance) {
			low = mid;
		} else {
			high = mid;
		}
	}
	return rgbToHex(hslToRgb([nextHue, hsl[1], (low + high) / 2]));
}

export function getDefaultDynamicFlow(): boolean {
	return siteConfig.themeColor.dynamicFlow ?? false;
}

export function getStoredDynamicFlow(): boolean {
	if (typeof window === "undefined") return getDefaultDynamicFlow();
	return getSettingsCache().getTyped("flowEnabled", getDefaultDynamicFlow());
}

let flowEnabled = false;
let initialized = false;
let timer: ReturnType<typeof setInterval> | undefined;
let startedAt = 0;
let accumulatedMs = 0;
let lastAppliedShift = -1;

function prefersReducedMotion(): boolean {
	return (
		typeof window !== "undefined" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

function clearFlowOverrides(): void {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	for (const prop of FLOWED_STYLE_PROPS) {
		root.style.removeProperty(prop);
	}
	lastAppliedShift = -1;
	syncBrowserThemeColor();
}

function applyShift(shift: number): void {
	if (typeof document === "undefined") return;
	const palette = getMeteorPalette(getStoredPalette());
	const tokens = document.documentElement.classList.contains("dark")
		? palette.dark
		: palette.light;

	const primary = rotateHueKeepingLuminance(tokens.primary, shift);
	const onPrimary = rotateHueKeepingLuminance(tokens.onPrimary, shift);
	const primaryContainer = rotateHueKeepingLuminance(
		tokens.primaryContainer,
		shift,
	);
	const onPrimaryContainer = rotateHueKeepingLuminance(
		tokens.onPrimaryContainer,
		shift,
	);
	const secondary = rotateHueKeepingLuminance(tokens.secondary, shift);
	const tertiary = rotateHueKeepingLuminance(tokens.tertiary, shift);

	const root = document.documentElement.style;
	root.setProperty("--primary", primary);
	root.setProperty("--on-primary", onPrimary);
	root.setProperty("--primary-container", primaryContainer);
	root.setProperty("--on-primary-container", onPrimaryContainer);
	root.setProperty("--btn-regular-bg", primaryContainer);
	root.setProperty("--btn-content", onPrimaryContainer);
	root.setProperty("--secondary", secondary);
	root.setProperty("--tertiary", tertiary);
	root.setProperty("--hue", String(Math.round(rgbToHsl(hexToRgb(primary))[0])));
	lastAppliedShift = shift;
}

function currentShift(): number {
	const now = performance.now();
	const elapsed = accumulatedMs + (startedAt > 0 ? now - startedAt : 0);
	const raw = ((elapsed % FLOW_CYCLE_MS) / FLOW_CYCLE_MS) * 360;
	return Math.floor(raw / FLOW_STEP_DEGREES) * FLOW_STEP_DEGREES;
}

function canRun(): boolean {
	return (
		initialized &&
		flowEnabled &&
		typeof document !== "undefined" &&
		document.visibilityState !== "hidden" &&
		!prefersReducedMotion()
	);
}

function stopTimer(): void {
	if (timer !== undefined) {
		clearInterval(timer);
		timer = undefined;
		if (startedAt > 0) {
			accumulatedMs += performance.now() - startedAt;
			startedAt = 0;
		}
	}
}

function tick(): void {
	if (!canRun()) {
		stopTimer();
		return;
	}
	const shift = currentShift();
	if (shift !== lastAppliedShift) applyShift(shift);
}

function syncFlowState(): void {
	if (typeof window === "undefined") return;
	const shouldRun = canRun();
	if (shouldRun && timer === undefined) {
		startedAt = performance.now();
		applyShift(currentShift());
		timer = setInterval(tick, FLOW_INTERVAL_MS);
	} else if (!shouldRun && timer !== undefined) {
		stopTimer();
		if (!flowEnabled || prefersReducedMotion()) {
			accumulatedMs = 0;
			clearFlowOverrides();
		}
	}
}

export function setDynamicFlow(enabled: boolean): void {
	flowEnabled = enabled;
	if (typeof window !== "undefined") {
		getSettingsCache().set("flowEnabled", String(enabled));
		if (!enabled) {
			stopTimer();
			accumulatedMs = 0;
			clearFlowOverrides();
		}
		syncFlowState();
	}
}

export function initThemeFlow(): void {
	if (typeof window === "undefined" || initialized) return;
	initialized = true;
	flowEnabled = getStoredDynamicFlow();

	const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
	const handleEnvironmentChange = () => syncFlowState();

	if (motionQuery.addEventListener) {
		motionQuery.addEventListener("change", handleEnvironmentChange);
	} else {
		motionQuery.addListener(handleEnvironmentChange);
	}
	document.addEventListener("visibilitychange", handleEnvironmentChange);

	// 深/浅色类名或色板变化时立即按新色板重算一次，避免等下一个 250ms 台阶时出现旧色闪烁。
	const html = document.documentElement;
	let lastPalette = html.dataset.palette;
	let lastDark = html.classList.contains("dark");
	const observer = new MutationObserver(() => {
		const dark = html.classList.contains("dark");
		const palette = html.dataset.palette;
		if (dark === lastDark && palette === lastPalette) return;
		lastDark = dark;
		lastPalette = palette;
		if (flowEnabled && timer !== undefined) {
			applyShift(currentShift());
		}
		syncBrowserThemeColor();
	});
	observer.observe(html, {
		attributes: true,
		attributeFilter: ["class", "data-palette"],
	});

	syncFlowState();
}
